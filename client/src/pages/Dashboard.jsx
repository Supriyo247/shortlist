import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge, { STATUSES } from '../components/StatusBadge';
import ApplicationModal from '../components/ApplicationModal';
import {
  isDue, isStale, deadlineLabel, nextAction, sortByPriority,
  conversionRates, stipendInsights, followUpEmail,
} from '../utils/insights';

const STAGE_COLORS = {
  Saved: '#8a97a8', Applied: '#5b84d6', OA: '#d9a441',
  Interview: '#9a72d6', Offer: '#3d9d74', Rejected: '#d98a6a',
};

function initials(company) {
  return company.trim().charAt(0).toUpperCase() || '?';
}

export default function Dashboard() {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [sort, setSort] = useState('priority');
  const [dueOnly, setDueOnly] = useState(false);
  const [modal, setModal] = useState(null); // null | 'new' | application object
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [listRes, statsRes] = await Promise.all([
        api.get('/applications', { params: { search, status: stage, sort: sort === 'priority' ? 'newest' : sort } }),
        api.get('/applications/stats'),
      ]);
      setApplications(listRes.data.applications);
      setStats(statsRes.data);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, stage, sort]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const visible = useMemo(() => {
    let list = applications;
    if (dueOnly) list = list.filter((a) => isDue(a) || isStale(a));
    if (sort === 'priority') list = sortByPriority(list);
    return list;
  }, [applications, dueOnly, sort]);

  const attentionCount = useMemo(
    () => applications.filter((a) => isDue(a) || isStale(a)).length,
    [applications]
  );
  const rates = stats ? conversionRates(stats.counts) : null;
  const stipends = useMemo(() => stipendInsights(applications), [applications]);

  async function handleDelete(application) {
    if (!window.confirm(`Delete your ${application.company} application?`)) return;
    try {
      await api.delete(`/applications/${application._id}`);
      setNotice(`${application.company} deleted.`);
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function copyFollowUp(application) {
    try {
      await navigator.clipboard.writeText(followUpEmail(application, user.name));
      setNotice(`Follow-up email for ${application.company} copied — paste it into your mail app.`);
    } catch {
      setError('Could not copy automatically. Open the application and copy the notes instead.');
    }
  }

  if (loading && !stats) return <p className="page-message">Loading your shortlist…</p>;

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Applications</h1>
          <p className="muted">
            {stats?.total ?? 0} total
            {attentionCount > 0 && <> · <strong className="attention-text">{attentionCount} {attentionCount === 1 ? 'needs' : 'need'} attention</strong></>}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
          + Add application
        </button>
      </div>

      {error && <p className="alert">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      {stats && (
        <div className="pipeline-card">
          <div className="pipeline-bar" aria-hidden="true">
            {STATUSES.map((item) => (
              <span
                key={item}
                style={{
                  background: STAGE_COLORS[item],
                  flexGrow: Math.max(stats.counts[item], 0.001),
                }}
              />
            ))}
          </div>
          <div className="pipeline-stats">
            {STATUSES.map((item) => (
              <button
                type="button"
                key={item}
                className={`pipeline-stat ${stage === item ? 'selected' : ''}`}
                onClick={() => setStage(stage === item ? '' : item)}
                title={`Filter by ${item}`}
              >
                <span className="dot" style={{ background: STAGE_COLORS[item] }} />
                <span className="pipeline-label">{item}</span>
                <span className="pipeline-count">{stats.counts[item]}</span>
              </button>
            ))}
          </div>
          <div className="insights-row">
            <span>Applied → OA <strong>{rates.appliedToOa ?? '—'}%</strong></span>
            <span>OA → Interview <strong>{rates.oaToInterview ?? '—'}%</strong></span>
            <span>Interview → Offer <strong>{rates.interviewToOffer ?? '—'}%</strong></span>
            <span>Highest stipend <strong>{stipends.highest ? `₹${stipends.highest.toLocaleString('en-IN')}/mo` : '—'}</strong></span>
            <span>Average stipend <strong>{stipends.average ? `₹${stipends.average.toLocaleString('en-IN')}/mo` : '—'}</strong></span>
          </div>
        </div>
      )}

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search role, company or location"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className={`btn ${dueOnly ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setDueOnly(!dueOnly)}
        >
          ◔ Due now{attentionCount > 0 ? ` (${attentionCount})` : ''}
        </button>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort applications">
          <option value="priority">Smart priority</option>
          <option value="newest">Newest first</option>
          <option value="deadline">Deadline first</option>
          <option value="appliedDate">Recently applied</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          <h2>No applications found</h2>
          <p className="muted">Try a different search or filter, or add your first application.</p>
          <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
            + Add application
          </button>
        </div>
      ) : (
        <div className="table-card">
          <div className="table-head" aria-hidden="true">
            <span>Position</span><span>Stage</span><span>Follow-up</span><span>Next action</span><span />
          </div>
          {visible.map((application) => (
            <div className="table-row" key={application._id}>
              <button type="button" className="row-main" onClick={() => setModal(application)}>
                <span className="avatar">{initials(application.company)}</span>
                <span className="row-text">
                  <strong>{application.role}</strong>
                  <span className="muted">
                    {application.company}
                    {application.location ? ` · ${application.location}` : ''}
                    {application.stipend ? ` · ₹${application.stipend.toLocaleString('en-IN')}/mo` : ''}
                  </span>
                </span>
              </button>
              <span><StatusBadge status={application.status} /></span>
              <span className={isDue(application) ? 'due-text' : 'muted'}>
                {deadlineLabel(application)}
              </span>
              <span className="next-action">{nextAction(application)}</span>
              <span className="row-actions">
                {(isStale(application) || isDue(application)) && (
                  <button type="button" className="mini-btn" title="Copy follow-up email"
                    onClick={() => copyFollowUp(application)}>✉</button>
                )}
                {application.jobUrl && (
                  <a className="mini-btn" href={application.jobUrl} target="_blank" rel="noreferrer" title="Open job link">↗</a>
                )}
                <button type="button" className="mini-btn danger" title="Delete"
                  onClick={() => handleDelete(application)}>🗑</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <ApplicationModal
          application={modal === 'new' ? null : modal}
          existing={applications}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); setNotice('Application saved.'); load(); }}
        />
      )}
    </section>
  );
}
