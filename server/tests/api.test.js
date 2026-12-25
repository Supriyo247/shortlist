process.env.JWT_SECRET = 'test_secret_for_applytrack';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

let mongo;
let token;
let otherToken;
let applicationId;

before(async () => {
  mongo = await MongoMemoryServer.create({
    binary: { version: '7.0.24' },
    instance: { args: ['--nounixsocket'] },
  });
  await mongoose.connect(mongo.getUri());
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

test('registers a user and returns a token', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email: 'test@example.com', password: 'secret123' });
  assert.strictEqual(res.status, 201);
  assert.ok(res.body.token);
  token = res.body.token;
});

test('rejects registration with an invalid email', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Bad', email: 'not-an-email', password: 'secret123' });
  assert.strictEqual(res.status, 400);
});

test('rejects login with the wrong password', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'test@example.com', password: 'wrong-password' });
  assert.strictEqual(res.status, 401);
});

test('blocks application routes without a token', async () => {
  const res = await request(app).get('/api/applications');
  assert.strictEqual(res.status, 401);
});

test('creates an application for the logged-in user', async () => {
  const res = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({ company: 'Acme Tech', role: 'SDE Intern', status: 'Applied', stipend: 50000 });
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.application.company, 'Acme Tech');
  applicationId = res.body.application._id;
});

test('rejects an application with an invalid status', async () => {
  const res = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({ company: 'Acme Tech', role: 'SDE Intern', status: 'Maybe' });
  assert.strictEqual(res.status, 400);
});

test('updates the application status', async () => {
  const res = await request(app)
    .put(`/api/applications/${applicationId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ company: 'Acme Tech', role: 'SDE Intern', status: 'Interview', stipend: 50000 });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.application.status, 'Interview');
});

test('search finds the application by company name', async () => {
  const res = await request(app)
    .get('/api/applications?search=acme')
    .set('Authorization', `Bearer ${token}`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.count, 1);
});

test('stats counts applications by status', async () => {
  const res = await request(app).get('/api/applications/stats').set('Authorization', `Bearer ${token}`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.total, 1);
  assert.strictEqual(res.body.counts.Interview, 1);
});

test('another user cannot read or delete this application', async () => {
  const registerRes = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Other User', email: 'other@example.com', password: 'secret123' });
  otherToken = registerRes.body.token;

  const readRes = await request(app)
    .get(`/api/applications/${applicationId}`)
    .set('Authorization', `Bearer ${otherToken}`);
  assert.strictEqual(readRes.status, 404);

  const deleteRes = await request(app)
    .delete(`/api/applications/${applicationId}`)
    .set('Authorization', `Bearer ${otherToken}`);
  assert.strictEqual(deleteRes.status, 404);
});

test('owner can delete the application', async () => {
  const res = await request(app)
    .delete(`/api/applications/${applicationId}`)
    .set('Authorization', `Bearer ${token}`);
  assert.strictEqual(res.status, 200);
});

test('rejects duplicate application with the same company and role', async () => {
  const first = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({ company: 'Globex', role: 'Backend Intern', status: 'Applied', stipend: 10000 });
  assert.strictEqual(first.status, 201);

  const res = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({ company: 'Globex', role: 'Backend Intern', status: 'Applied', stipend: 10000 });
  assert.strictEqual(res.status, 409);
  assert.strictEqual(res.body.message, 'You already track Globex - Backend Intern');
});

test('rejects duplicate application case-insensitively', async () => {
  const first = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({ company: 'Initech', role: 'Frontend Intern', status: 'Applied' });
  assert.strictEqual(first.status, 201);

  const res = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({ company: 'initech', role: 'frontend intern', status: 'Applied' });
  assert.strictEqual(res.status, 409);
  assert.strictEqual(res.body.message, 'You already track initech - frontend intern');
});

test('rejects invalid calendar days and links without an HTTP(S) scheme', async () => {
  for (const fields of [
    { deadline: '2026-02-29' },
    { jobUrl: 'ftp://example.com' },
    { jobUrl: 'example.com' },
  ]) {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', 'Bearer ' + token)
      .send({ company: 'Example', role: 'Dev', ...fields });
    assert.strictEqual(res.status, 400);
  }
});
test('validation errors omit submitted passwords', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: 'user@example.org', name: 'Example', password: 'z9x!' });
  assert.strictEqual(res.status, 400);
  assert.ok(!res.text.includes('z9x!'));
});
