import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, extractFieldErrors } from '../api/client';
import { useContacts, useDeals, useInvalidateCrm } from '../api/hooks';
import type { UserActivityType } from '../lib/format';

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

function toDatetimeLocalValue(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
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
  const { data: contacts = [] } = useContacts('all');
  const { data: dealsData } = useDeals('table');
  const deals = dealsData?.deals ?? [];
  const isEdit = Boolean(initial?.id);

  const [type, setType] = useState<UserActivityType>(initial?.type ?? 'note');
  const [contactId, setContactId] = useState<string>(
    initial?.contact_id ? String(initial.contact_id) : '',
  );
  const [dealId, setDealId] = useState<string>(initial?.deal_id ? String(initial.deal_id) : '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [occurredAt, setOccurredAt] = useState(toDatetimeLocalValue(initial?.occurred_at));
  const [followUpDate, setFollowUpDate] = useState(initial?.follow_up_date ?? '');
  const [followUpDone, setFollowUpDone] = useState(Boolean(initial?.follow_up_done));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!description.trim()) nextErrors.description = 'Description is required';
    if (!contactId && !dealId) {
      nextErrors.link = 'Select a contact or a deal for this activity';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = {
        type,
        contact_id: contactId ? Number(contactId) : null,
        deal_id: dealId ? Number(dealId) : null,
        description: description.trim(),
        occurred_at: occurredAt ? `${occurredAt}:00` : null,
        follow_up_date: followUpDate.trim() || null,
        follow_up_done: followUpDate.trim() ? followUpDone : false,
      };
      if (isEdit && initial?.id) {
        await api.updateActivity(initial.id, payload);
      } else {
        await api.createActivity(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      const serverErrors = extractFieldErrors(err);
      setErrors(
        Object.keys(serverErrors).length > 0
          ? serverErrors
          : { form: err instanceof Error ? err.message : 'Unable to save activity' },
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="activity-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="activity-modal-title" className="modal-title">
            {isEdit ? 'Edit activity' : 'Log activity'}
          </h2>
          <button type="button" className="btn-ghost" aria-label="Close dialog" onClick={onClose}>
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
                className={`field-select${errors.type ? ' is-invalid' : ''}`}
                value={type}
                onChange={(e) => setType(e.target.value as UserActivityType)}
              >
                <option value="note">Note</option>
                <option value="call">Call</option>
                <option value="email">Email</option>
              </select>
              {errors.type ? <span className="field-error">{errors.type}</span> : null}
            </div>

            <div className="field-group">
              <label htmlFor="act-occurred" className="field-label">
                Occurred at
              </label>
              <input
                id="act-occurred"
                type="datetime-local"
                className={`field-input font-mono-num${errors.occurred_at ? ' is-invalid' : ''}`}
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
              />
              {errors.occurred_at ? <span className="field-error">{errors.occurred_at}</span> : null}
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="act-contact" className="field-label">
                Contact
              </label>
              <select
                id="act-contact"
                className={`field-select${errors.contact_id ? ' is-invalid' : ''}`}
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
              >
                <option value="">None</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.contact_id ? <span className="field-error">{errors.contact_id}</span> : null}
            </div>

            <div className="field-group">
              <label htmlFor="act-deal" className="field-label">
                Deal
              </label>
              <select
                id="act-deal"
                className={`field-select${errors.deal_id ? ' is-invalid' : ''}`}
                value={dealId}
                onChange={(e) => setDealId(e.target.value)}
              >
                <option value="">None</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              {errors.deal_id ? <span className="field-error">{errors.deal_id}</span> : null}
            </div>
          </div>
          {errors.link ? <span className="field-error">{errors.link}</span> : null}

          <div className="field-group">
            <label htmlFor="act-description" className="field-label">
              Description *
            </label>
            <textarea
              id="act-description"
              rows={3}
              className={`field-textarea${errors.description ? ' is-invalid' : ''}`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summary of call, email, or next step..."
            />
            {errors.description ? <span className="field-error">{errors.description}</span> : null}
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="act-followup-date" className="field-label">
                Follow-up date
              </label>
              <input
                id="act-followup-date"
                type="date"
                className={`field-input font-mono-num${errors.follow_up_date ? ' is-invalid' : ''}`}
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
              {errors.follow_up_date ? (
                <span className="field-error">{errors.follow_up_date}</span>
              ) : null}
            </div>

            <div className="field-group" style={{ justifyContent: 'flex-end' }}>
              {followUpDate ? (
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13.5,
                    fontWeight: 500,
                    paddingBottom: 9,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={followUpDone}
                    onChange={(e) => setFollowUpDone(e.target.checked)}
                  />
                  Follow-up completed
                </label>
              ) : null}
            </div>
          </div>

          {errors.form ? <div className="field-error">{errors.form}</div> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Log activity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
