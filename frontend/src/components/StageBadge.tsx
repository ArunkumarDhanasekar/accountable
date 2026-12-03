import { STAGE_META, type ContactStatus, type DealStage } from "../lib/format";

export function StageBadge({ stage }: { stage: DealStage }) {
  const meta = STAGE_META[stage];
  return (
    <span className="badge" style={{ background: meta.bg, color: meta.fg }}>
      {stage}
    </span>
  );
}

export function ContactStatusBadge({ status }: { status: ContactStatus }) {
  const label =
    status === "lead"
      ? "Lead"
      : status === "qualified"
        ? "Qualified"
        : "Customer";
  return <span className={`badge badge-${status}`}>{label}</span>;
}
