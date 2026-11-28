import {beforeEach, test} from 'node:test';
import assert from 'node:assert/strict';
import {handleApi} from '../src/backend/http.js';
import {resetMemory} from '../src/backend/memory.js';

beforeEach(() => resetMemory());
const api = (method, pathname, token, body) => handleApi({
  method, pathname, body, headers: token ? {authorization:`Bearer ${token}`} : {}
});
const loginAdmin = () => api('POST','/api/auth/login',null,
  {email:'admin@queuesmart.local',password:'admin1234'}).body.token;
const register = (name, email) => api('POST','/api/auth/register',null,
  {name,email,password:'password123',confirm:'password123'}).body.token;

test('reports are restricted to administrators', () => {
  const user = register('Student', 'student@example.com');
  assert.equal(api('POST','/api/reports').status, 401);
  assert.equal(api('POST','/api/reports',user,{}).status, 403);
});

test('report includes customer history, service activity, and usage statistics', () => {
  const first = register('First Student', 'first@example.com');
  const second = register('Second Student', 'second@example.com');
  api('POST','/api/queues/advising',first,{priority:'normal'});
  api('POST','/api/queues/tech',second,{priority:'high'});
  const staff = loginAdmin();
  api('POST','/api/queues/advising/serve',staff);

  const result = api('POST','/api/reports',staff,{});
  assert.equal(result.status, 200);
  assert.equal(result.body.statistics.totalParticipations, 2);
  assert.equal(result.body.statistics.uniqueUsers, 2);
  assert.equal(result.body.statistics.usersServed, 1);
  assert.ok(Number.isFinite(result.body.statistics.averageWaitMinutes));
  assert.deepEqual(result.body.entries.map(entry => entry.name).sort(), ['First Student','Second Student']);
  assert.equal(result.body.entries.find(entry => entry.email === 'first@example.com').status, 'Served');
  assert.equal(result.body.entries.find(entry => entry.email === 'second@example.com').status, 'Waiting');
  assert.equal(result.body.services.find(service => service.id === 'advising').served, 1);
  assert.equal(result.body.services.find(service => service.id === 'tech').waiting, 1);
});

test('reports support service and date filters and validate invalid filters', () => {
  const user = register('Student', 'student@example.com');
  api('POST','/api/queues/advising',user,{});
  const staff = loginAdmin();
  const today = new Date().toISOString().slice(0, 10);
  const filtered = api('POST','/api/reports',staff,{serviceId:'advising',from:today,to:today});
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.entries.length, 1);
  assert.deepEqual(filtered.body.services.map(service => service.id), ['advising']);
  assert.equal(api('POST','/api/reports',staff,{serviceId:'missing'}).status, 400);
  assert.equal(api('POST','/api/reports',staff,{from:'2026-12-01',to:'2026-01-01'}).status, 400);
  assert.equal(api('POST','/api/reports',staff,[]).status, 400);
});
