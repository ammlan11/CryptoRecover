/**
 * The two campaign questionnaires: the Recovery Offer Check (/check) and the Crypto Scam
 * Study (/study). One definition shared by the public pages, the server actions, the admin
 * terminal and the user terminal, so a question is worded the same everywhere.
 *
 * Pure functions only: no I/O, no secrets. Answers are validated here, then the server
 * stores them encrypted (Lead.answersEnc).
 */

// ─── Recovery Offer Check ───────────────────────────────────────

export const CHECK_QUESTIONS = [
  { id: "contactedFirst", question: "Did they contact you first?", hint: "A message, call or comment you didn't ask for, often soon after a loss.", short: "Contacted them first" },
  { id: "upfrontFee", question: "Are they asking for a fee before you get anything back?", hint: "Called a tax, release fee, gas fee, deposit or legal cost.", short: "Upfront fee" },
  { id: "guaranteed", question: "Do they guarantee results or a percentage back?", hint: "For example “we recover 90% within 72 hours”.", short: "Guaranteed results" },
  { id: "authority", question: "Do they say they are police, a regulator, a lawyer or an exchange?", hint: "Including badges, case numbers or famous law-firm names.", short: "Claims police, lawyer or exchange" },
  { id: "keysOrAccess", question: "Have they asked for a seed phrase, remote access or an app install?", hint: "Any request to see or control your wallet or phone.", short: "Seed phrase or remote access" },
  { id: "pressure", question: "Are they rushing you or asking you to keep it secret?", hint: "Deadlines, or “don't tell your bank”.", short: "Rushing or secrecy" },
] as const;

export type CheckQuestionId = (typeof CHECK_QUESTIONS)[number]["id"];
export const CHECK_ANSWERS = ["yes", "no", "unsure"] as const;
export type CheckAnswer = (typeof CHECK_ANSWERS)[number];

