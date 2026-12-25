import { useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { STATUSES } from './StatusBadge';
import { findDuplicate } from '../utils/insights';

function toDateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

// One modal handles both adding a new application and editing an existing one.
// The list only changes after the server confirms the write; on failure the
// modal stays open with the error shown, so no typed data is lost.
export default function ApplicationModal({ application, existing = [], onClose, onSaved }) {
  const isEditing = Boolean(application);
  const [form, setForm] = useState(() => ({
    company: application?.company || '',
    role: application?.role || '',
    location: application?.location || '',
    stipend: application?.stipend ?? '',
    status: application?.status || 'Applied',
    appliedDate: toDateInput(application?.appliedDate),
    deadline: toDateInput(application?.deadline),
    jobUrl: application?.jobUrl || '',
    notes: application?.notes || '',
  }));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (event) => setForm({ ...form, [field]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const payload = {
      ...form,
      stipend: form.stipend === '' ? null : Number(form.stipend),
      deadline: form.deadline || null,
      appliedDate: form.appliedDate || undefined,
    };
    try {
      if (isEditing) await api.put(`/applications/${application._id}`, payload);
      else await api.post('/applications', payload);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{isEditing ? 'Edit application' : 'Add application'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {error && <p className="alert">{error}</p>}
        {form.company && form.role &&
          findDuplicate(existing, form.company, form.role, application?._id) && (
            <p className="notice">You already track {form.role} at {form.company}. Saving will create a second entry.</p>
          )}
        <form onSubmit={handleSubmit} className="app-form">
          <label>Company *
            <input required autoFocus value={form.company} onChange={update('company')} placeholder="e.g. Kite" />
          </label>
          <label>Role *
            <input required value={form.role} onChange={update('role')} placeholder="e.g. SDE Intern" />
          </label>
          <label>Location
            <input value={form.location} onChange={update('location')} placeholder="e.g. Bengaluru / Remote" />
          </label>
          <label>Stipend (₹/month)
            <input type="number" min="0" value={form.stipend} onChange={update('stipend')} placeholder="e.g. 50000" />
          </label>
          <label>Stage
            <select value={form.status} onChange={update('status')}>
              {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <label>Applied date
            <input type="date" value={form.appliedDate} onChange={update('appliedDate')} />
          </label>
          <label>Follow-up / deadline
            <input type="date" value={form.deadline} onChange={update('deadline')} />
          </label>
          <label>Job link
            <input type="url" value={form.jobUrl} onChange={update('jobUrl')} placeholder="https://…" />
          </label>
          <label className="full">Notes
            <textarea rows="3" value={form.notes} onChange={update('notes')}
              placeholder="Referral, OA pattern, interview topics…" />
          </label>
          <div className="form-actions full">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Add application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
