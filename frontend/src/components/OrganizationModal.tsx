import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, extractFieldErrors } from '../api/client';
import { useInvalidateCrm } from '../api/hooks';
import { isValidHttpUrl } from '../lib/format';

export interface OrganizationModalInitial {
  id?: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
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
  const [name, setName] = useState(initial?.name ?? '');
  const [website, setWebsite] = useState(initial?.website ?? '');
  const [industry, setIndustry] = useState(initial?.industry ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = 'Organization name is required';
    if (!isValidHttpUrl(website)) {
      nextErrors.website = 'Enter a valid URL starting with http:// or https://';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = {
        name: name.trim(),
        website: website.trim() || null,
        industry: industry.trim() || null,
        notes: notes.trim() || null,
      };
      if (isEdit && initial?.id) {
        await api.updateOrganization(initial.id, payload);
      } else {
        await api.createOrganization(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      const serverErrors = extractFieldErrors(err);
      setErrors(
        Object.keys(serverErrors).length > 0
          ? serverErrors
          : { form: err instanceof Error ? err.message : 'Unable to save organization' },
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="org-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="org-modal-title" className="modal-title">
            {isEdit ? 'Edit organization' : 'New organization'}
          </h2>
          <button type="button" className="btn-ghost" aria-label="Close dialog" onClick={onClose}>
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
              className={`field-input${errors.name ? ' is-invalid' : ''}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Manufacturing"
            />
            {errors.name ? <span className="field-error">{errors.name}</span> : null}
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="org-industry" className="field-label">
                Industry
              </label>
              <input
                id="org-industry"
                className={`field-input${errors.industry ? ' is-invalid' : ''}`}
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Manufacturing"
              />
              {errors.industry ? <span className="field-error">{errors.industry}</span> : null}
            </div>

            <div className="field-group">
              <label htmlFor="org-website" className="field-label">
                Website
              </label>
              <input
                id="org-website"
                className={`field-input${errors.website ? ' is-invalid' : ''}`}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
              />
              {errors.website ? <span className="field-error">{errors.website}</span> : null}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="org-notes" className="field-label">
              Notes
            </label>
            <textarea
              id="org-notes"
              rows={3}
              className={`field-textarea${errors.notes ? ' is-invalid' : ''}`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Account background, key initiatives..."
            />
            {errors.notes ? <span className="field-error">{errors.notes}</span> : null}
          </div>

          {errors.form ? <div className="field-error">{errors.form}</div> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create organization'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
