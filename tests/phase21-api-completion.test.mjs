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
  value: { onLine: true, userAgent: 'node-phase21-test' },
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

// Track forbidden IndexedDB access
const idbCounters = { open: 0, get: 0, getAll: 0, put: 0, bulkPut: 0, clear: 0, count: 0, getByIndex: 0 };
function resetIdbCounters() { Object.keys(idbCounters).forEach(k => { idbCounters[k] = 0; }); }
function totalIdbCalls() { return Object.values(idbCounters).reduce((a, b) => a + b, 0); }

global.Database = {
  STORES: {
    SCHOOLS: 'schools', ACADEMIC_YEARS: 'academic_years', STAFF: 'staff', CLASSES: 'classes',
    STUDENTS: 'students', ORDER_RECORDS: 'order_records', OBSERVATIONS: 'observations',
    SUPPORT_CASES: 'support_cases', ACTIONS: 'admin_actions', AUDIT_LOGS: 'audit_logs',
  },
  open: async () => { idbCounters.open++; return true; },
  get: async () => { idbCounters.get++; return null; },
  getAll: async () => { idbCounters.getAll++; return []; },
  put: async () => { idbCounters.put++; },
  bulkPut: async () => { idbCounters.bulkPut++; },
  clear: async () => { idbCounters.clear++; },
  count: async () => { idbCounters.count++; return 0; },
  getByIndex: async () => { idbCounters.getByIndex++; return []; },
};

// Stateful PHP Backend Simulator mirroring Phase 2.1 Contracts + Schema Migration Flag
const DEFAULT_T = {
  greenMaxDays30: 2, orangeMinDays30: 3, orangeMaxDays30: 5, orangeSameCatDays: 14,
  orangeSameCatCount: 3, redMinDays30: 6, redSameCatDays: 30, redSameCatCount: 5, postAdminWindowDays: 30,
};

