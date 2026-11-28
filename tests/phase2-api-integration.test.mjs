import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Simulated browser storage
const storageMap = new Map();
global.localStorage = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear(),
};
global.sessionStorage = {
  getItem: (k) => (storageMap.has('__sess_' + k) ? storageMap.get('__sess_' + k) : null),
  setItem: (k, v) => storageMap.set('__sess_' + k, String(v)),
  removeItem: (k) => storageMap.delete('__sess_' + k),
  clear: () => storageMap.clear(),
};

class MockElement {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._innerHTML = '';
    this._textContent = '';
    this.dataset = {};
    this.style = {};
    this.listeners = {};
    this.classList = {
      classes: new Set(),
      add: (c) => this.classList.classes.add(c),
      remove: (c) => this.classList.classes.delete(c),
      contains: (c) => this.classList.classes.has(c),
      toggle: (c) => (this.classList.classes.has(c) ? this.classList.classes.delete(c) : this.classList.classes.add(c)),
    };
  }
  get textContent() { return this._textContent || this._innerHTML; }
  set textContent(val) {
    this._textContent = String(val);
    this._innerHTML = String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) { this._innerHTML = String(val); }
  appendChild(child) {
    this.children.push(child);
    if (child._innerHTML) this._innerHTML += child._innerHTML;
  }
  addEventListener(evt, fn) {
    this.listeners[evt] = this.listeners[evt] || [];
    this.listeners[evt].push(fn);
  }
  removeEventListener() {}
  setAttribute() {}
  getAttribute() { return null; }
  remove() {}
  click() {}
  focus() {}
}

const appElement = new MockElement('div');
const domListeners = {};
global.document = {
  getElementById: (id) => (id === 'app' ? appElement : new MockElement('div')),
  querySelectorAll: () => [],
  querySelector: () => new MockElement('div'),
  createElement: (tag) => new MockElement(tag),
  addEventListener: (evt, fn) => {
    domListeners[evt] = domListeners[evt] || [];
    domListeners[evt].push(fn);
  },
  removeEventListener: () => {},
  body: new MockElement('body'),
  referrer: '',
};
global.window = global;
global.location = { hash: '', reload: () => {} };
global.matchMedia = () => ({ matches: false });
Object.defineProperty(global, 'navigator', {
  value: { onLine: true, userAgent: 'node-phase2-test' },
  configurable: true,
});
global.CustomEvent = class CustomEvent {
  constructor(name, options = {}) {
    this.name = name;
    this.detail = options.detail;
  }
};
global.dispatchEvent = () => true;
const windowListeners = {};
global.addEventListener = (evt, fn) => {
  windowListeners[evt] = windowListeners[evt] || [];
  windowListeners[evt].push(fn);
};

// Track any forbidden IndexedDB accesses with pre-seeded local prototype records
const idbCounters = {
  open: 0,
  get: 0,
  getAll: 0,
  put: 0,
  bulkPut: 0,
  clear: 0,
  count: 0,
  getByIndex: 0,
};
function resetIdbCounters() {
  Object.keys(idbCounters).forEach(k => { idbCounters[k] = 0; });
}
function totalIdbCalls() {
  return Object.values(idbCounters).reduce((a, b) => a + b, 0);
}

const staleIndexedDbData = {
  students: [{ id: 'stu_idb_1', schoolId: 'school_kasif', studentNo: '9999', firstName: 'Eski', lastName: 'IndexedDB', class: '9-Z' }],
  order_records: [{ id: 'rec_idb_1', schoolId: 'school_kasif', studentId: 'stu_idb_1', category: 'kilik-kiyafet', status: 'active' }],
  observations: [{ id: 'obs_idb_1', schoolId: 'school_kasif', studentId: 'stu_idb_1', description: 'Eski yerel gözlem' }],
  support_cases: [{ id: 'case_idb_1', schoolId: 'school_kasif', studentId: 'stu_idb_1', status: 'open', privateSessionNotes: 'ESKİ YEREL GİZLİ NOT' }],
  admin_actions: [{ id: 'act_idb_1', schoolId: 'school_kasif', studentId: 'stu_idb_1', actionType: 'warning' }],
  audit_logs: [{ id: 'aud_idb_1', schoolId: 'school_kasif', action: 'LEGACY_LOG' }],
};

global.Database = {
  STORES: {
    SCHOOLS: 'schools',
    ACADEMIC_YEARS: 'academic_years',
    STAFF: 'staff',
    CLASSES: 'classes',
    STUDENTS: 'students',
    ORDER_RECORDS: 'order_records',
    OBSERVATIONS: 'observations',
    SUPPORT_CASES: 'support_cases',
    ACTIONS: 'admin_actions',
    AUDIT_LOGS: 'audit_logs',
  },
  open: async () => { idbCounters.open++; return true; },
  get: async (store) => { idbCounters.get++; return (staleIndexedDbData[store] || [])[0] || null; },
  getAll: async (store) => { idbCounters.getAll++; return staleIndexedDbData[store] || []; },
  put: async () => { idbCounters.put++; },
  bulkPut: async () => { idbCounters.bulkPut++; },
  clear: async () => { idbCounters.clear++; },
  count: async (store) => { idbCounters.count++; return (staleIndexedDbData[store] || []).length; },
  getByIndex: async (store) => { idbCounters.getByIndex++; return staleIndexedDbData[store] || []; },
};

