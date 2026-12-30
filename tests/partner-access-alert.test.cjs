const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const { resolve } = require('node:path');
const source = buildSync({ entryPoints: [resolve(__dirname, '../src/content/partnerAccessAlert.ts')], bundle: true, write: false, platform: 'node', format: 'cjs' }).outputFiles[0].text;

function inDays(days) { const date = new Date(); date.setDate(date.getDate() + days); return date; }
function access(expiration) { return { email: 'partner@example.com', accessStartDate: '2026-01-01T00:00:00.000Z', accessExpirationDate: expiration.toISOString() }; }

function harness({ path = '/app/record/1/x', reply, status = 200, stored = {} } = {}) {
  const requests = [];
  const timers = [];
  class Element {
    constructor() { this.children = []; this.parts = {}; this.events = {}; }
    attachShadow() { this.root = new Element(); return this.root; }
    querySelector(selector) { return this.parts[selector] ??= new Element(); }
    addEventListener(type, listener) { this.events[type] = listener; }
    appendChild(child) { child.parent = this; this.children.push(child); }
    remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
  }
  const body = new Element();
  const sandbox = {
    module: { exports: {} }, Date, console: { warn() {} },
    location: { pathname: path },
    document: { body, createElement: () => new Element() },
    localStorage: { getItem: key => stored[key] ?? null, setItem(key, value) { stored[key] = value; } },
    setTimeout(callback, ms) { timers.push({ callback, ms }); },
    fetch: async (url, options) => {
      requests.push({ url, ...options });
      if (reply instanceof Error) throw reply;
      return { ok: status === 200, status, json: async () => reply };
    },
  };
  vm.runInNewContext(source, sandbox);
  return {
    api: sandbox.module.exports, requests, stored, timers,
    alerts: () => body.children.map(host => host.root.parts['[data-message]'].textContent),
    close: () => body.children[0].root.parts.button.events.click(),
  };
}

test('names the days left and the date the way Fireberry writes it', () => {
  const { api } = harness();
  const now = new Date(2027, 2, 16, 18, 0);
  const text = (...date) => api.expiryMessage(new Date(...date), now);
  assert.equal(text(2027, 2, 28, 9, 0), 'גישת השותף תפוג בעוד 12 ימים (28/03/2027)');
  assert.equal(text(2027, 2, 18, 9, 0), 'גישת השותף תפוג בעוד יומיים (18/03/2027)');
  assert.equal(text(2027, 2, 17, 9, 0), 'גישת השותף תפוג מחר (17/03/2027)');
  assert.equal(text(2027, 2, 16, 23, 0), 'גישת השותף תפוג היום (16/03/2027)');
  assert.equal(text(2027, 2, 16, 9, 0), 'גישת השותף פגה ב-16/03/2027');
});

test('two weeks means 14 calendar days, whatever the hour', () => {
  const { api } = harness();
  const now = new Date(2027, 2, 16, 23, 59);
  assert.ok(api.expiryMessage(new Date(2027, 2, 30, 23, 59), now));
  assert.equal(api.expiryMessage(new Date(2027, 2, 31, 0, 1), now), null);
  assert.equal(api.expiryMessage(new Date('not a date'), now), null);
});

test('warns after one same-origin read that uses the session cookie', async () => {
  const h = harness({ reply: access(inDays(10)) });
  await h.api.checkPartnerAccess();
  assert.equal(h.alerts().length, 1);
  assert.match(h.alerts()[0], /בעוד 10 ימים/);
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].url, '/api/v3/settings/security/partner-access');
  assert.equal(h.requests[0].credentials, 'include');
  assert.equal(h.requests[0].method ?? 'GET', 'GET');
});

test('hides by itself after 5 seconds, without silencing the next page', async () => {
  const h = harness({ reply: access(inDays(5)) });
  await h.api.checkPartnerAccess();
  assert.equal(h.alerts().length, 1);
  assert.deepEqual(h.timers.map(timer => timer.ms), [5000]);
  h.timers[0].callback();
  assert.deepEqual(h.alerts(), []);
  assert.deepEqual(h.stored, {});
});

test('shows from 14 days before the expiry and not a day earlier', async () => {
  const onTime = harness({ reply: access(inDays(14)) });
  await onTime.api.checkPartnerAccess();
  assert.equal(onTime.alerts().length, 1);
  const h = harness({ reply: access(inDays(15)) });
  await h.api.checkPartnerAccess();
  assert.deepEqual(h.alerts(), []);
});

test('never disturbs the page when there is no partner access or the check fails', async () => {
  const revoked = { ...access(inDays(1)), email: null };
  for (const options of [{ reply: {} }, { reply: null }, { reply: revoked }, { reply: access(inDays(1)), status: 403 }, { reply: new Error('offline') }]) {
    const h = harness(options);
    await h.api.checkPartnerAccess();
    assert.deepEqual(h.alerts(), []);
  }
});

test('does not ask on the login pages', async () => {
  for (const path of ['/app/partneraccess', '/app/partneraccess/5', '/app/login', '/app/login/']) {
    const h = harness({ path, reply: access(inDays(1)) });
    await h.api.checkPartnerAccess();
    assert.equal(h.requests.length, 0, path);
  }
});

test('closing hides it for this expiry only, until the site storage is cleared by the next login', async () => {
  const reply = access(inDays(5));
  const h = harness({ reply });
  await h.api.checkPartnerAccess();
  h.close();
  assert.deepEqual(h.alerts(), []);

  const samePageLater = harness({ reply, stored: h.stored });
  await samePageLater.api.checkPartnerAccess();
  assert.deepEqual(samePageLater.alerts(), []);

  const otherCustomer = harness({ reply: access(inDays(6)), stored: h.stored });
  await otherCustomer.api.checkPartnerAccess();
  assert.equal(otherCustomer.alerts().length, 1);

  const nextLogin = harness({ reply, stored: {} });
  await nextLogin.api.checkPartnerAccess();
  assert.equal(nextLogin.alerts().length, 1);
});
