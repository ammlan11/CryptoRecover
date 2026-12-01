import "server-only";
import { prisma, type IssueStatus, type LeadFollowUp, type LeadSource, type Staff } from "@kurotrace/db";
import { readAnswers } from "@kurotrace/core/campaigns";
import { verifyAuditChain, type AuditRow } from "@kurotrace/core/audit";
import { decryptText } from "@kurotrace/services/crypto";
import { aad, issueText } from "@kurotrace/services/records";
import { can, Forbidden } from "@/lib/permissions";
import { overdueWhere } from "./cases";
import { staffEvent } from "./staff-auth";

type Actor = Pick<Staff, "id" | "role">;
const DAY = 86_400_000;

export async function dashboard(actor: Actor) {
  const since = new Date(Date.now() - 30 * DAY);
  const mine = actor.role === "INVESTIGATOR" ? { assignedStaffId: actor.id } : {};
  const [unassigned, waiting, withInvestigators, overdue, myCases, byType, byLoss, bySource, leads30, converted30, reports30] = await Promise.all([
    prisma.report.count({ where: { status: "RECEIVED", assignedStaffId: null } }),
    prisma.report.count({ where: { status: "INFO_NEEDED" } }),
    prisma.report.count({ where: { status: "WITH_INVESTIGATORS" } }),
    prisma.report.count({ where: overdueWhere() }),
    prisma.report.count({ where: { status: { notIn: ["DRAFT", "CLOSED"] }, assignedStaffId: actor.id } }),
    prisma.report.groupBy({ by: ["scamType"], where: { submittedAt: { gte: since }, ...mine }, _count: { _all: true } }),
    prisma.report.groupBy({ by: ["lossBand"], where: { submittedAt: { gte: since }, ...mine }, _count: { _all: true } }),
    can(actor.role, "viewLeads") ? prisma.lead.groupBy({ by: ["source"], where: { createdAt: { gte: since } }, _count: { _all: true } }) : Promise.resolve([]),
    can(actor.role, "viewLeads") ? prisma.lead.count({ where: { createdAt: { gte: since } } }) : Promise.resolve(0),
    can(actor.role, "viewLeads") ? prisma.lead.count({ where: { createdAt: { gte: since }, convertedReportId: { not: null } } }) : Promise.resolve(0),
    prisma.report.count({ where: { submittedAt: { gte: since }, ...mine } }),
  ]);
  return {
    unassigned,
    waiting,
    withInvestigators,
    overdue,
    myCases,
    reports30,
    byType: byType.map((r) => ({ key: r.scamType, count: r._count._all })).sort((a, b) => b.count - a.count),
    byLoss: byLoss.map((r) => ({ key: r.lossBand ?? "NOT_GIVEN", count: r._count._all })),
    bySource: (bySource as { source: LeadSource; _count: { _all: number } }[]).map((r) => ({ key: r.source, count: r._count._all })),
    leads30,
    converted30,
  };
}

/** Emails sent by the site (type and outcome only), for the dashboard counter. */
export async function emailStats(actor: Actor) {
  if (!can(actor.role, "viewLeads")) return null;
  const now = Date.now();
  const startOfDay = new Date(new Date().setUTCHours(0, 0, 0, 0));
  const week = new Date(now - 7 * DAY);
  const month = new Date(now - 30 * DAY);
  const [today, last7, last30, total, failed7, byKind] = await Promise.all([
    prisma.emailSend.count({ where: { ok: true, createdAt: { gte: startOfDay } } }),
    prisma.emailSend.count({ where: { ok: true, createdAt: { gte: week } } }),
    prisma.emailSend.count({ where: { ok: true, createdAt: { gte: month } } }),
    prisma.emailSend.count({ where: { ok: true } }),
    prisma.emailSend.count({ where: { ok: false, createdAt: { gte: week } } }),
    prisma.emailSend.groupBy({ by: ["kind"], where: { ok: true, createdAt: { gte: month } }, _count: { _all: true } }),
  ]);
  return {
    today,
    last7,
    last30,
    total,
    failed7,
    byKind: byKind.map((r) => ({ key: r.kind, count: r._count._all })).sort((a, b) => b.count - a.count),
  };
}

