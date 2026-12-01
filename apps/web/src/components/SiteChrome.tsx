import Link from "next/link";
import { SCAMS } from "@/content/scams";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { ReportLink } from "@/components/ReportLink";
import { OPERATOR } from "@/components/legal/Legal";

export function NoticeBar() {
  return (
    <div className="notice">
      <span className="notice-dot" aria-hidden="true" />
      Kuro Trace will never ask you for payment, a &ldquo;recovery fee&rdquo; or your seed phrase.
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="hm-header">
      <div className="hm-wrap hm-header-inner">
        <Link href="/" className="brand">
          <Logo tone="black" height={32} alt="Kuro Trace home" />
        </Link>
        <MobileMenu />
        <nav className="hm-nav" aria-label="Main">
          <Link href="/scams">Scam types</Link>
          <Link href="/#how">How it works</Link>
          <Link href="/#check">Check a wallet</Link>
          <Link href="/#faq">FAQ</Link>
          <Link href="/login">Log in</Link>
          <ReportLink className="hm-nav-cta">Report a scam</ReportLink>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div>
          <Logo tone="white" height={36} />
          <p className="muted" style={{ fontSize: 14, lineHeight: 1.6, margin: "12px 0 0" }}>
            Crypto scam research.
            <br />
            {OPERATOR.legalName}, company no. {OPERATOR.companyNumber} · {OPERATOR.address}.
            <br />
            <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> · <a href={OPERATOR.phoneHref}>{OPERATOR.phone}</a>
          </p>
        </div>
        <nav className="footer-col" aria-label="Popular topics">
          <span className="mono" style={{ fontSize: 12 }}>Popular topics</span>
          {SCAMS.slice(0, 5).map((s) => (
            <Link key={s.slug} href={`/scams/${s.slug}`}>
              {s.name}
            </Link>
          ))}
        </nav>
        <nav className="footer-col" aria-label="Tools">
          <span className="mono" style={{ fontSize: 12 }}>Tools</span>
          <ReportLink>Report a crypto scam</ReportLink>
          <Link href="/#check">Crypto wallet checker</Link>
          <Link href="/#alerts">Weekly scam alert</Link>
        </nav>
        <nav className="footer-col" aria-label="Legal">
          <span className="mono" style={{ fontSize: 12 }}>Legal</span>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
        </nav>
      </div>
      <div className="wrap footer-base">
        <span>© {new Date().getFullYear()} Kuro Trace. All rights reserved.</span>
      </div>
    </footer>
  );
}

export function StickyCta() {
  return (
    <div className="sticky-cta">
      <div className="wrap">
        <span style={{ fontSize: 14, color: "#d8def3" }}>Seen a crypto scam? It takes 5 minutes to put it on the record.</span>
        <ReportLink className="btn btn-cyan" />
      </div>
    </div>
  );
}
