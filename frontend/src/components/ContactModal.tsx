import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { api, extractFieldErrors } from "../api/client";
import { useInvalidateCrm, useOrganizations } from "../api/hooks";
import { isValidEmail, type ContactStatus } from "../lib/format";

export interface ContactModalInitial {
  id?: number;
  name?: string;
  status?: ContactStatus;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  organization_id?: number | null;
}

interface ContactFormState {
  name: string;
  status: ContactStatus;
  organizationId: string;
  jobTitle: string;
  email: string;
  phone: string;
}

function buildInitialContactForm(
  initial?: ContactModalInitial | null,
): ContactFormState {
  return {
    name: initial?.name ?? "",
    status: initial?.status ?? "lead",
    organizationId: initial?.organization_id
      ? String(initial.organization_id)
      : "",
    jobTitle: initial?.job_title ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
  };
}

function validateContactForm(form: ContactFormState): Record<string, string> {
  const nextErrors: Record<string, string> = {};
  if (!form.name.trim()) nextErrors.name = "Contact name is required";
  if (!isValidEmail(form.email)) {
    nextErrors.email = "Enter a valid email address";
  }
  return nextErrors;
}

function buildContactPayload(form: ContactFormState) {
  return {
    name: form.name.trim(),
    status: form.status,
    organization_id: form.organizationId ? Number(form.organizationId) : null,
    job_title: form.jobTitle.trim() || null,
    email: form.email.trim() || null,
    phone: form.phone.trim() || null,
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
  return isEdit ? "Save changes" : "Create contact";
}

export function ContactModal({
  isOpen,
  initial,
  onClose,
}: {
  isOpen: boolean;
  initial?: ContactModalInitial | null;
  onClose: () => void;
}) {
  const invalidate = useInvalidateCrm();
  const { data: organizations = [] } = useOrganizations();
  const isEdit = Boolean(initial?.id);

  const [form, setForm] = useState<ContactFormState>(() =>
    buildInitialContactForm(initial),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const updateField = <K extends keyof ContactFormState>(
    key: K,
    value: ContactFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateContactForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = buildContactPayload(form);
      if (isEdit && initial?.id) {
        await api.updateContact(initial.id, payload);
      } else {
        await api.createContact(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      setErrors(mapSubmitError(err, "Unable to save contact"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="contact-modal-title" className="modal-title">
            {isEdit ? "Edit contact" : "New contact"}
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
            <label htmlFor="contact-name" className="field-label">
              Name *
            </label>
            <input
              id="contact-name"
              className={fieldClass("field-input", errors.name)}
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Jordan Lee"
            />
            <FieldError error={errors.name} />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="contact-status" className="field-label">
                Status *
              </label>
              <select
                id="contact-status"
                className={fieldClass("field-select", errors.status)}
                value={form.status}
                onChange={(e) =>
                  updateField("status", e.target.value as ContactStatus)
                }
              >
                <option value="lead">Lead</option>
                <option value="qualified">Qualified</option>
                <option value="customer">Customer</option>
              </select>
              <FieldError error={errors.status} />
            </div>

            <div className="field-group">
              <label htmlFor="contact-org" className="field-label">
                Organization
              </label>
              <select
                id="contact-org"
                className={fieldClass("field-select", errors.organization_id)}
                value={form.organizationId}
                onChange={(e) => updateField("organizationId", e.target.value)}
              >
                <option value="">Standalone (no organization)</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
              <FieldError error={errors.organization_id} />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="contact-email" className="field-label">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                className={fieldClass("field-input", errors.email)}
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="jordan@company.com"
              />
              <FieldError error={errors.email} />
            </div>

            <div className="field-group">
              <label htmlFor="contact-phone" className="field-label">
                Phone
              </label>
              <input
                id="contact-phone"
                className={fieldClass("field-input", errors.phone)}
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="+1 (555) 019-2834"
              />
              <FieldError error={errors.phone} />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="contact-title" className="field-label">
              Job title
            </label>
            <input
              id="contact-title"
              className={fieldClass("field-input", errors.job_title)}
              value={form.jobTitle}
              onChange={(e) => updateField("jobTitle", e.target.value)}
              placeholder="VP of Operations"
            />
            <FieldError error={errors.job_title} />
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
