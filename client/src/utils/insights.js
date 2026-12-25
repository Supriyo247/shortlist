// Pure "smart assistant" logic for the dashboard. No API calls here, so every
// function is easy to unit-test and explain: given an application and today's
// date, decide how urgent it is and what the user should do next.

const DAY = 24 * 60 * 60 * 1000;
const ACTIVE = ['Saved', 'Applied', 'OA', 'Interview', 'Offer'];

export function startOfDay(date) {
  // Date inputs are stored by MongoDB at UTC midnight. Keep their calendar day.
  const calendar = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(date);
  const d = new Date(calendar ? date.slice(0, 10) + 'T12:00:00' : date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysUntil(value, today = new Date()) {
  if (!value) return null;
  return Math.round((startOfDay(value) - startOfDay(today)) / DAY);
}

export function daysSince(value, today = new Date()) {
  if (!value) return null;
  return Math.round((startOfDay(today) - startOfDay(value)) / DAY);
}

export function isDue(application, today = new Date()) {
  const days = daysUntil(application.deadline, today);
  return days !== null && days <= 0 && ACTIVE.includes(application.status);
}

export function isStale(application, today = new Date()) {
  // Applied more than 14 days ago with no stage change and no deadline set:
  // probably forgotten by the company, worth a polite follow-up.
  return (
    application.status === 'Applied' &&
    !application.deadline &&
    daysSince(application.appliedDate, today) > 14
  );
}

export function deadlineLabel(application, today = new Date()) {
  const days = daysUntil(application.deadline, today);
  if (days === null) return '—';
  if (!ACTIVE.includes(application.status) && application.status !== 'Offer')
    return formatDay(application.deadline);
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return formatDay(application.deadline);
}

function formatDay(value) {
  return startOfDay(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

// The single most useful next step for an application.
export function nextAction(application, today = new Date()) {
  const days = daysUntil(application.deadline, today);
  if (application.status === 'Rejected') return 'Review feedback';
  if (application.status === 'Offer') {
    return days !== null && days <= 2 ? 'Decide on offer now' : 'Compare & decide';
  }
  if (days !== null && days < 0) return 'Follow up — overdue';
  if (days === 0) {
    if (application.status === 'Interview') return 'Interview today — revise';
    if (application.status === 'OA') return 'Finish the OA today';
    return 'Due today — act now';
  }
  if (isStale(application, today)) return 'Send a follow-up';
  if (application.status === 'Saved') return 'Apply now';
  if (application.status === 'OA') return 'Prepare for OA';
  if (application.status === 'Interview') return 'Prepare for interview';
  return 'Wait & track';
}

// Higher score = needs attention sooner. Used by the Priority sort.
export function priorityScore(application, today = new Date()) {
  if (application.status === 'Rejected') return -100;
  let score = 0;
  const days = daysUntil(application.deadline, today);
  if (days !== null) {
    if (days < 0) score += 100 + Math.min(Math.abs(days), 30);
    else if (days === 0) score += 90;
    else if (days <= 3) score += 60 - days * 5;
    else if (days <= 7) score += 30;
  }
  if (application.status === 'Offer') score += 50;
  if (application.status === 'Interview') score += 35;
  if (application.status === 'OA') score += 25;
  if (isStale(application, today)) score += 40;
  return score;
}

export function sortByPriority(applications, today = new Date()) {
  return [...applications].sort((a, b) => priorityScore(b, today) - priorityScore(a, today));
}

// Pipeline conversion: of everyone who reached a stage, how many moved on?
export function conversionRates(counts) {
  const reached = (stages) => stages.reduce((sum, stage) => sum + (counts[stage] || 0), 0);
  const applied = reached(['Applied', 'OA', 'Interview', 'Offer', 'Rejected']);
  const oa = reached(['OA', 'Interview', 'Offer']);
  const interview = reached(['Interview', 'Offer']);
  const offer = counts.Offer || 0;
  const pct = (part, whole) => (whole === 0 ? null : Math.round((part / whole) * 100));
  return {
    appliedToOa: pct(oa, applied),
    oaToInterview: pct(interview, oa),
    interviewToOffer: pct(offer, interview),
  };
}

export function stipendInsights(applications) {
  const values = applications.map((a) => a.stipend).filter((v) => typeof v === 'number' && v > 0);
  if (values.length === 0) return { highest: null, average: null };
  return {
    highest: Math.max(...values),
    average: Math.round(values.reduce((sum, v) => sum + v, 0) / values.length),
  };
}

export function findDuplicate(applications, company, role, ignoreId = null) {
  const normalise = (text) => text.trim().toLowerCase();
  return applications.find(
    (a) =>
      a._id !== ignoreId &&
      normalise(a.company) === normalise(company) &&
      normalise(a.role) === normalise(role),
  );
}

// A polite, ready-to-send follow-up email for a stale application.
export function followUpEmail(application, userName, today = new Date()) {
  const days = daysSince(application.appliedDate, today);
  const when = days === null ? 'recently' : `${days} days ago`;
  return [
    `Subject: Following up on my application for ${application.role} at ${application.company}`,
    '',
    'Hello,',
    '',
    `I hope you are well. I applied for the ${application.role} position at ${application.company} ${when}, and I wanted to politely follow up on the status of my application.`,
    '',
    'I remain very interested in the opportunity and would be happy to share any additional information that would help your evaluation.',
    '',
    'Thank you for your time and consideration.',
    '',
    'Best regards,',
    userName || 'Your name',
  ].join('\n');
}
