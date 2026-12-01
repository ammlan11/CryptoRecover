import Link from "next/link";
import { Logo } from "@/components/Logo";
import { OPERATOR } from "@/components/legal/Legal";

/**
 * Footer for the campaign pages (/check, /study). Shows who runs the site, how to reach
 * us and what we are not: Meta's reviewers and the people clicking an ad look for this.
 */
export function CampaignFooter({ note }: { note?: string }) {
  return (
    <footer className="camp-footer">
      <div className="wrap camp-footer-inner">
        <Logo tone="white" height={22} />
        <p>
          {OPERATOR.legalName} (company no. {OPERATOR.companyNumber}) · {OPERATOR.address} · <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> · <a href={OPERATOR.phoneHref}>{OPERATOR.phone}</a>
        </p>
        <p>
          <Link href="/privacy">Privacy Policy</Link> · <Link href="/terms">Terms of Use</Link> · <Link href="/">kurotrace.com</Link>
        </p>
        <p className="camp-footer-fine">
          {note ? `${note} ` : ""}Kuro Trace is a research project, not a recovery service. We never charge, and never ask for money or a seed phrase.
          Not affiliated with Meta, any police force, regulator or exchange. © {new Date().getFullYear()} {OPERATOR.legalName}.
        </p>
      </div>
    </footer>
  );
}
