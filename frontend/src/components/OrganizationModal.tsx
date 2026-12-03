import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { api, extractFieldErrors } from "../api/client";
import { useInvalidateCrm } from "../api/hooks";
import { isValidHttpUrl } from "../lib/format";

export interface OrganizationModalInitial {
  id?: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

interface OrganizationFormState {
  name: string;
  website: string;
  industry: string;
  notes: string;
}

function buildInitialOrganizationForm(
  initial?: OrganizationModalInitial | null,
): OrganizationFormState {
  return {
    name: initial?.name ?? "",
    website: initial?.website ?? "",
    industry: initial?.industry ?? "",
    notes: initial?.notes ?? "",
  };
}

function validateOrganizationForm(
  form: OrganizationFormState,
): Record<string, string> {
  const nextErrors: Record<string, string> = {};
  if (!form.name.trim()) nextErrors.name = "Organization name is required";
  if (!isValidHttpUrl(form.website)) {
    nextErrors.website = "Enter a valid URL starting with http:// or https://";
  }
  return nextErrors;
}

function buildOrganizationPayload(form: OrganizationFormState) {
  return {
    name: form.name.trim(),
    website: form.website.trim() || null,
    industry: form.industry.trim() || null,
    notes: form.notes.trim() || null,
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
  return isEdit ? "Save changes" : "Create organization";
}

export function OrganizationModal({
  isOpen,
  initial,
  onClose,
}: {
  isOpen: boolean;
  initial?: OrganizationModalInitial | null;
  onClose: () => void;
}) {
  const invalidate = useInvalidateCrm();
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState<OrganizationFormState>(() =>
    buildInitialOrganizationForm(initial),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const updateField = <K extends keyof OrganizationFormState>(
    key: K,
    value: OrganizationFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateOrganizationForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = buildOrganizationPayload(form);
      if (isEdit && initial?.id) {
        await api.updateOrganization(initial.id, payload);
      } else {
        await api.createOrganization(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      setErrors(mapSubmitError(err, "Unable to save organization"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="org-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="org-modal-title" className="modal-title">
            {isEdit ? "Edit organization" : "New organization"}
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
            <label htmlFor="org-name" className="field-label">
              Name *
            </label>
            <input
              id="org-name"
              className={fieldClass("field-input", errors.name)}
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Acme Manufacturing"
            />
            <FieldError error={errors.name} />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="org-industry" className="field-label">
                Industry
              </label>
              <input
                id="org-industry"
                className={fieldClass("field-input", errors.industry)}
                value={form.industry}
                onChange={(e) => updateField("industry", e.target.value)}
                placeholder="Manufacturing"
              />
              <FieldError error={errors.industry} />
            </div>

            <div className="field-group">
              <label htmlFor="org-website" className="field-label">
                Website
              </label>
              <input
                id="org-website"
                className={fieldClass("field-input", errors.website)}
                value={form.website}
                onChange={(e) => updateField("website", e.target.value)}
                placeholder="https://example.com"
              />
              <FieldError error={errors.website} />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="org-notes" className="field-label">
              Notes
            </label>
            <textarea
              id="org-notes"
              rows={3}
              className={fieldClass("field-textarea", errors.notes)}
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="Account background, key initiatives..."
            />
            <FieldError error={errors.notes} />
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
