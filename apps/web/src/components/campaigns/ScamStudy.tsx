"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitScamStudy, type FormState } from "@/app/actions";
import { announceLead } from "@/components/ads/AdTags";
import { PhoneField } from "@/components/auth/PhoneField";
import { BotCheck } from "@/components/forms/BotCheck";
import { CURRENCIES, STORY_MAX, STUDY_CHANNELS, STUDY_LOSS_RANGES, STUDY_SCHEMES, STUDY_TIMING } from "@kurotrace/core/campaigns";

const KEYS = "ABCDEFG";
const LAST = 7;

type Choice = "channel" | "scheme" | "timing";
const CHOICES: Record<number, { field: Choice; label: string; question: string; options: readonly { value: string; label: string }[] }> = {
  1: { field: "channel", label: "How it started", question: "How did the scam first reach you?", options: STUDY_CHANNELS },
  2: { field: "scheme", label: "The scheme", question: "What were you asked to use or pay?", options: STUDY_SCHEMES },
  4: { field: "timing", label: "Timing", question: "When did the first payment happen?", options: STUDY_TIMING },
};

/**
 * The Crypto Scam Study: one question per screen. Every step stays mounted inside one
 * form (hidden when not current), so typed answers survive Back and all of them are sent
 * together at the end.
 */
