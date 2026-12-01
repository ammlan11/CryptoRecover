"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitScamStudy, type FormState } from "@/app/actions";
import { announceLead } from "@/components/ads/AdTags";
import { PhoneField } from "@/components/auth/PhoneField";
import { BotCheck } from "@/components/forms/BotCheck";
import { STUDY_CHANNELS, STUDY_LOSS_RANGES, STUDY_SCHEMES } from "@kurotrace/core/campaigns";
import { CampaignDetails } from "./CampaignDetails";

type Field = "channel" | "scheme" | "lossRange";
const GROUPS: { field: Field; question: string; options: readonly { value: string; label: string }[] }[] = [
  { field: "channel", question: "How did it first reach you?", options: STUDY_CHANNELS },
  { field: "scheme", question: "What were you asked to use or pay?", options: STUDY_SCHEMES },
  { field: "lossRange", question: "Roughly how much was lost?", options: STUDY_LOSS_RANGES },
];

/**
 * The Crypto Scam Study in two screens:
 *   1. three tap-choices on one screen
 *   2. email + mobile → the lead is saved
 * After that, an optional box adds timing, amounts and the story to the same lead.
 */
export function ScamStudy({ phoneCountry = "AE" }: { phoneCountry?: string }) {
  const [screen, setScreen] = useState<1 | 2>(1);
  const [picked, setPicked] = useState<Partial<Record<Field, string>>>({});
  const [state, action, pending] = useActionState(submitScamStudy, { status: "idle" } as FormState);
  const top = useRef<HTMLDivElement>(null);
  const eventId = state.status === "success" ? state.eventId : undefined;
  useEffect(() => announceLead(eventId), [eventId]);
  useEffect(() => { if (screen === 2) top.current?.querySelector<HTMLElement>("h2")?.focus(); }, [screen]);

  const error = state.status === "error" ? state : null;
  useEffect(() => { if (error?.field && GROUPS.some((g) => g.field === error.field)) setScreen(1); }, [error]);
  const done = GROUPS.every((g) => picked[g.field]);

  if (state.status === "success") {
    return (
      <div className="st-screen" role="status">
        <span className="st-label">✓ RECEIVED</span>
        <h2 className="st-q st-big">Thank you. You&rsquo;re part of the study.</h2>
        <p className="st-p">We&rsquo;ve emailed you a link to turn your answers into a full report if you&rsquo;d like investigators to look at your case. Also report it to your local police and the bank or exchange you paid from.</p>
        <CampaignDetails kind="study" dark />
      </div>
    );
  }

  return (
    <div ref={top}>
      <div className="st-progress" role="progressbar" aria-label="Study progress" aria-valuemin={0} aria-valuemax={2} aria-valuenow={screen - 1}>
        <span style={{ width: screen === 1 ? "50%" : "100%" }} />
      </div>
      <form action={action} noValidate className="st-form" aria-label="Crypto Scam Study">
        <div className="hp" aria-hidden="true">
          <label htmlFor="st-website">Leave this empty</label>
          <input id="st-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        {GROUPS.map((g) => <input key={g.field} type="hidden" name={g.field} value={picked[g.field] ?? ""} />)}

        <div className="st-screen" hidden={screen !== 1}>
          <span className="st-label">KURO TRACE CRYPTO SCAM STUDY · STEP 1 OF 2</span>
          <h1 className="st-h1 st-h1-sm">How did the scam reach you? Help us map it.</h1>
          {GROUPS.map((g) => (
            <fieldset key={g.field} className="st-group">
              <legend className="st-gq">{g.question}</legend>
              <div className="st-chips">
                {g.options.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    className={`st-chip${picked[g.field] === o.value ? " on" : ""}`}
                    aria-pressed={picked[g.field] === o.value}
                    onClick={() => setPicked((p) => ({ ...p, [g.field]: o.value }))}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="st-actions">
            <button type="button" className="btn btn-cyan st-btn" disabled={!done} onClick={() => setScreen(2)}>Continue →</button>
            <span className="st-p st-small">✓ Never published with your name · Free · We never offer recovery</span>
          </div>
        </div>

        <div className="st-screen" hidden={screen !== 2}>
          <span className="st-label">STEP 2 OF 2 · LAST STEP</span>
          <h2 className="st-q" tabIndex={-1}>Where should we send the findings?</h2>
          <div className="st-fields">
            <div><label className="label" htmlFor="st-email">Email</label><input id="st-email" name="email" type="email" autoComplete="email" className="field field-dark" placeholder="you@email.com" aria-invalid={error?.field === "email" || undefined} /></div>
            <div><label className="label" htmlFor="st-name">Your name <span className="st-opt-note">(optional)</span></label><input id="st-name" name="name" autoComplete="name" maxLength={100} className="field field-dark" /></div>
          </div>
          <PhoneField label="Mobile / WhatsApp" required compact idPrefix="st-" defaultCountry={phoneCountry} help="Used only to follow up on your answers. Never published, never sold." />
          <label className="check st-check"><input type="checkbox" name="consent" /><span>I agree to the <Link href="/privacy">Privacy Policy</Link>, understand Kuro Trace is research and doesn&rsquo;t recover money, and am happy to be contacted about my answers.</span></label>
          <label className="check st-check"><input type="checkbox" name="findings" defaultChecked /><span>Email me the study findings when they&rsquo;re published.</span></label>
          <BotCheck action="lead" resetOn={state} />
          {error && <p className="form-msg err st-err" role="alert">{error.message}</p>}
          <div className="st-actions">
            <button type="submit" className="btn btn-cyan st-btn" disabled={pending}>{pending ? "Sending…" : "Submit →"}</button>
            <button type="button" className="st-back" onClick={() => setScreen(1)}>← Back</button>
          </div>
        </div>
      </form>
    </div>
  );
}
