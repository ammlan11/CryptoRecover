import Link from "next/link";
import { notFound } from "next/navigation";
import { describeAnswers, riskOf } from "@kurotrace/core/campaigns";
import { Form } from "@/components/Form";
import { can } from "@/lib/permissions";
import { fmt, FOLLOW_UP, LOSS, riskLabel, SCAM, SOURCE } from "@/lib/labels";
import { requireStaff } from "@/lib/session";
import { leadDetail } from "@/server/insights";
import { leadFollowUpAction, revealLeadContactAction } from "../../../actions";

export const metadata = { title: "Lead" };

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { staff, ip } = await requireStaff("viewLeads");
  const { id } = await params;
  if (!/^c[a-z0-9]{20,32}$/.test(id)) notFound();
  const lead = await leadDetail(staff, ip, id);
  if (!lead) notFound();
  const risk = riskLabel(lead.riskScore);
  const rows = lead.answers ? describeAnswers(lead.answers) : [];
  const status = lead.convertedReport ? FOLLOW_UP.CONVERTED! : FOLLOW_UP[lead.followUp]!;
  const hidden = <input type="hidden" name="leadId" value={lead.id} />;

  return (
    <>
      <Link href="/leads" className="hint">← Leads inbox</Link>
      <div className="row" style={{ marginTop: 8 }}>
        <div>
          <div className="hint">{SOURCE[lead.source]}</div>
          <h1 className="title" style={{ marginTop: 4 }}>{lead.name ?? "Lead"}{risk && <> <span className={`pill pill-${risk.tone}`} style={{ verticalAlign: "middle" }}>{risk.text}</span></>}</h1>
          <p className="hint" style={{ margin: "6px 0 0" }}>
            {fmt(lead.createdAt)}
            {lead.scamType ? ` · ${SCAM[lead.scamType]}` : ""}
            {lead.lossBand ? ` · ${LOSS[lead.lossBand]}` : ""}
            {lead.utmCampaign ? ` · utm_campaign: ${lead.utmCampaign}` : ""}
          </p>
        </div>
        <span className={`pill pill-${status.tone}`}>{status.label}</span>
      </div>

      <div className="case">
        <div className="case-main">
          {lead.answers?.kind === "check" && (
            <section className="card">
              <h2 className="sub">Recovery Offer Check</h2>
              <p className="hint" style={{ marginTop: 0 }}>Result shown to them: <strong>{riskOf(lead.answers.score).label}</strong></p>
              <dl className="answers">
                {rows.map((r) => (
                  <div key={r.label} className={r.flag ? "flag" : undefined}><dt>{r.label}</dt><dd>{r.value}</dd></div>
                ))}
              </dl>
            </section>
          )}
          {lead.answers?.kind === "study" && (
            <section className="card">
              <h2 className="sub">Crypto Scam Study answers</h2>
              <dl className="answers">
                {rows.map((r) => (
                  <div key={r.label} className={r.label === "Their story" ? "long" : undefined}><dt>{r.label}</dt><dd>{r.value}</dd></div>
                ))}
              </dl>
            </section>
          )}
          {!lead.answers && (
            <section className="card">
              <h2 className="sub">Answers</h2>
              <p className="hint" style={{ margin: 0 }}>This lead came from a form without a questionnaire ({SOURCE[lead.source]}).</p>
            </section>
          )}
          <section className="card">
            <h2 className="sub">Where they came from</h2>
            <dl className="answers">
              <div><dt>Landing page</dt><dd className="code">{lead.landingPage ?? "—"}</dd></div>
              <div><dt>Campaign</dt><dd>{[lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(" / ") || "—"}</dd></div>
              <div><dt>Click ID</dt><dd className="code">{lead.fbclid ? `fbclid ${lead.fbclid.slice(0, 12)}…` : lead.gclid ? `gclid ${lead.gclid.slice(0, 12)}…` : "—"}</dd></div>
            </dl>
          </section>
        </div>

        <aside className="case-side">
          <section className="card">
            <h2 className="sub">Contact</h2>
            <p className="hint" style={{ marginTop: 0 }}>
              Phone {lead.hasPhone ? "given" : "not given"} · may contact: {lead.contactOptIn ? "yes" : "no"}
              {lead.whatsappOptIn ? " · WhatsApp alerts" : ""} · findings / marketing email: {lead.marketingConsent ? "yes" : "no"}
            </p>
            {can(staff.role, "viewReporterEmail") && (
              <Form action={revealLeadContactAction}>{hidden}<button type="submit" className="btn btn-line btn-small">Show email and phone (logged)</button></Form>
            )}
          </section>
          <section className="card">
            <h2 className="sub">Follow-up</h2>
            {lead.contactedAt && <p className="hint" style={{ marginTop: 0 }}>Last marked contacted {fmt(lead.contactedAt)}</p>}
            <form action={leadFollowUpAction} className="stack">
              {hidden}
              <label className="label" htmlFor="followUp">Status</label>
              <select id="followUp" name="followUp" className="field" defaultValue={lead.followUp}>
                {Object.entries(FOLLOW_UP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              <button type="submit" className="btn btn-primary btn-small">Save</button>
            </form>
          </section>
          {lead.convertedReport && lead.convertedReport.status !== "DRAFT" && (
            <section className="card">
              <h2 className="sub">Report</h2>
              <Link className="code" href={`/reports/${lead.convertedReport.publicRef}`}>{lead.convertedReport.publicRef} →</Link>
            </section>
          )}
          <p className="hint">Opening this lead was written to the audit log. We never ask anyone for money, fees or seed phrases.</p>
        </aside>
      </div>
    </>
  );
}
