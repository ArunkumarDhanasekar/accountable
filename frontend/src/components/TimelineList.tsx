import { Link } from "react-router-dom";
import {
  Check,
  Mail,
  NotebookPen,
  Pencil,
  Phone,
  Repeat,
  Trash2,
} from "lucide-react";
import type { ActivityItem } from "../api/client";
import { formatDateTimeLabel, formatFollowUpDue } from "../lib/format";
import { EmptyState } from "./EmptyState";

function activityTypeLabel(type: ActivityItem["type"]) {
  if (type === "call") {
    return {
      label: "Call",
      icon: Phone,
      bg: "var(--cerulean-tint)",
      fg: "var(--cerulean-ink)",
    };
  }
  if (type === "email") {
    return {
      label: "Email",
      icon: Mail,
      bg: "var(--marigold-tint)",
      fg: "var(--marigold-dark)",
    };
  }
  if (type === "stage_change") {
    return {
      label: "Stage change",
      icon: Repeat,
      bg: "var(--slate-tint)",
      fg: "var(--ink)",
    };
  }
  return {
    label: "Note",
    icon: NotebookPen,
    bg: "var(--sea-green-tint)",
    fg: "var(--sea-green-dark)",
  };
}

function TimelineFollowUp({
  item,
  onMarkDone,
}: {
  item: ActivityItem;
  onMarkDone?: (activity: ActivityItem) => void;
}) {
  const followUpInfo = item.follow_up_date
    ? formatFollowUpDue(item.follow_up_date)
    : null;

  if (!item.follow_up_date || !followUpInfo) {
    return null;
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      {item.follow_up_done ? (
        <span className="badge badge-customer">
          <Check size={12} /> Follow-up done ({item.follow_up_date})
        </span>
      ) : (
        <>
          <span
            className={`badge ${followUpInfo.isOverdue ? "badge-overdue" : "badge-due"}`}
          >
            {followUpInfo.label} ({item.follow_up_date})
          </span>
          {onMarkDone ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onMarkDone(item)}
            >
              <Check size={13} />
              Mark done
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

function TimelineItemRow({
  item,
  onMarkDone,
  onEdit,
  onDelete,
}: {
  item: ActivityItem;
  onMarkDone?: (activity: ActivityItem) => void;
  onEdit?: (activity: ActivityItem) => void;
  onDelete?: (activity: ActivityItem) => void;
}) {
  const meta = activityTypeLabel(item.type);
  const Icon = meta.icon;

  return (
    <div className="timeline-item">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span
            className="badge"
            style={{ background: meta.bg, color: meta.fg }}
          >
            <Icon size={12} />
            {meta.label}
          </span>
          <span
            className="font-mono-num"
            style={{ fontSize: 12, color: "var(--ink-muted)" }}
          >
            {formatDateTimeLabel(item.occurred_at)}
          </span>
        </div>

        {item.type !== "stage_change" && (onEdit || onDelete) ? (
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {onEdit ? (
              <button
                type="button"
                className="btn-ghost"
                aria-label={`Edit activity ${item.id}`}
                onClick={() => onEdit(item)}
              >
                <Pencil size={14} />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                className="btn-ghost"
                aria-label={`Delete activity ${item.id}`}
                onClick={() => onDelete(item)}
              >
                <Trash2 size={14} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div style={{ fontSize: 14, color: "var(--ink)" }}>
        {item.description}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 12.5,
            color: "var(--ink-muted)",
            flexWrap: "wrap",
          }}
        >
          {item.deal_id && item.deal_name ? (
            <Link to={`/deals/${item.deal_id}`} className="table-link">
              Deal: {item.deal_name}
            </Link>
          ) : null}
          {item.contact_id && item.contact_name ? (
            <Link to={`/contacts/${item.contact_id}`} className="table-link">
              Contact: {item.contact_name}
            </Link>
          ) : null}
        </div>

        <TimelineFollowUp item={item} onMarkDone={onMarkDone} />
      </div>
    </div>
  );
}

export function TimelineList({
  items,
  onMarkDone,
  onEdit,
  onDelete,
  onAddActivity,
}: {
  items: ActivityItem[];
  onMarkDone?: (activity: ActivityItem) => void;
  onEdit?: (activity: ActivityItem) => void;
  onDelete?: (activity: ActivityItem) => void;
  onAddActivity?: () => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="No activity logged yet"
        description="Calls, emails, notes, and deal stage moves will appear here newest first."
        actionLabel={onAddActivity ? "Log activity" : undefined}
        onAction={onAddActivity}
      />
    );
  }

  return (
    <div className="timeline-list">
      {items.map((item) => (
        <TimelineItemRow
          key={item.id}
          item={item}
          onMarkDone={onMarkDone}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