let mockFetchImpl = async () => {
  throw new TypeError('Fetch not configured');
};
global.fetch = (...args) => mockFetchImpl(...args);

function loadScript(relPath) {
  const code = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
  vm.runInThisContext(code, { filename: relPath });
}

loadScript('js/seed-data.js');
loadScript('js/ui.js');
loadScript('js/status-engine.js');
loadScript('js/auth.js');
loadScript('js/api-client.js');
loadScript('js/schools.js');
loadScript('js/students.js');
loadScript('js/records.js');
loadScript('js/admin-actions.js');
loadScript('js/dashboard.js');
loadScript('js/router.js');
loadScript('js/counselor.view.js');
loadScript('js/admin.view.js');
loadScript('js/teacher.view.js');
loadScript('js/student.view.js');
loadScript('js/app.js');

function mockJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

let toastLog = [];
global.UI.showToast = (msg, type) => {
  toastLog.push({ msg, type });
};

const results = [];
async function runCase(id, name, fn) {
  toastLog = [];
  resetIdbCounters();
  storageMap.clear();
  try {
    await fn();
    assert(totalIdbCalls() === 0, `IndexedDB modülü çağrıldı! (${JSON.stringify(idbCounters)})`);
    results.push({ id, name, status: 'PASS' });
    console.log(`✓ [${id}] ${name}: PASS`);
  } catch (err) {
    results.push({ id, name, status: 'FAIL', error: err.message });
    console.error(`✗ [${id}] ${name}: FAIL -> ${err.message}`);
  }
}

async function loginAs(role = 'admin', schoolId = 'school_kasif') {
  const prevFetch = mockFetchImpl;
  const userObj = {
    id: role === 'admin' ? 1 : (role === 'counselor' ? 2 : 3),
    username: `mock_${role}`,
    displayName: role === 'admin' ? 'Ali Vural' : (role === 'counselor' ? 'Selin Rehber' : 'Ayşe Öğretmen'),
    role,
    schoolId,
    schoolName: schoolId === 'school_kasif' ? 'Kaşif Kalkavan Anadolu Lisesi' : 'Atatürk Fen Lisesi',
  };
  mockFetchImpl = async (url) => {
    if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: `csrf_${role}_1` });
    if (url.endsWith('/auth/login.php')) return mockJsonResponse(200, { user: userObj, csrfToken: `csrf_${role}_rot` });
    if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
    return mockJsonResponse(404, { error: 'Not mocked' });
  };
  await Auth.login(userObj.username, 'ValidStrongPass#2026');
  mockFetchImpl = prevFetch;
  return userObj;
}

