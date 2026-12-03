import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { api, extractFieldErrors } from "../api/client";
import { useContacts, useDeals, useInvalidateCrm } from "../api/hooks";
import type { UserActivityType } from "../lib/format";

export interface ActivityModalInitial {
  id?: number;
  type?: UserActivityType;
  contact_id?: number | null;
  deal_id?: number | null;
  description?: string;
  occurred_at?: string;
  follow_up_date?: string | null;
  follow_up_done?: boolean;
}

interface ActivityFormState {
  type: UserActivityType;
  contactId: string;
  dealId: string;
  description: string;
  occurredAt: string;
  followUpDate: string;
  followUpDone: boolean;
}

function toDatetimeLocalValue(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  if (Number.isNaN(dt.getTime())) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function buildInitialActivityForm(
  initial?: ActivityModalInitial | null,
): ActivityFormState {
  return {
    type: initial?.type ?? "note",
    contactId: initial?.contact_id ? String(initial.contact_id) : "",
    dealId: initial?.deal_id ? String(initial.deal_id) : "",
    description: initial?.description ?? "",
    occurredAt: toDatetimeLocalValue(initial?.occurred_at),
    followUpDate: initial?.follow_up_date ?? "",
    followUpDone: Boolean(initial?.follow_up_done),
  };
}

function validateActivityForm(form: ActivityFormState): Record<string, string> {
  const nextErrors: Record<string, string> = {};
  if (!form.description.trim()) {
    nextErrors.description = "Description is required";
  }
  if (!form.contactId && !form.dealId) {
    nextErrors.link = "Select a contact or a deal for this activity";
  }
  return nextErrors;
}

function buildActivityPayload(form: ActivityFormState) {
  const followUpDate = form.followUpDate.trim() || null;
  return {
    type: form.type,
    contact_id: form.contactId ? Number(form.contactId) : null,
    deal_id: form.dealId ? Number(form.dealId) : null,
    description: form.description.trim(),
    occurred_at: form.occurredAt ? `${form.occurredAt}:00` : null,
    follow_up_date: followUpDate,
    follow_up_done: followUpDate ? form.followUpDone : false,
  };
}

function mapSubmitError(
  err: unknown,
  fallback: string,
): Record<string, string> {
  const serverErrors = extractFieldErrors(err);
  if (Object.keys(serverErrors).length > 0) return serverErrors;
  return { form: err instanceof Error ? err.message : fallback };
}

function fieldClass(base: string, error?: string): string {
  return error ? `${base} is-invalid` : base;
}

function FieldError({ error }: { error?: string }) {
  return error ? <span className="field-error">{error}</span> : null;
}

function getSubmitLabel(submitting: boolean, isEdit: boolean): string {
  if (submitting) return "Saving...";
  return isEdit ? "Save changes" : "Log activity";
}

export function ActivityModal({
  isOpen,
  initial,
  onClose,
}: {
  isOpen: boolean;
  initial?: ActivityModalInitial | null;
  onClose: () => void;
}) {
  const invalidate = useInvalidateCrm();
  const { data: contacts = [] } = useContacts("all");
  const { data: dealsData } = useDeals("table");
  const deals = dealsData?.deals ?? [];
  const isEdit = Boolean(initial?.id);

  const [form, setForm] = useState<ActivityFormState>(() =>
    buildInitialActivityForm(initial),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const updateField = <K extends keyof ActivityFormState>(
    key: K,
    value: ActivityFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateActivityForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = buildActivityPayload(form);
      if (isEdit && initial?.id) {
        await api.updateActivity(initial.id, payload);
      } else {
        await api.createActivity(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      setErrors(mapSubmitError(err, "Unable to save activity"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="activity-modal-title" className="modal-title">
            {isEdit ? "Edit activity" : "Log activity"}
          </h2>
          <button
            type="button"
            className="btn-ghost"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit} noValidate>
          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="act-type" className="field-label">
                Type *
              </label>
              <select
                id="act-type"
                className={fieldClass("field-select", errors.type)}
                value={form.type}
                onChange={(e) =>
                  updateField("type", e.target.value as UserActivityType)
                }
              >
                <option value="note">Note</option>
                <option value="call">Call</option>
                <option value="email">Email</option>
              </select>
              <FieldError error={errors.type} />
            </div>

            <div className="field-group">
              <label htmlFor="act-occurred" className="field-label">
                Occurred at
              </label>
              <input
                id="act-occurred"
                type="datetime-local"
                className={fieldClass(
                  "field-input font-mono-num",
                  errors.occurred_at,
                )}
                value={form.occurredAt}
                onChange={(e) => updateField("occurredAt", e.target.value)}
              />
              <FieldError error={errors.occurred_at} />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="act-contact" className="field-label">
                Contact
              </label>
              <select
                id="act-contact"
                className={fieldClass("field-select", errors.contact_id)}
                value={form.contactId}
                onChange={(e) => updateField("contactId", e.target.value)}
              >
                <option value="">None</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <FieldError error={errors.contact_id} />
            </div>

            <div className="field-group">
              <label htmlFor="act-deal" className="field-label">
                Deal
              </label>
              <select
                id="act-deal"
                className={fieldClass("field-select", errors.deal_id)}
                value={form.dealId}
                onChange={(e) => updateField("dealId", e.target.value)}
              >
                <option value="">None</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <FieldError error={errors.deal_id} />
            </div>
          </div>
          <FieldError error={errors.link} />

          <div className="field-group">
            <label htmlFor="act-description" className="field-label">
              Description *
            </label>
            <textarea
              id="act-description"
              rows={3}
              className={fieldClass("field-textarea", errors.description)}
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Summary of call, email, or next step..."
            />
            <FieldError error={errors.description} />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="act-followup-date" className="field-label">
                Follow-up date
              </label>
              <input
                id="act-followup-date"
                type="date"
                className={fieldClass(
                  "field-input font-mono-num",
                  errors.follow_up_date,
                )}
                value={form.followUpDate}
                onChange={(e) => updateField("followUpDate", e.target.value)}
              />
              <FieldError error={errors.follow_up_date} />
            </div>

            <div className="field-group" style={{ justifyContent: "flex-end" }}>
              {form.followUpDate ? (
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13.5,
                    fontWeight: 500,
                    paddingBottom: 9,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.followUpDone}
                    onChange={(e) =>
                      updateField("followUpDone", e.target.checked)
                    }
                  />
                  Follow-up completed
                </label>
              ) : null}
            </div>
          </div>

          {errors.form ? (
            <div className="field-error">{errors.form}</div>
          ) : null}

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {getSubmitLabel(submitting, isEdit)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
