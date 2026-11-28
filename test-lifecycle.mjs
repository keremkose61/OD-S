import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Setup Global Environment for Node.js
const storage = new Map();
global.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
  clear: () => storage.clear(),
};
global.sessionStorage = {
  getItem: (k) => (storage.has('sess_' + k) ? storage.get('sess_' + k) : null),
  setItem: (k, v) => storage.set('sess_' + k, String(v)),
  removeItem: (k) => storage.delete('sess_' + k),
  clear: () => storage.clear(),
};

class MockElement {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._innerHTML = '';
    this._textContent = '';
    this.classList = {
      classes: new Set(),
      add: (c) => this.classList.classes.add(c),
      remove: (c) => this.classList.classes.delete(c),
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
  setAttribute() {}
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
global.CustomEvent = class CustomEvent {
  constructor(name, options = {}) {
    this.name = name;
    this.detail = options.detail;
  }
};
global.dispatchEvent = () => true;
global.addEventListener = () => {};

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
  put: async () => { idbTouchCount++; },
  get: async () => { idbTouchCount++; return null; },
  getAll: async () => { idbTouchCount++; return []; },
  getByIndex: async () => { idbTouchCount++; return []; },
  bulkPut: async () => { idbTouchCount++; },
  clear: async () => { idbTouchCount++; },
  count: async () => { idbTouchCount++; return 0; },
};

// Mock PHP REST Server for Academic Year Lifecycle
const dbState = {
  school: { id: 'school_kasif', code: 'KKAL-34', name: 'Kaşif Kalkavan Anadolu Lisesi', active: 1 },
  academicYears: [
    { id: 'ay_kasif_2526', schoolId: 'school_kasif', code: '2025-2026', label: '2025-2026 Eğitim Yılı', isCurrent: 0, active: 1 },
    { id: 'ay_kasif_2627', schoolId: 'school_kasif', code: '2026-2027', label: '2026-2027 Eğitim Yılı', isCurrent: 1, active: 1 },
  ],
  students: [],
  records: [],
};

let serverUser = null;
let serverCsrf = 'csrf_lc_1';
let seq = 1;

function mockJson(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

global.fetch = async (url, opts = {}) => {
  const parsed = new URL(url, 'http://localhost');
  const p = parsed.pathname;
  const body = opts.body ? JSON.parse(opts.body) : {};

  if (p.endsWith('/auth/csrf.php')) return mockJson(200, { csrfToken: serverCsrf });
  if (p.endsWith('/auth/login.php')) {
    serverUser = { id: 1, username: 'mudur', displayName: 'Müdür Ali', role: 'admin', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan Anadolu Lisesi' };
    serverCsrf = 'csrf_lc_rot';
    return mockJson(200, { user: serverUser, csrfToken: serverCsrf });
  }
  if (!serverUser) return mockJson(401, { error: 'Unauthorized' });

  if (p.endsWith('/schools/index.php')) return mockJson(200, { school: dbState.school });
  if (p.endsWith('/academic-years/index.php')) return mockJson(200, { academicYears: dbState.academicYears });
  if (p.endsWith('/academic-years/set-active.php')) {
    const target = dbState.academicYears.find(y => y.id === body.yearId);
    if (!target) return mockJson(404, { error: 'Yok' });
    dbState.academicYears.forEach(y => { y.isCurrent = y.id === body.yearId ? 1 : 0; });
    return mockJson(200, { success: true, academicYear: target });
  }
  if (p.endsWith('/students/create.php')) {
    const stu = { id: 'stu_' + (++seq), schoolId: serverUser.schoolId, academicYearId: body.academicYearId || 'ay_kasif_2627', studentNo: body.studentNo, firstName: body.firstName, lastName: body.lastName, class: body.class, active: 1 };
    dbState.students.push(stu);
    return mockJson(201, { success: true, student: stu });
  }
  if (p.endsWith('/students/show.php')) {
    const id = parsed.searchParams.get('id');
    const stu = dbState.students.find(s => s.id === id);
    if (!stu) return mockJson(404, { error: 'Yok' });
    return mockJson(200, {
      student: stu,
      records: dbState.records.filter(r => r.studentId === id),
      observations: [],
      cases: [],
      actions: [],
    });
  }
  if (p.endsWith('/records/create.php')) {
    const stu = dbState.students.find(s => s.id === body.studentId);
    const recYear = (body.dateTime && body.dateTime.startsWith('2025-') || body.dateTime?.startsWith('2026-03')) ? 'ay_kasif_2526' : stu.academicYearId;
    const rec = {
      id: 'rec_' + (++seq),
      schoolId: serverUser.schoolId,
      academicYearId: recYear,
      studentId: stu.id,
      studentClass: stu.class,
      category: body.category,
      description: body.description,
      dateTime: body.dateTime,
      status: 'active',
      createdBy: 'Ayşe Kaya',
    };
    dbState.records.push(rec);
    return mockJson(201, { success: true, record: rec });
  }
  return mockJson(404, { error: 'Not found: ' + p });
};

function loadScript(relPath) {
  const code = fs.readFileSync(path.join(__dirname, relPath), 'utf-8');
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

async function runTest() {
  console.log('======================================================================');
  console.log('   ODİS v3 — AKADEMİK YIL YAŞAM DÖNGÜSÜ TESTİ (MOCK PHP REST API)     ');
  console.log('======================================================================\n');

  await Auth.login('mudur', 'MockStrongPass#2026');
  const year2526 = 'ay_kasif_2526';
  const year2627 = 'ay_kasif_2627';

  // ADIM 1: 2025-2026 öğrencisi oluştur
  await AcademicYears.selectViewingYear(year2526);
  const student = await Students.create({
    studentNo: '202501',
    firstName: 'Caner',
    lastName: 'Bulut',
    class: '10-A',
    academicYearId: year2526,
  });
  const assert1 = Boolean(student && student.id && student.studentNo === '202501' && student.academicYearId === year2526);
  console.log(`   [KONTROL 1] Öğrenci 2025-2026 yılıyla oluşturuldu: ${assert1 ? '✓ GEÇTİ' : '✗ KALDI'}`);

  // ADIM 2: 2025-2026 yılında 3 düzen kaydı gir
  await Records.create({ studentId: student.id, category: 'kilik-kiyafet', description: '1. İhlal: sivil kıyafet', dateTime: '2025-10-14T08:15:00.000Z' });
  await Records.create({ studentId: student.id, category: 'arma', description: '2. İhlal: okul arması yok', dateTime: '2025-11-20T08:20:00.000Z' });
  await Records.create({ studentId: student.id, category: 'sac', description: '3. İhlal: saç traşı', dateTime: '2026-03-05T08:30:00.000Z' });
  const stats2526 = await Students.getWithStats(student.id, year2526);
  const assert2 = stats2526.records.length === 3;
  console.log(`   [KONTROL 2] 2025-2026 kayıt sayısı (${stats2526.records.length}): ${assert2 ? '✓ GEÇTİ' : '✗ KALDI'}`);

  // ADIM 3: Aktif eğitim yılını 2026-2027 olarak sunucu API ile değiştir
  await AcademicYears.setActiveYear(year2627);
  const activeYearId = await AcademicYears.getActiveYearId();
  const activeYear = await AcademicYears.getActiveYear();
  const assert3 = activeYearId === year2627 && activeYear.isCurrent === true;
  console.log(`   [KONTROL 3] Aktif yıl set-active.php ile 2026-2027 seçildi: ${assert3 ? '✓ GEÇTİ' : '✗ KALDI'}`);

  // ADIM 4 & 5: Görünüm testleri için yalnızca test belleğinde kilidi geçici aç
  const prevGate = window.ODIS_RUNTIME_STATUS.dataApiIntegrated;
  if (prevGate !== false) throw new Error('Güvenlik kapısı varsayılan olarak false olmalıdır.');
  window.ODIS_RUNTIME_STATUS.dataApiIntegrated = true;
  let assert4 = false;
  let assert5 = false;
  try {
    // ADIM 4: Yeni yıl ekranı boş, geçmiş 3 kayıt arşivde korunuyor
    const studentNewYear = await Students.getWithStats(student.id);
    appElement.innerHTML = '';
    await renderStudentCard(student.id, year2627);
    const teacherCardHtml = appElement.innerHTML;
    appElement.innerHTML = '';
    await renderStudentDetail(student.id, year2627);
    const adminDetailHtml = appElement.innerHTML;
    assert4 = studentNewYear.records.length === 0
      && studentNewYear.stats.pastRecordsCount === 3
      && teacherCardHtml.includes('Döneminde Aktif Düzen Kaydı Yok')
      && adminDetailHtml.includes('Okul Düzeni (0)');
    console.log(`   [KONTROL 4] Yeni yıl (0) ve arşiv (3) UI ayrımı: ${assert4 ? '✓ GEÇTİ' : '✗ KALDI'}`);

    // ADIM 5: Geçmiş yıla geri erişim
    const studentPastYear = await Students.getWithStats(student.id, year2526);
    appElement.innerHTML = '';
    await renderStudentDetail(student.id, year2526);
    assert5 = studentPastYear.records.length === 3 && appElement.innerHTML.includes('Okul Düzeni (3)') && appElement.innerHTML.includes('1. İhlal');
    console.log(`   [KONTROL 5] Geçmiş yıl 3 kayıt arşiv erişimi: ${assert5 ? '✓ GEÇTİ' : '✗ KALDI'}`);
  } finally {
    window.ODIS_RUNTIME_STATUS.dataApiIntegrated = false;
  }

  const allPassed = assert1 && assert2 && assert3 && assert4 && assert5 && idbTouchCount === 0;
  console.log(`\nSONUÇ: ${allPassed ? '✅ BAŞARILI' : '❌ BAŞARISIZ'} | IndexedDB Çağrısı: ${idbTouchCount}`);
  if (!allPassed) process.exit(1);
}

runTest().catch(err => {
  console.error('Kritik test hatası:', err);
  process.exit(1);
});