async function main() {
  console.log('========================================================================');
  console.log(' ODİS AŞAMA 2 — VERİ API ENTEGRASYON TESTLERİ (NODE VM + MOCK FETCH)  ');
  console.log('========================================================================\n');

  // Bootstrap Router once
  mockFetchImpl = async (url) => {
    if (url.endsWith('/auth/me.php')) return mockJsonResponse(200, { user: null });
    return mockJsonResponse(404, {});
  };
  for (const fn of (domListeners['DOMContentLoaded'] || [])) {
    await fn();
  }

  // T2-01: ApiClient GET options & query encoding
  await runCase('T2-01', 'ApiClient GET same-origin, no-store ve query parametreleri', async () => {
    let seenUrl = '';
    let seenOpts = null;
    mockFetchImpl = async (url, opts) => {
      seenUrl = url;
      seenOpts = opts;
      return mockJsonResponse(200, { students: [] });
    };
    await ApiClient.get('students/index.php', { q: 'Ahmet', class: '10-A', empty: '' });
    assert(seenUrl === './backend/api/students/index.php?q=Ahmet&class=10-A', `Beklenmeyen URL: ${seenUrl}`);
    assert(seenOpts.credentials === 'same-origin', 'credentials same-origin olmalı');
    assert(seenOpts.cache === 'no-store', 'cache no-store olmalı');
    assert(seenOpts.method === 'GET', 'Metot GET olmalı');
  });

  // T2-02: ApiClient mutating methods require X-CSRF-Token
  await runCase('T2-02', 'ApiClient POST/PUT/PATCH/DELETE zorunlu X-CSRF-Token doğrulaması', async () => {
    await loginAs('admin');
    const seenHeaders = [];
    mockFetchImpl = async (url, opts) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'fresh_csrf_tok' });
      seenHeaders.push({ method: opts.method, csrf: opts.headers['X-CSRF-Token'] });
      return mockJsonResponse(200, { success: true });
    };
    await ApiClient.post('students/delete.php', { id: 'stu_1' });
    await ApiClient.put('dummy/update.php', { id: 1 });
    await ApiClient.patch('dummy/patch.php', { id: 1 });
    await ApiClient.delete('dummy/del.php', { id: 1 });
    assert(seenHeaders.length === 4, '4 mutating istek gönderilmeli');
    assert(seenHeaders.every(h => Boolean(h.csrf)), 'Tüm yazma metotlarında X-CSRF-Token başlığı olmalı');
    await Auth.logout();
  });

  // T2-03: HTTP 401 session expiry handling
  await runCase('T2-03', 'HTTP 401 oturum düşmesi yerel oturumu temizler ve #login açar', async () => {
    await loginAs('teacher');
    mockFetchImpl = async () => mockJsonResponse(401, { error: 'Oturum süresi doldu.' });
    let caught = null;
    try {
      await Students.getAll();
    } catch (err) {
      caught = err;
    }
    assert(caught && caught.status === 401 && caught.code === 'UNAUTHORIZED', '401 ApiError fırlatılmalı');
    assert(Auth.isLoggedIn() === false, 'Yerel oturum temizlenmeli');
    assert(window.location.hash === '#login', 'Kullanıcı #login rotasına yönlendirilmeli');
  });

  // T2-04: HTTP 419 CSRF invalidation + token refresh
  await runCase('T2-04', 'HTTP 419 CSRF geçersizliği önbelleği sıfırlar ve yeni token alır', async () => {
    await loginAs('admin');
    let postCall = 0;
    let csrfRefreshCalls = 0;
    let secondCsrfHeader = '';
    mockFetchImpl = async (url, opts) => {
      if (url.endsWith('/auth/csrf.php')) {
        csrfRefreshCalls++;
        return mockJsonResponse(200, { csrfToken: `refreshed_csrf_${csrfRefreshCalls}` });
      }
      if (url.endsWith('/students/delete.php')) {
        postCall++;
        if (postCall === 1) return mockJsonResponse(419, { error: 'CSRF geçersiz.' });
        secondCsrfHeader = opts.headers['X-CSRF-Token'];
        return mockJsonResponse(200, { success: true });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };

    let err419 = null;
    try {
      await Students.delete('stu_1');
    } catch (e) {
      err419 = e;
    }
    assert(err419 && err419.status === 419 && err419.code === 'CSRF_INVALID', '419 CSRF_INVALID dönmeli');
    await Students.delete('stu_1');
    assert(csrfRefreshCalls === 1, '419 sonrası auth/csrf.php yeniden çağrılmalı');
    assert(secondCsrfHeader === 'refreshed_csrf_1', 'İkinci istek taze CSRF belirtecini göndermeli');
    await Auth.logout();
  });

  // T2-05: 403/404/422/429/500 & network error resilience without IDB fallback
  await runCase('T2-05', 'HTTP 403/404/422/429/500 ve ağ hatası IndexedDB fallback olmadan yönetilir', async () => {
    for (const [status, expectedCode] of [[403, 'FORBIDDEN'], [404, 'NOT_FOUND'], [422, 'VALIDATION_ERROR'], [429, 'RATE_LIMITED'], [500, 'SERVER_ERROR']]) {
      mockFetchImpl = async () => mockJsonResponse(status, { error: `Err ${status}` });
      let err = null;
      try { await ApiClient.get('test.php'); } catch (e) { err = e; }
      assert(err && err.status === status && err.code === expectedCode, `${status} -> ${expectedCode} bekleniyordu`);
    }
    mockFetchImpl = async () => { throw new TypeError('Failed to fetch'); };
    let netErr = null;
    try { await Students.getAll(); } catch (e) { netErr = e; }
    assert(netErr && netErr.isNetworkError === true && netErr.code === 'NETWORK_ERROR', 'Ağ hatası NETWORK_ERROR dönmeli');
  });

  // T2-06: Schools single-school enforcement & removal of DEFAULT_SCHOOLS
  await runCase('T2-06', 'Schools API entegrasyonu, DEFAULT_SCHOOLS kaldırımı ve çapraz okul engeli', async () => {
    assert(!('DEFAULT_SCHOOLS' in Schools), 'Schools.DEFAULT_SCHOOLS kaldırılmış olmalı');
    await loginAs('admin', 'school_kasif');
    mockFetchImpl = async (url) => {
      if (url.endsWith('/schools/index.php')) {
        return mockJsonResponse(200, { school: { id: 'school_kasif', code: 'KKAL-34', name: 'Kaşif Kalkavan Anadolu Lisesi', active: 1 } });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const active = await Schools.getActiveSchool();
    const all = await Schools.getAll();
    assert(active.id === 'school_kasif' && all.length === 1, 'Yalnızca oturum okulu dönmeli');

    let switchErr = null;
    try { await Schools.setActiveSchool('school_ataturk'); } catch (e) { switchErr = e; }
    assert(switchErr && switchErr.status === 403 && switchErr.code === 'SCHOOL_SWITCH_FORBIDDEN', 'Başka okula geçiş 403 vermeli');
    await Auth.logout();
  });

  // T2-07: AcademicYears GET normalization & session-only view selection
  await runCase('T2-07', 'AcademicYears GET normalizasyonu ve localStorage bağımsızlığı', async () => {
    assert(!('DEFAULT_ACADEMIC_YEARS' in AcademicYears), 'DEFAULT_ACADEMIC_YEARS kaldırılmış olmalı');
    AcademicYears.clearViewingYearCache();
    await loginAs('admin', 'school_kasif');
    mockFetchImpl = async (url) => {
      if (url.endsWith('/academic-years/index.php')) {
        return mockJsonResponse(200, {
          academicYears: [
            { id: 'ay_2526', schoolId: 'school_kasif', code: '2025-2026', label: '2025-2026 Yılı', isCurrent: 0 },
            { id: 'ay_2627', schoolId: 'school_kasif', code: '2026-2027', label: '2026-2027 Yılı', isCurrent: '1' },
          ],
        });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const active = await AcademicYears.getActiveYear();
    assert(active && active.id === 'ay_2627' && active.isCurrent === true && active.name === '2026-2027 Yılı', 'Aktif yıl normalize edilmeli');
    await AcademicYears.selectViewingYear('ay_2526');
    const selected = await AcademicYears.getActiveYear();
    assert(selected.id === 'ay_2526', 'Oturum içi arşiv görünüm seçimi bellekten çalışmalı');
    assert(localStorage.getItem('odis_active_academic_year_school_kasif') === null, 'localStorage yazılmamalı');
    await Auth.logout();
  });

  // T2-08: Client audit write remains 501 NOT_IMPLEMENTED & un-migrated schema 501 fails fast cleanly
  await runCase('T2-08', 'İstemci Audit.log 501 NOT_IMPLEMENTED ve sunucu 501 SCHEMA_MIGRATION_REQUIRED hata yönetimi', async () => {
    let auditFetchCalled = false;
    mockFetchImpl = async () => { auditFetchCalled = true; return mockJsonResponse(200, {}); };
    let auditErr = null;
    try { await Audit.log({ action: 'CLIENT_FORGED' }); } catch (e) { auditErr = e; }
    assert(auditErr && auditErr.code === 'NOT_IMPLEMENTED' && auditErr.status === 501, 'Audit.log 501 NOT_IMPLEMENTED dönmeli');
    assert(auditFetchCalled === false, 'Audit.log için fetch isteği atılmamalı');

    await loginAs('admin', 'school_kasif');
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(501, {
        error: 'Veritabanı şema geçişi bekleniyor.',
        code: 'SCHEMA_MIGRATION_REQUIRED',
      });
    };
    const checks = [
      () => Staff.create({ fullName: 'Test' }),
      () => Staff.update('st1', {}),
      () => StatusEngine.saveThresholds('school_kasif', {}),
      () => StatusEngine.resetThresholds('school_kasif'),
      () => Records.requestCancellation('r1', 'neden'),
      () => Records.reviewCancellation('r1', 'approved'),
      () => Observations.cancel('o1', 'neden'),
      () => AdminActions.cancel('a1', 'neden'),
    ];
    for (const fn of checks) {
      let err = null;
      try { await fn(); } catch (e) { err = e; }
      assert(err && err.code === 'SCHEMA_MIGRATION_REQUIRED' && err.status === 501, `501 SCHEMA_MIGRATION_REQUIRED bekleniyordu: ${fn.toString()}`);
    }
    await Auth.logout();
  });

  // T2-09: Students list/search ignore client schoolId
  await runCase('T2-09', 'Students.getAll & search client schoolId güvenmez ve sunucudan çeker', async () => {
    let seenUrl = '';
    mockFetchImpl = async (url) => {
      seenUrl = url;
      return mockJsonResponse(200, {
        students: [{ id: 'stu_1', schoolId: 'school_kasif', studentNo: '101', firstName: 'Ahmet', lastName: 'Yılmaz', class: '9-A' }],
      });
    };
    const list = await Students.getAll('school_ataturk', 'ay_2627');
    assert(!seenUrl.includes('school_ataturk') && !seenUrl.includes('school_id='), `URL istemci schoolId içermemeli: ${seenUrl}`);
    assert(list.length === 1 && list[0].id === 'stu_1', 'Sunucu verisi dönmeli (IDB stu_idb_1 değil)');
  });

  // T2-10: Students create, update, delete strip client schoolId
  await runCase('T2-10', 'Students create/update/delete istemci schoolId bilgisini temizler ve CSRF kullanır', async () => {
    await loginAs('admin', 'school_kasif');
    const bodies = [];
    mockFetchImpl = async (url, opts) => {
      if (opts.body) bodies.push({ url, body: JSON.parse(opts.body) });
      if (url.endsWith('/students/create.php')) return mockJsonResponse(201, { success: true, student: { id: 'stu_new', schoolId: 'school_kasif', studentNo: '333' } });
      if (url.endsWith('/students/update.php')) return mockJsonResponse(200, { success: true, student: { id: 'stu_new', schoolId: 'school_kasif', class: '10-B' } });
      if (url.endsWith('/students/delete.php')) return mockJsonResponse(200, { success: true, active: 0 });
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const created = await Students.create({ schoolId: 'school_ataturk', studentNo: '333', firstName: 'Elif', lastName: 'Demir', class: '10-a' });
    await Students.update('stu_new', { schoolId: 'school_ataturk', class: '10-b' });
    await Students.delete('stu_new');
    assert(created.id === 'stu_new', 'Oluşturulan öğrenci dönmeli');
    assert(bodies.every(b => !('schoolId' in b.body) && !('school_id' in b.body)), 'Payloadlarda client schoolId olmamalı');
    await Auth.logout();
  });

  // T2-11: Students.getWithStats consumes students/show.php & status calculation
  await runCase('T2-11', 'Students.getWithStats öğrencinin geçmiş kayıt ve durum hesaplamasını backend verisiyle yapar', async () => {
    await loginAs('counselor', 'school_kasif');
    const nowIso = new Date().toISOString();
    mockFetchImpl = async (url) => {
      if (url.includes('/students/show.php?id=stu_1')) {
        return mockJsonResponse(200, {
          student: { id: 'stu_1', schoolId: 'school_kasif', academicYearId: 'ay_2627', studentNo: '101', firstName: 'Ayşe', lastName: 'Kaya', class: '10-A' },
          records: [
            { id: 'r1', studentId: 'stu_1', academicYearId: 'ay_2627', category: 'kilik-kiyafet', status: 'active', dateTime: nowIso },
            { id: 'r2', studentId: 'stu_1', academicYearId: 'ay_2627', category: 'kilik-kiyafet', status: 'active', dateTime: nowIso },
            { id: 'r3', studentId: 'stu_1', academicYearId: 'ay_2627', category: 'kilik-kiyafet', status: 'active', dateTime: nowIso },
          ],
          observations: [{ id: 'o1', description: 'Gözlem', counselorNote: 'Gizli gözlem notu' }],
          cases: [{ id: 'c1', status: 'open', adminResultNote: 'Veli aranacak', privateSessionNotes: [{ note: 'Özel görüşme' }] }],
          actions: [],
        });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const detail = await Students.getWithStats('stu_1', 'ay_2627');
    assert(detail.stats.totalRecords === 3, '3 aktif kayıt sayılmalı');
    assert(detail.status.level === 'orange', '3 aynı kategori kaydı orange eşiğine ulaşmalı');
    assert(detail.supportCases[0].privateSessionNotes.length === 1, 'Counselor özel notları görmeli');
    await Auth.logout();
  });

  // T2-12: KVKK privacy defense-in-depth stripping for teacher & admin in Students.getWithStats
  await runCase('T2-12', 'Students.getWithStats admin/teacher rollerinde sızabilecek privateSessionNotes alanını soyar', async () => {
    await loginAs('admin', 'school_kasif');
    mockFetchImpl = async (url) => {
      if (url.includes('/students/show.php?id=stu_1')) {
        return mockJsonResponse(200, {
          student: { id: 'stu_1', schoolId: 'school_kasif', academicYearId: 'ay_2627' },
          records: [],
          observations: [],
          cases: [{ id: 'c1', status: 'open', adminResultNote: 'Görünebilir özet', privateSessionNotes: [{ note: 'SIZMAMALI' }] }],
          actions: [],
        });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const detail = await Students.getWithStats('stu_1', 'ay_2627');
    assert(detail.supportCases[0].adminResultNote === 'Görünebilir özet', 'İdari not korunmalı');
    assert(!('privateSessionNotes' in detail.supportCases[0]), 'Admin privateSessionNotes görmemeli');
    await Auth.logout();
  });

  // T2-13: In-memory recentlyViewed school isolation
  await runCase('T2-13', 'Students.recentlyViewed yalnızca bellek içinde tutulur ve okul bazlı izoledir', async () => {
    Students.clearRecentlyViewed();
    await loginAs('teacher', 'school_kasif');
    Students.addToRecentlyViewed({ id: 's1', schoolId: 'school_kasif', studentNo: '101', firstName: 'A', lastName: 'B', class: '9-A' });
    Students.addToRecentlyViewed({ id: 's2', schoolId: 'school_ataturk', studentNo: '102', firstName: 'X', lastName: 'Y', class: '9-B' });
    const recent = Students.getRecentlyViewed();
    assert(recent.length === 1 && recent[0].id === 's1', 'Yalnızca aktif okul öğrencisi bellekte saklanmalı');
    assert(storageMap.size === 0, 'localStorage/sessionStorage yazılmamalı');
    await Auth.logout();
  });

  // T2-14: Importer student validation & batch import via PHP endpoints
  await runCase('T2-14', 'Importer öğrenci doğrulama ve toplu aktarım PHP REST API üzerinden çalışır', async () => {
    await loginAs('admin', 'school_kasif');
    let importCalled = false;
    let updateCalled = false;
    mockFetchImpl = async (url, opts) => {
      if (url.endsWith('/students/index.php')) {
        return mockJsonResponse(200, { students: [{ id: 'stu_exist', studentNo: '101', firstName: 'Eski', lastName: 'Soyad', class: '9-A' }] });
      }
      if (url.endsWith('/academic-years/index.php')) {
        return mockJsonResponse(200, { academicYears: [{ id: 'ay_2627', code: '2026-2027', isCurrent: 1 }] });
      }
      if (url.endsWith('/students/import.php')) {
        importCalled = true;
        const body = JSON.parse(opts.body);
        assert(body.students.length === 1 && body.students[0].studentNo === '102', 'Yalnızca yeni öğrenci import.php ye gönderilmeli');
        return mockJsonResponse(200, { success: true, importedCount: 1, errorCount: 0, errors: [] });
      }
      if (url.endsWith('/students/update.php')) {
        updateCalled = true;
        return mockJsonResponse(200, { success: true, student: { id: 'stu_exist' } });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };

    const rows = [
      { _originalRowIndex: 2, 'Öğrenci No': '101', Adı: 'Yeni', Soyadı: 'Ad', Sınıf: '10-A' },
      { _originalRowIndex: 3, 'Öğrenci No': '102', Adı: 'Elif', Soyadı: 'Çelik', Sınıf: '9-B' },
      { _originalRowIndex: 4, 'Öğrenci No': '', Adı: 'Hata', Soyadı: 'Yok', Sınıf: '9-B' },
    ];
    const validation = await Importer.validateStudentsImport(rows, { studentNo: 'Öğrenci No', firstName: 'Adı', lastName: 'Soyadı', class: 'Sınıf' });
    assert(validation.validNew.length === 1 && validation.validUpdates.length === 1 && validation.rejected.length === 1, 'Doğrulama ayrımı doğru olmalı');
    const summary = await Importer.commitStudentImport(validation);
    assert(importCalled && updateCalled, 'import.php ve update.php çağrılmalı');
    assert(summary.insertedCount === 1 && summary.updatedCount === 1 && summary.rejectedCount === 1, 'Aktarım özeti doğru dönmeli');
    await Auth.logout();
  });

  // T2-15: Records query filtering & recent mapping
  await runCase('T2-15', 'Records.getAll & getRecentWithStudents sunucu filtrelerini doğru iletir', async () => {
    let seenUrl = '';
    mockFetchImpl = async (url) => {
      seenUrl = url;
      return mockJsonResponse(200, {
        records: [{ id: 'rec_1', studentId: 'stu_1', schoolId: 'school_kasif', studentNo: '101', firstName: 'Can', lastName: 'Koç', studentClass: '11-A', category: 'sac', status: 'active', dateTime: new Date().toISOString() }],
      });
    };
    const recent = await Records.getRecentWithStudents(10, { academicYearId: 'ay_2627', category: 'sac', class: '11-A', repeatCondition: 'repeat_only' });
    assert(seenUrl.includes('academic_year_id=ay_2627') && seenUrl.includes('category=sac') && seenUrl.includes('repeat_only=1'), `Sunucu query eksik: ${seenUrl}`);
    assert(recent[0].student && recent[0].student.firstName === 'Can', 'Öğrenci alt nesnesi eşlenmeli');
  });

  // T2-16: Records.create 409 duplicate warning & confirmed duplicate submission
  await runCase('T2-16', 'Records.create HTTP 409 mükerrer uyarısı ve duplicateReason ile onaylı kayıt', async () => {
    await loginAs('teacher', 'school_kasif');
    let attempt = 0;
    let secondBody = null;
    mockFetchImpl = async (url, opts) => {
      if (url.endsWith('/records/create.php')) {
        attempt++;
        const payload = JSON.parse(opts.body);
        assert(!('schoolId' in payload), 'client schoolId temizlenmeli');
        if (attempt === 1) {
          return mockJsonResponse(409, { error: 'Aynı gün aynı kategori mevcut.', isDuplicateWarning: true, existingRecord: { id: 'r_old' } });
        }
        secondBody = payload;
        return mockJsonResponse(201, { success: true, record: { id: 'r_dup', isDuplicateConfirmed: true } });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };

    let dupErr = null;
    try { await Records.create({ studentId: 'stu_1', category: 'arma', schoolId: 'school_ataturk' }); } catch (e) { dupErr = e; }
    assert(dupErr && dupErr.status === 409 && dupErr.data.isDuplicateWarning === true, '409 duplicate warning dönmeli');

    const confirmed = await Records.create({ studentId: 'stu_1', category: 'arma', isDuplicateConfirmed: true, duplicateReason: 'Nöbetçi öğretmen ikinci uyarı' });
    assert(confirmed.id === 'r_dup' && secondBody.isDuplicateConfirmed === true && secondBody.duplicateReason.includes('ikinci uyarı'), 'Onaylı mükerrer kaydı iletilmeli');
    await Auth.logout();
  });

  // T2-17: Records.cancel hits PHP endpoint with CSRF
  await runCase('T2-17', 'Records.cancel admin iptal akışı records/cancel.php üzerinden çalışır', async () => {
    await loginAs('admin', 'school_kasif');
    let sentBody = null;
    mockFetchImpl = async (url, opts) => {
      if (url.endsWith('/records/cancel.php')) {
        sentBody = JSON.parse(opts.body);
        return mockJsonResponse(200, { success: true, message: 'İptal edildi.' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const res = await Records.cancel('rec_55', 'Yanlış öğrenci seçimi');
    assert(res.success === true && sentBody.recordId === 'rec_55' && sentBody.reason === 'Yanlış öğrenci seçimi', 'İptal isteği doğru iletilmeli');
    await Auth.logout();
  });

  // T2-18: Observations create/list and counselorNote stripping for non-counselors
  await runCase('T2-18', 'Observations API ve counselorNote rol bazlı gizlilik koruması', async () => {
    await loginAs('teacher', 'school_kasif');
    mockFetchImpl = async (url) => {
      if (url.includes('/observations/index.php')) {
        return mockJsonResponse(200, { observations: [{ id: 'obs_1', studentId: 'stu_1', description: 'Gözlem', counselorNote: 'SIZMAMALI' }] });
      }
      if (url.endsWith('/observations/create.php')) {
        return mockJsonResponse(201, { success: true, observation: { id: 'obs_2' } });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const list = await Observations.getAll({ studentId: 'stu_1' });
    assert(!('counselorNote' in list[0]), 'Teacher counselorNote alanını görmemeli');
    const created = await Observations.create({ studentId: 'stu_1', description: 'İçe kapanıklık gözlemi' });
    assert(created.id === 'obs_2', 'Gözlem PHP endpointiyle oluşturulmalı');
    await Auth.logout();
  });

  // T2-19: SupportCases CRUD & double-layer counseling privacy
  await runCase('T2-19', 'SupportCases KVKK çift katmanlı not gizliliği (admin vs counselor)', async () => {
    await loginAs('admin', 'school_kasif');
    let adminUpdateBody = null;
    mockFetchImpl = async (url, opts) => {
      if (url.includes('/support-cases/index.php')) {
        return mockJsonResponse(200, {
          cases: [{ id: 'case_1', studentId: 'stu_1', status: 'open', adminResultNote: 'İdare bilgilendirildi', privateSessionNotes: [{ note: 'SIZMAMALI' }] }],
        });
      }
      if (url.endsWith('/support-cases/update.php')) {
        adminUpdateBody = JSON.parse(opts.body);
        return mockJsonResponse(200, { success: true, caseId: 'case_1', status: 'in_progress' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const adminCases = await SupportCases.getActiveWithStudents();
    assert(!('privateSessionNotes' in adminCases[0]) && adminCases[0].adminResultNote === 'İdare bilgilendirildi', 'Admin yalnızca adminResultNote görebilmeli');
    await SupportCases.updateStatus('case_1', 'active', 'İdare özet notu', { privateNote: 'Bunu admin gönderememeli' });
    assert(adminUpdateBody.privateNote === '', 'Admin tarafından privateNote gönderimi client seviyesinde boşaltılmalı');
    await Auth.logout();

    await loginAs('counselor', 'school_kasif');
    let counselorUpdateBody = null;
    mockFetchImpl = async (url, opts) => {
      if (url.includes('/support-cases/index.php')) {
        return mockJsonResponse(200, { cases: [{ id: 'case_1', status: 'in_progress', privateSessionNotes: [{ note: 'Gizli görüşme 1' }] }] });
      }
      if (url.endsWith('/support-cases/update.php')) {
        counselorUpdateBody = JSON.parse(opts.body);
        return mockJsonResponse(200, { success: true, caseId: 'case_1', status: 'resolved' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const cCases = await SupportCases.getAll();
    assert(cCases[0].privateSessionNotes.length === 1, 'Counselor özel notları görebilmeli');
    await SupportCases.updateStatus('case_1', 'resolved', 'Gizli seans notu', { adminResultNote: 'Veli bilgilendirildi' });
    assert(counselorUpdateBody.privateNote === 'Gizli seans notu' && counselorUpdateBody.adminResultNote === 'Veli bilgilendirildi', 'Counselor çift katmanlı not ayırabilmeli');
    await Auth.logout();
  });

  // T2-20: AdminActions create/list/student actions/pending count
  await runCase('T2-20', 'AdminActions REST API entegrasyonu ve schoolId temizliği', async () => {
    await loginAs('admin', 'school_kasif');
    const nowIso = new Date().toISOString();
    mockFetchImpl = async (url, opts) => {
      if (url.endsWith('/admin-actions/create.php')) {
        const body = JSON.parse(opts.body);
        assert(!('schoolId' in body), 'AdminActions client schoolId göndermemeli');
        return mockJsonResponse(201, { success: true, action: { id: 'act_1', ...body } });
      }
      if (url.includes('/admin-actions/index.php')) {
        return mockJsonResponse(200, { actions: [{ id: 'act_1', studentId: 'stu_1', actionType: 'parent_call', date: nowIso }] });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const act = await AdminActions.create({ schoolId: 'school_ataturk', studentId: 'stu_1', actionType: 'parent_call' });
    const stuActions = await AdminActions.getStudentActions('stu_1');
    const pendingCount = await AdminActions.getPendingCount();
    assert(act.id === 'act_1' && stuActions.length === 1 && pendingCount === 1, 'İdari işlemler PHP API üzerinden çalışmalı');
    await Auth.logout();
  });

  // T2-21: Audit read-only REST retrieval
  await runCase('T2-21', 'Audit.getAll yalnızca audit/index.php okur ve limit sınırına uyar', async () => {
    let seenUrl = '';
    mockFetchImpl = async (url) => {
      seenUrl = url;
      return mockJsonResponse(200, { auditLogs: [{ id: 1, action: 'LOGIN_SUCCESS' }] });
    };
    const logs = await Audit.getAll(250);
    assert(seenUrl === './backend/api/audit/index.php?limit=100', `Limit 100 ile sınırlandırılmalıydı: ${seenUrl}`);
    assert(logs.length === 1 && logs[0].action === 'LOGIN_SUCCESS', 'Sunucu audit kaydı dönmeli');
  });

  // T2-22: Dashboard stats role branching (admin/counselor -> reports/index.php, teacher -> isolated)
  await runCase('T2-22', 'Dashboard.loadStats rol ayrımı ve reports/index.php entegrasyonu', async () => {
    await loginAs('admin', 'school_kasif');
    mockFetchImpl = async (url) => {
      if (url.includes('/reports/index.php')) {
        return mockJsonResponse(200, {
          summary: { todayOrderCount: 4, repeatOrderStudentCount: 2, activeSupportCases: 3, totalObservations: 7, totalStudents: 120, totalOrderRecords: 19, academicYearId: 'ay_2627' },
          categories: [{ category: 'sac', count: 5 }],
          classes: [{ className: '10-A', count: 4 }],
          cases: [],
          trend: [],
        });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const adminStats = await Dashboard.loadStats('school_ataturk', 'ay_2627');
    assert(adminStats.todayOrderCount === 4 && adminStats.repeatOrderCount === 2 && adminStats.activeSupportCount === 3, 'Admin paneli sunucu raporunu kullanmalı');
    await Auth.logout();

    await loginAs('teacher', 'school_kasif');
    let reportsCalled = false;
    mockFetchImpl = async (url) => {
      if (url.includes('/reports/index.php')) reportsCalled = true;
      if (url.includes('/records/index.php')) return mockJsonResponse(200, { records: [{ id: 'r1', studentId: 's1', status: 'active', dateTime: new Date().toISOString() }] });
      if (url.includes('/observations/index.php')) return mockJsonResponse(200, { observations: [{ id: 'o1' }] });
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(404, {});
    };
    const teacherStats = await Dashboard.loadStats(null, 'ay_2627');
    assert(reportsCalled === false, 'Öğretmen reports/index.php çağırmamalı');
    assert(teacherStats.activeSupportCount === null && teacherStats.todayOrderCount === 1, 'Öğretmene destek vaka sayısı kapalı olmalı');
    await Auth.logout();
  });

  // T2-23: StatusEngine localStorage immunity
  await runCase('T2-23', 'StatusEngine eşikleri localStorage manipülasyonunu yok sayar', async () => {
    localStorage.setItem('odis_thresholds_school_kasif', JSON.stringify({ redMinDays30: 99, greenMaxDays30: 90 }));
    const thresholds = StatusEngine.getThresholds('school_kasif');
    assert(thresholds.greenMaxDays30 === 2 && thresholds.redMinDays30 === 6, 'Sahte localStorage eşikleri yok sayılmalı');
  });

  // T2-24: Views remove DEFAULT_SCHOOLS & cross-school switcher selector
  await runCase('T2-24', 'Görünüm dosyaları DEFAULT_SCHOOLS ve admin-school-select çapraz geçişini içermez', async () => {
    const teacherCode = fs.readFileSync(path.join(ROOT_DIR, 'js/teacher.view.js'), 'utf8');
    const counselorCode = fs.readFileSync(path.join(ROOT_DIR, 'js/counselor.view.js'), 'utf8');
    const adminCode = fs.readFileSync(path.join(ROOT_DIR, 'js/admin.view.js'), 'utf8');
    assert(!teacherCode.includes('DEFAULT_SCHOOLS'), 'teacher.view.js DEFAULT_SCHOOLS içermemeli');
    assert(!counselorCode.includes('DEFAULT_SCHOOLS'), 'counselor.view.js DEFAULT_SCHOOLS içermemeli');
    assert(!adminCode.includes('id="admin-school-select"'), 'admin.view.js okul değiştirme select kutusu kaldırmalı');
    assert(adminCode.includes('id="admin-school-badge"'), 'admin.view.js salt-bilgi okul rozeti kullanmalı');
    assert(!adminCode.includes('Audit.log'), 'admin.view.js istemci Audit.log çağrısı içermemeli');
  });

  // T2-25: Static check that domain modules zero-reference Database.STORES/getAll/put/bulkPut
  await runCase('T2-25', 'Tüm domain veri modülleri IndexedDB Database.* çağrılarından arındırılmıştır', async () => {
    const domainFiles = ['js/api-client.js', 'js/students.js', 'js/records.js', 'js/schools.js', 'js/admin-actions.js', 'js/dashboard.js', 'js/status-engine.js'];
    for (const rel of domainFiles) {
      const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      assert(!/\bDatabase\s*\./.test(src), `${rel} içinde Database.* referansı kalmamalı`);
    }
  });

  // T2-26: Phase 2.1 runtime security gate stays locked until DB migration & live E2E tests pass
  await runCase('T2-26', 'ODIS_RUNTIME_STATUS.dataApiIntegrated = false güvenlik kapısı korunur', async () => {
    assert(window.ODIS_RUNTIME_STATUS.dataApiIntegrated === false, 'dataApiIntegrated canlı DB testi öncesi false kalmalı');
    assert(window.ODIS_RUNTIME_STATUS.productionReady === false, 'productionReady false kalmalı');
    assert(Array.isArray(window.ODIS_RUNTIME_STATUS.pendingIndexedDbModules) && window.ODIS_RUNTIME_STATUS.pendingIndexedDbModules.length === 0, 'Domain modülleri IndexedDB listesinden çıkarılmış olmalı');
    assert(Array.isArray(window.ODIS_RUNTIME_STATUS.pendingLiveDeployment) && window.ODIS_RUNTIME_STATUS.pendingLiveDeployment.length >= 2, 'Canlı yayın önkoşulları kayıtlı olmalı');
    await loginAs('admin', 'school_kasif');
    Router.navigate(Router.ROUTES.ADMIN_DASHBOARD);
    assert(appElement.innerHTML.includes('Korumalı Modüller Geçici Olarak Kilitli'), 'Korumalı modül kilit ekranı canlı API fazına kadar aktif kalmalı');
    await Auth.logout();
  });

  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  console.log('\n========================================================================');
  console.log(`Toplam Senaryo: ${results.length} | PASS: ${passed} | FAIL: ${failed}`);
  console.log('Not: Bu testler Node.js VM içinde mock fetch PHP sözleşmeleri ile çalışmıştır.');
  console.log('========================================================================');
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Phase 2 test fatal error:', err);
  process.exit(1);
});