export async function listLeads(actor: Actor, filter: { source?: LeadSource; campaign?: string; followUp?: LeadFollowUp }) {
  if (!can(actor.role, "viewLeads")) throw new Forbidden();
  const leads = await prisma.lead.findMany({
    where: {
      ...(filter.source ? { source: filter.source } : {}),
      ...(filter.campaign ? { utmCampaign: filter.campaign } : {}),
      ...(filter.followUp ? { followUp: filter.followUp } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      source: true,
      scamType: true,
      lossBand: true,
      utmSource: true,
      utmMedium: true,
      utmCampaign: true,
      gclid: true,
      fbclid: true,
      landingPage: true,
      marketingConsent: true,
      riskScore: true,
      followUp: true,
      phoneEnc: true,
      createdAt: true,
      convertedReport: { select: { publicRef: true, status: true } },
    },
  });
  // Only whether a phone was given leaves this function, never the ciphertext.
  return leads.map(({ phoneEnc, ...l }) => ({ ...l, hasPhone: Boolean(phoneEnc) }));
}

/** Lead counts per source (all time), for the filter chips. */
export async function leadSourceCounts(actor: Actor) {
  if (!can(actor.role, "viewLeads")) throw new Forbidden();
  const rows = await prisma.lead.groupBy({ by: ["source"], _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.source, r._count._all])) as Partial<Record<LeadSource, number>>;
}

/** Per campaign page over the last 30 days: leads, how many left a phone, how many became reports. */
export async function campaignStats(actor: Actor) {
  if (!can(actor.role, "viewLeads")) return null;
  const since = new Date(Date.now() - 30 * DAY);
  const where = { createdAt: { gte: since } };
  const [all, withPhone, converted, highRisk] = await Promise.all([
    prisma.lead.groupBy({ by: ["source"], where, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["source"], where: { ...where, phoneEnc: { not: null } }, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["source"], where: { ...where, convertedReportId: { not: null } }, _count: { _all: true } }),
    prisma.lead.count({ where: { ...where, source: "RECOVERY_CHECK", riskScore: { gte: 4 } } }),
  ]);
  const count = (rows: { source: LeadSource; _count: { _all: number } }[], source: LeadSource) => rows.find((r) => r.source === source)?._count._all ?? 0;
  const sources = [...new Set(all.map((r) => r.source as LeadSource))];
  return {
    highRisk,
    rows: sources
      .map((source) => ({ source, leads: count(all, source), withPhone: count(withPhone, source), converted: count(converted, source) }))
      .sort((a, b) => b.leads - a.leads),
  };
}

export class LeadNotFound extends Error {}

/** One lead with its answers decrypted. Opening it is recorded in the audit log. */
export async function leadDetail(actor: Actor, ip: string, id: string) {
  if (!can(actor.role, "viewLeads")) throw new Forbidden();
  const lead = await prisma.lead.findUnique({ where: { id }, include: { convertedReport: { select: { publicRef: true, status: true } } } });
  if (!lead) return null;
  await staffEvent(actor.id, ip, "lead.viewed", "lead", lead.id);
  // Email and phone stay encrypted here: they're shown only through revealLeadContact (logged).
  return {
    id: lead.id,
    source: lead.source,
    createdAt: lead.createdAt,
    scamType: lead.scamType,
    lossBand: lead.lossBand,
    landingPage: lead.landingPage,
    utmSource: lead.utmSource,
    utmMedium: lead.utmMedium,
    utmCampaign: lead.utmCampaign,
    fbclid: lead.fbclid,
    gclid: lead.gclid,
    marketingConsent: lead.marketingConsent,
    whatsappOptIn: lead.whatsappOptIn,
    contactOptIn: lead.contactOptIn,
    consentAt: lead.consentAt,
    riskScore: lead.riskScore,
    followUp: lead.followUp,
    contactedAt: lead.contactedAt,
    convertedReport: lead.convertedReport,
    hasPhone: Boolean(lead.phoneEnc),
    name: lead.nameEnc ? decryptText(lead.nameEnc, aad.leadName()) : null,
    answers: lead.answersEnc ? readAnswers(decryptText(lead.answersEnc, aad.leadAnswers())) : null,
  };
}

/** Shows a lead's email and phone to in-house staff, and records who looked. */
export async function revealLeadContact(actor: Actor, ip: string, id: string) {
  if (!can(actor.role, "viewReporterEmail")) throw new Forbidden();
  const lead = await prisma.lead.findUnique({ where: { id }, select: { id: true, emailEnc: true, phoneEnc: true } });
  if (!lead) throw new LeadNotFound("Lead not found.");
  await staffEvent(actor.id, ip, "lead.contact_viewed", "lead", lead.id);
  const email = decryptText(lead.emailEnc, aad.leadEmail());
  return lead.phoneEnc ? `${email} · ${decryptText(lead.phoneEnc, aad.leadPhone())}` : email;
}

