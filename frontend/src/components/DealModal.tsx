import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { api, extractFieldErrors } from "../api/client";
import { useContacts, useInvalidateCrm, useOrganizations } from "../api/hooks";
import {
  DEAL_STAGES,
  getLocalToday,
  STAGE_META,
  validateProbabilityInput,
  validateWholeDollarsInput,
  type DealStage,
} from "../lib/format";

export interface DealModalInitial {
  id?: number;
  name?: string;
  organization_id?: number;
  contact_id?: number | null;
  stage?: DealStage;
  value_usd?: number;
  probability?: number;
  close_date?: string | null;
}

interface DealFormState {
  name: string;
  organizationId: string;
  contactId: string;
  stage: DealStage;
  valueUsd: string;
  probability: string;
  closeDate: string;
}

function buildInitialDealForm(
  initial?: DealModalInitial | null,
): DealFormState {
  const initialStage: DealStage = initial?.stage ?? "New";
  return {
    name: initial?.name ?? "",
    organizationId: initial?.organization_id
      ? String(initial.organization_id)
      : "",
    contactId: initial?.contact_id ? String(initial.contact_id) : "",
    stage: initialStage,
    valueUsd: initial?.value_usd !== undefined ? String(initial.value_usd) : "",
    probability:
      initial?.probability !== undefined
        ? String(initial.probability)
        : String(STAGE_META[initialStage].probability),
    closeDate: initial?.close_date ?? "",
  };
}

function validateDealForm(form: DealFormState): Record<string, string> {
  const nextErrors: Record<string, string> = {};
  if (!form.name.trim()) nextErrors.name = "Deal name is required";
  if (!form.organizationId) {
    nextErrors.organization_id = "Organization is required";
  }
  const valErr = validateWholeDollarsInput(form.valueUsd);
  if (valErr) nextErrors.value_usd = valErr;
  const probErr = validateProbabilityInput(form.probability);
  if (probErr) nextErrors.probability = probErr;
  return nextErrors;
}

function buildDealPayload(form: DealFormState) {
  return {
    name: form.name.trim(),
    organization_id: Number(form.organizationId),
    contact_id: form.contactId ? Number(form.contactId) : null,
    stage: form.stage,
    value_usd: Number(form.valueUsd.trim()),
    probability: Number(form.probability.trim()),
    close_date: form.closeDate.trim() || null,
    today: getLocalToday(),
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
  return isEdit ? "Save changes" : "Create deal";
}

export function DealModal({
  isOpen,
  initial,
  onClose,
}: {
  isOpen: boolean;
  initial?: DealModalInitial | null;
  onClose: () => void;
}) {
  const invalidate = useInvalidateCrm();
  const { data: organizations = [] } = useOrganizations();
  const { data: contacts = [] } = useContacts("all");
  const isEdit = Boolean(initial?.id);

  const [form, setForm] = useState<DealFormState>(() =>
    buildInitialDealForm(initial),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const updateField = <K extends keyof DealFormState>(
    key: K,
    value: DealFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleStageChange = (nextStage: DealStage) => {
    setForm((prev) => ({
      ...prev,
      stage: nextStage,
      probability: String(STAGE_META[nextStage].probability),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateDealForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = buildDealPayload(form);
      if (isEdit && initial?.id) {
        await api.updateDeal(initial.id, payload);
      } else {
        await api.createDeal(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      setErrors(mapSubmitError(err, "Unable to save deal"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deal-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="deal-modal-title" className="modal-title">
            {isEdit ? "Edit deal" : "New deal"}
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
          <div className="field-group">
            <label htmlFor="deal-name" className="field-label">
              Deal name *
            </label>
            <input
              id="deal-name"
              className={fieldClass("field-input", errors.name)}
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Annual Platform License"
            />
            <FieldError error={errors.name} />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="deal-org" className="field-label">
                Organization *
              </label>
              <select
                id="deal-org"
                className={fieldClass("field-select", errors.organization_id)}
                value={form.organizationId}
                onChange={(e) => updateField("organizationId", e.target.value)}
              >
                <option value="">Select organization...</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
              <FieldError error={errors.organization_id} />
            </div>

            <div className="field-group">
              <label htmlFor="deal-contact" className="field-label">
                Main contact
              </label>
              <select
                id="deal-contact"
                className={fieldClass("field-select", errors.contact_id)}
                value={form.contactId}
                onChange={(e) => updateField("contactId", e.target.value)}
              >
                <option value="">No main contact</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.organization_name ? ` (${c.organization_name})` : ""}
                  </option>
                ))}
              </select>
              <FieldError error={errors.contact_id} />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="deal-stage" className="field-label">
                Stage *
              </label>
              <select
                id="deal-stage"
                className={fieldClass("field-select", errors.stage)}
                value={form.stage}
                onChange={(e) => handleStageChange(e.target.value as DealStage)}
              >
                {DEAL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st} ({STAGE_META[st].probability}%)
                  </option>
                ))}
              </select>
              <FieldError error={errors.stage} />
            </div>

            <div className="field-group">
              <label htmlFor="deal-value" className="field-label">
                Value (USD) *
              </label>
              <input
                id="deal-value"
                inputMode="numeric"
                className={fieldClass(
                  "field-input font-mono-num",
                  errors.value_usd,
                )}
                value={form.valueUsd}
                onChange={(e) => updateField("valueUsd", e.target.value)}
                placeholder="25000"
              />
              <FieldError error={errors.value_usd} />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="deal-probability" className="field-label">
                Probability (%) *
              </label>
              <input
                id="deal-probability"
                inputMode="numeric"
                className={fieldClass(
                  "field-input font-mono-num",
                  errors.probability,
                )}
                value={form.probability}
                onChange={(e) => updateField("probability", e.target.value)}
                placeholder="50"
              />
              <FieldError error={errors.probability} />
            </div>

            <div className="field-group">
              <label htmlFor="deal-close-date" className="field-label">
                Expected / actual close date
              </label>
              <input
                id="deal-close-date"
                type="date"
                className={fieldClass(
                  "field-input font-mono-num",
                  errors.close_date,
                )}
                value={form.closeDate}
                onChange={(e) => updateField("closeDate", e.target.value)}
              />
              <FieldError error={errors.close_date} />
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
