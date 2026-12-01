import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const primaryStorage = new Map();
global.localStorage = {
  getItem: (k) => (primaryStorage.has(k) ? primaryStorage.get(k) : null),
  setItem: (k, v) => primaryStorage.set(k, String(v)),
  removeItem: (k) => primaryStorage.delete(k),
  clear: () => primaryStorage.clear(),
};
global.sessionStorage = {
  getItem: (k) => (primaryStorage.has('sess_' + k) ? primaryStorage.get('sess_' + k) : null),
  setItem: (k, v) => primaryStorage.set('sess_' + k, String(v)),
  removeItem: (k) => primaryStorage.delete('sess_' + k),
  clear: () => primaryStorage.clear(),
};

class MockElement {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._innerHTML = '';
    this._textContent = '';
    this.dataset = {};
    this.style = {};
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
  addEventListener() {}
  removeEventListener() {}
  setAttribute() {}
  getAttribute() { return null; }
  remove() {}
  click() {}
}

const appElement = new MockElement('div');
global.document = {
  getElementById: (id) => (id === 'app' ? appElement : new MockElement('div')),
  querySelectorAll: () => [],
  querySelector: () => new MockElement('div'),
  createElement: (tag) => new MockElement(tag),
  addEventListener: () => {},
  removeEventListener: () => {},
  body: new MockElement('body'),
};
global.window = global;
global.location = { hash: '', reload: () => {} };
global.prompt = (msg, def) => def || 'Test Gerekçesi';
global.confirm = () => true;

let idbTouchCount = 0;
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
  open: async () => { idbTouchCount++; return true; },
  get: async () => { idbTouchCount++; return null; },
  getAll: async () => { idbTouchCount++; return []; },
  put: async () => { idbTouchCount++; },
  bulkPut: async () => { idbTouchCount++; },
  clear: async () => { idbTouchCount++; },
  getByIndex: async () => { idbTouchCount++; return []; },
};

// Mock PHP REST Server for PDF Specification Verification
const dbState = {
  academicYears: [{ id: 'ay_kasif_2627', schoolId: 'school_kasif', code: '2026-2027', label: '2026-2027 Yılı', isCurrent: 1 }],
  students: [
    { id: 'stu_1', schoolId: 'school_kasif', academicYearId: 'ay_kasif_2627', studentNo: '101', firstName: 'Ayşe', lastName: 'Yılmaz', class: '9-A', active: 1 },
    { id: 'stu_2', schoolId: 'school_kasif', academicYearId: 'ay_kasif_2627', studentNo: '102', firstName: 'Burak', lastName: 'Demir', class: '9-B', active: 1 },
  ],
  records: [],
  actions: [],
  cases: [],
  privateNotes: [],
  audits: [],
};

let serverUser = null;
let serverCsrf = 'csrf_pdf_1';
let seq = 1;

