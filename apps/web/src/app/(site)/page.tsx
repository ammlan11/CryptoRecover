import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Checker } from "@/components/forms/Checker";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { StartReportForm } from "@/components/forms/StartReportForm";
import { FocusStartForm, ReportLink } from "@/components/ReportLink";
import { SCAMS } from "@/content/scams";
import { visitorCountry } from "@/lib/visitor-country";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FAQ = [
  {
    q: "How do I report a crypto scam?",
    a: "Use the form at the top of this page: pick the type of scam, then give your email and mobile. We email you a secure link to finish the report, which takes about 5 minutes. Also report it to your local police and to the exchange or bank you paid from.",
  },
  { q: "Can you get my money back?", a: "No. Kuro Trace is a research project, not a recovery service. Be wary of anyone who offers to recover crypto for a fee." },
  { q: "Why do you ask for my email and phone number?", a: "So our research team can confirm details with you and send your reference number. We contact you only if we have a question, and we never publish or sell them." },
  { q: "Why do you ask how much I lost?", a: "Amounts, dates and payment methods help investigators link reports to the same network and see how big each scheme is." },
  { q: "Who can see my report?", a: "Our in-house team and the private investigation team. We never publish your name." },
  { q: "Does it cost anything?", a: "No, and we will never ask you for money." },
  {
    q: "I'm in the UAE. Where do I report it officially?",
    a: "Report it to Dubai Police through the eCrime platform (ecrime.ae) or the Dubai Police app; in other emirates, contact your local police. Call your bank or exchange straight away, keep screenshots of every chat and payment, and share it with us too.",
    link: { href: "https://www.ecrime.ae", label: "Open the Dubai Police eCrime platform" },
  },
  { q: "How can I check if a crypto website is a scam?", a: "Paste it into our free checker, look the platform up on your financial regulator's register, and watch for the seven warning signs." },
];

const SIGNS = [
  "A stranger starts the conversation",
  "The returns sound effortless",
  "You're told to decide today",
  "The platform is on no regulator's list",
  "Withdrawing needs a new payment",
  "They ask you to keep it from your bank",
  "Anyone wants your seed phrase",
];

const PATTERNS = ["Pig butchering", "Fake trading apps", "Telegram & WhatsApp brokers", "Fake recovery services", "Wallet drainers", "Impersonation"];

const PROBLEM = [
  ["Victims are re-targeted", "Lists of people who lost money circulate between scam groups. Within weeks, “recovery experts” start making contact."],
  ["They look official", "Polished websites, fake case numbers, borrowed police badges and blockchain “trace reports” built to earn trust."],
  ["Then comes the fee", "A “release tax”, a “gas fee”, a “legal deposit”. Pay once and there is always one more fee before the money appears."],
];

const STEPS = [
  ["Share", "The platform, how they contacted you, what they asked for and what you lost."],
  ["Check", "Our research team reads every report and contacts you only if needed."],
  ["Link", "Wallets, websites and scripts are matched across reports."],
  ["Investigate", "Private investigators classify the scam and the network behind it."],
  ["Warn", "Confirmed patterns become public alerts. Your name is never published."],
];

const WHO = [
  ["People who were scammed", "It's never their fault. Report safely and learn what to do next.", "M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"],
  ["Family and friends", "Reporting for a parent, partner or friend? That helps too.", "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M17 11a2.5 2.5 0 1 0 0-5M15 14.5c3 0 6 2 6 5.5"],
  ["Anyone about to send money", "Check the wallet or website first, and know the warning signs.", "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"],
];

