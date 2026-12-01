"use server";

/**
 * Server actions behind every lead form and the checker. Next.js checks the request's
 * Origin against the host for server actions, which blocks cross-site form posts.
 * Every input is validated here, rate-limited per IP, and emails are stored only
 * encrypted plus a keyed hash.
 */
import { cookies } from "next/headers";
import { z } from "zod";
import { normalizeIndicator } from "@kurotrace/core/indicators";
import { RateLimiter } from "@kurotrace/core/rate-limit";
import { prisma, type IndicatorKind, type LeadSource } from "@kurotrace/db";
import { ATTRIBUTION_COOKIE, parseAttribution } from "@/lib/attribution";
import { LOSS_BAND_OPTIONS, SCAM_TYPE_OPTIONS } from "@/lib/options";
import { clientIp } from "@/lib/request";
import { BOT_CHECK_FAILED, passesBotCheck } from "@/lib/bot-check";
import { sendLeadConversion } from "@/server/conversions";
import { checkThreatLists, listsUpdatedAt, type ListMatch } from "@kurotrace/services/threat-lists";
import { decryptText, encryptText, protectEmail } from "@kurotrace/services/crypto";
import { sendEmail, templates } from "@kurotrace/services/email";
import { aad } from "@kurotrace/services/records";
import { normalizePhone, PhoneError } from "@/server/phone";
import { continueReportUrl, sendContinueReportLink } from "@/server/accounts";
import { AnswerError, CHECK_QUESTIONS, leadColumns, parseCheck, parseStudy, readAnswers, riskOf, withCheckDetails, withStudyDetails, type CampaignAnswers } from "@kurotrace/core/campaigns";

export type FormState =
  | { status: "idle" }
  | { status: "success"; message: string; eventId?: string }
  | { status: "error"; message: string; field?: string };

export type CheckState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | {
      status: "result";
      kind: IndicatorKind;
      value: string;
      count: number;
      since: string | null;
      /** Free public lists that name it (sanctions, scam sites). */
      lists: ListMatch[];
      listsUpdated: string | null;
    };

const leadLimiter = new RateLimiter(5, 10 * 60_000);
const checkLimiter = new RateLimiter(30, 60_000);

const email = z.email({ message: "Enter a valid email address" }).max(254);
const scamTypes = SCAM_TYPE_OPTIONS.map((o) => o.value) as [string, ...string[]];
const lossBands = LOSS_BAND_OPTIONS.map((o) => o.value) as [string, ...string[]];
const DAY = 24 * 60 * 60_000;
const GENERIC_ERROR = "Something went wrong on our side. Please try again in a minute.";
const SLOW_DOWN = "Too many attempts. Please wait a few minutes and try again.";

/** Hidden "website" field: people never see it, bots fill it in. Pretend success. */
function isBot(form: FormData) {
  return typeof form.get("website") === "string" && (form.get("website") as string).length > 0;
}

async function attribution() {
  return parseAttribution((await cookies()).get(ATTRIBUTION_COOKIE)?.value);
}

type LeadExtra = {
  scamType?: string;
  lossBand?: string;
  marketingConsent?: boolean;
  /** E.164, already validated. */
  phone?: string;
  whatsappOptIn?: boolean;
  contactOptIn?: boolean;
  /** Optional name from the campaign forms. */
  name?: string;
  /** /check or /study answers, stored encrypted. */
  answers?: CampaignAnswers;
};

/** Name, answers and risk score for the campaign forms. Encrypted like every other free text. */
function campaignFields(extra: LeadExtra) {
  return {
    ...(extra.name ? { nameEnc: encryptText(extra.name, aad.leadName()) } : {}),
    ...(extra.answers ? { answersEnc: encryptText(JSON.stringify(extra.answers), aad.leadAnswers()), riskScore: leadColumns(extra.answers).riskScore } : {}),
  };
}

/** Phone and consents for a lead: the phone is encrypted, consents are time-stamped. */
function contactFields(extra: LeadExtra) {
  const consented = Boolean(extra.marketingConsent || extra.whatsappOptIn || extra.contactOptIn);
  return {
    ...(extra.phone ? { phoneEnc: encryptText(extra.phone, aad.leadPhone()) } : {}),
    ...(extra.whatsappOptIn ? { whatsappOptIn: true } : {}),
    ...(extra.contactOptIn ? { contactOptIn: true } : {}),
    ...(consented ? { consentAt: new Date() } : {}),
  };
}

