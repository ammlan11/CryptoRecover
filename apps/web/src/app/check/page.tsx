import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { AdTags } from "@/components/ads/AdTags";
import { CampaignFooter } from "@/components/campaigns/CampaignFooter";
import { RecoveryCheck } from "@/components/campaigns/RecoveryCheck";
import { visitorCountry } from "@/lib/visitor-country";

/**
 * Campaign A — the Recovery Offer Check. One goal (finish the check and send the summary),
 * no site navigation. Not indexed: it's an ad destination, the scam guides carry the SEO.
 */
export const metadata: Metadata = {
  title: "Check a recovery offer, free | Kuro Trace",
  description: "Crypto “recovery” offers are a well-known scam. Check any offer free in about 60 seconds. We never offer recovery.",
  robots: { index: false, follow: false },
  // Meta builds the ad's link preview from these. Keep them neutral: never say or hint that
  // the reader lost money or was scammed (docs/CAMPAIGNS.md, "Wording rules for the ads").
  openGraph: {
    title: "Check a recovery offer, free",
    description: "Crypto “recovery” offers are a well-known scam. Check any offer free in about 60 seconds. We never offer recovery.",
    url: "/check",
  },
};

const LINES = [
  ["“We’ve traced your funds to a wallet and can release them today.”", "Fake blockchain “trace report”"],
  ["“There’s a small release tax before the transfer clears.”", "The upfront fee"],
  ["“This is the cybercrime unit. Your case number is…”", "Pretending to be the authorities"],
  ["“Install this app so our analyst can verify your wallet.”", "Remote access request"],
];

const STEPS = ["Tap yes or no on 6 questions", "Enter your email and mobile", "See your result and get a written summary"];

export default async function CheckPage() {
  const country = await visitorCountry();
  return (
    <div className="camp-check">
      <AdTags />
      <header className="camp-top">
        <div className="wrap camp-top-inner">
          <Logo tone="black" height={28} />
          <span className="camp-top-note"><span className="dot-amber" aria-hidden="true" />We never charge or ask for seed phrases</span>
        </div>
      </header>

      <main>
        <section className="wrap camp-hero">
          <div className="camp-hero-copy">
            <span className="camp-badge">FREE 60-SECOND CHECK</span>
            <h1 className="camp-h1">
              Offered your crypto back? <span className="camp-mark">Check the offer before you pay.</span>
            </h1>
            <p className="camp-sub">
              Answer 6 quick questions. We&rsquo;ll show how closely the offer matches the crypto recovery scams reported to Kuro Trace. It&rsquo;s free and takes about a minute.
            </p>
            <ol className="camp-steps">
              {STEPS.map((s, i) => (
                <li key={s}><span aria-hidden="true">{i + 1}</span>{s}</li>
              ))}
            </ol>
          </div>
          <div className="camp-hero-form">
            <RecoveryCheck phoneCountry={country || "AE"} />
          </div>
        </section>

        <section className="camp-dark">
          <div className="wrap camp-section">
            <span className="camp-eyebrow amber">HEARD IN REPORTS</span>
            <h2 className="camp-h2">Lines recovery scammers use</h2>
            <div className="camp-grid">
              {LINES.map(([quote, what]) => (
                <figure key={what} className="camp-quote">
                  <blockquote>{quote}</blockquote>
                  <figcaption>{what}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="wrap camp-section">
          <h2 className="camp-h2 ink">Where to go instead of paying a &ldquo;recovery&rdquo; company</h2>
          <div className="camp-grid">
            <div className="camp-card"><h3>Your local police</h3><p>In the UAE, use Dubai Police eCrime at <a href="https://www.ecrime.ae" rel="noopener noreferrer" target="_blank">ecrime.ae</a> or the Dubai Police app.</p></div>
            <div className="camp-card"><h3>Your bank or exchange</h3><p>Tell the bank or exchange you paid from, as soon as possible.</p></div>
            <div className="camp-card"><h3>Kuro Trace</h3><p>Report the company so investigators can link it to other reports and warn people. Always free.</p></div>
          </div>
          <a href="#start" className="btn btn-navy camp-cta">Check an offer now</a>
        </section>
      </main>

      <CampaignFooter note="This check is for awareness only and is not legal or financial advice." />
    </div>
  );
}
