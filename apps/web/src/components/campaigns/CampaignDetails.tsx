"use client";

import { useActionState } from "react";
import { addCampaignDetails, type FormState } from "@/app/actions";
import { CURRENCIES, STORY_MAX, STUDY_TIMING } from "@kurotrace/core/campaigns";

/** Optional extra details, saved to the lead that was just created. */
export function CampaignDetails({ kind, dark = false }: { kind: "check" | "study"; dark?: boolean }) {
  const [state, action, pending] = useActionState(addCampaignDetails, { status: "idle" } as FormState);
  const field = dark ? "field field-dark" : "field";
  if (state.status === "success") return <p className={dark ? "st-p" : "cq-p"} role="status">✓ {state.message}</p>;
  const error = state.status === "error" ? state : null;
  return (
    <details className={dark ? "st-more" : "cq-more"}>
      <summary>{kind === "check" ? "Add the amounts (optional, helps investigators)" : "Add more detail (optional, helps investigators)"}</summary>
      <form action={action} noValidate className={dark ? "st-screen" : "cq-stack"} style={{ paddingTop: 14 }}>
        <div className="hp" aria-hidden="true">
          <label htmlFor={`${kind}-d-website`}>Leave this empty</label>
          <input id={`${kind}-d-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        {kind === "check" ? (
          <>
            <div className="cq-two">
              <div>
                <label className="label" htmlFor="cd-lost">Original amount lost</label>
                <input id="cd-lost" name="lostAmount" inputMode="decimal" placeholder="e.g. 8000" className={field} aria-invalid={error?.field === "lostAmount" || undefined} />
              </div>
              <div>
                <label className="label" htmlFor="cd-fee">Fee they&rsquo;re asking</label>
                <input id="cd-fee" name="feeAmount" inputMode="decimal" placeholder="e.g. 950" className={field} aria-invalid={error?.field === "feeAmount" || undefined} />
              </div>
            </div>
            <CurrencySelect id="cd-cur" className={field} />
          </>
        ) : (
          <StudyDetailFields field={field} error={error?.field} />
        )}
        {error && <p className="form-msg err" role="alert" style={{ margin: 0 }}>{error.message}</p>}
        <button type="submit" className={dark ? "btn btn-cyan st-btn" : "btn btn-navy cq-wide"} disabled={pending}>{pending ? "Saving…" : "Add to my answers"}</button>
      </form>
    </details>
  );
}

function CurrencySelect({ id, className }: { id: string; className: string }) {
  return (
    <div>
      <label className="label" htmlFor={id}>Currency</label>
      <select id={id} name="currency" className={className} defaultValue="USD">
        {CURRENCIES.map((c) => <option key={c} value={c}>{c === "OTHER" ? "Other" : c}</option>)}
      </select>
    </div>
  );
}

function StudyDetailFields({ field, error }: { field: string; error?: string }) {
  return (
    <>
      <div>
        <label className="label" htmlFor="sd-timing">When did the first payment happen?</label>
        <select id="sd-timing" name="timing" className={field} defaultValue="">
          <option value="">Choose…</option>
          {STUDY_TIMING.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <div className="st-fields">
        <div><label className="label" htmlFor="sd-exact">Exact amount</label><input id="sd-exact" name="exactAmount" inputMode="decimal" className={field} placeholder="e.g. 12500" aria-invalid={error === "exactAmount" || undefined} /></div>
        <CurrencySelect id="sd-cur" className={field} />
        <div><label className="label" htmlFor="sd-pay">Number of payments</label><input id="sd-pay" name="payments" inputMode="numeric" className={field} placeholder="e.g. 4" aria-invalid={error === "payments" || undefined} /></div>
      </div>
      <div>
        <label className="label" htmlFor="sd-story">What happened, in your own words</label>
        <textarea id="sd-story" name="story" rows={5} maxLength={STORY_MAX} className={`${field} st-story`} placeholder="How it started, what they promised, what they asked you to pay…" />
      </div>
      <div><label className="label" htmlFor="sd-site">Website, app or wallet address they used</label><input id="sd-site" name="site" maxLength={255} className={field} placeholder="e.g. fake-trade-app.example or 0x…" /></div>
      <p className="st-warn">Never share a seed phrase, private key or password. We will never ask for them.</p>
    </>
  );
}