async function saveLead(source: LeadSource, address: string, extra: LeadExtra): Promise<string> {
  const { emailHash, emailEnc } = protectEmail(address, "lead.email");
  const recent = await prisma.lead.findFirst({
    where: { emailHash, source, createdAt: { gt: new Date(Date.now() - DAY) } },
    select: { id: true },
  });
  if (recent) {
    // Same person, same form, within a day: don't duplicate, but keep a newly given phone or consent.
    const update = { ...contactFields(extra), ...campaignFields(extra) };
    if (Object.keys(update).length) await prisma.lead.update({ where: { id: recent.id }, data: update });
    return recent.id;
  }
  const attr = await attribution();
  const lead = await prisma.lead.create({
    data: {
      source,
      emailHash,
      emailEnc,
      scamType: extra.scamType as never,
      lossBand: extra.lossBand as never,
      marketingConsent: extra.marketingConsent ?? false,
      ...contactFields(extra),
      ...campaignFields(extra),
      landingPage: attr.landing,
      utmSource: attr.utm_source,
      utmMedium: attr.utm_medium,
      utmCampaign: attr.utm_campaign,
      utmContent: attr.utm_content,
      utmTerm: attr.utm_term,
      gclid: attr.gclid,
      fbclid: attr.fbclid,
    },
    select: { id: true },
  });
  return lead.id;
}

const startSchema = z.object({
  source: z.enum(["HERO_FORM", "CAMPAIGN_FORM"]),
  scamType: z.enum(scamTypes),
  lossBand: z.enum(lossBands).optional(),
  email,
});

/** Optional mobile number: undefined when empty, the E.164 number, or the error to show. */
function optionalPhone(form: FormData): string | undefined | PhoneError {
  const raw = String(form.get("phone") ?? "").trim().slice(0, 40);
  if (!raw) return undefined;
  try {
    return normalizePhone(raw, String(form.get("phoneCountry") ?? "").slice(0, 2));
  } catch (error) {
    return error instanceof PhoneError ? error : new PhoneError("Check your mobile number.");
  }
}

/**
 * "Keep me protected" on the ad landing pages: email (required), mobile (optional) and an
 * optional WhatsApp alerts opt-in. Sends the free checklist they asked for, and counts as a
 * lead for the ad platforms. We contact them only for what they ticked.
 */
