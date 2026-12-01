"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { submitRecoveryCheck, type FormState } from "@/app/actions";
import { CampaignDetails } from "./CampaignDetails";
import { announceLead } from "@/components/ads/AdTags";
import { PhoneField } from "@/components/auth/PhoneField";
import { BotCheck } from "@/components/forms/BotCheck";
import { CHECK_QUESTIONS, riskOf, type CheckAnswer } from "@kurotrace/core/campaigns";

type Answers = Partial<Record<(typeof CHECK_QUESTIONS)[number]["id"], CheckAnswer>>;

const CHOICES: { value: CheckAnswer; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Not sure" },
];

/**
 * The Recovery Offer Check in two screens:
 *   1. all six questions on one card (one tap each)
 *   2. email + mobile → the lead is saved, then the result appears
 * After that, an optional box adds the amounts to the same lead.
 */
export function RecoveryCheck({ phoneCountry = "AE" }: { phoneCountry?: string }) {
  const [screen, setScreen] = useState<1 | 2>(1);
  const [answers, setAnswers] = useState<Answers>({});
  const [state, action, pending] = useActionState(submitRecoveryCheck, { status: "idle" } as FormState);
  const eventId = state.status === "success" ? state.eventId : undefined;
  useEffect(() => announceLead(eventId), [eventId]);

  const answered = CHECK_QUESTIONS.filter((q) => answers[q.id]).length;
  const score = CHECK_QUESTIONS.filter((q) => answers[q.id] === "yes").length;
  const risk = riskOf(score);
  const error = state.status === "error" ? state : null;
  // A server error about one of the answers sends the person back to the questions.
  useEffect(() => { if (error?.field?.startsWith("q_")) setScreen(1); }, [error]);

  if (state.status === "success") return <CheckResult score={score} answers={answers} message={state.message} />;

  return (
    <div className="cq-card" id="start">
      <div className="cq-row">
        <span className="cq-count">Step {screen} of 2 · {screen === 1 ? "6 quick questions" : "Get your result"}</span>
        {screen === 2 && <button type="button" className="cq-link" onClick={() => setScreen(1)}>← Edit answers</button>}
      </div>
      <div className="cq-dots cq-dots-2" aria-hidden="true"><span className="on" /><span className={screen === 2 ? "on" : ""} /></div>

      <form action={action} noValidate className="cq-stack" aria-label="Recovery Offer Check">
        <div className="hp" aria-hidden="true">
          <label htmlFor="cq-website">Leave this empty</label>
          <input id="cq-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        {CHECK_QUESTIONS.map((q) => <input key={q.id} type="hidden" name={`q_${q.id}`} value={answers[q.id] ?? ""} />)}

        <div className="cq-stack" hidden={screen !== 1}>
          <h2 className="cq-h">Did the &ldquo;recovery&rdquo; company&hellip;</h2>
          <div className="cq-list">
            {CHECK_QUESTIONS.map((q, i) => (
              <fieldset key={q.id} className="cq-item">
                <legend className="cq-item-q"><span className="cq-num">{i + 1}</span>{q.question}</legend>
                <div className="cq-seg">
                  {CHOICES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      className={`cq-seg-btn${answers[q.id] === c.value ? " on" : ""}${c.value === "yes" && answers[q.id] === "yes" ? " flag" : ""}`}
                      aria-pressed={answers[q.id] === c.value}
                      onClick={() => setAnswers((a) => ({ ...a, [q.id]: c.value }))}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <button type="button" className="btn btn-navy cq-wide" disabled={answered < CHECK_QUESTIONS.length} onClick={() => setScreen(2)}>
            {answered < CHECK_QUESTIONS.length ? `Answer all 6 (${answered}/6)` : "See my result →"}
          </button>
        </div>

        <div className="cq-stack" hidden={screen !== 2}>
          <div className={`cq-result cq-${risk.level}`}>
            <span className="cq-level">Your result is ready</span>
            <h2 className="cq-h">{score} of 6 red flags found</h2>
            <p className="cq-p">Enter your details to see what this means and get a written summary you can keep.</p>
          </div>
          <div>
            <label className="label" htmlFor="cq-email">Email</label>
            <input id="cq-email" name="email" type="email" autoComplete="email" required placeholder="you@email.com" className="field" aria-invalid={error?.field === "email" || undefined} />
          </div>
          <PhoneField label="Mobile / WhatsApp" required compact idPrefix="cq-" defaultCountry={phoneCountry} help="Only our research team sees it. Never published, never sold." />
          <div>
            <label className="label" htmlFor="cq-company">Name or website of the company <span className="muted-ink">(optional)</span></label>
            <input id="cq-company" name="company" type="text" maxLength={200} placeholder="e.g. asset-recovery-example.com" className="field" />
          </div>
          <label className="check" style={{ fontSize: 14 }}>
            <input type="checkbox" name="consent" required defaultChecked={false} />
            <span>I agree to the <Link href="/privacy">Privacy Policy</Link> and understand Kuro Trace doesn&rsquo;t recover money or charge anything.</span>
          </label>
          <BotCheck action="lead" resetOn={state} />
          {error && <p className="form-msg err" role="alert" style={{ margin: 0 }}>{error.message}</p>}
          <button type="submit" className="btn btn-navy cq-wide" disabled={pending}>{pending ? "Checking…" : "Show my result →"}</button>
        </div>
      </form>
    </div>
  );
}

function CheckResult({ score, answers, message }: { score: number; answers: Answers; message: string }) {
  const risk = riskOf(score);
  const flags = CHECK_QUESTIONS.filter((q) => answers[q.id] === "yes");
  return (
    <div className="cq-card" role="status">
      <div className="cq-stack">
        <div className={`cq-result cq-${risk.level}`}>
          <span className="cq-level">{risk.label}</span>
          <h2 className="cq-h">{score} of 6 red flags</h2>
          <p className="cq-p">{risk.text}</p>
        </div>
        {flags.length > 0 && (
          <ul className="cq-flags">
            {flags.map((q) => <li key={q.id}>{q.short}</li>)}
          </ul>
        )}
        <p className="cq-p"><strong>{message}</strong> Please don&rsquo;t send any more money while you check.</p>
        <CampaignDetails kind="check" />
      </div>
    </div>
  );
}
