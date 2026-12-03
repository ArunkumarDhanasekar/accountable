import { X } from "lucide-react";

export function ConfirmDeleteModal({
  isOpen,
  title,
  message,
  impactLines,
  isPending,
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  impactLines: string[];
  isPending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="delete-modal-title" className="modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="btn-ghost"
            aria-label="Close dialog"
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: "0 0 12px", fontSize: 14, color: "var(--ink)" }}>
          {message}
        </p>

        {impactLines.length > 0 ? (
          <div
            style={{
              background: "var(--raspberry-tint)",
              color: "var(--ink)",
              borderRadius: 10,
              padding: "12px 14px",
              fontSize: 13.5,
            }}
          >
            <div
              style={{
                fontWeight: 600,
                marginBottom: 6,
                color: "var(--raspberry)",
              }}
            >
              Impact summary
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {impactLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={isPending}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
