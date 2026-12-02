import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, extractFieldErrors } from '../api/client';
import { useContacts, useInvalidateCrm, useOrganizations } from '../api/hooks';
import {
  DEAL_STAGES,
  getLocalToday,
  STAGE_META,
  validateProbabilityInput,
  validateWholeDollarsInput,
  type DealStage,
} from '../lib/format';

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
  const { data: contacts = [] } = useContacts('all');
  const isEdit = Boolean(initial?.id);

  const initialStage: DealStage = initial?.stage ?? 'New';
  const [name, setName] = useState(initial?.name ?? '');
  const [organizationId, setOrganizationId] = useState<string>(
    initial?.organization_id ? String(initial.organization_id) : '',
  );
  const [contactId, setContactId] = useState<string>(
    initial?.contact_id ? String(initial.contact_id) : '',
  );
  const [stage, setStage] = useState<DealStage>(initialStage);
  const [valueUsd, setValueUsd] = useState<string>(
    initial?.value_usd !== undefined ? String(initial.value_usd) : '',
  );
  const [probability, setProbability] = useState<string>(
    initial?.probability !== undefined
      ? String(initial.probability)
      : String(STAGE_META[initialStage].probability),
  );
  const [closeDate, setCloseDate] = useState<string>(initial?.close_date ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleStageChange = (nextStage: DealStage) => {
    setStage(nextStage);
    setProbability(String(STAGE_META[nextStage].probability));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = 'Deal name is required';
    if (!organizationId) nextErrors.organization_id = 'Organization is required';
    const valErr = validateWholeDollarsInput(valueUsd);
    if (valErr) nextErrors.value_usd = valErr;
    const probErr = validateProbabilityInput(probability);
    if (probErr) nextErrors.probability = probErr;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const payload = {
        name: name.trim(),
        organization_id: Number(organizationId),
        contact_id: contactId ? Number(contactId) : null,
        stage,
        value_usd: Number(valueUsd.trim()),
        probability: Number(probability.trim()),
        close_date: closeDate.trim() || null,
        today: getLocalToday(),
      };
      if (isEdit && initial?.id) {
        await api.updateDeal(initial.id, payload);
      } else {
        await api.createDeal(payload);
      }
      invalidate();
      onClose();
    } catch (err) {
      const serverErrors = extractFieldErrors(err);
      setErrors(
        Object.keys(serverErrors).length > 0
          ? serverErrors
          : { form: err instanceof Error ? err.message : 'Unable to save deal' },
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="deal-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="deal-modal-title" className="modal-title">
            {isEdit ? 'Edit deal' : 'New deal'}
          </h2>
          <button type="button" className="btn-ghost" aria-label="Close dialog" onClick={onClose}>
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
              className={`field-input${errors.name ? ' is-invalid' : ''}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Annual Platform License"
            />
            {errors.name ? <span className="field-error">{errors.name}</span> : null}
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="deal-org" className="field-label">
                Organization *
              </label>
              <select
                id="deal-org"
                className={`field-select${errors.organization_id ? ' is-invalid' : ''}`}
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
              >
                <option value="">Select organization...</option>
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

            <div className="field-group">
              <label htmlFor="deal-contact" className="field-label">
                Main contact
              </label>
              <select
                id="deal-contact"
                className={`field-select${errors.contact_id ? ' is-invalid' : ''}`}
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
              >
                <option value="">No main contact</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.organization_name ? ` (${c.organization_name})` : ''}
                  </option>
                ))}
              </select>
              {errors.contact_id ? <span className="field-error">{errors.contact_id}</span> : null}
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="deal-stage" className="field-label">
                Stage *
              </label>
              <select
                id="deal-stage"
                className={`field-select${errors.stage ? ' is-invalid' : ''}`}
                value={stage}
                onChange={(e) => handleStageChange(e.target.value as DealStage)}
              >
                {DEAL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st} ({STAGE_META[st].probability}%)
                  </option>
                ))}
              </select>
              {errors.stage ? <span className="field-error">{errors.stage}</span> : null}
            </div>

            <div className="field-group">
              <label htmlFor="deal-value" className="field-label">
                Value (USD) *
              </label>
              <input
                id="deal-value"
                inputMode="numeric"
                className={`field-input font-mono-num${errors.value_usd ? ' is-invalid' : ''}`}
                value={valueUsd}
                onChange={(e) => setValueUsd(e.target.value)}
                placeholder="25000"
              />
              {errors.value_usd ? <span className="field-error">{errors.value_usd}</span> : null}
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
                className={`field-input font-mono-num${errors.probability ? ' is-invalid' : ''}`}
                value={probability}
                onChange={(e) => setProbability(e.target.value)}
                placeholder="50"
              />
              {errors.probability ? (
                <span className="field-error">{errors.probability}</span>
              ) : null}
            </div>

            <div className="field-group">
              <label htmlFor="deal-close-date" className="field-label">
                Expected / actual close date
              </label>
              <input
                id="deal-close-date"
                type="date"
                className={`field-input font-mono-num${errors.close_date ? ' is-invalid' : ''}`}
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
              />
              {errors.close_date ? <span className="field-error">{errors.close_date}</span> : null}
            </div>
          </div>

          {errors.form ? <div className="field-error">{errors.form}</div> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