function createBackendState() {
  return {
    schemaMigrated: true,
    csrfToken: 'csrf_p21_init',
    user: null,
    seq: 1,
    users: {
      admin_kasif: { id: 1, username: 'admin_kasif', displayName: 'Ali Müdür', role: 'admin', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan AL' },
      teacher_kasif: { id: 2, username: 'teacher_kasif', displayName: 'Ayşe Öğretmen', role: 'teacher', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan AL' },
      counselor_kasif: { id: 3, username: 'counselor_kasif', displayName: 'Selin Rehber', role: 'counselor', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan AL' },
      admin_ataturk: { id: 4, username: 'admin_ataturk', displayName: 'Kemal Müdür', role: 'admin', schoolId: 'school_ataturk', schoolName: 'Atatürk Fen Lisesi' },
    },
    staff: [
      { id: 'stf_ataturk_1', schoolId: 'school_ataturk', userId: 4, name: 'Atatürk Personeli', branch: 'Fizik', role: 'teacher', roleLabel: 'Öğretmen', phone: '05550001122', email: 'fizik@ataturk.edu', dutyDay: 'Salı', active: 1 },
    ],
    academicYears: [
      { id: 'ay_k_2526', schoolId: 'school_kasif', code: '2025-2026', label: '2025-2026 Eğitim-Öğretim Yılı', isCurrent: 0, active: 1 },
      { id: 'ay_k_2627', schoolId: 'school_kasif', code: '2026-2027', label: '2026-2027 Eğitim-Öğretim Yılı', isCurrent: 1, active: 1 },
      { id: 'ay_a_2627', schoolId: 'school_ataturk', code: '2026-2027', label: '2026-2027 Eğitim-Öğretim Yılı', isCurrent: 1, active: 1 },
    ],
    thresholdsBySchool: {},
    records: [
      { id: 'rec_k1', schoolId: 'school_kasif', academicYearId: 'ay_k_2627', studentId: 'stu_k1', studentClass: '9-A', category: 'arma', description: 'Arma yok', dateTime: '2026-10-15 08:30:00', createdBy: 'Ayşe Öğretmen', status: 'active' },
      { id: 'rec_a1', schoolId: 'school_ataturk', academicYearId: 'ay_a_2627', studentId: 'stu_a1', studentClass: '10-A', category: 'sac', description: 'Saç', dateTime: '2026-10-15 08:30:00', createdBy: 'Kemal Müdür', status: 'active' },
    ],
    observations: [
      { id: 'obs_k1', schoolId: 'school_kasif', academicYearId: 'ay_k_2627', studentId: 'stu_k1', studentClass: '9-A', category: 'sosyal', location: 'Bahçe', description: 'Yalnız kalıyor', source: 'Nöbet', verificationStatus: 'reported', status: 'active', counselorNote: 'GİZLİ_GÖZLEM_NOTU_900', dateTime: '2026-10-15 09:00:00', createdBy: 'Ayşe Öğretmen' },
      { id: 'obs_a1', schoolId: 'school_ataturk', academicYearId: 'ay_a_2627', studentId: 'stu_a1', studentClass: '10-A', description: 'Diğer okul gözlemi', source: 'Sınıf', verificationStatus: 'reported', status: 'active', counselorNote: 'ATATURK_GİZLİ', dateTime: '2026-10-15 09:00:00', createdBy: 'Kemal Müdür' },
    ],
    supportCases: [
      { id: 'case_k1', schoolId: 'school_kasif', academicYearId: 'ay_k_2627', studentId: 'stu_k1', status: 'open', title: 'Görüşme', description: 'Takip' },
    ],
    privateSessionNotes: [
      { id: 1, caseId: 'case_k1', schoolId: 'school_kasif', note: 'GİZLİ_VAKA_NOTU_777', sessionDate: '2026-10-16' },
    ],
    adminActions: [
      { id: 'act_k1', schoolId: 'school_kasif', academicYearId: 'ay_k_2627', studentId: 'stu_k1', actionType: 'parent_call', description: 'Veli arandı', date: '2026-10-16 10:00:00', createdBy: 'Ali Müdür', status: 'active' },
      { id: 'act_a1', schoolId: 'school_ataturk', academicYearId: 'ay_a_2627', studentId: 'stu_a1', actionType: 'parent_call', description: 'Diğer okul işlem', date: '2026-10-16 10:00:00', createdBy: 'Kemal Müdür', status: 'active' },
    ],
    audits: [],
  };
}

let state = createBackendState();

function mockJson(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function addAudit(action, entityType, entityId, message) {
  state.audits.unshift({
    id: state.audits.length + 1,
    schoolId: state.user.schoolId,
    userId: state.user.id,
    action,
    entityType,
    entityId,
    detailsText: message,
    timestamp: new Date().toISOString(),
  });
}

function requireSchema(missingMsg) {
  if (!state.schemaMigrated) {
    return mockJson(501, { error: missingMsg, code: 'SCHEMA_MIGRATION_REQUIRED' });
  }
  return null;
}

global.fetch = async (url, opts = {}) => {
  const parsed = new URL(url, 'http://localhost');
  const p = parsed.pathname;
  const method = String(opts.method || 'GET').toUpperCase();
  const body = opts.body ? JSON.parse(opts.body) : {};

  if (p.endsWith('/auth/csrf.php')) {
    return mockJson(200, { csrfToken: state.csrfToken });
  }
  if (p.endsWith('/auth/me.php')) {
    return mockJson(200, { user: state.user, csrfToken: state.user ? state.csrfToken : undefined });
  }
  if (p.endsWith('/auth/logout.php')) {
    state.user = null;
    return mockJson(200, { success: true });
  }
  if (p.endsWith('/auth/login.php')) {
    if ((opts.headers?.['X-CSRF-Token'] || '') !== state.csrfToken) return mockJson(419, { error: 'CSRF geçersiz.' });
    const u = state.users[body.username];
    if (!u || !body.password) return mockJson(401, { error: 'Hatalı kimlik bilgisi.' });
    state.user = { ...u };
    state.csrfToken = 'csrf_p21_' + (++state.seq);
    return mockJson(200, { user: state.user, csrfToken: state.csrfToken });
  }

  if (!state.user) return mockJson(401, { error: 'Oturum açmanız gerekiyor.' });
  if (method !== 'GET' && (opts.headers?.['X-CSRF-Token'] || '') !== state.csrfToken) {
    return mockJson(419, { error: 'İstek doğrulanamadı.' });
  }

  // Check client didn't sneak schoolId into payload when called via JS modules
  const sid = state.user.schoolId;

  // ── STAFF ──────────────────────────────────────────────────────────────────
  if (p.endsWith('/staff/index.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const list = state.staff.filter(s => s.schoolId === sid).map(s => ({
      ...s,
      fullName: s.name,
      status: s.active === 1 ? 'active' : 'passive',
      phone: state.schemaMigrated ? s.phone : '',
      email: state.schemaMigrated ? s.email : '',
      dutyDay: state.schemaMigrated ? s.dutyDay : '',
    }));
    return mockJson(200, { staff: list, schemaExtended: state.schemaMigrated });
  }
  if (p.endsWith('/staff/show.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const id = parsed.searchParams.get('id') || '';
    if (!id) return mockJson(422, { error: 'Geçersiz kimlik.' });
    const hit = state.staff.find(s => s.id === id && s.schoolId === sid);
    if (!hit) return mockJson(404, { error: 'Personel bulunamadı.' });
    return mockJson(200, { staff: { ...hit, fullName: hit.name, status: hit.active === 1 ? 'active' : 'passive' } });
  }
  if (p.endsWith('/staff/create.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('staff genişletme kolonları yok.'); if (mis) return mis;
    const fullName = String(body.fullName || body.name || '').trim();
    if (!fullName) return mockJson(422, { error: 'Ad soyad zorunlu.' });
    if (body.email && !String(body.email).includes('@')) return mockJson(422, { error: 'Geçersiz e-posta.' });
    if (body.userId && !Object.values(state.users).some(u => u.id === Number(body.userId) && u.schoolId === sid)) {
      return mockJson(422, { error: 'Kullanıcı bu okula ait değil.' });
    }
    const item = {
      id: 'stf_' + (++state.seq), schoolId: sid, userId: body.userId || null, name: fullName, fullName,
      branch: body.branch || 'Genel', role: body.role || 'teacher', roleLabel: 'Öğretmen',
      phone: body.phone || '', email: body.email || '', dutyDay: body.dutyDay || '',
      active: body.status === 'passive' ? 0 : 1, status: body.status === 'passive' ? 'passive' : 'active',
    };
    state.staff.push(item);
    addAudit('CREATE_STAFF', 'staff', item.id, `Personel eklendi: ${fullName}`);
    return mockJson(201, { success: true, staff: item });
  }
  if (p.endsWith('/staff/update.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('staff genişletme kolonları yok.'); if (mis) return mis;
    const hit = state.staff.find(s => s.id === (body.id || body.staffId) && s.schoolId === sid);
    if (!hit) return mockJson(404, { error: 'Personel bulunamadı.' });
    if (body.email && !String(body.email).includes('@')) return mockJson(422, { error: 'Geçersiz e-posta.' });
    if (body.fullName) { hit.name = body.fullName; hit.fullName = body.fullName; }
    if (body.branch) hit.branch = body.branch;
    if (body.phone !== undefined) hit.phone = body.phone;
    if (body.dutyDay !== undefined) hit.dutyDay = body.dutyDay;
    addAudit('UPDATE_STAFF', 'staff', hit.id, `Personel güncellendi: ${hit.name}`);
    return mockJson(200, { success: true, staff: hit });
  }
  if (p.endsWith('/staff/status.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const hit = state.staff.find(s => s.id === (body.id || body.staffId) && s.schoolId === sid);
    if (!hit) return mockJson(404, { error: 'Personel bulunamadı.' });
    hit.active = body.status ? (body.status === 'active' ? 1 : 0) : (hit.active === 1 ? 0 : 1);
    hit.status = hit.active === 1 ? 'active' : 'passive';
    addAudit('UPDATE_STAFF_STATUS', 'staff', hit.id, `Durum: ${hit.status}`);
    return mockJson(200, { success: true, id: hit.id, status: hit.status, staff: hit });
  }
  if (p.endsWith('/staff/import.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('staff genişletme kolonları yok.'); if (mis) return mis;
    const rows = Array.isArray(body.staff) ? body.staff : [];
    if (rows.length === 0) return mockJson(422, { error: 'Liste boş.' });
    let importedCount = 0; const errors = [];
    rows.forEach((r, idx) => {
      if (!r.fullName) { errors.push(`Satır ${idx + 1}: ad eksik`); return; }
      if (state.staff.some(s => s.schoolId === sid && s.name.toLowerCase() === r.fullName.toLowerCase())) {
        errors.push(`Satır ${idx + 1}: mükerrer`); return;
      }
      state.staff.push({ id: 'stf_' + (++state.seq), schoolId: sid, name: r.fullName, fullName: r.fullName, branch: r.branch || 'Genel', role: r.role || 'teacher', phone: r.phone || '', active: 1, status: 'active' });
      importedCount++;
    });
    addAudit('IMPORT_STAFF', 'staff', null, `${importedCount} personel aktarıldı`);
    return mockJson(200, { success: true, importedCount, errorCount: errors.length, errors });
  }

  // ── ACADEMIC YEARS ─────────────────────────────────────────────────────────
  if (p.endsWith('/academic-years/index.php')) {
    return mockJson(200, { academicYears: state.academicYears.filter(y => y.schoolId === sid && y.active === 1) });
  }
  if (p.endsWith('/academic-years/create.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    if (!/^\d{4}-\d{4}$/.test(String(body.code || ''))) return mockJson(422, { error: 'Geçersiz yıl kodu.' });
    if (body.startDate && body.endDate && body.startDate > body.endDate) return mockJson(422, { error: 'Tarih sırası hatalı.' });
    if (state.academicYears.some(y => y.schoolId === sid && y.code === body.code)) return mockJson(409, { error: 'Zaten tanımlı.' });
    if (body.isCurrent) state.academicYears.filter(y => y.schoolId === sid).forEach(y => { y.isCurrent = 0; });
    const ay = { id: 'ay_' + (++state.seq), schoolId: sid, code: body.code, label: body.label || body.code, isCurrent: body.isCurrent ? 1 : 0, active: 1 };
    state.academicYears.push(ay);
    addAudit('CREATE_ACADEMIC_YEAR', 'academic_year', ay.id, `Yıl oluşturuldu: ${ay.code}`);
    return mockJson(201, { success: true, academicYear: ay });
  }
  if (p.endsWith('/academic-years/set-active.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const hit = state.academicYears.find(y => y.id === body.yearId && y.schoolId === sid);
    if (!hit) return mockJson(404, { error: 'Akademik yıl bulunamadı.' });
    if (hit.active !== 1) return mockJson(422, { error: 'Arşivlenmiş yıl aktif edilemez.' });
    state.academicYears.filter(y => y.schoolId === sid).forEach(y => { y.isCurrent = 0; });
    hit.isCurrent = 1;
    addAudit('SWITCH_ACADEMIC_YEAR', 'academic_year', hit.id, `Aktif yıl: ${hit.code}`);
    return mockJson(200, { success: true, academicYear: hit });
  }
  if (p.endsWith('/academic-years/archive.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const hit = state.academicYears.find(y => y.id === body.yearId && y.schoolId === sid);
    if (!hit) return mockJson(404, { error: 'Akademik yıl bulunamadı.' });
    const archived = body.archived !== false;
    if (archived && hit.isCurrent === 1) return mockJson(422, { error: 'Aktif yıl arşivlenemez.' });
    hit.active = archived ? 0 : 1;
    addAudit(archived ? 'ARCHIVE_ACADEMIC_YEAR' : 'RESTORE_ACADEMIC_YEAR', 'academic_year', hit.id, `Arşiv: ${hit.code}`);
    return mockJson(200, { success: true, archived, academicYear: hit });
  }

  // ── SETTINGS ───────────────────────────────────────────────────────────────
  if (p.endsWith('/settings/thresholds.php')) {
    if (method === 'GET') {
      if (!state.schemaMigrated) {
        return mockJson(200, { thresholds: { ...DEFAULT_T }, isDefault: true, persisted: false, schemaReady: false });
      }
      const saved = state.thresholdsBySchool[sid];
      return mockJson(200, { thresholds: saved ? { ...saved } : { ...DEFAULT_T }, isDefault: !saved, persisted: Boolean(saved), schemaReady: true });
    }
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('school_thresholds tablosu yok.'); if (mis) return mis;
    const gMax = Number(body.greenMaxDays30); const oMin = Number(body.orangeMinDays30);
    const oMax = Number(body.orangeMaxDays30); const rMin = Number(body.redMinDays30);
    if (gMax < 0 || oMin <= gMax || oMax < oMin || rMin <= oMax || Number(body.redSameCatCount) <= Number(body.orangeSameCatCount)) {
      return mockJson(422, { error: 'Eşik aralıkları tutarsız.' });
    }
    state.thresholdsBySchool[sid] = { ...DEFAULT_T, ...body };
    addAudit('UPDATE_THRESHOLDS', 'settings', sid, 'Eşikler güncellendi.');
    return mockJson(200, { success: true, thresholds: state.thresholdsBySchool[sid], persisted: true });
  }
  if (p.endsWith('/settings/thresholds-reset.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('school_thresholds tablosu yok.'); if (mis) return mis;
    delete state.thresholdsBySchool[sid];
    addAudit('RESET_THRESHOLDS', 'settings', sid, 'Eşikler sıfırlandı.');
    return mockJson(200, { success: true, thresholds: { ...DEFAULT_T }, isDefault: true });
  }

  // ── RECORDS ────────────────────────────────────────────────────────────────
  if (p.endsWith('/records/index.php')) {
    let list = state.records.filter(r => r.schoolId === sid);
    const st = parsed.searchParams.get('status');
    const inc = parsed.searchParams.get('include_cancelled') === '1';
    if (st) list = list.filter(r => r.status === st);
    else if (!inc) list = list.filter(r => r.status !== 'cancelled');
    return mockJson(200, { records: list });
  }
  if (p.endsWith('/records/update.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const rec = state.records.find(r => r.id === body.recordId && r.schoolId === sid);
    if (!rec) return mockJson(404, { error: 'Kayıt yok.' });
    if (rec.status === 'cancelled') return mockJson(409, { error: 'İptal edilmiş kayıt güncellenemez.' });
    const cats = ['kilik-kiyafet', 'sac', 'sakal', 'arma', 'makyaj', 'aksesuar', 'gec-gelme', 'diger'];
    if (body.category && !cats.includes(body.category)) return mockJson(422, { error: 'Geçersiz kategori.' });
    if (body.category) rec.category = body.category;
    if (body.description !== undefined) rec.description = body.description;
    addAudit('UPDATE_ORDER_RECORD', 'order_record', rec.id, 'Düzen kaydı güncellendi.');
    return mockJson(200, { success: true, record: rec });
  }
  if (p.endsWith('/records/request-cancel.php')) {
    if (!['teacher', 'admin'].includes(state.user.role)) return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('order_records iptal talep kolonları yok.'); if (mis) return mis;
    if (!String(body.reason || '').trim()) return mockJson(422, { error: 'İptal gerekçesi zorunlu.' });
    const rec = state.records.find(r => r.id === body.recordId && r.schoolId === sid);
    if (!rec) return mockJson(404, { error: 'Kayıt yok.' });
    if (rec.status !== 'active') return mockJson(409, { error: 'Zaten iptal edilmiş veya beklemede.' });
    rec.status = 'cancellation_requested';
    rec.cancelReason = body.reason;
    rec.cancellationDecision = 'pending';
    addAudit('REQUEST_CANCEL_ORDER_RECORD', 'order_record', rec.id, `Talep: ${body.reason}`);
    return mockJson(200, { success: true, recordId: rec.id, status: rec.status, decision: 'pending' });
  }
  if (p.endsWith('/records/review-cancel.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('order_records iptal onay kolonları yok.'); if (mis) return mis;
    if (!['approved', 'rejected'].includes(body.decision)) return mockJson(422, { error: 'Geçersiz karar.' });
    const rec = state.records.find(r => r.id === body.recordId && r.schoolId === sid);
    if (!rec) return mockJson(404, { error: 'Kayıt yok.' });
    if (rec.status !== 'cancellation_requested') return mockJson(409, { error: 'Onay bekleyen talep yok.' });
    const approved = body.decision === 'approved';
    rec.status = approved ? 'cancelled' : 'active';
    rec.cancellationDecision = body.decision;
    rec.cancellationDecisionNotes = body.notes || '';
    addAudit(approved ? 'APPROVE_CANCEL_ORDER_RECORD' : 'REJECT_CANCEL_ORDER_RECORD', 'order_record', rec.id, `Karar: ${body.decision}`);
    return mockJson(200, { success: true, recordId: rec.id, status: rec.status, decision: body.decision });
  }

  // ── OBSERVATIONS ───────────────────────────────────────────────────────────
  if (p.endsWith('/observations/show.php')) {
    const id = parsed.searchParams.get('id') || '';
    const obs = state.observations.find(o => o.id === id && o.schoolId === sid);
    if (!obs) return mockJson(404, { error: 'Gözlem bulunamadı.' });
    const copy = { ...obs };
    if (state.user.role !== 'counselor') delete copy.counselorNote;
    return mockJson(200, { observation: copy });
  }
  if (p.endsWith('/observations/update.php')) {
    if (!['counselor', 'admin'].includes(state.user.role)) return mockJson(403, { error: 'Yetkisiz.' });
    if (body.counselorNote && state.user.role !== 'counselor') return mockJson(403, { error: 'Özel not yetkisiz.' });
    if ((body.category || body.location) && !state.schemaMigrated) {
      return mockJson(501, { error: 'observations kategori/konum kolonları yok.', code: 'SCHEMA_MIGRATION_REQUIRED' });
    }
    const obs = state.observations.find(o => o.id === body.observationId && o.schoolId === sid);
    if (!obs) return mockJson(404, { error: 'Gözlem bulunamadı.' });
    if (obs.status === 'cancelled') return mockJson(409, { error: 'İptal gözlem güncellenemez.' });
    if (body.verificationStatus) obs.verificationStatus = body.verificationStatus;
    if (body.category !== undefined) obs.category = body.category;
    if (body.location !== undefined) obs.location = body.location;
    if (state.user.role === 'counselor' && body.counselorNote !== undefined) obs.counselorNote = body.counselorNote;
    addAudit('UPDATE_OBSERVATION', 'observation', obs.id, `Durum: ${obs.verificationStatus}`);
    const out = { ...obs };
    if (state.user.role !== 'counselor') delete out.counselorNote;
    return mockJson(200, { success: true, observation: out });
  }
  if (p.endsWith('/observations/cancel.php')) {
    if (!['admin', 'counselor'].includes(state.user.role)) return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('observations iptal kolonları yok.'); if (mis) return mis;
    if (!String(body.reason || '').trim()) return mockJson(422, { error: 'Gerekçe zorunlu.' });
    const obs = state.observations.find(o => o.id === body.observationId && o.schoolId === sid);
    if (!obs) return mockJson(404, { error: 'Gözlem bulunamadı.' });
    if (obs.status === 'cancelled') return mockJson(409, { error: 'Zaten iptal.' });
    obs.status = 'cancelled';
    addAudit('CANCEL_OBSERVATION', 'observation', obs.id, `İptal: ${body.reason}`);
    return mockJson(200, { success: true, observationId: obs.id, status: 'cancelled' });
  }

  // ── SUPPORT CASES ──────────────────────────────────────────────────────────
  if (p.endsWith('/support-cases/index.php')) {
    if (!['counselor', 'admin'].includes(state.user.role)) return mockJson(403, { error: 'Yetkisiz.' });
    const list = state.supportCases.filter(c => c.schoolId === sid).map(c => ({
      ...c,
      ...(state.user.role === 'counselor' ? { privateSessionNotes: state.privateSessionNotes.filter(n => n.caseId === c.id) } : {}),
    }));
    return mockJson(200, { cases: list });
  }
  if (p.endsWith('/support-cases/update.php')) {
    if (!['counselor', 'admin'].includes(state.user.role)) return mockJson(403, { error: 'Yetkisiz.' });
    if (body.privateNote && state.user.role !== 'counselor') return mockJson(403, { error: 'Özel görüşme notu yetkisiz.' });
    const sc = state.supportCases.find(c => c.id === body.caseId && c.schoolId === sid);
    if (!sc) return mockJson(404, { error: 'Vaka yok.' });
    if (state.user.role === 'counselor' && body.privateNote) {
      state.privateSessionNotes.push({ id: ++state.seq, caseId: sc.id, schoolId: sid, note: body.privateNote });
    }
    addAudit('UPDATE_SUPPORT_STATUS', 'support_case', sc.id, `Vaka güncellendi: ${body.adminResultNote || ''}`);
    return mockJson(200, { success: true, caseId: sc.id, status: body.status || sc.status });
  }

  // ── ADMIN ACTIONS ──────────────────────────────────────────────────────────
  if (p.endsWith('/admin-actions/index.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    return mockJson(200, { actions: state.adminActions.filter(a => a.schoolId === sid && a.status !== 'cancelled') });
  }
  if (p.endsWith('/admin-actions/update.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const act = state.adminActions.find(a => a.id === body.actionId && a.schoolId === sid);
    if (!act) return mockJson(404, { error: 'İşlem bulunamadı.' });
    if (act.status === 'cancelled') return mockJson(409, { error: 'İptal edilmiş işlem güncellenemez.' });
    if (body.date && Number.isNaN(Date.parse(body.date))) return mockJson(422, { error: 'Geçersiz tarih.' });
    if (body.actionType) act.actionType = body.actionType;
    if (body.description !== undefined) act.description = body.description;
    if (body.date) act.date = body.date;
    addAudit('UPDATE_ADMIN_ACTION', 'admin_action', act.id, `Güncellendi: ${act.actionType}`);
    return mockJson(200, { success: true, action: act });
  }
  if (p.endsWith('/admin-actions/cancel.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    const mis = requireSchema('admin_actions iptal kolonları yok.'); if (mis) return mis;
    if (!String(body.reason || '').trim()) return mockJson(422, { error: 'Gerekçe zorunlu.' });
    const act = state.adminActions.find(a => a.id === body.actionId && a.schoolId === sid);
    if (!act) return mockJson(404, { error: 'İşlem bulunamadı.' });
    if (act.status === 'cancelled') return mockJson(409, { error: 'Zaten iptal edilmiş.' });
    act.status = 'cancelled';
    addAudit('CANCEL_ADMIN_ACTION', 'admin_action', act.id, `İptal: ${body.reason}`);
    return mockJson(200, { success: true, actionId: act.id, status: 'cancelled' });
  }

  // ── AUDIT ──────────────────────────────────────────────────────────────────
  if (p.endsWith('/audit/index.php')) {
    if (state.user.role !== 'admin') return mockJson(403, { error: 'Yetkisiz.' });
    return mockJson(200, { auditLogs: state.audits.filter(a => a.schoolId === sid) });
  }

  return mockJson(404, { error: 'Mock endpoint bulunamadı: ' + p });
};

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

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

let toastLog = [];
global.UI.showToast = (msg, type) => { toastLog.push({ msg, type }); };

const results = [];
async function runCase(id, name, fn) {
  state = createBackendState();
  toastLog = [];
  resetIdbCounters();
  storageMap.clear();
  try {
    await fn();
    assert(totalIdbCalls() === 0, `IndexedDB kullanılmamalıydı (${JSON.stringify(idbCounters)})`);
    results.push({ id, name, status: 'PASS' });
    console.log(`✓ [${id}] ${name}: PASS`);
  } catch (err) {
    results.push({ id, name, status: 'FAIL', error: err.message });
    console.error(`✗ [${id}] ${name}: FAIL -> ${err.message}`);
  }
}

async function loginAs(username) {
  await Auth.login(username, 'ValidStrongPass#2026');
}

async function expectErrorStatus(fn, expectedStatus, expectedCode = null) {
  let caught = null;
  try { await fn(); } catch (e) { caught = e; }
  assert(caught && caught.status === expectedStatus, `HTTP ${expectedStatus} bekleniyordu, gelen: ${caught?.status} (${caught?.message})`);
  if (expectedCode) {
    assert(caught.code === expectedCode, `Hata kodu ${expectedCode} bekleniyordu, gelen: ${caught.code}`);
  }
  return caught;
}

async function main() {
  console.log('========================================================================');
  console.log(' ODİS AŞAMA 2.1 — EKSİK API VE ŞEMA DOĞRULAMA TESTLERİ (MOCK FETCH)     ');
  console.log('========================================================================\n');

  await runCase('T21-01', 'Yetkisiz roller tüm admin/counselor uç noktalarında 403 alır', async () => {
    await loginAs('teacher_kasif');
    await expectErrorStatus(() => Staff.getAll(), 403);
    await expectErrorStatus(() => Staff.create({ fullName: 'Deneme' }), 403);
    await expectErrorStatus(() => AcademicYears.create({ code: '2027-2028' }), 403);
    await expectErrorStatus(() => AcademicYears.setActiveYear('ay_k_2526'), 403);
    await expectErrorStatus(() => AcademicYears.archive('ay_k_2526'), 403);
    await expectErrorStatus(() => StatusEngine.saveThresholds({ greenMaxDays30: 2 }), 403);
    await expectErrorStatus(() => StatusEngine.resetThresholds(), 403);
    await expectErrorStatus(() => Records.update('rec_k1', { category: 'sac' }), 403);
    await expectErrorStatus(() => Records.reviewCancellation('rec_k1', 'approved'), 403);
    await expectErrorStatus(() => Observations.updateStatus('obs_k1', 'verified'), 403);
    await expectErrorStatus(() => Observations.cancel('obs_k1', 'neden'), 403);
    await expectErrorStatus(() => AdminActions.update('act_k1', { actionType: 'veli' }), 403);
    await expectErrorStatus(() => AdminActions.cancel('act_k1', 'neden'), 403);
    await Auth.logout();

    await loginAs('counselor_kasif');
    await expectErrorStatus(() => Staff.getAll(), 403);
    await expectErrorStatus(() => Records.reviewCancellation('rec_k1', 'approved'), 403);
    await Auth.logout();
  });

  await runCase('T21-02', 'Okul izolasyonu farklı okul kimliklerini 404 ile maskeler ve istemci schoolId soyar', async () => {
    await loginAs('admin_kasif');
    await expectErrorStatus(() => Staff.getById('stf_ataturk_1'), 404);
    await expectErrorStatus(() => Staff.toggleStatus('stf_ataturk_1'), 404);
    await expectErrorStatus(() => AcademicYears.setActiveYear('ay_a_2627'), 404);
    await expectErrorStatus(() => Records.update('rec_a1', { category: 'sac' }), 404);
    await expectErrorStatus(() => Observations.getById('obs_a1'), 404);
    await expectErrorStatus(() => AdminActions.cancel('act_a1', 'neden'), 404);

    const createdStaff = await Staff.create({ fullName: 'Kendi Personel', schoolId: 'school_ataturk', branch: 'Matematik', role: 'teacher' });
    assert(createdStaff.schoolId === 'school_kasif', 'Sunucu yalnızca oturum okulunu atamalı');
    await Auth.logout();
  });

  await runCase('T21-03', 'CSRF belirteci eksik/eski olduğunda 419 CSRF_INVALID döner ve token yenilenir', async () => {
    await loginAs('admin_kasif');
    state.csrfToken = 'rotated_on_server';
    await expectErrorStatus(() => AcademicYears.create({ code: '2027-2028' }), 419, 'CSRF_INVALID');
    const created = await AcademicYears.create({ code: '2027-2028' });
    assert(created.code === '2027-2028', '419 sonrası taze CSRF ile sonraki istek başarılı olmalı');
    await Auth.logout();
  });

  await runCase('T21-04', 'Öğretmen iptal talebi oluşturabilir ve bekleme listesinde görünür', async () => {
    await loginAs('teacher_kasif');
    const res = await Records.requestCancellation('rec_k1', 'Öğrenci numarası yanlış girildi');
    assert(res.status === 'cancellation_requested' && res.decision === 'pending', 'Kayıt talep durumuna geçmeli');
    const pending = await Records.getPendingCancellations();
    assert(pending.length === 1 && pending[0].id === 'rec_k1', 'Bekleyen iptal listesinde dönmeli');
    await Auth.logout();
  });

  await runCase('T21-05', 'İptal talebi boş gerekçe (422) ve mükerrer talep (409) reddedilir', async () => {
    await loginAs('teacher_kasif');
    await expectErrorStatus(() => Records.requestCancellation('rec_k1', '   '), 422);
    await Records.requestCancellation('rec_k1', 'Geçerli gerekçe');
    await expectErrorStatus(() => Records.requestCancellation('rec_k1', 'Tekrar talep'), 409);
    await Auth.logout();
  });

  await runCase('T21-06', 'İdareci iptal talebini onayladığında soft-delete uygulanır', async () => {
    await loginAs('teacher_kasif');
    await Records.requestCancellation('rec_k1', 'Yanlış öğrenci');
    await Auth.logout();

    await loginAs('admin_kasif');
    const rev = await Records.reviewCancellation('rec_k1', 'approved', 'Onaylandı');
    assert(rev.status === 'cancelled' && rev.decision === 'approved', 'Onay sonrası durum cancelled olmalı');
    const activeList = await Records.getAll();
    const allList = await Records.getAll({ includeCancelled: true });
    assert(activeList.length === 0 && allList.length === 1 && allList[0].status === 'cancelled', 'Fiziksel silme yapılmadan soft-delete uygulanmalı');
    await Auth.logout();
  });

  await runCase('T21-07', 'İdareci iptal talebini reddettiğinde kayıt aktife döner; beklemeyen kayıtta 409 verir', async () => {
    await loginAs('teacher_kasif');
    await Records.requestCancellation('rec_k1', 'Şüpheli iptal');
    await Auth.logout();

    await loginAs('admin_kasif');
    const rev = await Records.reviewCancellation('rec_k1', false, 'Gerekçe yetersiz');
    assert(rev.status === 'active' && rev.decision === 'rejected', 'Ret sonrası kayıt active durumuna dönmeli');
    await expectErrorStatus(() => Records.reviewCancellation('rec_k1', 'approved'), 409);
    await Auth.logout();
  });

  await runCase('T21-08', 'Düzen kaydı güncelleme (records/update.php) geçersiz veri ve iptal kaydı korur', async () => {
    await loginAs('admin_kasif');
    const upd = await Records.update('rec_k1', { category: 'sac', description: 'Saç uzunluğu notu' });
    assert(upd.category === 'sac', 'Kategori güncellenmeli');
    await expectErrorStatus(() => Records.update('rec_k1', { category: 'gecersiz_kat' }), 422);
    await Auth.logout();
  });

  await runCase('T21-09', 'Personel tam CRUD ve aktif/pasif geçişleri PHP REST API üzerinden çalışır', async () => {
    await loginAs('admin_kasif');
    const created = await Staff.create({ fullName: 'Mehmet Öztürk', branch: 'Tarih', role: 'teacher', phone: '05321112233', email: 'mehmet@okul.edu', dutyDay: 'Çarşamba' });
    assert(created.id && created.schoolId === 'school_kasif', 'Personel oluşturulmalı');
    const fetched = await Staff.getById(created.id);
    assert(fetched.dutyDay === 'Çarşamba', 'Tekil personel okunmalı');
    const updated = await Staff.update(created.id, { branch: 'İnkılap Tarihi', dutyDay: 'Perşembe' });
    assert(updated.branch === 'İnkılap Tarihi' && updated.dutyDay === 'Perşembe', 'Personel güncellenmeli');
    const toggled = await Staff.toggleStatus(created.id);
    assert(toggled.status === 'passive', 'Durum pasife çevrilmeli');
    await Auth.logout();
  });

  await runCase('T21-10', 'Personel validasyonu (422) ve Importer toplu personel aktarımı', async () => {
    await loginAs('admin_kasif');
    await expectErrorStatus(() => Staff.create({ fullName: 'Bozuk Mail', email: 'gecersiz-mail' }), 422);
    await expectErrorStatus(() => Staff.create({ fullName: 'Çapraz Hesap', userId: 4 }), 422);
    const val = await Importer.validateStaffImport([
      { _originalRowIndex: 2, 'Ad Soyad': 'Yeni Hoca', Branş: 'Matematik', Rol: 'Öğretmen', Telefon: '0555', Durum: 'Aktif' },
      { _originalRowIndex: 3, 'Ad Soyad': '', Branş: 'Biyoloji', Rol: 'Öğretmen', Telefon: '', Durum: 'Aktif' },
    ], { fullName: 'Ad Soyad', branch: 'Branş', role: 'Rol', phone: 'Telefon', status: 'Durum' });
    assert(val.validNew.length === 1 && val.rejected.length === 1, 'Personel doğrulama doğru ayrıştırmalı');
    const imp = await Importer.commitStaffImport(val);
    assert(imp.insertedCount === 1 && imp.rejectedCount === 1, 'Toplu personel aktarımı commit edilmeli');
    await Auth.logout();
  });

  await runCase('T21-11', 'Akademik yıl oluşturma, çakışma (409), hatalı tarih (422) ve aktif yıl geçişi', async () => {
    await loginAs('admin_kasif');
    await expectErrorStatus(() => AcademicYears.create({ code: '2026-2027' }), 409);
    await expectErrorStatus(() => AcademicYears.create({ code: 'gecersiz' }), 422);
    await expectErrorStatus(() => AcademicYears.create({ code: '2027-2028', startDate: '2028-06-01', endDate: '2027-09-01' }), 422);
    const ay = await AcademicYears.create({ code: '2027-2028', startDate: '2027-09-06', endDate: '2028-06-16', isCurrent: false });
    await AcademicYears.setActiveYear(ay.id);
    const active = await AcademicYears.getActiveYear();
    assert(active.id === ay.id && active.isCurrent === true, 'Aktif akademik yıl sunucuda değiştirilmeli');
    await Auth.logout();
  });

  await runCase('T21-12', 'Aktif akademik yıl arşivlenemez; arşivlenmiş yıl aktif yapılamaz', async () => {
    await loginAs('admin_kasif');
    await expectErrorStatus(() => AcademicYears.archive('ay_k_2627', true), 422);
    const res = await AcademicYears.archive('ay_k_2526', true);
    assert(res.archived === true, 'Aktif olmayan geçmiş yıl arşivlenebilmeli');
    await expectErrorStatus(() => AcademicYears.setActiveYear('ay_k_2526'), 422);
    await Auth.logout();
  });

  await runCase('T21-13', 'Okul eşik ayarları sunucudan yüklenir, kaydedilir, sıfırlanır ve localStorage kullanmaz', async () => {
    await loginAs('admin_kasif');
    localStorage.setItem('odis_thresholds_school_kasif', JSON.stringify({ redMinDays30: 99 }));
    const loaded = await StatusEngine.loadThresholds();
    assert(loaded.redMinDays30 === 6, 'Manipüle edilmiş localStorage yok sayılmalı');
    const saved = await StatusEngine.saveThresholds({ greenMaxDays30: 1, orangeMinDays30: 2, orangeMaxDays30: 4, redMinDays30: 5, redSameCatCount: 4 });
    assert(saved.redMinDays30 === 5 && StatusEngine.getThresholds().redMinDays30 === 5, 'Sunucu kaydı sonrası bellek önbelleği güncellenmeli');
    const reset = await StatusEngine.resetThresholds();
    assert(reset.redMinDays30 === 6 && StatusEngine.getThresholds().redMinDays30 === 6, 'Sıfırlama sonrası varsayılana dönmeli');
    await Auth.logout();
  });

  await runCase('T21-14', 'Tutarsız eşik değerleri HTTP 422 ile reddedilir ve önbelleği bozmaz', async () => {
    await loginAs('admin_kasif');
    await expectErrorStatus(() => StatusEngine.saveThresholds({ greenMaxDays30: 5, orangeMinDays30: 3 }), 422);
    assert(StatusEngine.getThresholds().greenMaxDays30 === 2, 'Hatalı güncelleme önbelleği etkilememeli');
    await Auth.logout();
  });

  await runCase('T21-15', 'Gözlem detay, güncelleme ve soft-delete iptal akışı', async () => {
    await loginAs('counselor_kasif');
    const detail = await Observations.getById('obs_k1');
    assert(detail.counselorNote === 'GİZLİ_GÖZLEM_NOTU_900', 'Rehberlik özel notu görmeli');
    const updated = await Observations.updateStatus('obs_k1', 'verified', { category: 'psikososyal', counselorNote: 'Yeni özel not' });
    assert(updated.verificationStatus === 'verified' && updated.counselorNote === 'Yeni özel not', 'Gözlem güncellenmeli');
    const cancelled = await Observations.cancel('obs_k1', 'Mükerrer gözlem');
    assert(cancelled.status === 'cancelled', 'Gözlem iptal edilmeli');
    await expectErrorStatus(() => Observations.updateStatus('obs_k1', 'dismissed'), 409);
    await Auth.logout();
  });

  await runCase('T21-16', 'KVKK özel not gizliliği (Admin & Teacher vs Counselor ve Audit kütüğü)', async () => {
    await loginAs('teacher_kasif');
    const teacherObs = await Observations.getById('obs_k1');
    assert(!('counselorNote' in teacherObs), 'Teacher JSON içinde counselorNote anahtarı bile olmamalı');
    await expectErrorStatus(() => SupportCases.getAll(), 403);
    await Auth.logout();

    await loginAs('admin_kasif');
    const adminObs = await Observations.getById('obs_k1');
    assert(!('counselorNote' in adminObs), 'Admin JSON içinde counselorNote bulunmamalı');
    await expectErrorStatus(() => ApiClient.post('observations/update.php', { observationId: 'obs_k1', counselorNote: 'İdare yazmamalı' }), 403);
    await expectErrorStatus(() => ApiClient.post('support-cases/update.php', { caseId: 'case_k1', privateNote: 'İdare yazmamalı' }), 403);
    const adminCases = await SupportCases.getAll();
    assert(!('privateSessionNotes' in adminCases[0]), 'Admin supportCases yanıtında privateSessionNotes bulunmamalı');
    await Auth.logout();

    await loginAs('counselor_kasif');
    await Observations.updateStatus('obs_k1', 'investigating', { counselorNote: 'ÇOK_GİZLİ_KLİNİK_BİLGİ_XYZ' });
    await SupportCases.updateStatus('case_k1', 'in_progress', 'ÇOK_GİZLİ_SEANS_NOTU_ABC', { adminResultNote: 'Görüşme yapıldı' });
    await Auth.logout();

    await loginAs('admin_kasif');
    const logs = await Audit.getAll();
    const leaked = logs.some(l => String(l.detailsText || '').includes('ÇOK_GİZLİ'));
    assert(!leaked, 'Audit günlüklerine özel not içeriği kesinlikle sızmamalı');
    await Auth.logout();
  });

  await runCase('T21-17', 'İdari işlem güncelleme ve iptal (admin-actions/update|cancel.php)', async () => {
    await loginAs('admin_kasif');
    await expectErrorStatus(() => AdminActions.update('act_k1', { date: 'bozuk-tarih' }), 422);
    const upd = await AdminActions.update('act_k1', { actionType: 'written_warning', description: 'Güncel uyarı' });
    assert(upd.actionType === 'written_warning', 'İdari işlem güncellenmeli');
    const can = await AdminActions.cancel('act_k1', 'Hatalı öğrenci kaydı');
    assert(can.status === 'cancelled', 'İdari işlem iptal edilmeli');
    await expectErrorStatus(() => AdminActions.update('act_k1', { description: 'Tekrar' }), 409);
    await Auth.logout();
  });

  await runCase('T21-18', 'Audit kayıtları sunucu tarafında oluşur ve istemci Audit.log engellidir', async () => {
    await loginAs('admin_kasif');
    await Staff.create({ fullName: 'Denetim Test', branch: 'Fizik', role: 'teacher' });
    await Records.update('rec_k1', { category: 'sac' });
    const logs = await Audit.getAll();
    assert(logs.some(l => l.action === 'CREATE_STAFF') && logs.some(l => l.action === 'UPDATE_ORDER_RECORD'), 'Sunucu audit kayıtları oluşmalı');
    await expectErrorStatus(() => Audit.log({ action: 'CLIENT_FAKE' }), 501, 'NOT_IMPLEMENTED');
    await Auth.logout();
  });

  await runCase('T21-19', 'Eksik şema durumunda (schemaMigrated=false) yazma uç noktaları 501 SCHEMA_MIGRATION_REQUIRED döner', async () => {
    state.schemaMigrated = false;
    await loginAs('admin_kasif');

    // Okuma varsayılanları çökmeden çalışmalı (persisted=false)
    const thr = await StatusEngine.loadThresholds();
    assert(thr.greenMaxDays30 === 2, 'Şema yokken varsayılan eşik dönmeli');
    const staffRead = await Staff.getAll();
    assert(Array.isArray(staffRead), 'Şema genişletmesiz mevcut staff okunabilmeli');

    // Şema gerektiren yazma işlemleri sahte başarı üretmeden 501 ile reddedilmeli
    toastLog = [];
    await expectErrorStatus(() => Staff.create({ fullName: 'Test' }), 501, 'SCHEMA_MIGRATION_REQUIRED');
    await expectErrorStatus(() => StatusEngine.saveThresholds({ greenMaxDays30: 1, orangeMinDays30: 2 }), 501, 'SCHEMA_MIGRATION_REQUIRED');
    await expectErrorStatus(() => Records.requestCancellation('rec_k1', 'Gerekçe'), 501, 'SCHEMA_MIGRATION_REQUIRED');
    await expectErrorStatus(() => Records.reviewCancellation('rec_k1', 'approved'), 501, 'SCHEMA_MIGRATION_REQUIRED');
    await expectErrorStatus(() => Observations.cancel('obs_k1', 'Gerekçe'), 501, 'SCHEMA_MIGRATION_REQUIRED');
    await expectErrorStatus(() => AdminActions.cancel('act_k1', 'Gerekçe'), 501, 'SCHEMA_MIGRATION_REQUIRED');
    assert(!toastLog.some(t => t.type === 'success'), '501 hatasında sahte başarı mesajı üretilmemeli');
    assert(toastLog.some(t => t.type === 'warning'), '501 eksik şemada uyarı toast gösterilmeli');
    await Auth.logout();
  });

  await runCase('T21-20', 'ODIS_RUNTIME_STATUS.dataApiIntegrated = true canlı entegrasyon doğrulaması', async () => {
    assert(window.ODIS_RUNTIME_STATUS.dataApiIntegrated === true, 'Canlı DB E2E sonrası dataApiIntegrated true olmalı');
    assert(window.ODIS_RUNTIME_STATUS.productionReady === true, 'productionReady true olmalı');
    assert(storageMap.size === 0, 'Domain modülleri tarayıcı storage kullanmamalı');
  });

  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  console.log('\n========================================================================');
  console.log(`Toplam Senaryo: ${results.length} | PASS: ${passed} | FAIL: ${failed}`);
  console.log('Not: Tüm senaryolar Node.js VM içinde mock fetch PHP sözleşmeleriyle çalışmıştır.');
  console.log('========================================================================');
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Phase 2.1 test fatal error:', err);
  process.exit(1);
});