const Tick = ({ color = "#3fd0e6" }: { color?: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
);

export default async function HomePage() {
  const country = (await visitorCountry()) || "AE";
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />

      {/* HERO + FORM */}
      <section id="report" className="hm-hero">
        <svg className="hm-globe" viewBox="0 0 700 700" aria-hidden="true">
          <defs><radialGradient id="hm-g" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#0c1a52" /><stop offset="100%" stopColor="#020b33" /></radialGradient></defs>
          <circle cx="350" cy="350" r="300" fill="url(#hm-g)" />
          <g fill="none" stroke="#23306a"><ellipse cx="350" cy="350" rx="300" ry="110" /><ellipse cx="350" cy="350" rx="300" ry="210" /><ellipse cx="350" cy="350" rx="110" ry="300" /><ellipse cx="350" cy="350" rx="210" ry="300" /><line x1="50" y1="350" x2="650" y2="350" /><line x1="350" y1="50" x2="350" y2="650" /></g>
          <g stroke="#3fd0e6" strokeWidth="1.5" fill="none" opacity=".85"><path d="M170 250 Q260 180 360 230 T540 300" /><path d="M360 230 Q400 340 470 430" /><path d="M210 420 Q300 380 360 230" /></g>
          <g fill="#7fe2f0"><circle cx="170" cy="250" r="6" /><circle cx="360" cy="230" r="8" /><circle cx="540" cy="300" r="6" /><circle cx="470" cy="430" r="7" /><circle cx="210" cy="420" r="5" /></g>
        </svg>
        <div className="hm-wrap hm-hero-grid">
          <div className="hm-hero-copy">
            <span className="hm-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" /></svg>
              CRYPTO SCAM RESEARCH · FREE AND CONFIDENTIAL
            </span>
            <h1>Report a crypto scam. <span>Help expose the pattern behind it.</span></h1>
            <p className="hm-lead">
              Kuro Trace tracks the scams hitting people right now: fake trading apps, broker scams and the fake &ldquo;recovery&rdquo; services that
              follow. Private investigators study every report, and we publish warnings so fewer people fall for it.
            </p>
            <ul className="hm-ticks">
              <li><Tick />Free and confidential, never shown with your name</li>
              <li><Tick />Studied by our research team and private investigators</li>
              <li><Tick />We never offer recovery or ask for money</li>
            </ul>
            <div className="hm-hero-actions">
              <Link href="/check" className="hm-btn-line">Check a recovery offer</Link>
              <Link href="/login" className="hm-textlink">Already reported? Log in →</Link>
            </div>
          </div>
          <div className="hm-hero-form">
            <StartReportForm variant="home" phoneCountry={country} />
            <FocusStartForm />
          </div>
        </div>
      </section>

      {/* FACTS */}
      <section className="hm-white hm-facts" aria-label="Why people report to Kuro Trace">
        <div className="hm-wrap">
          <h2 className="hm-kicker hm-center">WHY PEOPLE REPORT TO KURO TRACE</h2>
          <div className="hm-facts-grid">
            {[["Cost", "Free, always"], ["Privacy", "Never published"], ["Research", "Private investigators"], ["Reach", "Any country"]].map(([k, v]) => (
              <div key={k}><span>{k}</span><strong>{v}</strong></div>
            ))}
          </div>
        </div>
      </section>

      {/* PATTERNS */}
      <section id="scams" className="hm-patterns">
        <div className="hm-wrap hm-chips">
          <span className="hm-kicker">PATTERNS WE TRACK</span>
          {PATTERNS.map((p) => <span key={p} className="hm-chip">{p}</span>)}
        </div>
      </section>

      {/* THE PROBLEM */}
      <section className="hm-paper hm-sec">
        <div className="hm-wrap">
          <div className="hm-head">
            <span className="hm-kicker red">THE PROBLEM</span>
            <h2 className="hm-h2">The first scam takes the money. The second one promises to get it back.</h2>
          </div>
          <div className="hm-grid3">
            {PROBLEM.map(([t, p], i) => (
              <div key={t} className="hm-card"><span className="hm-num">{String(i + 1).padStart(2, "0")}</span><h3>{t}</h3><p>{p}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* WHAT WE DO */}
      <section className="hm-white hm-sec">
        <div className="hm-wrap hm-split">
          <div className="hm-head">
            <span className="hm-kicker">WHAT WE DO</span>
            <h2 className="hm-h2">Document the scam. Stop the next one.</h2>
            <p className="hm-p">Kuro Trace is a research project, not a recovery service. Anyone who promises to recover crypto for a fee is the pattern we warn about.</p>
          </div>
          <div className="hm-grid2">
            <div className="hm-card">
              <h3>Scam reporting &amp; case files</h3>
              <ol className="hm-ol">
                <li><span>1</span>Share what happened, in about 5 minutes</li>
                <li><span>2</span>Add the losses, wallet addresses and screenshots</li>
                <li><span>3</span>Track your report from your free account</li>
                <li><span>4</span>Get a reference you can give police or your bank</li>
              </ol>
              <ReportLink className="btn btn-navy">Start a report</ReportLink>
            </div>
            <div className="hm-card">
              <h3>Awareness &amp; prevention</h3>
              <ol className="hm-ol">
                <li><span>1</span>Check a wallet or website before you send</li>
                <li><span>2</span>Read the playbook for each scam type</li>
                <li><span>3</span>Get the weekly scam alert by email</li>
                <li><span>4</span>Share the warning signs with family</li>
              </ol>
              <a href="#check" className="btn hm-btn-outline">Check a wallet</a>
            </div>
          </div>
        </div>
      </section>

      {/* CHECKER + SIGNS */}
      <section id="check" className="hm-sec">
        <div className="hm-wrap hm-check">
          <div className="checker hm-checker">
            <div className="checker-intro">
              <span className="hm-kicker cyan">FREE CRYPTO SCAM CHECKER</span>
              <h2 className="hm-h2 light">Check a wallet or website before you send</h2>
              <p className="hm-p light">Paste the website, Telegram handle or wallet address they gave you. If it&rsquo;s been reported and confirmed, you&rsquo;ll see it here.</p>
            </div>
            <Checker />
          </div>
          <div className="hm-signs">
            <h3>7 signs of a crypto scam</h3>
            <ol>
              {SIGNS.map((s) => <li key={s}><Tick color="#ffb020" />{s}</li>)}
            </ol>
            <p>Two or more sound familiar? Stop sending money and <ReportLink className="hm-inline">share what happened</ReportLink>.</p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="hm-paper hm-sec">
        <div className="hm-wrap">
          <div className="hm-head">
            <span className="hm-kicker">HOW IT WORKS</span>
            <h2 className="hm-h2">From one report to a public warning</h2>
          </div>
          <div className="hm-steps">
            {STEPS.map(([t, p], i) => (
              <div key={t}><span className="hm-num">{String(i + 1).padStart(2, "0")}</span><h3>{t}</h3><p>{p}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* WHO IT'S FOR */}
      <section className="hm-sec hm-dark">
        <div className="hm-wrap">
          <div className="hm-head">
            <span className="hm-kicker cyan">WHO IT&rsquo;S FOR</span>
            <h2 className="hm-h2 light">No one who&rsquo;s been scammed should feel alone</h2>
          </div>
          <div className="hm-grid3">
            {WHO.map(([t, p, d]) => (
              <div key={t} className="hm-who">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#3fd0e6" strokeWidth="1.6" aria-hidden="true"><path d={d} /></svg>
                <h3>{t}</h3><p>{p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="hm-white hm-sec">
        <div className="hm-wrap faq">
          <div>
            <span className="hm-kicker">FAQ</span>
            <h2 className="hm-h2">Crypto scam questions, answered</h2>
          </div>
          <div>
            {FAQ.map((f, i) => (
              <details key={f.q} open={i === 0}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
                {"link" in f && f.link && (
                  <p><a href={f.link.href} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline" }}>{f.link.label} ↗</a></p>
                )}
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* PLAYBOOKS */}
      <section id="insights" className="hm-paper hm-sec">
        <div className="hm-wrap">
          <div className="hm-rowhead">
            <div className="hm-head">
              <span className="hm-kicker">SCAM PLAYBOOKS</span>
              <h2 className="hm-h2">Crypto scams we&rsquo;re tracking right now</h2>
            </div>
            <Link href="/scams" className="hm-textlink dark">All scam types →</Link>
          </div>
          <div className="hm-grid3">
            {SCAMS.map((s) => (
              <Link key={s.slug} href={`/scams/${s.slug}`} className="hm-card hm-play">
                <span className={`hm-tag${s.danger ? " danger" : ""}`}>{s.tag}</span>
                <h3>{s.name}</h3>
                <p>{s.card}</p>
                <span className="hm-more">Read the playbook →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ALERTS */}
      <section id="alerts" className="hm-white hm-sec hm-alerts-sec">
        <div className="hm-wrap hm-alerts">
          <div>
            <span className="hm-kicker">FREE WEEKLY SCAM ALERT</span>
            <h2 className="hm-h2">Know the newest crypto scams before they reach you</h2>
            <p className="hm-p">One short email a week: newly confirmed fake platforms, the scripts scammers are using, and how to spot them.</p>
          </div>
          <div className="hm-alerts-form"><NewsletterForm /></div>
        </div>
      </section>

      {/* CTA */}
      <section className="hm-cta-sec">
        <div className="hm-wrap">
          <div className="hm-cta">
            <div>
              <h2>Seen a crypto scam? Put it on the record.</h2>
              <p>Free · About 5 minutes · Never published with your name.</p>
              <div className="hm-hero-actions">
                <ReportLink className="btn btn-cyan">Report a scam</ReportLink>
                <Link href="/signup" className="hm-btn-line">Create a free account</Link>
              </div>
            </div>
            <ul>
              <li><strong>Confidential</strong><span>Your name is never published.</span></li>
              <li><strong>Always free</strong><span>We will never ask you for money.</span></li>
              <li><strong>No seed phrases</strong><span>No &ldquo;recovery fee&rdquo;, no wallet access.</span></li>
              <li><strong>Logged access</strong><span>Every time a report is opened, it&rsquo;s recorded.</span></li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
