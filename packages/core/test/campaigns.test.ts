import { describe, expect, it } from "vitest";
import {
  AnswerError,
  describeAnswers,
  leadColumns,
  narrativeFromAnswers,
  parseCheck,
  parseStudy,
  readAnswers,
  riskOf,
  withCheckDetails,
  withStudyDetails,
} from "../src/campaigns";

const form = (o: Record<string, string>) => (k: string) => o[k] ?? null;
const allCheck = (a: string) => ({ q_contactedFirst: a, q_upfrontFee: a, q_guaranteed: a, q_authority: a, q_keysOrAccess: a, q_pressure: a });

describe("Recovery Offer Check", () => {
  it("scores the six answers from the first screen", () => {
    const r = parseCheck(form({ ...allCheck("yes"), q_keysOrAccess: "no", company: "  chainrestore.example " }));
    expect(r.score).toBe(5);
    expect(r.company).toBe("chainrestore.example");
    expect(r.lostAmount).toBeNull();
    expect(riskOf(r.score).level).toBe("high");
  });

  it("adds the optional details later", () => {
    const first = parseCheck(form({ ...allCheck("yes"), q_keysOrAccess: "no", company: "chainrestore.example" }));
    const r = withCheckDetails(first, form({ lostAmount: "8,000", feeAmount: "950.50", currency: "usdt" }));
    expect(r.company).toBe("chainrestore.example");
    expect(r.lostAmount).toBe(8000);
    expect(r.feeAmount).toBe(950.5);
    expect(r.currency).toBe("USDT");
    expect(leadColumns(r)).toEqual({ scamType: "RECOVERY_OFFER", lossBand: "FROM_1K_TO_10K", riskScore: 5 });
  });

  it("rejects a missing or unknown answer", () => {
    expect(() => parseCheck(form({ ...allCheck("yes"), q_pressure: "" }))).toThrow(AnswerError);
    expect(() => parseCheck(form({ ...allCheck("maybe") }))).toThrow(AnswerError);
  });

  it("rejects amounts that are not plain numbers", () => {
    const first = parseCheck(form(allCheck("no")));
    expect(() => withCheckDetails(first, form({ lostAmount: "=1+1" }))).toThrow(AnswerError);
  });

  it("maps scores to levels", () => {
    expect([0, 1, 2, 3, 4, 6].map((n) => riskOf(n).level)).toEqual(["low", "low", "likely", "likely", "high", "high"]);
  });
});

describe("Crypto Scam Study", () => {
  const basics = { channel: "MESSAGING", scheme: "TRADING_APP", lossRange: "50K_250K" };

  it("validates the first screen and maps to lead columns", () => {
    const r = parseStudy(form(basics));
    expect(r.timing).toBeNull();
    expect(leadColumns(r)).toEqual({ scamType: "FAKE_TRADING_APP", lossBand: "OVER_50K", riskScore: null });
    expect(describeAnswers(r)[0]).toEqual({ label: "How it reached them", value: "WhatsApp or Telegram" });
  });

  it("adds the optional details later", () => {
    const r = withStudyDetails(parseStudy(form(basics)), form({ timing: "1_6_MONTHS", story: "line one\r\nline two\u0007", payments: "4", currency: "AED" }));
    expect(r.story).toBe("line one\nline two");
    expect(r.payments).toBe(4);
    expect(r.timing).toBe("1_6_MONTHS");
    expect(describeAnswers(r).some((row) => row.label === "First payment")).toBe(true);
  });

  it("rejects choices outside the list", () => {
    expect(() => parseStudy(form({ ...basics, channel: "CARRIER_PIGEON" }))).toThrow(AnswerError);
    expect(() => withStudyDetails(parseStudy(form(basics)), form({ timing: "YESTERDAY" }))).toThrow(AnswerError);
  });

  it("round-trips through JSON and ignores junk", () => {
    const r = parseStudy(form(basics));
    expect(readAnswers(JSON.stringify(r))).toEqual(r);
    expect(readAnswers("{not json")).toBeNull();
    expect(readAnswers(JSON.stringify({ kind: "other" }))).toBeNull();
  });
});

describe("narrativeFromAnswers", () => {
  it("summarises a check for the full report", () => {
    const first = parseCheck(form({ ...allCheck("no"), q_upfrontFee: "yes", company: "x.example" }));
    const text = narrativeFromAnswers(withCheckDetails(first, form({ feeAmount: "950", lostAmount: "8000", currency: "USDT" })));
    expect(text).toContain('called "x.example"');
    expect(text).toContain("They asked me to pay 950 USDT first.");
    expect(text).toContain("upfront fee");
  });

  it("keeps the study story", () => {
    const r = withStudyDetails(parseStudy(form({ channel: "EMAIL", scheme: "UNSURE", lossRange: "NOT_SAYING" })), form({ story: "It began with an email." }));
    const text = narrativeFromAnswers(r);
    expect(text.startsWith("(From my Crypto Scam Study answers) It first reached me by: Email.")).toBe(true);
    expect(text.endsWith("\n\nIt began with an email.")).toBe(true);
  });
});
