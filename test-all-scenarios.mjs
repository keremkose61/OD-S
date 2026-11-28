import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Setup Global Environment for Node.js Simulation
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
global.document = {
  getElementById: (id) => (id === 'app' ? appElement : new MockElement('div')),
  querySelectorAll: () => [],
  querySelector: () => new MockElement('div'),
  createElement: (tag) => new MockElement(tag),
  addEventListener: () => {},
  removeEventListener: () => {},
  body: new MockElement('body'),
  referrer: '',
};
global.window = global;
global.location = { hash: '', reload: () => {} };
global.matchMedia = () => ({ matches: false });
Object.defineProperty(global, 'navigator', {
  value: { onLine: true, userAgent: 'node-legacy-updated' },
  configurable: true,
});
global.CustomEvent = class CustomEvent {
  constructor(name, options = {}) {
    this.name = name;
    this.detail = options.detail;
  }
};
global.dispatchEvent = () => true;
global.addEventListener = () => {};

// Track IndexedDB to assert zero usage after Phase 2 migration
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
  count: async () => { idbTouchCount++; return 0; },
  getByIndex: async () => { idbTouchCount++; return []; },
};

// Stateful In-Memory Mock PHP Backend (Multi-Tenant + CSRF + RBAC)
const dbState = {
  schools: {
    school_kasif: { id: 'school_kasif', code: 'KKAL-34', name: 'Kaşif Kalkavan Anadolu Lisesi', active: 1 },
    school_ataturk: { id: 'school_ataturk', code: 'AFL-34', name: 'Atatürk Fen Lisesi', active: 1 },
  },
  users: {
    ogretmen: { id: 101, username: 'ogretmen', displayName: 'Ayşe Kaya', role: 'teacher', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan Anadolu Lisesi' },
    afl_ogretmen: { id: 201, username: 'afl_ogretmen', displayName: 'Barış Koç', role: 'teacher', schoolId: 'school_ataturk', schoolName: 'Atatürk Fen Lisesi' },
    rehberlik: { id: 102, username: 'rehberlik', displayName: 'Selin Danışman', role: 'counselor', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan Anadolu Lisesi' },
  },
  academicYears: [
    { id: 'ay_kasif_2526', schoolId: 'school_kasif', code: '2025-2026', label: '2025-2026 Yılı', isCurrent: 0, active: 1 },
    { id: 'ay_kasif_2627', schoolId: 'school_kasif', code: '2026-2027', label: '2026-2027 Yılı', isCurrent: 1, active: 1 },
    { id: 'ay_ataturk_2627', schoolId: 'school_ataturk', code: '2026-2027', label: '2026-2027 Yılı', isCurrent: 1, active: 1 },
  ],
  students: [
    { id: 'stu_k1', schoolId: 'school_kasif', academicYearId: 'ay_kasif_2627', studentNo: '101', firstName: 'Ahmet', lastName: 'Yılmaz', class: '9-A', active: 1 },
    { id: 'stu_a1', schoolId: 'school_ataturk', academicYearId: 'ay_ataturk_2627', studentNo: '501', firstName: 'Deniz', lastName: 'Aydın', class: '10-B', active: 1 },
  ],
  records: [],
  observations: [],
  supportCases: [],
  privateNotes: [],
  actions: [],
};

let serverUser = null;
let serverCsrf = 'mock_csrf_s1';
let networkOffline = false;
let idSeq = 1;

function mockJson(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

global.fetch = async (url, opts = {}) => {
  if (networkOffline) throw new TypeError('Failed to fetch');
  const parsedUrl = new URL(url, 'http://localhost');
  const pathname = parsedUrl.pathname;
  const method = (opts.method || 'GET').toUpperCase();
  const body = opts.body ? JSON.parse(opts.body) : {};

  if (pathname.endsWith('/auth/csrf.php')) return mockJson(200, { csrfToken: serverCsrf });
  if (pathname.endsWith('/auth/me.php')) return mockJson(200, { user: serverUser, csrfToken: serverUser ? serverCsrf : undefined });
  if (pathname.endsWith('/auth/logout.php')) { serverUser = null; return mockJson(200, { success: true }); }
  if (pathname.endsWith('/auth/login.php')) {
    const u = dbState.users[body.username];
    if (!u || !body.password) return mockJson(401, { error: 'Kullanıcı adı veya parola hatalı.' });
    serverUser = { ...u };
    serverCsrf = 'csrf_rot_' + (++idSeq);
    return mockJson(200, { user: serverUser, csrfToken: serverCsrf });
  }

  if (!serverUser) return mockJson(401, { error: 'Oturum gerekli.' });
  if (method !== 'GET' && opts.headers?.['X-CSRF-Token'] !== serverCsrf) {
    return mockJson(419, { error: 'CSRF geçersiz.' });
  }

  if (pathname.endsWith('/schools/index.php')) {
    return mockJson(200, { school: dbState.schools[serverUser.schoolId] });
  }
  if (pathname.endsWith('/academic-years/index.php')) {
    return mockJson(200, { academicYears: dbState.academicYears.filter(y => y.schoolId === serverUser.schoolId) });
  }
  if (pathname.endsWith('/students/index.php')) {
    return mockJson(200, { students: dbState.students.filter(s => s.schoolId === serverUser.schoolId && s.active === 1) });
  }
  if (pathname.endsWith('/students/create.php')) {
    const curYr = body.academicYearId || dbState.academicYears.find(y => y.schoolId === serverUser.schoolId && y.isCurrent)?.id;
    const stu = { id: 'stu_' + (++idSeq), schoolId: serverUser.schoolId, academicYearId: curYr, studentNo: body.studentNo, firstName: body.firstName, lastName: body.lastName, class: body.class, active: 1 };
    dbState.students.push(stu);
    return mockJson(201, { success: true, student: stu });
  }
  if (pathname.endsWith('/students/show.php')) {
    const sid = parsedUrl.searchParams.get('id');
    const stu = dbState.students.find(s => s.id === sid && s.schoolId === serverUser.schoolId);
    if (!stu) return mockJson(404, { error: 'Öğrenci bulunamadı.' });
    const recs = dbState.records.filter(r => r.studentId === sid && r.schoolId === serverUser.schoolId);
    const cases = (serverUser.role === 'teacher')
      ? []
      : dbState.supportCases.filter(c => c.studentId === sid && c.schoolId === serverUser.schoolId).map(c => ({
          ...c,
          ...(serverUser.role === 'counselor' ? { privateSessionNotes: dbState.privateNotes.filter(n => n.caseId === c.id) } : {}),
        }));
    return mockJson(200, { student: stu, records: recs, observations: [], cases, actions: [] });
  }
  if (pathname.endsWith('/records/index.php')) {
    let list = dbState.records.filter(r => r.schoolId === serverUser.schoolId && r.status !== 'cancelled');
    const sid = parsedUrl.searchParams.get('student_id');
    const cat = parsedUrl.searchParams.get('category');
    const ay = parsedUrl.searchParams.get('academic_year_id');
    if (sid) list = list.filter(r => r.studentId === sid);
    if (cat) list = list.filter(r => r.category === cat);
    if (ay) list = list.filter(r => r.academicYearId === ay);
    return mockJson(200, { records: list });
  }
  if (pathname.endsWith('/observations/index.php')) {
    return mockJson(200, { observations: [] });
  }
  if (pathname.endsWith('/records/create.php')) {
    const stu = dbState.students.find(s => s.id === body.studentId && s.schoolId === serverUser.schoolId);
    if (!stu) return mockJson(404, { error: 'Öğrenci bulunamadı.' });
    const dt = body.dateTime || new Date().toISOString();
    const todayStr = dt.slice(0, 10);
    const dup = dbState.records.find(r => r.studentId === stu.id && r.category === body.category && r.dateTime.slice(0, 10) === todayStr && r.status === 'active');
    if (dup && !body.isDuplicateConfirmed) {
      return mockJson(409, { error: 'Bugün benzer kayıt var.', isDuplicateWarning: true, existingRecord: dup });
    }
    const rec = {
      id: 'rec_' + (++idSeq),
      schoolId: serverUser.schoolId,
      academicYearId: stu.academicYearId,
      studentId: stu.id,
      studentClass: stu.class,
      category: body.category,
      description: body.description || '',
      dateTime: dt,
      status: 'active',
      createdBy: serverUser.displayName,
    };
    dbState.records.push(rec);
    return mockJson(201, { success: true, record: rec });
  }
  if (pathname.endsWith('/support-cases/create.php')) {
    const stu = dbState.students.find(s => s.id === body.studentId && s.schoolId === serverUser.schoolId);
    if (!stu) return mockJson(404, { error: 'Öğrenci bulunamadı.' });
    const sc = { id: 'case_' + (++idSeq), schoolId: serverUser.schoolId, studentId: stu.id, title: body.title, description: body.description, status: 'open', openedAt: new Date().toISOString() };
    dbState.supportCases.push(sc);
    return mockJson(201, { success: true, case: sc });
  }
  if (pathname.endsWith('/support-cases/update.php')) {
    const sc = dbState.supportCases.find(c => c.id === body.caseId && c.schoolId === serverUser.schoolId);
    if (!sc) return mockJson(404, { error: 'Vaka yok' });
    if (body.status) sc.status = body.status;
    if (serverUser.role === 'counselor' && body.privateNote) {
      dbState.privateNotes.push({ caseId: sc.id, note: body.privateNote });
    }
    return mockJson(200, { success: true, caseId: sc.id, status: sc.status });
  }
  if (pathname.endsWith('/admin-actions/index.php')) {
    return mockJson(200, { actions: [] });
  }

  return mockJson(404, { error: 'Mock endpoint tanımlı değil: ' + pathname });
};

function loadScript(filePath) {
  const code = fs.readFileSync(path.join(__dirname, filePath), 'utf8');
  vm.runInThisContext(code, { filename: filePath });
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

let passedCount = 0;
let totalCount = 0;

function assert(condition, message) {
  totalCount++;
  if (!condition) {
    console.error(`❌ [HATA]: ${message}`);
    process.exit(1);
  }
  passedCount++;
  console.log(`   ✓ ${message}`);
}

async function runAllTests() {
  console.log('======================================================================');
  console.log('  ODİS v3 — GÜNCELLENMİŞ 9 SENARYO DOĞRULAMA TESTİ (MOCK PHP API)   ');
  console.log('======================================================================\n');

  const TEST_PASS = 'MockStrongPass#2026';

  // Varsayılan üretim güvenlik kapısının kilitli olduğunu doğrula, ardından yalnızca bu test koşumu içinde UI görünümlerini aç
  assert(window.ODIS_RUNTIME_STATUS.dataApiIntegrated === false, 'Varsayılan ODIS_RUNTIME_STATUS.dataApiIntegrated = false güvenlik kapısı korunuyor.');
  window.ODIS_RUNTIME_STATUS.dataApiIntegrated = true;

  try {
    // SENARYO 1: Öğretmen girişi ve öğretmen ekranı
    console.log('👉 SENARYO 1: Öğretmen hesabıyla giriş testi (PHP API Mock)...');
    const loginTeacher = await Auth.login('ogretmen', TEST_PASS);
    assert(loginTeacher && loginTeacher.role === 'teacher', 'Öğretmen hesabı ile giriş başarılı.');
    await renderTeacherHome();
    assert(appElement.innerHTML.includes('Nöbetçi Öğretmen'), 'Nöbetçi Öğretmen paneli görüntülendi.');
    assert(appElement.innerHTML.includes('Ayşe Kaya'), 'Öğretmen ismi doğrulandı.');

    // SENARYO 2: Öğretmenin yönetici ekranına erişim engeli
    console.log('\n👉 SENARYO 2: Öğretmen yönetici ekranı RBAC engeli...');
    let toastTriggered = false;
    const origToast = UI.showToast;
    UI.showToast = (msg, type) => {
      if (type === 'error' && msg.includes('Yetkisiz erişim')) toastTriggered = true;
    };
    Router.navigate(Router.ROUTES.ADMIN_DASHBOARD);
    await new Promise(r => setTimeout(r, 60));
    assert(toastTriggered === true, 'Yetkisiz erişim toast uyarısı tetiklendi.');
    toastTriggered = false;
    await renderAdminDashboard();
    assert(toastTriggered === true, 'renderAdminDashboard doğrudan çağrısı engellendi.');
    UI.showToast = origToast;

    // SENARYO 3: Çok okullu sunucu yalıtımı
    console.log('\n👉 SENARYO 3: Okullar arası veri yalıtımı...');
    const kasifStudents = await Students.getAll();
    assert(kasifStudents.length === 1 && kasifStudents.every(s => s.schoolId === 'school_kasif'), 'Kaşif öğrencileri izole.');
    await Auth.logout();
    await Auth.login('afl_ogretmen', TEST_PASS);
    const aflStudents = await Students.getAll();
    assert(aflStudents.length === 1 && aflStudents.every(s => s.schoolId === 'school_ataturk'), 'Atatürk Fen Lisesi öğrencileri izole.');
    assert(!aflStudents.some(a => kasifStudents.some(k => k.id === a.id)), 'Okullar arası çapraz sızıntı sıfır.');

    // SENARYO 4: Aynı öğrenciye aynı gün tekrar kayıt + HTTP 409 uyarısı
    console.log('\n👉 SENARYO 4: Aynı öğrenciye aynı gün mükerrer uyarısı...');
    await Auth.logout();
    await Auth.login('ogretmen', TEST_PASS);
    const targetStudent = kasifStudents[0];
    await Records.create({ studentId: targetStudent.id, category: 'kilik-kiyafet', description: 'İlk ihlal', dateTime: new Date().toISOString() });
    const duplicateFound = await Records.checkSameDayDuplicate(targetStudent.id, 'kilik-kiyafet');
    assert(duplicateFound !== null && duplicateFound.category === 'kilik-kiyafet', 'Aynı gün mükerrer kayıt tespit edildi.');
    let conflict409 = null;
    try {
      await Records.create({ studentId: targetStudent.id, category: 'kilik-kiyafet' });
    } catch (e) { conflict409 = e; }
    assert(conflict409 && conflict409.status === 409 && conflict409.data.isDuplicateWarning, 'Sunucu 409 duplicate uyarısı üretti.');
    UI.showDuplicateWarningModal({ student: targetStudent, category: 'kilik-kiyafet', previousRecord: duplicateFound, onConfirm: () => {}, onCancel: () => {} });
    assert(document.body.innerHTML.includes('Bugün benzer bir kayıt var'), 'Tekrar kayıt uyarı modali gösterildi.');

    // SENARYO 5: Eğitim yılı seçimi ve arşiv ayrımı
    console.log('\n👉 SENARYO 5: Eğitim yılı seçimi ve geçmiş kayıtların korunması...');
    const newStudent = await Students.create({ studentNo: '202599', firstName: 'Deniz', lastName: 'Yıldız', class: '10-C', academicYearId: 'ay_kasif_2526' });
    await Records.create({ studentId: newStudent.id, category: 'arma', dateTime: '2025-11-10T09:00:00.000Z' });
    await Records.create({ studentId: newStudent.id, category: 'diger', dateTime: '2026-02-15T11:00:00.000Z' });
    await AcademicYears.selectViewingYear('ay_kasif_2627');
    const studentNewYear = await Students.getWithStats(newStudent.id, 'ay_kasif_2627');
    assert(studentNewYear.records.length === 0 && studentNewYear.pastRecords.length === 2, 'Yeni yıl aktif kayıtları boş (0), geçmiş yıl kayıtları korunuyor (2).');

    // SENARYO 6: Excel/CSV öğrenci doğrulama motoru (Students API üzerinden)
    console.log('\n👉 SENARYO 6: Excel/CSV doğrulama motoru...');
    const validation = await Importer.validateStudentsImport([
      { no: '8001', ad: 'Ali', soyad: 'Kaya', sinif: '9-A', _originalRowIndex: 2 },
      { no: '', ad: 'Veli', soyad: 'Can', sinif: '9-A', _originalRowIndex: 3 },
      { no: '8001', ad: 'Mükerrer', soyad: 'Kayıt', sinif: '9-A', _originalRowIndex: 4 },
    ], { studentNo: 'no', firstName: 'ad', lastName: 'soyad', class: 'sinif' });
    assert(validation.validNew.length === 1 && validation.rejected.length === 2, 'Geçerli ve hatalı satırlar doğrulandı.');

    // SENARYO 7 (GÜNCELLENDİ): Sunucu oturum kalıcılığı ve sıfır IndexedDB kullanımı
    console.log('\n👉 SENARYO 7 [LEGACY->MIGRATED]: Yenileme sonrası PHP /auth/me kalıcılığı (IndexedDB olmadan)...');
    const meCheck = await Auth.initSession();
    assert(meCheck.status === 'authenticated' && Auth.isLoggedIn(), 'Sayfa yenileme simülasyonunda PHP /auth/me oturumu sürdürdü.');
    assert(localStorage.getItem('odis_auth') === null, 'localStorage içinde oturum saklanmıyor.');
    const apiRecords = await Records.getAll({ studentId: targetStudent.id });
    assert(apiRecords.length >= 1, 'Kayıtlar IndexedDB yerine backend API üzerinden geri okundu.');

    // SENARYO 8 (GÜNCELLENDİ): Çevrimdışı sahte/demo girişin kapalı olması (fail-closed)
    console.log('\n👉 SENARYO 8 [LEGACY->MIGRATED]: Çevrimdışı giriş yasağı ve çoklu cihaz sunucu bağımlılığı...');
    renderLoginScreen();
    assert(!appElement.innerHTML.includes('Yerel Çevrimdışı Depolama (IndexedDB)'), 'Eski çevrimdışı giriş bannerı kaldırıldı.');
    networkOffline = true;
    const offlineRes = await Auth.login('ogretmen', TEST_PASS);
    assert(offlineRes.isNetworkError === true && offlineRes.error, 'Backend yokken çevrimdışı giriş engellendi.');
    networkOffline = false;

    // SENARYO 9: KVKK Rehberlik Gizliliği (Teacher vs Counselor)
    console.log('\n👉 SENARYO 9: Rehberlik kaydı ve KVKK gizlilik kontrolü...');
    await Auth.logout();
    await Auth.login('rehberlik', TEST_PASS);
    const secretNoteText = 'GİZLİ_PSİKOLOJİK_NOT_999';
    const sc = await SupportCases.create({ studentId: targetStudent.id, title: 'Bireysel Destek', description: 'Görüşme süreci başlatıldı.' });
    await SupportCases.updateStatus(sc.id, 'in_progress', secretNoteText, { adminResultNote: 'Takip planlandı' });

    await Auth.logout();
    await Auth.login('ogretmen', TEST_PASS);
    await renderStudentDetail(targetStudent.id);
    assert(!appElement.innerHTML.includes(secretNoteText), 'Öğretmen ekranında gizli psikolojik not KESİNLİKLE görünmez.');

    await Auth.logout();
    await Auth.login('rehberlik', TEST_PASS);
    await renderStudentDetail(targetStudent.id);
    assert(appElement.innerHTML.includes(secretNoteText), 'Rehberlik personeli gizli görüşme notunu görebildi.');
    assert(idbTouchCount === 0, 'Tüm 9 senaryo boyunca IndexedDB hiç kullanılmadı.');
  } finally {
    window.ODIS_RUNTIME_STATUS.dataApiIntegrated = false;
  }

  console.log('\n======================================================================');
  console.log(`Toplam Doğrulanan Kriter: ${passedCount} / ${totalCount} | IndexedDB Çağrısı: ${idbTouchCount}`);
  console.log('Not: Mock PHP fetch sunucusu ile çalıştırılmıştır (canlı MySQL değildir).');
  console.log('======================================================================\n');
}

runAllTests().catch(err => {
  console.error('Test yürütme hatası:', err);
  process.exit(1);
});