export const CURRENCIES = ["USD", "USDT", "AED", "GBP", "EUR", "LKR", "BTC", "ETH", "OTHER"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface CheckAnswers {
  kind: "check";
  answers: Record<CheckQuestionId, CheckAnswer>;
  score: number;
  company: string | null;
  lostAmount: number | null;
  feeAmount: number | null;
  currency: Currency | null;
}

export type RiskLevel = "low" | "likely" | "high";

/** 0–1 "yes" answers: low match. 2–3: likely a scam. 4–6: high risk. */
export function riskOf(score: number): { level: RiskLevel; label: string; text: string } {
  if (score >= 4) return { level: "high", label: "High risk: stop", text: "This offer matches the recovery-scam pattern almost exactly. Stop all contact, send no money, and report it." };
  if (score >= 2) return { level: "likely", label: "Likely a scam", text: "Offers with two or more of these signs match the recovery scams reported to us. Do not send any money or share wallet access." };
  return { level: "low", label: "Low match", text: "This offer shows few of the signs we see in recovery scams. Still, never pay upfront or share wallet access, and check the company's registration yourself." };
}

// ─── Crypto Scam Study ──────────────────────────────────────────

export const STUDY_CHANNELS = [
  { value: "SOCIAL_MEDIA", label: "Facebook or Instagram" },
  { value: "MESSAGING", label: "WhatsApp or Telegram" },
  { value: "DATING_APP", label: "Dating app" },
  { value: "PHONE", label: "Phone call or SMS" },
  { value: "EMAIL", label: "Email" },
  { value: "WEBSITE_AD", label: "Online ad" },
  { value: "OTHER", label: "Other" },
] as const;

/** Each scheme maps onto the ScamType enum used everywhere else. */
export const STUDY_SCHEMES = [
  { value: "TRADING_APP", label: "A trading app or website", scamType: "FAKE_TRADING_APP" },
  { value: "BROKER_CHAT", label: "A “broker” or account manager on chat", scamType: "MESSAGING_BROKER" },
  { value: "ONLINE_TIP", label: "An investment tip from someone I met online", scamType: "PIG_BUTCHERING" },
  { value: "RECOVERY", label: "A recovery service after an earlier loss", scamType: "RECOVERY_OFFER" },
  { value: "AIRDROP", label: "An airdrop or wallet-connect link", scamType: "WALLET_DRAINER" },
  { value: "UNSURE", label: "Not sure", scamType: "UNSURE" },
] as const;

/** Each range maps onto the LossBand enum (the two top ranges share OVER_50K). */
export const STUDY_LOSS_RANGES = [
  { value: "UNDER_1K", label: "Under $1,000", lossBand: "UNDER_1K" },
  { value: "1K_10K", label: "$1,000–10,000", lossBand: "FROM_1K_TO_10K" },
  { value: "10K_50K", label: "$10,000–50,000", lossBand: "FROM_10K_TO_50K" },
  { value: "50K_250K", label: "$50,000–250,000", lossBand: "OVER_50K" },
  { value: "OVER_250K", label: "Over $250,000", lossBand: "OVER_50K" },
  { value: "NOT_SAYING", label: "Prefer not to say", lossBand: null },
] as const;

export const STUDY_TIMING = [
  { value: "LAST_30_DAYS", label: "In the last 30 days" },
  { value: "1_6_MONTHS", label: "1–6 months ago" },
  { value: "6_12_MONTHS", label: "6–12 months ago" },
  { value: "OVER_1_YEAR", label: "Over a year ago" },
] as const;

type Values<T extends readonly { value: string }[]> = T[number]["value"];

export interface StudyAnswers {
  kind: "study";
  channel: Values<typeof STUDY_CHANNELS>;
  scheme: Values<typeof STUDY_SCHEMES>;
  lossRange: Values<typeof STUDY_LOSS_RANGES>;
  exactAmount: number | null;
  currency: Currency | null;
  payments: number | null;
  /** Optional details screen: may be missing if they left after giving their contact details. */
  timing: Values<typeof STUDY_TIMING> | null;
  story: string;
  site: string | null;
}

export type CampaignAnswers = CheckAnswers | StudyAnswers;

// ─── Validation ─────────────────────────────────────────────────

export const STORY_MAX = 5000;
const TEXT_MAX = 255;

export class AnswerError extends Error {
  constructor(message: string, readonly field: string) {
    super(message);
  }
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** Single-line text: control characters removed, length capped. */
function line(v: unknown, max = TEXT_MAX): string | null {
  // eslint-disable-next-line no-control-regex
  const s = str(v).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max).trim();
  return s || null;
}
/** Multi-line text: keeps newlines, drops other control characters. */
function block(v: unknown, max: number): string {
  // eslint-disable-next-line no-control-regex
  return str(v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").slice(0, max).trim();
}
/** Optional non-negative amount, max two decimals, below a trillion. */
function amount(v: unknown, field: string): number | null {
  const s = str(v).replace(/[,\s]/g, "");
  if (!s) return null;
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(s)) throw new AnswerError("Enter the amount as a number, for example 2500.", field);
  return Number(s);
}
function count(v: unknown, field: string): number | null {
  const s = str(v);
  if (!s) return null;
  if (!/^\d{1,4}$/.test(s)) throw new AnswerError("Enter the number of payments, for example 3.", field);
  return Number(s);
}
function oneOf<T extends string>(v: unknown, allowed: readonly T[], field: string, message: string): T {
  const s = str(v);
  if (!(allowed as readonly string[]).includes(s)) throw new AnswerError(message, field);
  return s as T;
}
function currency(v: unknown): Currency | null {
  const s = str(v).toUpperCase();
  return (CURRENCIES as readonly string[]).includes(s) ? (s as Currency) : null;
}

type Get = (name: string) => unknown;
const values = <T extends readonly { value: string }[]>(list: T) => list.map((o) => o.value) as Values<T>[];

/**
 * Recovery Offer Check, first screen: the six answers (all on one screen). The optional
 * details (company, amounts) start empty and are added by `withCheckDetails`.
 * `get` reads one field (FormData.get works).
 */
export function parseCheck(get: Get): CheckAnswers {
  const answers = {} as Record<CheckQuestionId, CheckAnswer>;
  for (const q of CHECK_QUESTIONS) {
    answers[q.id] = oneOf(get(`q_${q.id}`), CHECK_ANSWERS, q.id, "Please answer all six questions.");
  }
  const score = Object.values(answers).filter((a) => a === "yes").length;
  return { kind: "check", answers, score, company: line(get("company"), 200), lostAmount: null, feeAmount: null, currency: null };
}

/** Recovery Offer Check, optional last screen: who the company is and the amounts. */
export function withCheckDetails(a: CheckAnswers, get: Get): CheckAnswers {
  return {
    ...a,
    company: line(get("company"), 200) ?? a.company,
    lostAmount: amount(get("lostAmount"), "lostAmount"),
    feeAmount: amount(get("feeAmount"), "feeAmount"),
    currency: currency(get("currency")),
  };
}

/** Crypto Scam Study, first screen: how it reached them, the scheme and the loss range. */
export function parseStudy(get: Get): StudyAnswers {
  return {
    kind: "study",
    channel: oneOf(get("channel"), values(STUDY_CHANNELS), "channel", "Choose how the scam first reached you."),
    scheme: oneOf(get("scheme"), values(STUDY_SCHEMES), "scheme", "Choose what you were asked to use or pay."),
    lossRange: oneOf(get("lossRange"), values(STUDY_LOSS_RANGES), "lossRange", "Choose roughly how much was lost."),
    exactAmount: null,
    currency: null,
    payments: null,
    timing: null,
    story: "",
    site: null,
  };
}

/** Crypto Scam Study, optional last screen: timing, exact amount, story and the site or wallet. */
export function withStudyDetails(a: StudyAnswers, get: Get): StudyAnswers {
  const timing = str(get("timing"));
  return {
    ...a,
    exactAmount: amount(get("exactAmount"), "exactAmount"),
    currency: currency(get("currency")),
    payments: count(get("payments"), "payments"),
    timing: timing ? oneOf(timing, values(STUDY_TIMING), "timing", "Choose when the first payment happened.") : a.timing,
    story: block(get("story"), STORY_MAX) || a.story,
    site: line(get("site")) ?? a.site,
  };
}

// ─── Mapping and display ────────────────────────────────────────

/** Rough loss band from an amount in (roughly) US dollars. */
export function lossBandFor(amountUsdish: number | null): "UNDER_1K" | "FROM_1K_TO_10K" | "FROM_10K_TO_50K" | "OVER_50K" | null {
  if (amountUsdish == null) return null;
  if (amountUsdish < 1_000) return "UNDER_1K";
  if (amountUsdish < 10_000) return "FROM_1K_TO_10K";
  if (amountUsdish < 50_000) return "FROM_10K_TO_50K";
  return "OVER_50K";
}

/** Scam type and loss band to store in the plain Lead columns (used for counts and filters). */
export function leadColumns(a: CampaignAnswers): { scamType: string; lossBand: string | null; riskScore: number | null } {
  if (a.kind === "check") {
    const usdish = a.currency === "USD" || a.currency === "USDT" ? a.lostAmount : null;
    return { scamType: "RECOVERY_OFFER", lossBand: lossBandFor(usdish), riskScore: a.score };
  }
  const scheme = STUDY_SCHEMES.find((s) => s.value === a.scheme)!;
  const range = STUDY_LOSS_RANGES.find((r) => r.value === a.lossRange)!;
  return { scamType: scheme.scamType, lossBand: range.lossBand, riskScore: null };
}

const ANSWER_LABEL: Record<CheckAnswer, string> = { yes: "Yes", no: "No", unsure: "Not sure" };
const labelOf = (list: readonly { value: string; label: string }[], v: string) => list.find((o) => o.value === v)?.label ?? v;
const money = (n: number | null, c: Currency | null) => (n == null ? null : `${n.toLocaleString("en-GB")}${c ? ` ${c === "OTHER" ? "" : c}`.trimEnd() : ""}`);

export interface AnswerRow {
  label: string;
  value: string;
  /** Marks a red-flag "yes" so the UI can highlight it. */
  flag?: boolean;
}

/** The answers as label/value rows, in question order, for the admin and user terminals. */
export function describeAnswers(a: CampaignAnswers): AnswerRow[] {
  if (a.kind === "check") {
    const rows: AnswerRow[] = CHECK_QUESTIONS.map((q) => ({ label: q.short, value: ANSWER_LABEL[a.answers[q.id]], flag: a.answers[q.id] === "yes" }));
    if (a.company) rows.push({ label: "“Recovery” company", value: a.company });
    const lost = money(a.lostAmount, a.currency);
    const fee = money(a.feeAmount, a.currency);
    if (lost) rows.push({ label: "Original amount lost", value: lost });
    if (fee) rows.push({ label: "Fee they asked for", value: fee });
    return rows;
  }
  const rows: AnswerRow[] = [
    { label: "How it reached them", value: labelOf(STUDY_CHANNELS, a.channel) },
    { label: "Scheme", value: labelOf(STUDY_SCHEMES, a.scheme) },
    { label: "Total lost", value: [labelOf(STUDY_LOSS_RANGES, a.lossRange), money(a.exactAmount, a.currency), a.payments ? `${a.payments} payment${a.payments === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ") },
  ];
  if (a.timing) rows.push({ label: "First payment", value: labelOf(STUDY_TIMING, a.timing) });
  if (a.site) rows.push({ label: "Website, app or wallet", value: a.site });
  if (a.story) rows.push({ label: "Their story", value: a.story });
  return rows;
}

/** Parses stored (decrypted) JSON. Returns null for anything unexpected rather than throwing. */
export function readAnswers(json: string | null | undefined): CampaignAnswers | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as { kind?: unknown };
    return v && (v.kind === "check" || v.kind === "study") ? (v as CampaignAnswers) : null;
  } catch {
    return null;
  }
}

/**
 * A starting description for the full report, built from the campaign answers, so the
 * person doesn't have to type the same things twice. They can edit it before sending.
 */
export function narrativeFromAnswers(a: CampaignAnswers): string {
  if (a.kind === "study") {
    const when = a.timing ? ` First payment: ${labelOf(STUDY_TIMING, a.timing).toLowerCase()}.` : "";
    const head = `(From my Crypto Scam Study answers) It first reached me by: ${labelOf(STUDY_CHANNELS, a.channel)}. Scheme: ${labelOf(STUDY_SCHEMES, a.scheme)}.${when}`;
    return [head, a.story].filter(Boolean).join("\n\n");
  }
  const flags = CHECK_QUESTIONS.filter((q) => a.answers[q.id] === "yes").map((q) => q.short.toLowerCase());
  const lost = money(a.lostAmount, a.currency);
  const fee = money(a.feeAmount, a.currency);
  return [
    `(From my Recovery Offer Check) A company${a.company ? ` called "${a.company}"` : ""} offered to recover crypto I had lost${lost ? ` (${lost})` : ""}.`,
    fee ? `They asked me to pay ${fee} first.` : null,
    flags.length ? `What they did: ${flags.join(", ")}.` : null,
  ].filter(Boolean).join(" ");
}
