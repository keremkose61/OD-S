import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function createDomStubs() {
  const storage = new Map();
  global.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
    clear: () => storage.clear(),
  };
  global.sessionStorage = {
    getItem: (k) => (storage.has(`s_${k}`) ? storage.get(`s_${k}`) : null),
    setItem: (k, v) => storage.set(`s_${k}`, String(v)),
    removeItem: (k) => storage.delete(`s_${k}`),
    clear: () => storage.clear(),
  };

  class StubEl {
    constructor(tag = 'div', id = '') {
      this.tagName = tag.toUpperCase();
      this.id = id;
      this.children = [];
      this._innerHTML = '';
      this._textContent = '';
      this.dataset = {};
      this.style = {};
      this.value = '';
      this.classList = {
        classes: new Set(),
        add: (c) => this.classList.classes.add(c),
        remove: (c) => this.classList.classes.delete(c),
        contains: (c) => this.classList.classes.has(c),
        toggle: (c) => (this.classList.classes.has(c) ? this.classList.classes.delete(c) : this.classList.classes.add(c)),
      };
    }
    set textContent(v) {
      this._textContent = String(v);
      this._innerHTML = String(v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
    get textContent() { return this._textContent; }
    set innerHTML(v) { this._innerHTML = String(v); }
    get innerHTML() { return this._innerHTML; }
    appendChild(c) { this.children.push(c); this._innerHTML += c._innerHTML || ''; return c; }
    addEventListener() {}
    removeEventListener() {}
    setAttribute() {}
    getAttribute() { return null; }
    remove() {}
    click() {}
  }

  const byId = new Map();
  const appEl = new StubEl('div', 'app');
  byId.set('app', appEl);

  global.document = {
    getElementById: (id) => {
      if (!byId.has(id)) byId.set(id, new StubEl('div', id));
      return byId.get(id);
    },
    querySelectorAll: () => [],
    querySelector: () => new StubEl('div'),
    createElement: (tag) => new StubEl(tag),
    addEventListener: () => {},
    removeEventListener: () => {},
    body: new StubEl('body'),
  };
  global.window = global;
  global.location = { hash: '', reload: () => {} };
  global.CustomEvent = class CustomEvent {
    constructor(type, opts = {}) { this.type = type; this.detail = opts.detail; }
  };
  global.dispatchEvent = () => true;
  global.confirm = () => true;
  global.prompt = (_msg, def) => def || 'Test';
  global.Database = undefined;

  return { appEl };
}

const { appEl } = createDomStubs();

let mockFetchHandler = async () => ({ ok: true, status: 200, json: async () => ({}) });
global.fetch = async (url, opts = {}) => mockFetchHandler(url, opts);

function loadJs(relPath) {
  const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  vm.runInThisContext(code, { filename: relPath });
}

loadJs('js/seed-data.js');
loadJs('js/ui.js');
loadJs('js/status-engine.js');
loadJs('js/auth.js');
loadJs('js/api-client.js');
loadJs('js/schools.js');
loadJs('js/students.js');
loadJs('js/records.js');
loadJs('js/admin-actions.js');
loadJs('js/dashboard.js');
loadJs('js/router.js');
loadJs('js/student.view.js');
loadJs('js/teacher.view.js');
loadJs('js/admin.view.js');
loadJs('js/counselor.view.js');

function resJson(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

test('T-001: Auth ve Rol Bazli Erisim Kontrolleri (Teacher/Counselor/Admin)', async () => {
  mockFetchHandler = async (url) => {
    const u = String(url);
    if (u.endsWith('/auth/csrf.php')) return resJson(200, { csrfToken: 'csrf_unit_1' });
    if (u.endsWith('/auth/login.php')) {
      return resJson(200, {
        user: { id: 10, username: 't1', displayName: 'Öğretmen Bir', role: 'teacher', schoolId: 'school_kasif' },
        csrfToken: 'csrf_unit_2',
      });
    }
    if (u.endsWith('/auth/logout.php')) return resJson(200, { success: true });
    return resJson(404, { error: 'Not found' });
  };

  await Auth.login('t1', 'pass');
  assert.equal(Auth.getCurrentUser().role, 'teacher');
  assert.equal(Auth.canManageSystem(), false);
  assert.equal(Auth.canViewPrivateCounselingNotes(), false);

  await assert.doesNotReject(async () => {
    const rendered = await renderAdminDashboard('home');
    assert.equal(rendered, undefined);
  });
});

test('T-002: StatusEngine Dinamik Esik, redSameCatDays, Cancelled AdminAction ve postAdminWindowDays', () => {
  const ref = new Date('2026-12-01T12:00:00Z');

  // 1) Green (2 active + 1 cancelled ignored)
  const resGreen = StatusEngine.calculateStatus([
    { id: 'r1', category: 'sac', dateTime: '2026-11-28T09:00:00Z', status: 'active' },
    { id: 'r2', category: 'arma', dateTime: '2026-11-29T09:00:00Z', status: 'active' },
    { id: 'r3', category: 'sac', dateTime: '2026-11-30T09:00:00Z', status: 'cancelled' },
  ], [], { referenceDate: ref });
  assert.equal(resGreen.level, 'green');

  // 2) Orange same-category threshold (3 inside 14 days)
  const resOrangeCat = StatusEngine.calculateStatus([
    { id: 'r1', category: 'sac', dateTime: '2026-11-20T09:00:00Z', status: 'active' },
    { id: 'r2', category: 'sac', dateTime: '2026-11-25T09:00:00Z', status: 'active' },
    { id: 'r3', category: 'sac', dateTime: '2026-11-29T09:00:00Z', status: 'active' },
  ], [], { referenceDate: ref });
  assert.equal(resOrangeCat.level, 'orange');

  // 3) Custom redSameCatDays = 45 catches records at day 35-42 (fixed from hardcoded 30)
  const resCustomRed = StatusEngine.calculateStatus([
    { id: 'r1', category: 'kilik-kiyafet', dateTime: '2026-10-20T09:00:00Z', status: 'active' },
    { id: 'r2', category: 'kilik-kiyafet', dateTime: '2026-10-25T09:00:00Z', status: 'active' },
    { id: 'r3', category: 'kilik-kiyafet', dateTime: '2026-10-28T09:00:00Z', status: 'active' },
    { id: 'r4', category: 'kilik-kiyafet', dateTime: '2026-11-05T09:00:00Z', status: 'active' },
    { id: 'r5', category: 'kilik-kiyafet', dateTime: '2026-11-10T09:00:00Z', status: 'active' },
  ], [], {
    referenceDate: ref,
    thresholds: { ...StatusEngine.DEFAULT_THRESHOLDS, redSameCatDays: 45, redSameCatCount: 5 },
  });
  assert.equal(resCustomRed.level, 'red');
  assert.ok(resCustomRed.reasons.some(r => r.includes('Son 45 günde')));

  // 4) Cancelled admin actions must NOT trigger isPostAdminRepeat
  const resCancelledAction = StatusEngine.calculateStatus(
    [{ id: 'r1', category: 'sac', dateTime: '2026-11-29T09:00:00Z', status: 'active' }],
    [{ id: 'a1', date: '2026-11-28T09:00:00Z', status: 'cancelled' }],
    { referenceDate: ref }
  );
  assert.equal(resCancelledAction.isPostAdminRepeat, false);

  // 5) postAdminWindowDays strictly enforced
  const resOutsideWindow = StatusEngine.calculateStatus(
    [{ id: 'r1', category: 'sac', dateTime: '2026-11-30T09:00:00Z', status: 'active' }],
    [{ id: 'a1', date: '2026-11-10T09:00:00Z', status: 'active' }],
    { referenceDate: ref, thresholds: { ...StatusEngine.DEFAULT_THRESHOLDS, postAdminWindowDays: 10 } }
  );
  assert.equal(resOutsideWindow.isPostAdminRepeat, false);

  const resInsideWindow = StatusEngine.calculateStatus(
    [{ id: 'r1', category: 'sac', dateTime: '2026-11-18T09:00:00Z', status: 'active' }],
    [{ id: 'a1', date: '2026-11-10T09:00:00Z', status: 'active' }],
    { referenceDate: ref, thresholds: { ...StatusEngine.DEFAULT_THRESHOLDS, postAdminWindowDays: 10 } }
  );
  assert.equal(resInsideWindow.isPostAdminRepeat, true);

  // 6) renderStatusPill safely encodes apostrophes inside onclick
  const pillHtml = StatusEngine.renderStatusPill({
    level: 'green',
    label: 'Normal Takip',
    icon: '🟢',
    dotClass: 'status-dot-green',
    pillClass: 'status-pill-green',
    reasons: ["Ali'nin 'test' gerekçesi <script>"],
    isPostAdminRepeat: false,
  });
  assert.ok(pillHtml.includes('%27'), 'Apostrophes in reasons must be escaped to %27 inside onclick');
  assert.ok(!pillHtml.includes("Ali'nin"), 'Unescaped apostrophe must not appear in onclick attribute');
});

test('T-003: Records Normalizasyonu, Batch Deduplication, Observation & Support Status Mapping', async () => {
  const apiCalls = [];
  mockFetchHandler = async (url, opts = {}) => {
    const parsed = new URL(String(url), 'http://localhost');
    const body = opts.body ? JSON.parse(opts.body) : {};
    apiCalls.push({ path: parsed.pathname + parsed.search, body });

    if (parsed.pathname.endsWith('/records/create.php')) {
      return resJson(201, {
        success: true,
        record: {
          id: 'rec_1',
          studentId: body.studentId,
          category: body.category,
          academicYearId: body.academicYearId || 'ay_1',
          status: 'active',
        },
      });
    }
    if (parsed.pathname.endsWith('/observations/create.php')) {
      return resJson(201, { success: true, observation: { id: 'obs_1', ...body } });
    }
    if (parsed.pathname.endsWith('/support-cases/update.php')) {
      return resJson(200, { success: true });
    }
    if (parsed.pathname.endsWith('/academic-years/index.php')) {
      return resJson(200, { academicYears: [{ id: 'ay_1', code: '2025-2026', isCurrent: 1, active: 1 }] });
    }
    if (parsed.pathname.endsWith('/auth/csrf.php')) return resJson(200, { csrfToken: 'csrf_u' });
    if (parsed.pathname.endsWith('/auth/login.php')) {
      return resJson(200, {
        user: { id: 2, username: 'c1', displayName: 'Rehber', role: 'counselor', schoolId: 's1' },
        csrfToken: 'csrf_u',
      });
    }
    return resJson(200, {});
  };

  await Auth.login('c1', 'pass');

  // Batch deduplication: ['sac', 'arma', 'sac'] must produce only 2 POST requests
  const batchRes = await Records.createBatch({
    studentId: 'stu_1',
    academicYearId: 'ay_2',
    categories: ['sac', 'arma', 'sac'],
  });
  assert.equal(batchRes.length, 2);
  const createCalls = apiCalls.filter(c => c.path.includes('/records/create.php'));
  assert.equal(createCalls.length, 2);
  assert.equal(createCalls[0].body.academicYearId, 'ay_2');

  // Observation forwards verificationStatus, dateTime, needsCounseling
  await Observations.create({
    studentId: 'stu_1',
    category: 'akran-catismasi',
    verificationStatus: 'observed',
    dateTime: '2026-12-01T08:00:00Z',
    needsCounseling: true,
    description: 'Koridor gözlemi',
  });
  const obsCall = apiCalls.find(c => c.path.includes('/observations/create.php'));
  assert.equal(obsCall.body.verificationStatus, 'observed');
  assert.equal(obsCall.body.needsCounseling, true);
  assert.equal(obsCall.body.dateTime, '2026-12-01T08:00:00Z');

  // Support status mapping across all SeedData.SUPPORT_STATUSES
  await SupportCases.updateStatus('case_1', 'pending_evaluation', 'Klinik not', { recommendation: 'Veli bilgilendirmesi' });
  await SupportCases.updateStatus('case_1', 'unconfirmed', '', { adminResultNote: 'Sorun saptanmadı' });
  const supCalls = apiCalls.filter(c => c.path.includes('/support-cases/update.php'));
  assert.equal(supCalls[0].body.status, 'in_progress');
  assert.equal(supCalls[0].body.counselorRecommendation, 'Veli bilgilendirmesi');
  assert.equal(supCalls[1].body.status, 'resolved');

  // AcademicYears includeArchived option passes query flag
  await AcademicYears.getAll({ includeArchived: true });
  assert.ok(apiCalls.some(c => c.path.includes('/academic-years/index.php?include_archived=1')));

  // normalizeRecord synthesizes nested fallback cleanly from flat API response
  const norm = Records.normalizeRecord({
    id: 'r99',
    status: 'cancellation_requested',
    cancelReason: 'Yanlış sınıf',
    cancellationRequestedBy: 'Mehmet Öğretmen',
    cancellationDecision: 'pending',
  });
  assert.equal(norm.cancellationRequest.requestedBy, 'Mehmet Öğretmen');
  assert.equal(norm.cancellationRequest.reason, 'Yanlış sınıf');
});

test('T-004: Admin Dashboard DOM Bütünlüğü (Orphan Stat Card Yok + activeYear Null Guvenligi) & XSS', async () => {
  mockFetchHandler = async (url) => {
    const p = new URL(String(url), 'http://localhost').pathname;
    if (p.endsWith('/auth/csrf.php')) return resJson(200, { csrfToken: 'csrf_a' });
    if (p.endsWith('/auth/login.php')) {
      return resJson(200, {
        user: { id: 1, username: 'adm', displayName: 'Müdür', role: 'admin', schoolId: 'school_kasif' },
        csrfToken: 'csrf_a',
      });
    }
    if (p.endsWith('/schools/index.php')) return resJson(200, { activeSchool: { id: 'school_kasif', name: 'Kaşif Lisesi', code: 'KKAL' }, schools: [] });
    if (p.endsWith('/academic-years/index.php')) return resJson(200, { academicYears: [] });
    if (p.endsWith('/students/index.php')) return resJson(200, { students: [] });
    if (p.endsWith('/records/index.php')) return resJson(200, { records: [] });
    if (p.endsWith('/observations/index.php')) return resJson(200, { observations: [] });
    if (p.endsWith('/support-cases/index.php')) return resJson(200, { cases: [] });
    if (p.endsWith('/admin-actions/index.php')) return resJson(200, { actions: [] });
    if (p.endsWith('/settings/thresholds.php')) return resJson(200, { thresholds: StatusEngine.DEFAULT_THRESHOLDS, schemaReady: true });
    return resJson(200, {});
  };

  await Auth.login('adm', 'pass');
  await renderAdminDashboard('home');

  const bodyHtml = global.document.getElementById('admin-body').innerHTML;
  const statCardMatches = bodyHtml.match(/class="stat-card"/g) || [];
  assert.equal(statCardMatches.length, 4, `Expected exactly 4 .stat-card elements inside admin-body, found ${statCardMatches.length}`);
  assert.ok(bodyHtml.includes('Tüm Dönemler'), 'Should fallback safely when activeYear is null');

  // Verify escapeHtml neutralizes XSS vectors
  const escaped = UI.escapeHtml('<img src=x onerror="alert(1)">\'');
  assert.ok(!escaped.includes('<img') && escaped.includes('&lt;img'));
});