export async function setLeadFollowUp(actor: Actor, ip: string, id: string, followUp: LeadFollowUp) {
  if (!can(actor.role, "viewLeads")) throw new Forbidden();
  const { count } = await prisma.lead.updateMany({
    where: { id },
    data: { followUp, ...(followUp === "CONTACTED" ? { contactedAt: new Date() } : {}) },
  });
  if (count !== 1) throw new LeadNotFound("Lead not found.");
  await staffEvent(actor.id, ip, "lead.follow_up_changed", "lead", id, { followUp });
}

const csvCell = (v: unknown) => {
  const s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  // Neutralise spreadsheet formulas (CSV injection) and quote everything.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Owner-only CSV including decrypted emails. Caller must enforce a recent re-authentication. */
export async function exportLeadsCsv(actor: Actor, ip: string) {
  if (!can(actor.role, "exportLeads")) throw new Forbidden();
  const leads = await prisma.lead.findMany({ orderBy: { createdAt: "desc" }, include: { convertedReport: { select: { publicRef: true } } } });
  // New columns go at the end so existing spreadsheets and imports keep working.
  const header = ["created_at", "email", "phone", "whatsapp_opt_in", "contact_opt_in", "consent_at", "source", "scam_type", "loss_band", "marketing_consent", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "landing_page", "converted_report", "name", "risk_score", "follow_up"];
  const lines = leads.map((l) =>
    [l.createdAt, decryptText(l.emailEnc, aad.leadEmail()), l.phoneEnc ? decryptText(l.phoneEnc, aad.leadPhone()) : "", l.whatsappOptIn, l.contactOptIn, l.consentAt, l.source, l.scamType, l.lossBand, l.marketingConsent, l.utmSource, l.utmMedium, l.utmCampaign, l.utmContent, l.utmTerm, l.gclid, l.fbclid, l.landingPage, l.convertedReport?.publicRef, l.nameEnc ? decryptText(l.nameEnc, aad.leadName()) : "", l.riskScore, l.followUp]
      .map(csvCell)
      .join(","),
  );
  await staffEvent(actor.id, ip, "leads.exported", "lead", null, { rows: leads.length });
  return [header.join(","), ...lines].join("\r\n");
}

export async function listIssues(actor: Actor, status?: IssueStatus) {
  if (!can(actor.role, "handleIssues")) throw new Forbidden();
  const issues = await prisma.issue.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: 100 });
  return issues.map((i) => ({ ...i, body: issueText(i) }));
}

export async function setIssueStatus(actor: Actor, ip: string, issueId: string, status: IssueStatus) {
  if (!can(actor.role, "handleIssues")) throw new Forbidden();
  await prisma.issue.update({ where: { id: issueId }, data: { status } });
  await staffEvent(actor.id, ip, "issue.status_changed", "issue", issueId, { status });
}

export async function auditTrail(actor: Actor, filter: { actor?: string; entity?: string }) {
  if (!can(actor.role, "viewAudit")) throw new Forbidden();
  return prisma.auditLog.findMany({
    where: { ...(filter.actor ? { actorId: filter.actor } : {}), ...(filter.entity ? { entity: filter.entity } : {}) },
    orderBy: { id: "desc" },
    take: 200,
  });
}

/** Recomputes every hash in the log. Returns the id of the first broken row, if any. */
export async function verifyAuditLog(actor: Actor, ip: string) {
  if (!can(actor.role, "viewAudit")) throw new Forbidden();
  const rows = await prisma.auditLog.findMany({ orderBy: { id: "asc" } });
  const chain: AuditRow[] = rows.map((r) => ({
    actorType: r.actorType as AuditRow["actorType"],
    actorId: r.actorId,
    action: r.action,
    entity: r.entity,
    entityId: r.entityId,
    ip: r.ip,
    at: r.at.toISOString(),
    ...(r.detail === null ? {} : { detail: r.detail as Record<string, unknown> }),
    prevHash: r.prevHash,
    hash: r.hash,
  }));
  const broken = verifyAuditChain(chain);
  await staffEvent(actor.id, ip, "audit.verified", "audit", null, { rows: rows.length, intact: broken === -1 });
  return { rows: rows.length, brokenAtId: broken === -1 ? null : rows[broken]!.id.toString() };
}
