import { test } from 'node:test';
import assert from 'node:assert';
import {
  isDue,
  isStale,
  nextAction,
  sortByPriority,
  conversionRates,
  followUpEmail,
} from './insights.js';

const today = new Date('2026-12-25T10:00:00');
const base = {
  company: 'Kite',
  role: 'SDE Intern',
  status: 'Applied',
  appliedDate: '2026-12-20',
  deadline: null,
};

test('flags overdue active applications as due', () => {
  assert.strictEqual(isDue({ ...base, deadline: '2026-12-24' }, today), true);
  assert.strictEqual(isDue({ ...base, status: 'Rejected', deadline: '2026-12-24' }, today), false);
});

test('flags applications applied over 14 days ago with no deadline as stale', () => {
  assert.strictEqual(isStale({ ...base, appliedDate: '2026-12-01' }, today), true);
  assert.strictEqual(isStale(base, today), false);
});

test('suggests the right next action per stage', () => {
  assert.strictEqual(nextAction({ ...base, status: 'Saved' }, today), 'Apply now');
  assert.strictEqual(
    nextAction({ ...base, status: 'Interview', deadline: '2026-12-25' }, today),
    'Interview today — revise',
  );
  assert.strictEqual(nextAction({ ...base, appliedDate: '2026-12-01' }, today), 'Send a follow-up');
});

test('priority sort puts overdue items first and rejected last', () => {
  const sorted = sortByPriority(
    [
      { ...base, company: 'Rejected Co', status: 'Rejected' },
      { ...base, company: 'Calm Co' },
      { ...base, company: 'Overdue Co', deadline: '2026-12-20' },
    ],
    today,
  );
  assert.strictEqual(sorted[0].company, 'Overdue Co');
  assert.strictEqual(sorted[2].company, 'Rejected Co');
});

test('computes pipeline conversion rates', () => {
  const rates = conversionRates({ Saved: 1, Applied: 2, OA: 1, Interview: 1, Offer: 1, Rejected: 1 });
  assert.strictEqual(rates.appliedToOa, 50);
  assert.strictEqual(rates.interviewToOffer, 50);
});

test('generates a personalised follow-up email', () => {
  const email = followUpEmail({ ...base, appliedDate: '2026-12-11' }, 'Demo User', today);
  assert.ok(email.includes('SDE Intern'));
  assert.ok(email.includes('Kite'));
  assert.ok(email.includes('14 days ago'));
});

test('UTC midnight represents the picked calendar date, including offer deadlines', () => {
  assert.ok(isDue({ ...base, status: 'Offer', deadline: '2026-12-25T00:00:00.000Z' }, today));
  assert.ok(!isDue({ ...base, deadline: '2026-12-26T00:00:00.000Z' }, today));
});
