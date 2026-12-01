import Link from "next/link";
import type { LeadFollowUp, LeadSource } from "@kurotrace/db";
import { can } from "@/lib/permissions";
import { fmt, FOLLOW_UP, LOSS, riskLabel, SCAM, SOURCE, SOURCE_SHORT } from "@/lib/labels";
import { requireStaff } from "@/lib/session";
import { leadSourceCounts, listLeads } from "@/server/insights";

export const metadata = { title: "Leads" };

/** Chip order: the two campaign pages first, then the older sources. */
const CHIPS = ["RECOVERY_CHECK", "SCAM_STUDY", "HERO_FORM", "CAMPAIGN_FORM", "LP_PROTECT", "NEWSLETTER", "CHECKER_WATCH"] as const;

export default async function Leads({ searchParams }: { searchParams: Promise<{ source?: string; campaign?: string; followUp?: string }> }) {
  const { staff } = await requireStaff("viewLeads");
  const sp = await searchParams;
  const source = (sp.source && sp.source in SOURCE ? sp.source : undefined) as LeadSource | undefined;
  const followUp = (sp.followUp && sp.followUp in FOLLOW_UP ? sp.followUp : undefined) as LeadFollowUp | undefined;
  const campaign = sp.campaign?.slice(0, 150) || undefined;
  const [leads, counts] = await Promise.all([listLeads(staff, { source, campaign, followUp }), leadSourceCounts(staff)]);
  const total = Object.values(counts).reduce<number>((a, b) => a + (b ?? 0), 0);
  const href = (next: { source?: string; followUp?: string }) => {
    const q = new URLSearchParams();
    const s = "source" in next ? next.source : source;
    const f = "followUp" in next ? next.followUp : followUp;
    if (s) q.set("source", s);
    if (f) q.set("followUp", f);
    if (campaign) q.set("campaign", campaign);
    const qs = q.toString();
    return qs ? `/leads?${qs}` : "/leads";
  };

  return (
    <>
      <div className="row">
        <div>
          <h1 className="title">Leads inbox</h1>
          <p className="hint" style={{ margin: "6px 0 0" }}>Everyone who left details on the site or a campaign page. Open a lead to see their answers; contact details stay encrypted until you reveal them (logged).</p>
        </div>
        {can(staff.role, "exportLeads") && <a className="btn btn-line" href="/leads/export">Export CSV (confirms it&rsquo;s you)</a>}
      </div>

      <nav className="chips" aria-label="Filter by source">
        <Link className={`chip${!source ? " on" : ""}`} href={href({ source: undefined })} aria-current={!source ? "page" : undefined}>All <span>{total}</span></Link>
        {CHIPS.filter((k) => counts[k] || k === "RECOVERY_CHECK" || k === "SCAM_STUDY").map((k) => (
          <Link key={k} className={`chip${source === k ? " on" : ""}`} href={href({ source: k })} aria-current={source === k ? "page" : undefined}>
            {SOURCE_SHORT[k]} <span>{counts[k] ?? 0}</span>
          </Link>
        ))}
      </nav>
      <nav className="chips" aria-label="Filter by follow-up" style={{ marginTop: 8 }}>
        <Link className={`chip chip-small${!followUp ? " on" : ""}`} href={href({ followUp: undefined })}>Any status</Link>
        {Object.entries(FOLLOW_UP).map(([k, v]) => (
          <Link key={k} className={`chip chip-small${followUp === k ? " on" : ""}`} href={href({ followUp: k })}>{v.label}</Link>
        ))}
      </nav>

      <form className="card inline" style={{ marginTop: 12 }} method="get">
        {source && <input type="hidden" name="source" value={source} />}
        {followUp && <input type="hidden" name="followUp" value={followUp} />}
        <div><label className="label" htmlFor="campaign">Campaign (utm_campaign)</label><input id="campaign" name="campaign" className="field" defaultValue={campaign} /></div>
        <button type="submit" className="btn btn-line" style={{ flex: "0 0 auto" }}>Filter</button>
      </form>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="table-wrap" style={{ marginTop: 0 }}>
          <table>
            <thead><tr><th>When</th><th>Source</th><th>Signal</th><th>Loss</th><th>Phone</th><th>Campaign</th><th>Follow-up</th><th>Report</th></tr></thead>
            <tbody>
              {leads.length === 0 && <tr><td colSpan={8} className="hint">No leads match.</td></tr>}
              {leads.map((l) => {
                const risk = riskLabel(l.riskScore);
                const status = l.convertedReport ? FOLLOW_UP.CONVERTED! : FOLLOW_UP[l.followUp]!;
                return (
                  <tr key={l.id}>
                    <td><Link href={`/leads/${l.id}`}>{fmt(l.createdAt)}</Link></td>
                    <td>{SOURCE_SHORT[l.source] ?? SOURCE[l.source]}</td>
                    <td>{risk ? <span className={`pill pill-${risk.tone}`}>{risk.text}</span> : l.scamType ? SCAM[l.scamType] : "—"}</td>
                    <td>{l.lossBand ? LOSS[l.lossBand] : "—"}</td>
                    <td>{l.hasPhone ? "Yes" : "—"}</td>
                    <td>{[l.utmSource, l.utmMedium, l.utmCampaign].filter(Boolean).join(" / ") || "—"}</td>
                    <td><span className={`pill pill-${status.tone}`}>{status.label}</span></td>
                    <td>
                      {!l.convertedReport ? (
                        <Link href={`/leads/${l.id}`}>Open lead →</Link>
                      ) : l.convertedReport.status === "DRAFT" ? (
                        // Drafts aren't in the queue until the person submits them, so there's no page to open yet.
                        <span className="hint" title="The report is started but not submitted yet">Started, not submitted</span>
                      ) : (
                        <Link className="code" href={`/reports/${l.convertedReport.publicRef}`}>{l.convertedReport.publicRef}</Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
