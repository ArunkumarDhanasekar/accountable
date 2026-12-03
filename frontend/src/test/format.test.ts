import { describe, expect, it } from "vitest";
import {
  formatFollowUpDue,
  formatUsd,
  isDealLate,
  isValidEmail,
  isValidHttpUrl,
  validateProbabilityInput,
  validateWholeDollarsInput,
} from "../lib/format";

describe("format and validation helpers", () => {
  it("formats whole US dollars without cents", () => {
    expect(formatUsd(0)).toBe("$0");
    expect(formatUsd(48500)).toBe("$48,500");
    expect(formatUsd(1234.6)).toBe("$1,235");
  });

  it("detects late open deals against local YYYY-MM-DD", () => {
    expect(isDealLate("Proposal", "2026-11-30", "2026-12-01")).toBe(true);
    expect(isDealLate("Proposal", "2026-12-01", "2026-12-01")).toBe(false);
    expect(isDealLate("Won", "2026-11-30", "2026-12-01")).toBe(false);
    expect(isDealLate("Lost", "2026-11-30", "2026-12-01")).toBe(false);
    expect(isDealLate("New", null, "2026-12-01")).toBe(false);
  });

  it("formats overdue, due today, and upcoming follow-ups", () => {
    expect(formatFollowUpDue("2026-11-29", "2026-12-01")).toEqual({
      label: "Overdue by 2 days",
      isOverdue: true,
      isDueToday: false,
    });
    expect(formatFollowUpDue("2026-12-01", "2026-12-01")).toEqual({
      label: "Due today",
      isOverdue: false,
      isDueToday: true,
    });
    expect(formatFollowUpDue("2026-12-05", "2026-12-01")).toEqual({
      label: "Due in 4 days",
      isOverdue: false,
      isDueToday: false,
    });
  });

  it("validates URLs, emails, whole dollars, and probability", () => {
    expect(isValidHttpUrl("https://acme.com")).toBe(true);
    expect(isValidHttpUrl("ftp://acme.com")).toBe(false);
    expect(isValidEmail("alex@acme.com")).toBe(true);
    expect(isValidEmail("invalid-email")).toBe(false);
    expect(validateWholeDollarsInput("25000")).toBeNull();
    expect(validateWholeDollarsInput("100.50")).not.toBeNull();
    expect(validateWholeDollarsInput("-5")).not.toBeNull();
    expect(validateProbabilityInput("75")).toBeNull();
    expect(validateProbabilityInput("101")).not.toBeNull();
  });
});
