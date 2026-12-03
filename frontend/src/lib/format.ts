export type DealStage =
  "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type UserActivityType = "note" | "call" | "email";
export type ActivityType = UserActivityType | "stage_change";

export const DEAL_STAGES: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];

export const OPEN_STAGES: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
];

export const STAGE_META: Record<
  DealStage,
  { probability: number; bg: string; fg: string; accent: string }
> = {
  New: { probability: 10, bg: "#E8EFF1", fg: "#073B4C", accent: "#5B7782" },
  Qualified: {
    probability: 25,
    bg: "#E5F4F9",
    fg: "#118AB2",
    accent: "#118AB2",
  },
  Proposal: {
    probability: 50,
    bg: "#FFF6E0",
    fg: "#9A6B00",
    accent: "#FFC145",
  },
  Negotiation: {
    probability: 75,
    bg: "#FDECE6",
    fg: "#B54624",
    accent: "#F78C6B",
  },
  Won: { probability: 100, bg: "#E6FBF5", fg: "#048A67", accent: "#06D6A0" },
  Lost: { probability: 0, bg: "#FDE9EE", fg: "#EF476F", accent: "#EF476F" },
};

export function formatUsd(amount: number): string {
  const whole = Math.round(amount);
  return `$${whole.toLocaleString("en-US")}`;
}

export function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isDealLate(
  stage: DealStage | string,
  closeDate: string | null,
  today: string = getLocalToday(),
): boolean {
  if (stage === "Won" || stage === "Lost" || !closeDate) {
    return false;
  }
  return closeDate < today;
}

export function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function diffDaysLocal(
  targetIso: string,
  todayIso: string = getLocalToday(),
): number {
  const target = parseLocalDate(targetIso);
  const today = parseLocalDate(todayIso);
  return Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
}

export function formatFollowUpDue(
  followUpDate: string,
  todayIso: string = getLocalToday(),
): { label: string; isOverdue: boolean; isDueToday: boolean } {
  const days = diffDaysLocal(followUpDate, todayIso);
  if (days < 0) {
    const overdueDays = Math.abs(days);
    return {
      label:
        overdueDays === 1
          ? "Overdue by 1 day"
          : `Overdue by ${overdueDays} days`,
      isOverdue: true,
      isDueToday: false,
    };
  }
  if (days === 0) {
    return { label: "Due today", isOverdue: false, isDueToday: true };
  }
  if (days === 1) {
    return { label: "Due tomorrow", isOverdue: false, isDueToday: false };
  }
  return { label: `Due in ${days} days`, isOverdue: false, isDueToday: false };
}

export function formatDateTimeLabel(isoDateTime: string): string {
  const dt = new Date(isoDateTime);
  if (Number.isNaN(dt.getTime())) {
    return isoDateTime;
  }
  return dt.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const url = new URL(trimmed);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function validateWholeDollarsInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Deal value is required";
  if (!/^\d+$/.test(trimmed)) return "Enter a non-negative whole dollar amount";
  return null;
}

export function validateProbabilityInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Probability is required";
  if (!/^\d+$/.test(trimmed)) return "Enter a whole percentage from 0 to 100";
  const num = Number(trimmed);
  if (num < 0 || num > 100) return "Probability must be between 0 and 100";
  return null;
}
