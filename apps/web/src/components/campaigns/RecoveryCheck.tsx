"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { submitRecoveryCheck, type FormState } from "@/app/actions";
import { announceLead } from "@/components/ads/AdTags";
import { PhoneField } from "@/components/auth/PhoneField";
import { BotCheck } from "@/components/forms/BotCheck";
import { CHECK_QUESTIONS, CURRENCIES, riskOf, type CheckAnswer } from "@kurotrace/core/campaigns";

type Phase = "quiz" | "result" | "form";

/**
 * The Recovery Offer Check: six yes/no questions, an instant result, then the form that
 * emails the written summary. Answers are sent with the form, so nothing is stored until
 * the person chooses to send it.
 */
export function RecoveryCheck({ phoneCountry = "AE" }: { phoneCountry?: string }) {
  const [phase, setPhase] = useState<Phase>("quiz");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<CheckAnswer[]>([]);
  const [state, action, pending] = useActionState(submitRecoveryCheck, { status: "idle" } as FormState);
  const eventId = state.status === "success" ? state.eventId : undefined;
  useEffect(() => announceLead(eventId), [eventId]);

  const score = answers.filter((a) => a === "yes").length;
  const risk = riskOf(score);
  const q = CHECK_QUESTIONS[step];

  function answer(value: CheckAnswer) {
    const next = [...answers.slice(0, step), value];
    setAnswers(next);
    if (step >= CHECK_QUESTIONS.length - 1) setPhase("result");
    else setStep(step + 1);
  }

  if (state.status === "success") {
    return (
      <div className="cq-card" role="status">
        <span className="cq-done-icon" aria-hidden="true">✓</span>
        <h2 className="cq-h">Summary on its way</h2>
        <p className="cq-p">{state.message} Please don&rsquo;t send any more money while you wait.</p>
        <p className="cq-p">The email also has a link to report the company, so our investigators can link it to other reports.</p>
      </div>
    );
  }

  const error = state.status === "error" ? state : null;

  return (
    <div className="cq-card" id="start">
      {phase === "quiz" && q && (
        <div className="cq-stack">
          <div className="cq-row">
            <span className="cq-count">Question {step + 1} of {CHECK_QUESTIONS.length}</span>
            {step > 0 && (
              <button type="button" className="cq-link" onClick={() => setStep(step - 1)}>
                ← Back
              </button>
            )}
          </div>
          <div className="cq-dots" aria-hidden="true">
            {CHECK_QUESTIONS.map((x, i) => <span key={x.id} className={i <= step ? "on" : ""} />)}
          </div>
          <h2 className="cq-q" aria-live="polite">{q.question}</h2>
          <p className="cq-hint">{q.hint}</p>
          <div className="cq-yesno">
            <button type="button" className="cq-opt" onClick={() => answer("yes")}>Yes</button>
            <button type="button" className="cq-opt" onClick={() => answer("no")}>No</button>
          </div>
          <button type="button" className="cq-link cq-center" onClick={() => answer("unsure")}>Not sure</button>
        </div>
      )}

      {phase === "result" && (
        <div className="cq-stack">
          <span className="cq-count">Your result</span>
          <div className={`cq-result cq-${risk.level}`}>
            <span className="cq-level">{risk.label}</span>
            <h2 className="cq-h">{score} of 6 red flags</h2>
            <p className="cq-p">{risk.text}</p>
          </div>
          <p className="cq-p">Get this result as a written summary, and add the company to our records so others are warned.</p>
          <button type="button" className="btn btn-navy cq-wide" onClick={() => setPhase("form")}>Email me my summary →</button>
          <button type="button" className="cq-link cq-center" onClick={() => { setAnswers([]); setStep(0); setPhase("quiz"); }}>Start again</button>
        </div>
      )}

      {phase === "form" && (
        <form action={action} noValidate className="cq-stack" aria-label="Email me my summary">
          <div className="hp" aria-hidden="true">
            <label htmlFor="cq-website">Leave this empty</label>
            <input id="cq-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          {CHECK_QUESTIONS.map((x, i) => <input key={x.id} type="hidden" name={`q_${x.id}`} value={answers[i] ?? ""} />)}
          <h2 className="cq-h">Where should we send it?</h2>
          <div>
            <label className="label" htmlFor="cq-name">Your name <span className="muted-ink">(optional)</span></label>
            <input id="cq-name" name="name" type="text" autoComplete="name" maxLength={100} className="field" />
          </div>
          <div>
            <label className="label" htmlFor="cq-email">Email</label>
            <input id="cq-email" name="email" type="email" autoComplete="email" required placeholder="you@email.com" className="field" aria-invalid={error?.field === "email" || undefined} />
          </div>
          <PhoneField label="Mobile / WhatsApp" required compact idPrefix="cq-" defaultCountry={phoneCountry} help="Only our research team sees it, to follow up on this company." />
          <div>
            <label className="label" htmlFor="cq-company">Name or website of the &ldquo;recovery&rdquo; company</label>
            <input id="cq-company" name="company" type="text" maxLength={200} placeholder="e.g. asset-recovery-example.com" className="field" />
          </div>
          <div className="cq-two">
            <div>
              <label className="label" htmlFor="cq-lost">Original amount lost</label>
              <input id="cq-lost" name="lostAmount" type="text" inputMode="decimal" placeholder="e.g. 8000" className="field" aria-invalid={error?.field === "lostAmount" || undefined} />
            </div>
            <div>
              <label className="label" htmlFor="cq-fee">Fee they&rsquo;re asking</label>
              <input id="cq-fee" name="feeAmount" type="text" inputMode="decimal" placeholder="e.g. 950" className="field" aria-invalid={error?.field === "feeAmount" || undefined} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="cq-cur">Currency</label>
            <select id="cq-cur" name="currency" className="field" defaultValue="USD">
              {CURRENCIES.map((c) => <option key={c} value={c}>{c === "OTHER" ? "Other" : c}</option>)}
            </select>
          </div>
          <label className="check" style={{ fontSize: 14 }}>
            <input type="checkbox" name="consent" required />
            <span>I agree to the <Link href="/privacy">Privacy Policy</Link> and understand Kuro Trace doesn&rsquo;t recover money or charge anything.</span>
          </label>
          <BotCheck action="lead" resetOn={state} />
          {error && <p className="form-msg err" role="alert" style={{ margin: 0 }}>{error.message}</p>}
          <button type="submit" className="btn btn-navy cq-wide" disabled={pending}>{pending ? "Sending…" : "Send my summary"}</button>
          <button type="button" className="cq-link cq-center" onClick={() => setPhase("result")}>← Back to my result</button>
        </form>
      )}
    </div>
  );
}
