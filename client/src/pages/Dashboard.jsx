import {
  Bookmark,
  Send,
  CodeXml,
  MessagesSquare,
  Trophy,
  CircleX,
  Plus,
  Search,
  AlarmClock,
  Mail,
  ArrowUpRight,
  Trash2,
  List,
  Columns3,
  ChartNoAxesCombined,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge, { STATUSES } from '../components/StatusBadge';
import ApplicationModal from '../components/ApplicationModal';
import {
  isDue,
  isStale,
  deadlineLabel,
  nextAction,
  sortByPriority,
  conversionRates,
  stipendInsights,
  followUpEmail,
} from '../utils/insights';

const icons = [Bookmark, Send, CodeXml, MessagesSquare, Trophy, CircleX];
function percentage(rate) {
  return rate == null ? '—' : rate + '%';
}
function initials(company) {
  return company.trim().charAt(0).toUpperCase() || '?';
}

export default function Dashboard() {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [notice, setNotice] = useState('');
  const [board, setBoard] = useState(false);
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setToday(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timeout);
  }, [notice]);
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [sort, setSort] = useState('priority');
  const [dueOnly, setDueOnly] = useState(false);
  const [modal, setModal] = useState(null); // null | 'new' | application object
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/applications');
      setApplications(data.applications);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const stats = useMemo(
    () => ({
      total: applications.length,
      counts: Object.fromEntries(
        STATUSES.map((status) => [status, applications.filter((a) => a.status === status).length]),
      ),
    }),
    [applications],
  );
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = applications.filter(
      (a) =>
        (!stage || a.status === stage) &&
        (!dueOnly || isDue(a, today) || isStale(a, today)) &&
        [a.company, a.role, a.location].some((v) => v?.toLowerCase().includes(q)),
    );
    if (sort === 'priority') return sortByPriority(list, today);
    if (sort === 'deadline')
      return list.sort((a, b) => (a.deadline || 'z').localeCompare(b.deadline || 'z'));
    if (sort === 'appliedDate')
      return list.sort((a, b) => (b.appliedDate || '').localeCompare(a.appliedDate || ''));
    return list;
  }, [applications, search, stage, dueOnly, sort, today]);
  const attentionCount = applications.filter((a) => isDue(a, today) || isStale(a, today)).length;
  const rates = conversionRates(stats.counts);
  const filtered = Boolean(stage || search || dueOnly);
  function clear() {
    setStage('');
    setSearch('');
    setDueOnly(false);
  }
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
      window.prompt('Copy your follow-up email', followUpEmail(application, user.name));
    }
  }

  function renderRow(application) {
    return (
      <div className="table-row" key={application._id}>
        <button type="button" className="row-main" onClick={() => setModal(application)}>
          <span className={'avatar tone' + (application.company.charCodeAt(0) % 5)}>
            {initials(application.company)}
          </span>
          <span className="row-text">
            <strong>{application.role}</strong>
            <span className="muted">
              {application.company}
              {application.location ? ` · ${application.location}` : ''}
              {application.stipend ? ` · ₹${application.stipend.toLocaleString('en-IN')}/mo` : ''}
            </span>
          </span>
        </button>
        <span>
          <StatusBadge status={application.status} />
        </span>
        <span className={isDue(application) ? 'due-text' : 'muted'}>{deadlineLabel(application)}</span>
        <span className="next-action">{nextAction(application)}</span>
        <span className="row-actions">
          {(isStale(application) || (isDue(application) && application.status === 'Applied')) && (
            <button
              type="button"
              className="mini-btn"
              title="Copy follow-up email"
              onClick={() => copyFollowUp(application)}
            >
              <Mail size={16} />
            </button>
          )}
          {/^https?:\/\//i.test(application.jobUrl) && (
            <a
              className="mini-btn"
              href={application.jobUrl}
              target="_blank"
              rel="noreferrer"
              title="Open job link"
            >
              <ArrowUpRight size={17} />
            </a>
          )}
          <button
            type="button"
            className="mini-btn danger"
            title="Delete"
            onClick={() => handleDelete(application)}
          >
            <Trash2 size={16} />
          </button>
        </span>
      </div>
    );
  }
  if (loading) return <p className="page-message">Loading your shortlist…</p>;

  if (error && !applications.length)
    return (
      <p className="alert" role="alert">
        {error}{' '}
        <button className="btn" onClick={load}>
          Retry
        </button>
      </p>
    );
  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Applications</h1>
          <p className="muted">
            {stats?.total ?? 0} total
            {attentionCount > 0 && (
              <>
                {' '}
                ·{' '}
                <strong className="attention-text">
                  {attentionCount} {attentionCount === 1 ? 'needs' : 'need'} attention
                </strong>
              </>
            )}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
          <Plus size={18} /> Add application
        </button>
      </div>

      {error && (
        <p role="alert" className="alert">
          {error}{' '}
          <button className="btn" onClick={load}>
            Refresh
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}

      {stats && (
        <div className="pipeline-card">
          <div className="pipeline-stats">
            {STATUSES.map((item, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={item}
                  className={'pipeline-stat badge-' + item.toLowerCase()}
                  aria-pressed={stage === item}
                  onClick={() => setStage(stage === item ? '' : item)}
                >
                  <Icon size={18} />
                  <span>{item}</span>
                  <strong>{stats.counts[item]}</strong>
                  <span className="meter">
                    <span style={{ width: (100 * stats.counts[item]) / (stats.total || 1) + '%' }} />
                  </span>
                </button>
              );
            })}
          </div>
          <details>
            <summary>
              <ChartNoAxesCombined size={17} /> Pipeline insights
            </summary>
            <div className="insights-row">
              <span>
                Applied → OA <strong>{percentage(rates.appliedToOa)}</strong>
              </span>
              <span>
                OA → Interview <strong>{percentage(rates.oaToInterview)}</strong>
              </span>
              <span>
                Interview → Offer <strong>{percentage(rates.interviewToOffer)}</strong>
              </span>
              <span>
                Highest stipend{' '}
                <strong>
                  {stipends.highest ? `₹${stipends.highest.toLocaleString('en-IN')}/mo` : '—'}
                </strong>
              </span>
              <span>
                Average stipend{' '}
                <strong>
                  {stipends.average ? `₹${stipends.average.toLocaleString('en-IN')}/mo` : '—'}
                </strong>
              </span>
            </div>
            <small>
              Stage progression is estimated from current statuses. Stipends exclude zero and missing
              values.
            </small>
          </details>
        </div>
      )}

      <div className="toolbar">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search applications"
            type="search"
            placeholder="Search role, company or location"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button
          aria-pressed={dueOnly}
          type="button"
          className={`btn ${dueOnly ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setDueOnly(!dueOnly)}
        >
          <AlarmClock size={16} /> Due now{attentionCount > 0 ? ` (${attentionCount})` : ''}
        </button>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort applications">
          <option value="priority">Smart priority</option>
          <option value="newest">Newest first</option>
          <option value="deadline">Deadline first</option>
          <option value="appliedDate">Recently applied</option>
        </select>
        <div className="views">
          {[List, Columns3].map((Icon, i) => (
            <button
              key={i}
              aria-label={i ? 'Board view' : 'List view'}
              aria-pressed={board === Boolean(i)}
              onClick={() => setBoard(Boolean(i))}
            >
              <Icon size={18} />
            </button>
          ))}
        </div>
      </div>
      {filtered && (
        <div className="filters">
          {visible.length} results <button onClick={clear}>Clear filters</button>
        </div>
      )}
      {visible.length === 0 ? (
        <div className="empty-state">
          <Bookmark size={26} />
          <h2>{filtered ? 'No matches' : 'Track your first opportunity'}</h2>
          <p className="muted">
            {filtered
              ? 'Try another company or clear your filters.'
              : 'Save a role and set a date to follow up.'}
          </p>
          <button className="btn btn-primary" onClick={filtered ? clear : () => setModal('new')}>
            {filtered ? 'Clear filters' : 'Add your first role'}
          </button>
        </div>
      ) : board ? (
        <div className="board">
          {STATUSES.filter((key) => !stage || stage === key).map((key) => {
            const items = visible.filter((a) => a.status === key);
            return (
              <section key={key}>
                <h3>
                  <StatusBadge status={key} />
                  {items.length}
                </h3>
                {items.map(renderRow)}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="table-card">
          <div className="table-head" aria-hidden="true">
            <span>Position</span>
            <span>Stage</span>
            <span>Follow-up</span>
            <span>Next action</span>
            <span />
          </div>
          {visible.map(renderRow)}
        </div>
      )}

      {modal && (
        <ApplicationModal
          application={modal === 'new' ? null : modal}
          existing={applications}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            clear();
            setNotice('Application saved.');
            load();
          }}
        />
      )}
    </section>
  );
}