export function ScamStudy({ phoneCountry = "AE" }: { phoneCountry?: string }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<Partial<Record<Choice | "lossRange", string>>>({});
  const [state, action, pending] = useActionState(submitScamStudy, { status: "idle" } as FormState);
  const heading = useRef<HTMLDivElement>(null);
  const eventId = state.status === "success" ? state.eventId : undefined;
  useEffect(() => announceLead(eventId), [eventId]);
  // Move focus to the new question so screen readers and keyboards follow the steps.
  useEffect(() => { if (step > 0) heading.current?.querySelector("h2")?.focus(); }, [step]);

  const error = state.status === "error" ? state : null;
  // A server error on an earlier answer: jump back to that question.
  const errorStep: Record<string, number> = { channel: 1, scheme: 2, lossRange: 3, exactAmount: 3, payments: 3, timing: 4, email: 6, phone: 6, consent: 7, research: 7 };
  useEffect(() => { if (error?.field && errorStep[error.field] !== undefined) setStep(errorStep[error.field]!); }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state.status === "success") {
    return (
      <div className="st-screen" role="status">
        <span className="st-label">✓ Received</span>
        <h2 className="st-q st-big">Thank you. Your story is now part of the study.</h2>
        <p className="st-p">We&rsquo;ve emailed you a link to turn your answers into a full report if you&rsquo;d like investigators to look at your case. We&rsquo;ll also email you the findings when they&rsquo;re published.</p>
        <p className="st-p">Also report it to your local police and the bank or exchange you paid from. In the UAE: <a href="https://www.ecrime.ae" rel="noopener noreferrer" target="_blank">ecrime.ae</a>.</p>
      </div>
    );
  }

  const pick = (field: Choice | "lossRange", value: string, advance: boolean) => {
    setPicked((p) => ({ ...p, [field]: value }));
    if (advance) setStep((s) => s + 1);
  };
  const choice = CHOICES[step];

  return (
    <>
      <div className="st-progress" role="progressbar" aria-label="Study progress" aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={step}>
        <span style={{ width: `${Math.round((step / LAST) * 100)}%` }} />
      </div>
      <form action={action} noValidate className="st-form" aria-label="Crypto Scam Study">
        <div className="hp" aria-hidden="true">
          <label htmlFor="st-website">Leave this empty</label>
          <input id="st-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        {(["channel", "scheme", "timing", "lossRange"] as const).map((f) => <input key={f} type="hidden" name={f} value={picked[f] ?? ""} />)}

        <div ref={heading}>
          {step === 0 && (
            <div className="st-screen">
              <span className="st-label">KURO TRACE CRYPTO SCAM STUDY · {new Date().getFullYear()}</span>
              <h1 className="st-h1">How did the scam reach you? Help us map it.</h1>
              <p className="st-p st-lead">Answer a few short questions. Investigators use every answer to map how crypto scams find people, and we&rsquo;ll email you the study findings when they&rsquo;re published.</p>
              <div className="st-actions">
                <button type="button" className="btn btn-cyan st-btn" onClick={() => setStep(1)}>Start →</button>
                <span className="st-p st-small">Reporting for someone else? That helps too.</span>
              </div>
              <ul className="st-trust">
                <li>✓ Never published with your name</li><li>✓ Free, we never charge</li><li>✓ We never offer recovery</li>
              </ul>
            </div>
          )}

          {choice && (
            <fieldset className="st-screen">
              <legend className="st-label">{step} → {choice.label.toUpperCase()}</legend>
              <h2 className="st-q" tabIndex={-1}>{choice.question}</h2>
              <div className="st-options">
                {choice.options.map((o, i) => (
                  <button key={o.value} type="button" className={`st-opt${picked[choice.field] === o.value ? " on" : ""}`} aria-pressed={picked[choice.field] === o.value} onClick={() => pick(choice.field, o.value, true)}>
                    <span className="st-key" aria-hidden="true">{KEYS[i]}</span>{o.label}
                  </button>
                ))}
              </div>
              <button type="button" className="st-back" onClick={() => setStep(step - 1)}>← Back</button>
            </fieldset>
          )}

          <fieldset className="st-screen" hidden={step !== 3}>
            <legend className="st-label">3 → LOSSES</legend>
            <h2 className="st-q" tabIndex={-1}>Roughly how much was lost in total?</h2>
            <div className="st-ranges">
              {STUDY_LOSS_RANGES.map((r) => (
                <button key={r.value} type="button" className={`st-opt st-range${picked.lossRange === r.value ? " on" : ""}`} aria-pressed={picked.lossRange === r.value} onClick={() => pick("lossRange", r.value, false)}>{r.label}</button>
              ))}
            </div>
            <div className="st-fields">
              <div><label className="label" htmlFor="st-exact">Exact amount <span className="st-opt-note">(optional)</span></label><input id="st-exact" name="exactAmount" inputMode="decimal" className="field field-dark" placeholder="e.g. 12500" /></div>
              <div><label className="label" htmlFor="st-cur">Currency</label><select id="st-cur" name="currency" className="field field-dark" defaultValue="USD">{CURRENCIES.map((c) => <option key={c} value={c}>{c === "OTHER" ? "Other" : c}</option>)}</select></div>
              <div><label className="label" htmlFor="st-pay">Number of payments</label><input id="st-pay" name="payments" inputMode="numeric" className="field field-dark" placeholder="e.g. 4" /></div>
            </div>
          </fieldset>

          <fieldset className="st-screen" hidden={step !== 5}>
            <legend className="st-label">5 → YOUR STORY</legend>
            <h2 className="st-q" tabIndex={-1}>In your own words, what happened?</h2>
            <label className="sr-only" htmlFor="st-story">What happened</label>
            <textarea id="st-story" name="story" rows={6} maxLength={STORY_MAX} className="field field-dark st-story" placeholder="How it started, what they promised, what they asked you to pay, and when it stopped…" />
            <div><label className="label" htmlFor="st-site">Website, app or wallet address they used <span className="st-opt-note">(optional)</span></label><input id="st-site" name="site" maxLength={255} className="field field-dark" placeholder="e.g. fake-trade-app.example or 0x…" /></div>
            <p className="st-warn">Never share a seed phrase, private key or password. We will never ask for them.</p>
          </fieldset>

          <fieldset className="st-screen" hidden={step !== 6}>
            <legend className="st-label">6 → CONTACT</legend>
            <h2 className="st-q" tabIndex={-1}>Where should we send the findings?</h2>
            <div><label className="label" htmlFor="st-name">Your name <span className="st-opt-note">(optional)</span></label><input id="st-name" name="name" autoComplete="name" maxLength={100} className="field field-dark" /></div>
            <div><label className="label" htmlFor="st-email">Email</label><input id="st-email" name="email" type="email" autoComplete="email" className="field field-dark" placeholder="you@email.com" aria-invalid={error?.field === "email" || undefined} /></div>
            <PhoneField label="Mobile / WhatsApp" required compact idPrefix="st-" defaultCountry={phoneCountry} help="Used only to follow up on your answers. Never published, never sold." />
          </fieldset>

          <fieldset className="st-screen" hidden={step !== 7}>
            <legend className="st-label">7 → LAST STEP</legend>
            <h2 className="st-q" tabIndex={-1}>Ready to add your story to the study?</h2>
            <label className="check st-check"><input type="checkbox" name="research" /><span>I understand Kuro Trace is a research project and does not recover money or charge anything.</span></label>
            <label className="check st-check"><input type="checkbox" name="consent" /><span>I agree to the <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Use</Link>, and to be contacted about my answers.</span></label>
            <label className="check st-check"><input type="checkbox" name="findings" defaultChecked /><span>Email me the study findings when they&rsquo;re published.</span></label>
            <BotCheck action="lead" resetOn={state} />
          </fieldset>
        </div>

        {error && <p className="form-msg err st-err" role="alert">{error.message}</p>}

        {step >= 3 && step !== 4 && (
          <div className="st-actions">
            {step === LAST ? (
              <button type="submit" className="btn btn-cyan st-btn" disabled={pending}>{pending ? "Sending…" : "Submit my story →"}</button>
            ) : (
              <button type="button" className="btn btn-cyan st-btn" disabled={step === 3 && !picked.lossRange} onClick={() => setStep(step + 1)}>Continue →</button>
            )}
            <button type="button" className="st-back" onClick={() => setStep(step - 1)}>← Back</button>
          </div>
        )}
      </form>
    </>
  );
}