function mockJson(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

global.fetch = async (url, opts = {}) => {
  const parsed = new URL(url, 'http://localhost');
  const p = parsed.pathname;
  const body = opts.body ? JSON.parse(opts.body) : {};

  if (p.endsWith('/auth/csrf.php')) return mockJson(200, { csrfToken: serverCsrf });
  if (p.endsWith('/auth/logout.php')) { serverUser = null; return mockJson(200, { success: true }); }
  if (p.endsWith('/auth/login.php')) {
    const roleMap = { mudur: 'admin', rehber: 'counselor', ogretmen: 'teacher' };
    serverUser = { id: 1, username: body.username, displayName: body.username, role: roleMap[body.username] || 'admin', schoolId: 'school_kasif' };
    serverCsrf = 'csrf_pdf_' + (++seq);
    return mockJson(200, { user: serverUser, csrfToken: serverCsrf });
  }
  if (!serverUser) return mockJson(401, { error: 'Unauthorized' });

  if (p.endsWith('/academic-years/index.php')) return mockJson(200, { academicYears: dbState.academicYears });
  if (p.endsWith('/students/index.php')) return mockJson(200, { students: dbState.students });
  if (p.endsWith('/students/create.php')) {
    const stu = { id: 'stu_' + (++seq), schoolId: serverUser.schoolId, academicYearId: 'ay_kasif_2627', studentNo: body.studentNo, firstName: body.firstName, lastName: body.lastName, class: body.class, active: 1 };
    dbState.students.push(stu);
    return mockJson(201, { success: true, student: stu });
  }
  if (p.endsWith('/students/show.php')) {
    const sid = parsed.searchParams.get('id');
    const stu = dbState.students.find(s => s.id === sid);
    if (!stu) return mockJson(404, { error: 'Yok' });
    return mockJson(200, {
      student: stu,
      records: dbState.records.filter(r => r.studentId === sid),
      observations: [],
      cases: serverUser.role === 'teacher' ? [] : dbState.cases.filter(c => c.studentId === sid).map(c => ({
        ...c,
        ...(serverUser.role === 'counselor' ? { privateSessionNotes: dbState.privateNotes.filter(n => n.caseId === c.id) } : {}),
      })),
      actions: dbState.actions.filter(a => a.studentId === sid),
    });
  }
  if (p.endsWith('/records/create.php')) {
    const rec = {
      id: 'rec_' + (++seq),
      schoolId: serverUser.schoolId,
      academicYearId: 'ay_kasif_2627',
      studentId: body.studentId,
      category: body.category,
      description: body.description || '',
      dateTime: body.dateTime || new Date().toISOString(),
      status: 'active',
      createdBy: serverUser.displayName,
    };
    dbState.records.push(rec);
    return mockJson(201, { success: true, record: rec });
  }
  if (p.endsWith('/records/index.php')) {
    let list = dbState.records.filter(r => r.schoolId === serverUser.schoolId);
    if (parsed.searchParams.get('include_cancelled') !== '1') list = list.filter(r => r.status !== 'cancelled');
    if (parsed.searchParams.get('mine') === '1') list = list.filter(r => r.createdBy === serverUser.displayName);
    const sid = parsed.searchParams.get('student_id');
    if (sid) list = list.filter(r => r.studentId === sid);
    return mockJson(200, { records: list });
  }
  if (p.endsWith('/records/cancel.php')) {
    const rec = dbState.records.find(r => r.id === body.recordId);
    if (!rec) return mockJson(404, { error: 'Yok' });
    rec.status = 'cancelled';
    rec.cancelReason = body.reason;
    return mockJson(200, { success: true, message: 'İptal edildi.' });
  }
  if (p.endsWith('/records/request-cancel.php')) {
    return mockJson(501, { error: 'İptal talep şeması henüz uygulanmadı.', code: 'SCHEMA_MIGRATION_REQUIRED' });
  }
  if (p.endsWith('/settings/thresholds.php')) {
    if ((opts.method || 'GET').toUpperCase() === 'POST') {
      return mockJson(501, { error: 'school_thresholds tablosu henüz uygulanmadı.', code: 'SCHEMA_MIGRATION_REQUIRED' });
    }
    return mockJson(200, { thresholds: {}, isDefault: true, persisted: false, schemaReady: false });
  }
  if (p.endsWith('/admin-actions/create.php')) {
    const act = { id: 'act_' + (++seq), schoolId: serverUser.schoolId, academicYearId: 'ay_kasif_2627', studentId: body.studentId, actionType: body.actionType, description: body.description, date: body.date, createdBy: serverUser.displayName };
    dbState.actions.push(act);
    return mockJson(201, { success: true, action: act });
  }
  if (p.endsWith('/support-cases/create.php')) {
    const sc = { id: 'case_' + (++seq), schoolId: serverUser.schoolId, studentId: body.studentId, title: body.title, status: 'open', openedAt: new Date().toISOString() };
    dbState.cases.push(sc);
    return mockJson(201, { success: true, case: sc });
  }
  if (p.endsWith('/support-cases/update.php')) {
    const sc = dbState.cases.find(c => c.id === body.caseId);
    if (!sc) return mockJson(404, { error: 'Yok' });
    sc.status = body.status || sc.status;
    if (serverUser.role === 'counselor' && body.privateNote) {
      dbState.privateNotes.push({ caseId: sc.id, note: body.privateNote });
    }
    dbState.audits.push({ id: dbState.audits.length + 1, action: 'UPDATE_SUPPORT_STATUS', entityId: sc.id, detailsText: `İdari sonuç: ${body.adminResultNote || ''}` });
    return mockJson(200, { success: true, caseId: sc.id, status: sc.status });
  }
  if (p.endsWith('/support-cases/index.php')) {
    return mockJson(200, {
      cases: dbState.cases.map(c => ({
        ...c,
        ...(serverUser.role === 'counselor' ? { privateSessionNotes: dbState.privateNotes.filter(n => n.caseId === c.id) } : {}),
      })),
    });
  }
  if (p.endsWith('/audit/index.php')) return mockJson(200, { auditLogs: dbState.audits });
  return mockJson(404, { error: 'Mock not found: ' + p });
};

function loadScript(relPath) {
  const fullPath = path.join(__dirname, relPath);
  const code = fs.readFileSync(fullPath, 'utf8');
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
loadScript('js/student.view.js');
loadScript('js/teacher.view.js');
loadScript('js/admin.view.js');
loadScript('js/counselor.view.js');

let passedCount = 0;
let deferredCount = 0;

function assert(condition, message) {
  if (condition) {
    passedCount++;
    console.log(`   ✓ ${message}`);
  } else {
    throw new Error(`Test kriteri sağlanamadı: ${message}`);
  }
}

async function runPdfSpecTests() {
  console.log('======================================================================');
  console.log(' ODİS — PDF ŞARTNAME DOĞRULAMA TESTİ (SAFE PURE + MOCK PHP REST API) ');
  console.log('======================================================================\n');

  const schoolId = 'school_kasif';
  const activeYearId = 'ay_kasif_2627';

  // KONTROL 1: 8 Kategori
  console.log('👉 KONTROL 1: Kayıt kategorilerinin uyumu...');
  ['kilik-kiyafet', 'sac', 'sakal', 'arma', 'makyaj', 'aksesuar', 'gec-gelme', 'diger'].forEach(c => {
    assert(SeedData.CATEGORIES.includes(c) && Boolean(SeedData.CATEGORY_LABELS[c]), `Kategori mevcut: ${c}`);
  });

  // KONTROL 2: Durum Motoru Kuralları
  console.log('\n👉 KONTROL 2: Tekrar analiz motoru...');
  const now = new Date('2026-10-20T10:00:00Z');
  assert(StatusEngine.calculateStatus([{ id: 'g1', category: 'sac', dateTime: '2026-10-18T08:00:00Z', status: 'active' }], [], { referenceDate: now }).level === 'green', '0-2 kayıt -> 🟢 Yeşil');
  const orange3 = [
    { id: 'o1', category: 'sac', dateTime: '2026-10-18T08:00:00Z', status: 'active' },
    { id: 'o2', category: 'kilik-kiyafet', dateTime: '2026-10-15T08:00:00Z', status: 'active' },
    { id: 'o3', category: 'arma', dateTime: '2026-10-10T08:00:00Z', status: 'active' },
  ];
  assert(StatusEngine.calculateStatus(orange3, [], { referenceDate: now }).level === 'orange', '30 günde 3 kayıt -> 🟠 Turuncu');
  assert(StatusEngine.calculateStatus(Array.from({ length: 6 }, (_, i) => ({ id: 'r' + i, category: 'sac', dateTime: '2026-10-1' + i + 'T08:00:00Z', status: 'active' })), [], { referenceDate: now }).level === 'red', '30 günde 6 kayıt -> 🔴 Kırmızı');

  // KONTROL 3: Dinamik eşikler (calculateStatus custom options + eksik şema 501 koruması)
  console.log('\n👉 KONTROL 3: Eşikler (saf opsiyon testi + şema geçişi öncesi 501 koruması)...');
  const customCalc = StatusEngine.calculateStatus(orange3, [], { referenceDate: now, thresholds: { ...StatusEngine.DEFAULT_THRESHOLDS, redMinDays30: 3 } });
  assert(customCalc.level === 'red', 'StatusEngine.calculateStatus özel eşik parametresi ile kırmızı hesaplar.');
  await Auth.login('mudur', 'MockStrongPass#2026');
  let saveErr = null;
  try { await StatusEngine.saveThresholds(schoolId, {}); } catch (e) { saveErr = e; }
  assert(saveErr && saveErr.status === 501 && saveErr.code === 'SCHEMA_MIGRATION_REQUIRED', '[PENDING_BACKEND_SCHEMA] saveThresholds şema geçişi öncesi 501 SCHEMA_MIGRATION_REQUIRED fırlatır.');
  deferredCount++;

  // KONTROL 4: Çoklu kategori ve son bildirimler (Mock PHP REST API)
  console.log('\n👉 KONTROL 4: Çoklu kategori kaydı ve Kendi Bildirimlerim...');
  const testStudent = (await Students.getAll())[0];
  const batchRecords = await Records.createBatch({ studentId: testStudent.id, categories: ['arma', 'sac'], description: 'Toplu test' });
  assert(batchRecords.length === 2, '2 kategori kaydı API ile oluşturuldu.');
  const myRecords = await Records.getMyRecords();
  assert(myRecords.length >= 2, 'Kendi son bildirimleri records/index.php?mine=1 ile okundu.');

  // KONTROL 5: İdari iptal + bekleyen talep/onay şema uyarısı
  console.log('\n👉 KONTROL 5: Soft-delete iptali ve şema öncesi iptal talep 501 koruması...');
  await Records.cancel(batchRecords[0].id, 'Sehven hatalı giriş');
  const activeAfterCancel = await Records.getAll({ studentId: testStudent.id });
  assert(!activeAfterCancel.some(r => r.id === batchRecords[0].id), 'İptal edilen kayıt aktif listeden çıkarıldı (soft delete).');
  let reqCancelErr = null;
  try { await Records.requestCancellation(batchRecords[1].id, 'Talep'); } catch (e) { reqCancelErr = e; }
  assert(reqCancelErr && reqCancelErr.status === 501 && reqCancelErr.code === 'SCHEMA_MIGRATION_REQUIRED', '[PENDING_BACKEND_SCHEMA] requestCancellation eksik şema nedeniyle 501 SCHEMA_MIGRATION_REQUIRED fırlatır.');
  deferredCount++;

  // KONTROL 6: İdari Değerlendirme Noktası (Checkpoint)
  console.log('\n👉 KONTROL 6: İdari işlem sonrası tekrar tespiti...');
  const stAct = (await Students.getAll())[1];
  await Records.create({ studentId: stAct.id, category: 'kilik-kiyafet', dateTime: '2026-10-15T08:30:00Z' });
  await AdminActions.create({ studentId: stAct.id, actionType: 'veli', description: 'Veli görüşmesi', date: '2026-10-16T10:00:00Z' });
  await Records.create({ studentId: stAct.id, category: 'kilik-kiyafet', dateTime: '2026-10-19T08:30:00Z' });
  const stStats = await Students.getWithStats(stAct.id, activeYearId);
  assert(stStats.status.isPostAdminRepeat === true, 'İdari işlem sonrası yeni kayıt isPostAdminRepeat: true olarak tespit edildi.');

  // KONTROL 7: Rehberlik gizliliği + KVKK Audit güvencesi
  console.log('\n👉 KONTROL 7: Rehberlik çift katmanlı gizlilik ve Audit ayrımı...');
  await Auth.logout();
  await Auth.login('rehber', 'MockStrongPass#2026');
  const secretPsychNote = 'ÖZEL_PSİKOLOJİK_NOT_888';
  const publicAdminResult = 'Veliye bilgi verildi.';
  const sc = await SupportCases.create({ studentId: stAct.id, title: 'Sevk İncelemesi' });
  await SupportCases.updateStatus(sc.id, 'closed', secretPsychNote, { adminResultNote: publicAdminResult });
  const counselorCases = await SupportCases.getAll();
  assert(counselorCases[0].privateSessionNotes.some(n => n.note === secretPsychNote), 'Counselor özel notu privateSessionNotes tablosundan gördü.');

  await Auth.logout();
  await Auth.login('mudur', 'MockStrongPass#2026');
  const adminAuditLogs = await Audit.getAll();
  const auditHit = adminAuditLogs.find(l => l.entityId === sc.id);
  assert(auditHit && !auditHit.detailsText.includes(secretPsychNote), 'KVKK: Özel not içeriği audit günlüğüne sızmadı.');

  // KONTROL 8: 3 haftalık tekrar tırmanışı
  console.log('\n👉 KONTROL 8: 3 haftalık arma tekrar senaryosu...');
  const scStudent = await Students.create({ studentNo: '9999', firstName: 'Örnek', lastName: 'Senaryo', class: '10-C' });
  await Records.create({ studentId: scStudent.id, category: 'arma', dateTime: new Date(Date.now() - 12 * 86400000).toISOString() });
  assert((await Students.getWithStats(scStudent.id, activeYearId)).status.level === 'green', '1. kayıt -> 🟢 Yeşil');
  await Records.create({ studentId: scStudent.id, category: 'arma', dateTime: new Date(Date.now() - 7 * 86400000).toISOString() });
  await Records.create({ studentId: scStudent.id, category: 'arma', dateTime: new Date(Date.now() - 4 * 86400000).toISOString() });
  assert((await Students.getWithStats(scStudent.id, activeYearId)).status.level === 'orange', '3. kayıt -> 🟠 Turuncu');
  await Records.create({ studentId: scStudent.id, category: 'arma', dateTime: new Date(Date.now() - 2 * 86400000).toISOString() });
  await Records.create({ studentId: scStudent.id, category: 'arma', dateTime: new Date(Date.now() - 1 * 86400000).toISOString() });
  assert((await Students.getWithStats(scStudent.id, activeYearId)).status.level === 'red', '5. kayıt -> 🔴 Kırmızı');
  assert(idbTouchCount === 0, 'IndexedDB hiç kullanılmadı.');

  console.log('\n======================================================================');
  console.log(`Doğrulanan Aktif Kriter: ${passedCount} | Sunucu Şeması Bekleyen (501): ${deferredCount}`);
  console.log('Not: Tüm API kontrolleri mock fetch PHP sunucusu ile doğrulanmıştır.');
  console.log('======================================================================\n');
}

runPdfSpecTests().catch(err => {
  console.error('\n❌ Test Başarısız Oldu:', err);
  process.exit(1);
});
