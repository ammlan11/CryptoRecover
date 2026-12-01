import { describe, expect, it } from "vitest";
import { AnswerError, describeAnswers, leadColumns, narrativeFromAnswers, parseCheck, parseStudy, readAnswers, riskOf } from "../src/campaigns";

const form = (o: Record<string, string>) => (k: string) => o[k] ?? null;
const allCheck = (a: string) => ({ q_contactedFirst: a, q_upfrontFee: a, q_guaranteed: a, q_authority: a, q_keysOrAccess: a, q_pressure: a });

describe("Recovery Offer Check", () => {
  it("scores the yes answers and keeps the extras", () => {
    const r = parseCheck(form({ ...allCheck("yes"), q_keysOrAccess: "no", company: "  chainrestore.example ", lostAmount: "8,000", feeAmount: "950.50", currency: "usdt" }));
    expect(r.score).toBe(5);
    expect(r.company).toBe("chainrestore.example");
    expect(r.lostAmount).toBe(8000);
    expect(r.feeAmount).toBe(950.5);
    expect(r.currency).toBe("USDT");
    expect(leadColumns(r)).toEqual({ scamType: "RECOVERY_OFFER", lossBand: "FROM_1K_TO_10K", riskScore: 5 });
    expect(riskOf(r.score).level).toBe("high");
  });

  it("rejects a missing or unknown answer", () => {
    expect(() => parseCheck(form({ ...allCheck("yes"), q_pressure: "" }))).toThrow(AnswerError);
    expect(() => parseCheck(form({ ...allCheck("maybe") }))).toThrow(AnswerError);
  });

  it("rejects amounts that are not plain numbers", () => {
    expect(() => parseCheck(form({ ...allCheck("no"), lostAmount: "=1+1" }))).toThrow(AnswerError);
  });

  it("maps scores to levels", () => {
    expect([0, 1, 2, 3, 4, 6].map((n) => riskOf(n).level)).toEqual(["low", "low", "likely", "likely", "high", "high"]);
  });
});

describe("Crypto Scam Study", () => {
  const ok = { channel: "MESSAGING", scheme: "TRADING_APP", lossRange: "50K_250K", timing: "1_6_MONTHS", story: "line one\r\nline two\u0007", payments: "4", currency: "AED" };

  it("validates and maps to lead columns", () => {
    const r = parseStudy(form(ok));
    expect(r.story).toBe("line one\nline two");
    expect(r.payments).toBe(4);
    expect(leadColumns(r)).toEqual({ scamType: "FAKE_TRADING_APP", lossBand: "OVER_50K", riskScore: null });
    expect(describeAnswers(r)[0]).toEqual({ label: "How it reached them", value: "WhatsApp or Telegram" });
  });

  it("rejects choices outside the list", () => {
    expect(() => parseStudy(form({ ...ok, channel: "CARRIER_PIGEON" }))).toThrow(AnswerError);
  });

  it("round-trips through JSON and ignores junk", () => {
    const r = parseStudy(form(ok));
    expect(readAnswers(JSON.stringify(r))).toEqual(r);
    expect(readAnswers("{not json")).toBeNull();
    expect(readAnswers(JSON.stringify({ kind: "other" }))).toBeNull();
  });
});

describe("narrativeFromAnswers", () => {
  it("summarises a check for the full report", () => {
    const r = parseCheck(form({ ...allCheck("no"), q_upfrontFee: "yes", company: "x.example", feeAmount: "950", lostAmount: "8000", currency: "USDT" }));
    const text = narrativeFromAnswers(r);
    expect(text).toContain('called "x.example"');
    expect(text).toContain("They asked me to pay 950 USDT first.");
    expect(text).toContain("upfront fee");
  });
  it("keeps the study story", () => {
    const r = parseStudy(form({ channel: "EMAIL", scheme: "UNSURE", lossRange: "NOT_SAYING", timing: "OVER_1_YEAR", story: "It began with an email." }));
    const text = narrativeFromAnswers(r);
    expect(text.startsWith("(From my Crypto Scam Study answers) It first reached me by: Email.")).toBe(true);
    expect(text.endsWith("\n\nIt began with an email.")).toBe(true);
  });
});
