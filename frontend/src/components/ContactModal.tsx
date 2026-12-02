import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, extractFieldErrors } from '../api/client';
import { useInvalidateCrm, useOrganizations } from '../api/hooks';
import { isValidEmail, type ContactStatus } from '../lib/format';

export interface ContactModalInitial {
  id?: number;
  name?: string;
  status?: ContactStatus;
  email?: string | null;
  phone?: string | null;
  job_title?: string | null;
  organization_id?: number | null;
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

  const [name, setName] = useState(initial?.name ?? '');
  const [status, setStatus] = useState<ContactStatus>(initial?.status ?? 'lead');
  const [organizationId, setOrganizationId] = useState<string>(
    initial?.organization_id ? String(initial.organization_id) : '',
  );
  const [jobTitle, setJobTitle] = useState(initial?.job_title ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = 'Contact name is required';
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = {
        name: name.trim(),
        status,
        organization_id: organizationId ? Number(organizationId) : null,
        job_title: jobTitle.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
      };
      if (isEdit && initial?.id) {
        await api.updateContact(initial.id, payload);
      } else {
        await api.createContact(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      const serverErrors = extractFieldErrors(err);
      setErrors(
        Object.keys(serverErrors).length > 0
          ? serverErrors
          : { form: err instanceof Error ? err.message : 'Unable to save contact' },
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="contact-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="contact-modal-title" className="modal-title">
            {isEdit ? 'Edit contact' : 'New contact'}
          </h2>
          <button type="button" className="btn-ghost" aria-label="Close dialog" onClick={onClose}>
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
              className={`field-input${errors.name ? ' is-invalid' : ''}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jordan Lee"
            />
            {errors.name ? <span className="field-error">{errors.name}</span> : null}
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="contact-status" className="field-label">
                Status *
              </label>
              <select
                id="contact-status"
                className={`field-select${errors.status ? ' is-invalid' : ''}`}
                value={status}
                onChange={(e) => setStatus(e.target.value as ContactStatus)}
              >
                <option value="lead">Lead</option>
                <option value="qualified">Qualified</option>
                <option value="customer">Customer</option>
              </select>
              {errors.status ? <span className="field-error">{errors.status}</span> : null}
            </div>

            <div className="field-group">
              <label htmlFor="contact-org" className="field-label">
                Organization
              </label>
              <select
                id="contact-org"
                className={`field-select${errors.organization_id ? ' is-invalid' : ''}`}
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
              >
                <option value="">Standalone (no organization)</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
              {errors.organization_id ? (
                <span className="field-error">{errors.organization_id}</span>
              ) : null}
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
                className={`field-input${errors.email ? ' is-invalid' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@company.com"
              />
              {errors.email ? <span className="field-error">{errors.email}</span> : null}
            </div>

            <div className="field-group">
              <label htmlFor="contact-phone" className="field-label">
                Phone
              </label>
              <input
                id="contact-phone"
                className={`field-input${errors.phone ? ' is-invalid' : ''}`}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 019-2834"
              />
              {errors.phone ? <span className="field-error">{errors.phone}</span> : null}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="contact-title" className="field-label">
              Job title
            </label>
            <input
              id="contact-title"
              className={`field-input${errors.job_title ? ' is-invalid' : ''}`}
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="VP of Operations"
            />
            {errors.job_title ? <span className="field-error">{errors.job_title}</span> : null}
          </div>

          {errors.form ? <div className="field-error">{errors.form}</div> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create contact'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