export async function protectSignup(_prev: FormState, form: FormData): Promise<FormState> {
  const success: FormState = { status: "success", message: "Done. Your free checklist is on its way: check your inbox (and spam, just in case)." };
  if (isBot(form)) return success;
  if (!leadLimiter.check(`lead:${await clientIp()}`).allowed) return { status: "error", message: SLOW_DOWN };
  if (!(await passesBotCheck(form, "lead"))) return { status: "error", message: BOT_CHECK_FAILED };
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: "Enter a valid email address", field: "email" };
  const phone = optionalPhone(form);
  if (phone instanceof PhoneError) return { status: "error", message: phone.message, field: "phone" };
  const whatsappOptIn = Boolean(phone) && form.get("whatsappOptIn") === "on";
  try {
    const leadId = await saveLead("LP_PROTECT", parsed.data, { phone, whatsappOptIn });
    await sendEmail({ to: parsed.data, ...templates.protectChecklist(whatsappOptIn) });
    const eventId = `protect-${leadId}`;
    const attr = await attribution();
    await sendLeadConversion({ eventId, email: parsed.data, phone, fbclid: attr.fbclid, landing: attr.landing, content: "protect" });
    return { ...success, eventId };
  } catch (error) {
    console.error("protectSignup failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/** Hero and campaign forms: the first step of a report. */
const nameSchema = z.string().trim().max(100).optional();

export async function startReport(_prev: FormState, form: FormData): Promise<FormState> {
  const success: FormState = {
    status: "success",
    message: "Check your inbox: we've sent you a secure link to finish your report. It takes about 5 minutes.",
  };
  if (isBot(form)) return success;
  if (!leadLimiter.check(`lead:${await clientIp()}`).allowed) return { status: "error", message: SLOW_DOWN };
  if (!(await passesBotCheck(form, "lead"))) return { status: "error", message: BOT_CHECK_FAILED };

  const parsed = startSchema.safeParse({
    source: form.get("source"),
    scamType: form.get("scamType"),
    lossBand: form.get("lossBand") || undefined,
    email: form.get("email"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { status: "error", message: issue?.message ?? "Please check the form", field: issue?.path[0]?.toString() };
  }
  if (form.get("consent") !== "on") {
    return { status: "error", message: "Please tick the box to agree to the Privacy Policy.", field: "consent" };
  }
  const phone = optionalPhone(form);
  if (phone instanceof PhoneError) return { status: "error", message: phone.message, field: "phone" };
  // The homepage form asks for a mobile number so the research team can follow up.
  if (parsed.data.source === "HERO_FORM" && !phone) {
    return { status: "error", message: "Enter your mobile number so our team can follow up.", field: "phone" };
  }
  const name = nameSchema.safeParse(form.get("name") ?? undefined);
  try {
    const leadId = await saveLead(parsed.data.source, parsed.data.email, {
      scamType: parsed.data.scamType,
      lossBand: parsed.data.lossBand,
      phone,
      name: name.success && name.data ? name.data : undefined,
      contactOptIn: parsed.data.source === "HERO_FORM" || form.get("contactOptIn") === "on",
    });
    await sendContinueReportLink(parsed.data.email, leadId);
    // Same id for the browser pixel and the server-side event, so the lead is counted once.
    const eventId = `lead-${leadId}`;
    const attr = await attribution();
    await sendLeadConversion({ eventId, email: parsed.data.email, phone, fbclid: attr.fbclid, landing: attr.landing, content: "report" });
    return { ...success, eventId };
  } catch (error) {
    console.error("startReport failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ─── Campaign pages: /check and /study ──────────────────────────
//
// Lead first: the lead is saved as soon as someone gives their email and mobile (screen 2),
// so it isn't lost if they leave. The optional last screen adds details to the same lead,
// found through an httpOnly cookie that only this browser holds.

const CAMPAIGN_COOKIE = "kt_campaign_lead";
const CAMPAIGN_COOKIE_AGE = 2 * 60 * 60; // seconds: long enough to finish the optional screen
const detailsLimiter = new RateLimiter(20, 10 * 60_000);

/** Email, mobile (required on the campaign pages), name and consent: shared by /check and /study. */
async function campaignContact(form: FormData): Promise<{ email: string; phone: string; name?: string } | FormState> {
  const parsedEmail = email.safeParse(form.get("email"));
  if (!parsedEmail.success) return { status: "error", message: "Enter a valid email address", field: "email" };
  const phone = optionalPhone(form);
  if (phone instanceof PhoneError) return { status: "error", message: phone.message, field: "phone" };
  if (!phone) return { status: "error", message: "Enter your mobile number so our team can follow up.", field: "phone" };
  if (form.get("consent") !== "on") return { status: "error", message: "Please tick the box to agree to the Privacy Policy.", field: "consent" };
  const name = nameSchema.safeParse(form.get("name") ?? undefined);
  return { email: parsedEmail.data, phone, name: name.success && name.data ? name.data : undefined };
}

async function campaignGuard(form: FormData): Promise<FormState | null> {
  if (!leadLimiter.check(`lead:${await clientIp()}`).allowed) return { status: "error", message: SLOW_DOWN };
  if (!(await passesBotCheck(form, "lead"))) return { status: "error", message: BOT_CHECK_FAILED };
  return null;
}

async function rememberCampaignLead(leadId: string) {
  (await cookies()).set(CAMPAIGN_COOKIE, leadId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CAMPAIGN_COOKIE_AGE,
  });
}

/** /check, screen 2: the six answers plus contact details. Saves the lead and emails the written result. */
export async function submitRecoveryCheck(_prev: FormState, form: FormData): Promise<FormState> {
  const success: FormState = { status: "success", message: "Your written summary is on its way to your inbox." };
  if (isBot(form)) return success;
  const blocked = await campaignGuard(form);
  if (blocked) return blocked;
  let answers;
  try {
    answers = parseCheck((k) => form.get(k));
  } catch (error) {
    if (error instanceof AnswerError) return { status: "error", message: error.message, field: error.field };
    throw error;
  }
  const contact = await campaignContact(form);
  if ("status" in contact) return contact;
  try {
    const cols = leadColumns(answers);
    const leadId = await saveLead("RECOVERY_CHECK", contact.email, {
      scamType: cols.scamType,
      phone: contact.phone,
      name: contact.name,
      contactOptIn: true,
      answers,
    });
    await rememberCampaignLead(leadId);
    const risk = riskOf(answers.score);
    const flags = CHECK_QUESTIONS.filter((q) => answers.answers[q.id] === "yes").map((q) => q.short);
    await sendEmail({
      to: contact.email,
      ...templates.recoveryCheckSummary({ score: answers.score, level: risk.label, advice: risk.text, flags, company: answers.company, link: await continueReportUrl(contact.email, leadId) }),
    });
    const eventId = `check-${leadId}`;
    const attr = await attribution();
    await sendLeadConversion({ eventId, email: contact.email, phone: contact.phone, fbclid: attr.fbclid, landing: attr.landing, content: "recovery_check" });
    return { ...success, eventId };
  } catch (error) {
    console.error("submitRecoveryCheck failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/** /study, screen 2: three quick answers plus contact details. Saves the lead and emails the thank-you. */
export async function submitScamStudy(_prev: FormState, form: FormData): Promise<FormState> {
  const success: FormState = { status: "success", message: "Thank you. Your answers are part of the study." };
  if (isBot(form)) return success;
  const blocked = await campaignGuard(form);
  if (blocked) return blocked;
  let answers;
  try {
    answers = parseStudy((k) => form.get(k));
  } catch (error) {
    if (error instanceof AnswerError) return { status: "error", message: error.message, field: error.field };
    throw error;
  }
  const contact = await campaignContact(form);
  if ("status" in contact) return contact;
  try {
    const cols = leadColumns(answers);
    const leadId = await saveLead("SCAM_STUDY", contact.email, {
      scamType: cols.scamType,
      lossBand: cols.lossBand ?? undefined,
      phone: contact.phone,
      name: contact.name,
      contactOptIn: true,
      marketingConsent: form.get("findings") === "on",
      answers,
    });
    await rememberCampaignLead(leadId);
    await sendEmail({ to: contact.email, ...templates.studyThanks(await continueReportUrl(contact.email, leadId)) });
    const eventId = `study-${leadId}`;
    const attr = await attribution();
    await sendLeadConversion({ eventId, email: contact.email, phone: contact.phone, fbclid: attr.fbclid, landing: attr.landing, content: "scam_study" });
    return { ...success, eventId };
  } catch (error) {
    console.error("submitScamStudy failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/**
 * Optional last screen on /check and /study: adds amounts, story and so on to the lead this
 * browser just created. Only works with the httpOnly cookie set at screen 2, for 2 hours.
 */
export async function addCampaignDetails(_prev: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { status: "success", message: "Thank you." };
  if (!detailsLimiter.check(`details:${await clientIp()}`).allowed) return { status: "error", message: SLOW_DOWN };
  const leadId = (await cookies()).get(CAMPAIGN_COOKIE)?.value ?? "";
  if (!/^c[a-z0-9]{20,32}$/.test(leadId)) return { status: "error", message: "This page has expired. Your contact details are already saved, so you can close it." };
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, source: { in: ["RECOVERY_CHECK", "SCAM_STUDY"] }, createdAt: { gt: new Date(Date.now() - CAMPAIGN_COOKIE_AGE * 1000) } },
    select: { id: true, answersEnc: true, lossBand: true },
  });
  const current = lead?.answersEnc ? readAnswers(decryptText(lead.answersEnc, aad.leadAnswers())) : null;
  if (!lead || !current) return { status: "error", message: "This page has expired. Your contact details are already saved, so you can close it." };
  let answers: CampaignAnswers;
  try {
    answers = current.kind === "check" ? withCheckDetails(current, (k) => form.get(k)) : withStudyDetails(current, (k) => form.get(k));
  } catch (error) {
    if (error instanceof AnswerError) return { status: "error", message: error.message, field: error.field };
    throw error;
  }
  try {
    const band = leadColumns(answers).lossBand;
    await prisma.lead.update({
      where: { id: lead.id },
      data: { answersEnc: encryptText(JSON.stringify(answers), aad.leadAnswers()), ...(band ? { lossBand: band as never } : {}) },
    });
    return { status: "success", message: "Thank you. We've added this to your answers." };
  } catch (error) {
    console.error("addCampaignDetails failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/** Public checker: counts confirmed reports for a wallet, site or handle. */
export async function checkIndicator(_prev: CheckState, form: FormData): Promise<CheckState> {
  if (!checkLimiter.check(`check:${await clientIp()}`).allowed) return { status: "error", message: SLOW_DOWN };
  const raw = form.get("q");
  const indicator = typeof raw === "string" ? normalizeIndicator(raw) : null;
  if (!indicator) return { status: "error", message: "Paste a wallet address, website or @handle to check." };
  try {
    const [result, lists, updated] = await Promise.all([
      prisma.reportIndicator.aggregate({
        where: { kind: indicator.kind, normalizedValue: indicator.normalizedValue, confirmedAt: { not: null } },
        _count: { _all: true },
        _min: { createdAt: true },
      }),
      checkThreatLists(indicator, raw as string),
      listsUpdatedAt(),
    ]);
    return {
      status: "result",
      kind: indicator.kind,
      value: indicator.normalizedValue,
      count: result._count._all,
      since: result._min.createdAt?.toISOString() ?? null,
      lists,
      listsUpdated: updated?.toISOString() ?? null,
    };
  } catch (error) {
    console.error("checkIndicator failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

const watchSchema = z.object({
  email,
  kind: z.enum(["WALLET", "TX_HASH", "DOMAIN", "TELEGRAM", "PHONE", "EMAIL", "OTHER"]),
  value: z.string().min(1).max(512),
});

/** "Email me if it's reported again" under a checker result. */
export async function watchIndicator(_prev: FormState, form: FormData): Promise<FormState> {
  const success: FormState = { status: "success", message: "Done. We'll email you if it's reported again." };
  if (isBot(form)) return success;
  if (!leadLimiter.check(`lead:${await clientIp()}`).allowed) return { status: "error", message: SLOW_DOWN };
  if (!(await passesBotCheck(form, "watch"))) return { status: "error", message: BOT_CHECK_FAILED };
  const parsed = watchSchema.safeParse({ email: form.get("email"), kind: form.get("kind"), value: form.get("value") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Please check the form" };
  // Re-normalise server-side; never trust the hidden fields as sent.
  const indicator = normalizeIndicator(parsed.data.value);
  if (!indicator) return { status: "error", message: "That address could not be read." };
  try {
    const { emailHash, emailEnc } = protectEmail(parsed.data.email, "watch.email");
    const existing = await prisma.indicatorWatch.findFirst({
      where: { emailHash, kind: indicator.kind, normalizedValue: indicator.normalizedValue, unsubscribedAt: null },
      select: { id: true },
    });
    if (!existing) {
      await prisma.indicatorWatch.create({
        data: { emailHash, emailEnc, kind: indicator.kind, normalizedValue: indicator.normalizedValue },
      });
    }
    await saveLead("CHECKER_WATCH", parsed.data.email, {});
    return success;
  } catch (error) {
    console.error("watchIndicator failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/** Weekly scam alert sign-up. */
export async function subscribeNewsletter(_prev: FormState, form: FormData): Promise<FormState> {
  const success: FormState = { status: "success", message: "You're on the list. The next scam alert arrives this week." };
  if (isBot(form)) return success;
  if (!leadLimiter.check(`lead:${await clientIp()}`).allowed) return { status: "error", message: SLOW_DOWN };
  if (!(await passesBotCheck(form, "newsletter"))) return { status: "error", message: BOT_CHECK_FAILED };
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: "Enter a valid email address" };
  try {
    const leadId = await saveLead("NEWSLETTER", parsed.data, { marketingConsent: true });
    // Counted as a lead in Meta/Google too (only where ad tracking is allowed), labelled "newsletter".
    const eventId = `newsletter-${leadId}`;
    const attr = await attribution();
    await sendLeadConversion({ eventId, email: parsed.data, fbclid: attr.fbclid, landing: attr.landing, content: "newsletter" });
    return { ...success, eventId };
  } catch (error) {
    console.error("subscribeNewsletter failed", error instanceof Error ? error.message : error);
    return { status: "error", message: GENERIC_ERROR };
  }
}
