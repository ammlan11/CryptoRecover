# Campaign pages: /check and /study

Two ad destinations with no site navigation. Both are `noindex` (the scam guides carry SEO),
load the Meta Pixel / Google tag only after consent (same rules as `/lp/*`), and send the
server-side Meta `Lead` event with the same event id as the browser.

| URL | What it is | Lead source | Meta `content_name` |
| --- | --- | --- | --- |
| `/check` | Recovery Offer Check: six yes/no questions on one card → email + mobile (lead saved) → result + summary email | `RECOVERY_CHECK` | `recovery_check` |
| `/study` | Crypto Scam Study: three tap-choices on one screen → email + mobile (lead saved) → thank-you email with a link to a full report | `SCAM_STUDY` | `scam_study` |

Use UTM tags on every ad, for example
`https://kurotrace.com/check?utm_source=meta&utm_medium=paid_social&utm_campaign=recovery_check_uae`.

## What is collected

Both pages require an email, a mobile number and consent to the Privacy Policy; the name is
optional. The questionnaire answers are validated in `@kurotrace/core/campaigns` and stored
**encrypted** in `Lead.answersEnc` (name in `Lead.nameEnc`). Only the scam type, loss band and
`/check` red-flag score (`Lead.riskScore`, 0–6) are stored in plain columns, for counts and filters.

- **/check:** the six answers (yes / no / not sure), the "recovery" company's name or website,
  the original amount lost, the fee they asked for, and the currency.
- **/study:** how the scam reached them, the scheme, the loss range (plus optional exact amount,
  currency and number of payments), when the first payment happened, their story and the
  website or wallet they were given; optional "email me the findings" (stored as marketing consent).

Either email contains a 7-day link to create an account and turn the answers into a full report.
The report starts pre-filled with a description and loss band built from the answers.

## Admin terminal

- **Dashboard → Campaign pages:** leads, left a phone, became reports (last 30 days), and how many
  `/check` results scored 4+ red flags.
- **Leads inbox:** filter by source and follow-up status. Open a lead to see the answers; reveal
  email and phone (logged); set follow-up (New, Contacted, Became a report, Closed).
- **Case view:** shows which campaign page a report came from and its answers.
- Opening a lead, revealing contact details and changing follow-up are all written to the audit log.

## Wording rules for the ads (Meta)

Ad text must not assert or imply the viewer's personal attributes or finances: "Report a crypto
scam" is fine, "Have you been scammed?" or "Lost crypto?" is not. The pages never promise recovery.

`/check` and `/study` reach people who may have lost money or been offered "recovery", which is
where Meta is strictest, and it treats recovery-scam themes with extra suspicion.

- Questions such as "Offered your crypto back?" or "Lost money to a scam?" are fine **on the
  page**, never in the ad: not the primary text, headline, description, image text or video.
- The link preview (Open Graph title and description) counts as ad text, so both pages set
  neutral ones in `metadata.openGraph`.
- Run each page as its **own ad set** (ideally its own campaign), separate from the main
  campaign, so a rejection or account flag on one doesn't hold up the others.

### Approved ad copy

| | `/check` | `/study` |
|---|---|---|
| Primary text | Crypto "recovery" offers are one of the most reported scams. Check any offer free in 60 seconds. We never offer recovery. | Researchers are mapping how crypto scams reach people. Add what you've seen in a one-minute survey. Free, confidential, and we never offer recovery. |
| Headline | Check a recovery offer, free | Join the Crypto Scam Study |
| CTA button | Learn more | Learn more |

"One of the most reported" is a factual claim. Keep a source for it (for example a regulator or
police warning about recovery scams), or use "a well-known scam" instead if the reviewer asks.


## Two steps to the lead

Every funnel (homepage hero form, `/check`, `/study`) asks for the email and mobile on the
**second** screen and saves the lead there, so it isn't lost if the visitor leaves. On `/check`
and `/study` an optional box afterwards adds amounts, timing and the story to the same lead
(`addCampaignDetails`). It finds the lead through the httpOnly `kt_campaign_lead` cookie, which
is valid for 2 hours and only for `RECOVERY_CHECK` / `SCAM_STUDY` leads.
