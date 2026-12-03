import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { AdTags } from "@/components/ads/AdTags";
import { CampaignFooter } from "@/components/campaigns/CampaignFooter";
import { ScamStudy } from "@/components/campaigns/ScamStudy";
import { visitorCountry } from "@/lib/visitor-country";

/**
 * Campaign B — the Crypto Scam Study. A two-step survey (quick answers, then contact) with
 * no site navigation. Not indexed: it's an ad destination.
 */
export const metadata: Metadata = {
  title: "Crypto Scam Study | Kuro Trace",
  description: "Help researchers map how crypto scams reach people. One-minute survey, free and confidential. We never offer recovery.",
  // Meta builds the ad's link preview from these. Keep them neutral (docs/CAMPAIGNS.md).
  openGraph: {
    title: "Crypto Scam Study: help map how scams reach people",
    description: "A one-minute survey for anyone who has seen a crypto scam. Free and confidential. We never offer recovery.",
    url: "/study",
  },
  robots: { index: false, follow: false },
};

export default async function StudyPage() {
  const country = await visitorCountry();
  return (
    <div className="camp-study">
      <AdTags />
      <main className="st-stage">
        <svg className="st-rings" viewBox="0 0 400 400" aria-hidden="true">
          <g fill="none" stroke="#3fd0e6">
            <circle cx="200" cy="200" r="190" strokeDasharray="2 7" /><circle cx="200" cy="200" r="140" strokeDasharray="2 6" />
            <circle cx="200" cy="200" r="90" strokeDasharray="2 5" /><circle cx="200" cy="200" r="45" strokeDasharray="2 4" />
          </g>
          <circle cx="200" cy="200" r="6" fill="#3fd0e6" /><circle cx="290" cy="110" r="5" fill="#ff5a4f" />
        </svg>
        <header className="wrap st-top">
          <Logo tone="white" height={26} />
          <span className="mono st-top-note">CONFIDENTIAL · ABOUT 1 MIN</span>
        </header>
        <div className="st-body">
          <ScamStudy phoneCountry={country || "AE"} />
        </div>
      </main>

      <section className="st-why">
        <div className="wrap st-why-grid">
          <div><span className="mono">WHO READS IT</span><p>Our in-house research team and a private investigation team. Every time a report is opened, it&rsquo;s logged.</p></div>
          <div><span className="mono">WHAT IT&rsquo;S FOR</span><p>Linking wallets, websites and scripts across reports, then publishing warnings.</p></div>
          <div><span className="mono">WHAT IT&rsquo;S NOT</span><p>A recovery service. We never charge and never ask for money or a seed phrase.</p></div>
        </div>
      </section>

      <CampaignFooter />
    </div>
  );
}
