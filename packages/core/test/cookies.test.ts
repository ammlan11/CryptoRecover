import { describe, expect, it } from "vitest";
import { hostCookie, SECURE_COOKIES } from "../src/cookies";

describe("hostCookie", () => {
  it("uses plain names without Secure outside production (Safari on http://localhost)", () => {
    expect(SECURE_COOKIES).toBe(false);
    expect(hostCookie("sid")).toBe("kt-sid");
  });
});
