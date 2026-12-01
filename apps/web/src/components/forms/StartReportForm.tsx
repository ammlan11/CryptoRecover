"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { startReport, type FormState } from "@/app/actions";
import { BotCheck } from "@/components/forms/BotCheck";
import { announceLead } from "@/components/ads/AdTags";
import { PhoneField } from "@/components/auth/PhoneField";
import { LOSS_BAND_OPTIONS, SCAM_TYPE_OPTIONS, type ScamTypeValue } from "@/lib/options";

const initial: FormState = { status: "idle" };

/**
 * First step of a report. Home variant = two-step card on the homepage (scam type, then
 * email + mobile); campaign variant = stacked with loss band and consent (ad landing pages).
 */
export function StartReportForm({
  variant,
  defaultScamType = "UNSURE",
  phoneCountry = "AE",
}: {
  variant: "home" | "campaign";
  defaultScamType?: ScamTypeValue;
  /** Campaign variant: default country for the optional mobile number. */
  phoneCountry?: string;
}) {
  const [state, action, pending] = useActionState(startReport, initial);
  const id = variant;
  const eventId = state.status === "success" ? state.eventId : undefined;
  useEffect(() => announceLead(eventId), [eventId]);

  if (state.status === "success") {
    return (
      <div className={variant === "home" ? "hm-form hm-done" : undefined} role="status">
        {variant === "home" && <span className="hm-done-icon" aria-hidden="true">✓</span>}
        <p style={{ margin: 0, fontSize: 22, fontWeight: 600, color: "var(--navy-900)" }}>Thank you. Your report is started.</p>
        <p className="form-msg ok" style={{ marginTop: 6 }}>{state.message}</p>
        {variant === "home" && (
          <p className="fine" style={{ marginTop: 12 }}>
            Prefer to finish now? <Link href="/signup">Create your free account</Link> with the same email.
          </p>
        )}
      </div>
    );
  }

  const error = state.status === "error" ? state : null;
  const honeypot = (
    <div className="hp" aria-hidden="true">
      <label htmlFor={`${id}-website`}>Leave this empty</label>
      <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );

  if (variant === "home") return <HomeStartForm action={action} pending={pending} error={error} honeypot={honeypot} state={state} phoneCountry={phoneCountry} />;

  return (
    <form action={action} aria-label="Share how the scam worked" noValidate style={{ display: "grid", gap: 14 }}>
      <input type="hidden" name="source" value="CAMPAIGN_FORM" />
      {honeypot}
      <div>
        <label className="label" htmlFor="lp-type">What happened?</label>
        <select id="lp-type" name="scamType" className="field" defaultValue={defaultScamType}>
          {SCAM_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="lp-loss">Roughly how much was lost?</label>
        <select id="lp-loss" name="lossBand" className="field" defaultValue="">
          <option value="" disabled>Choose one</option>
          {LOSS_BAND_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="lp-email">Email for your reply</label>
        <input id="lp-email" name="email" type="email" autoComplete="email" required placeholder="you@email.com" className="field" aria-invalid={error?.field === "email" || undefined} />
      </div>
      <PhoneField label="Mobile number (optional)" required={false} compact idPrefix="lp-report-" defaultCountry={phoneCountry} help={null} />
      <label className="check" style={{ fontSize: 13.5 }}>
        <input type="checkbox" name="contactOptIn" />
        <span>Our research team may contact me about my report</span>
      </label>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, color: "var(--ink-muted)", lineHeight: 1.45 }}>
        <input type="checkbox" name="consent" style={{ width: 18, height: 18, margin: 0, flex: "none" }} aria-invalid={error?.field === "consent" || undefined} />
        <span>
          I agree my report is used for scam research, as described in the <Link href="/privacy" style={{ textDecoration: "underline" }}>Privacy Policy</Link>.
        </span>
      </label>
      <BotCheck action="lead" resetOn={state} />
      {error && <p className="form-msg err" role="alert" style={{ margin: 0 }}>{error.message}</p>}
      <button type="submit" className="btn btn-navy" disabled={pending} style={{ minHeight: 52, width: "100%" }}>
        {pending ? "Saving…" : "Continue →"}
      </button>
      <p className="fine" style={{ textAlign: "center", margin: 0 }}>About 5 minutes · You can stop and finish later</p>
      <p className="fine" style={{ textAlign: "center", margin: 0 }}>Reporting for a parent, partner or friend? That helps too.</p>
    </form>
  );
}

function HomeStartForm({
  action,
  pending,
  error,
  honeypot,
  state,
  phoneCountry,
}: {
  action: (form: FormData) => void;
  pending: boolean;
  error: { message: string; field?: string } | null;
  honeypot: React.ReactNode;
  state: FormState;
  phoneCountry: string;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [scamType, setScamType] = useState<string>("");
  return (
    <form id="start" action={action} className="hm-form" aria-label="Start your report" noValidate>
      <input type="hidden" name="source" value="HERO_FORM" />
      <input type="hidden" name="scamType" value={scamType || "UNSURE"} />
      {honeypot}
      <div className="hm-form-head">
        <h2>{step === 1 ? "What happened?" : "Where can we reach you?"}</h2>
        <span>STEP {step} / 2</span>
      </div>
      <div className="hm-bar" role="progressbar" aria-label="Form progress" aria-valuemin={0} aria-valuemax={2} aria-valuenow={step}>
        <span style={{ width: step === 1 ? "50%" : "100%" }} />
      </div>

      <div className="hm-step" hidden={step !== 1}>
        <p className="hm-note">Pick the closest match. &ldquo;Not sure&rdquo; is fine.</p>
        <div className="hm-types">
          {SCAM_TYPE_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              className={`hm-type${scamType === o.value ? " on" : ""}`}
              aria-pressed={scamType === o.value}
              onClick={() => { setScamType(o.value); setStep(2); }}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="hm-step" hidden={step !== 2}>
        <p className="hm-note">We&rsquo;ll email you a secure link to finish your report. Never published.</p>
        <div>
          <label className="label" htmlFor="home-name">Your name <span className="muted-ink">(optional)</span></label>
          <input id="home-name" name="name" type="text" autoComplete="name" maxLength={100} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="home-email">Email</label>
          <input id="home-email" name="email" type="email" autoComplete="email" required placeholder="you@email.com" className="field" aria-invalid={error?.field === "email" || undefined} />
        </div>
        <PhoneField label="Mobile / WhatsApp" required compact idPrefix="home-" defaultCountry={phoneCountry} help="Only our research team sees it, if we have a question." />
        <label className="check" style={{ fontSize: 13.5, color: "var(--ink-muted)" }}>
          <input type="checkbox" name="consent" aria-invalid={error?.field === "consent" || undefined} />
          <span>I agree to the <Link href="/privacy">Privacy Policy</Link> and understand Kuro Trace doesn&rsquo;t recover money or charge anything.</span>
        </label>
        <BotCheck action="lead" resetOn={state} />
        {error && <p className="form-msg err" role="alert" style={{ margin: 0 }}>{error.message}</p>}
        <button type="submit" className="btn btn-navy hm-submit" disabled={pending}>{pending ? "Saving…" : "Start my report →"}</button>
        <button type="button" className="hm-back" onClick={() => setStep(1)}>← Back</button>
      </div>
      <p className="fine hm-fine">Free · About 5 minutes · Reporting for someone else helps too</p>
    </form>
  );
}
