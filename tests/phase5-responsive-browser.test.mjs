/**
 * ODİS — Aşama 5 Gerçek Tarayıcı (Headless Chromium/Edge) Çoklu Çözünürlük ve UI Akış Testi
 *
 * NOT: Statik dosyalar yerel Node HTTP sunucusu üzerinden sunulur ve `/backend/api/*`
 * istekleri kontrollü bellek-içi Mock REST katmanı tarafından yakalanır (canlı `odis`
 * veya `odis_test` veritabanına BAĞLANMAZ ve YAZMAZ).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BROWSER_PATH = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const VIEWPORTS = [
  { name: 'Desktop-1920', width: 1920, height: 1080 },
  { name: 'Laptop-1366', width: 1366, height: 768 },
  { name: 'Tablet-768', width: 768, height: 1024 },
  { name: 'Mobile-390', width: 390, height: 844 },
  { name: 'Mobile-375', width: 375, height: 812 },
];

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = new URL(req.url, 'http://127.0.0.1').pathname;
      if (reqPath.startsWith('/backend/api/')) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ status: 'ok', database: 'mocked' }));
        return;
      }
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

let serverObj;
let browser;
let page;
const pageErrors = [];
const consoleErrors = [];

function createMockBackendState() {
  const users = {
    ogretmen: { id: 2, username: 'ogretmen', displayName: 'Ahmet Yılmaz', role: 'teacher', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan Anadolu Lisesi' },
    mudur: { id: 1, username: 'mudur', displayName: 'Mustafa Kaya', role: 'admin', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan Anadolu Lisesi' },
    rehber: { id: 3, username: 'rehber', displayName: 'Selin Danışman', role: 'counselor', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan Anadolu Lisesi' },
  };
  let currentUser = null;
  let csrf = 'csrf_p5_1';
  const school = { id: 'school_kasif', code: 'KKAL-34', name: 'Kaşif Kalkavan Anadolu Lisesi', district: 'Pendik', active: 1 };
  const years = [
    { id: 'ay_2526', schoolId: 'school_kasif', code: '2025-2026', label: '2025-2026 Eğitim-Öğretim Yılı', isCurrent: 1, active: 1 },
    { id: 'ay_2425', schoolId: 'school_kasif', code: '2024-2025', label: '2024-2025 Eğitim-Öğretim Yılı', isCurrent: 0, active: 0 },
  ];
  const students = [
    { id: 'stu_1', schoolId: 'school_kasif', academicYearId: 'ay_2526', studentNo: '101', firstName: 'Ayşe', lastName: 'Demir', class: '10-A', avatarColor: '#2563eb', active: 1 },
    { id: 'stu_2', schoolId: 'school_kasif', academicYearId: 'ay_2526', studentNo: '102', firstName: 'Burak', lastName: 'Kaya', class: '10-B', avatarColor: '#7c3aed', active: 1 },
  ];
  const records = [
    {
      id: 'rec_init', schoolId: 'school_kasif', academicYearId: 'ay_2526', studentId: 'stu_1', studentClass: '10-A',
      category: 'sac', description: 'Mevcut aynı gün saç kaydı', dateTime: new Date().toISOString(),
      createdById: 2, createdBy: 'Ahmet Yılmaz', status: 'active', studentNo: '101', firstName: 'Ayşe', lastName: 'Demir',
    },
    {
      id: 'rec_req', schoolId: 'school_kasif', academicYearId: 'ay_2526', studentId: 'stu_2', studentClass: '10-B',
      category: 'arma', description: 'Hatalı girilen arma', dateTime: new Date().toISOString(),
      createdById: 2, createdBy: 'Ahmet Yılmaz', status: 'cancellation_requested',
      cancelReason: 'Öğrenci okul armasını göstermişti', cancellationRequestedBy: 'Ahmet Yılmaz', cancellationDecision: 'pending',
      studentNo: '102', firstName: 'Burak', lastName: 'Kaya',
    },
  ];
  const observations = [
    { id: 'obs_1', schoolId: 'school_kasif', academicYearId: 'ay_2526', studentId: 'stu_1', studentClass: '10-A', category: 'akran-catismasi', source: 'direct_sight', location: 'Koridor', description: 'Teneffüste tartışma gözlendi.', verificationStatus: 'reported', dateTime: new Date().toISOString(), createdBy: 'Ahmet Yılmaz', studentNo: '101', firstName: 'Ayşe', lastName: 'Demir' },
  ];
  const cases = [
    { id: 'case_1', schoolId: 'school_kasif', academicYearId: 'ay_2526', studentId: 'stu_1', studentClass: '10-A', title: 'Rehberlik Takibi', status: 'in_progress', priority: 'medium', description: 'Akran uyumu görüşmesi', referralSource: 'Öğretmen Gözlemi', openedAt: new Date().toISOString(), studentNo: '101', firstName: 'Ayşe', lastName: 'Demir', privateSessionNotes: [{ id: 1, note: 'GİZLİ_KLİNİK_NOT_TEST', session_date: '2026-12-01' }], adminResultNote: 'Öğrenciyle ön görüşme yapıldı.' },
  ];
  const actions = [];
  const staff = [{ id: 'stf_1', schoolId: 'school_kasif', name: 'Ahmet Yılmaz', fullName: 'Ahmet Yılmaz', role: 'teacher', roleLabel: 'Öğretmen', branch: 'Matematik', active: 1 }];
  let thresholds = { greenMaxDays30: 2, orangeMinDays30: 3, orangeMaxDays30: 5, orangeSameCatDays: 14, orangeSameCatCount: 3, redMinDays30: 6, redSameCatDays: 30, redSameCatCount: 5, postAdminWindowDays: 30 };
  const audits = [{ id: 1, userId: 1, userName: 'Mustafa Kaya', userRole: 'admin', action: 'UPDATE_THRESHOLDS', detailsText: 'Eşikler doğrulandı.', timestamp: new Date().toISOString() }];

  return (url, method, bodyText) => {
    const u = new URL(url);
    const p = u.pathname;
    const body = bodyText ? JSON.parse(bodyText) : {};

    if (p.endsWith('/auth/csrf.php')) return [200, { csrfToken: csrf }];
    if (p.endsWith('/auth/me.php')) return currentUser ? [200, { user: currentUser, csrfToken: csrf }] : [401, { error: 'Oturum yok' }];
    if (p.endsWith('/auth/login.php')) {
      const user = users[body.username];
      if (!user) return [401, { error: 'Hatalı giriş' }];
      currentUser = user;
      csrf = 'csrf_p5_' + Math.random().toString(36).slice(2, 7);
      return [200, { user, csrfToken: csrf }];
    }
    if (p.endsWith('/auth/logout.php')) { currentUser = null; return [200, { success: true }]; }
    if (!currentUser) return [401, { error: 'Unauthorized' }];

    if (p.endsWith('/schools/index.php')) return [200, { activeSchool: school, schools: [school] }];
    if (p.endsWith('/academic-years/index.php')) {
      const inc = u.searchParams.get('include_archived') === '1';
      return [200, { academicYears: inc ? years : years.filter(y => y.active === 1) }];
    }
    if (p.endsWith('/settings/thresholds.php')) {
      if (method === 'POST') {
        thresholds = { ...thresholds, ...body };
        return [200, { success: true, thresholds, persisted: true, schemaReady: true }];
      }
      return [200, { thresholds, isDefault: false, persisted: true, schemaReady: true }];
    }
    if (p.endsWith('/students/index.php')) return [200, { students }];
    if (p.endsWith('/students/show.php')) {
      const sid = u.searchParams.get('id');
      const stu = students.find(s => s.id === sid);
      if (!stu) return [404, { error: 'Yok' }];
      return [200, {
        student: stu,
        records: records.filter(r => r.studentId === sid),
        observations: observations.filter(o => o.studentId === sid).map(o => currentUser.role === 'counselor' ? o : { ...o, counselorNote: undefined }),
        actions: actions.filter(a => a.studentId === sid && a.status !== 'cancelled'),
        cases: currentUser.role === 'teacher' ? [] : cases.filter(c => c.studentId === sid).map(c => currentUser.role === 'counselor' ? c : (({ privateSessionNotes, ...rest }) => rest)(c)),
      }];
    }
    if (p.endsWith('/records/index.php')) {
      let list = [...records];
      if (u.searchParams.get('status')) list = list.filter(r => r.status === u.searchParams.get('status'));
      else if (u.searchParams.get('include_cancelled') !== '1') list = list.filter(r => r.status !== 'cancelled');
      if (u.searchParams.get('student_id')) list = list.filter(r => r.studentId === u.searchParams.get('student_id'));
      return [200, { records: list }];
    }
    if (p.endsWith('/records/create.php')) {
      const todayStr = (body.dateTime || new Date().toISOString()).slice(0, 10);
      const dup = records.find(r => r.studentId === body.studentId && r.category === body.category && r.status === 'active' && r.dateTime.slice(0, 10) === todayStr);
      if (dup && !body.isDuplicateConfirmed) {
        return [409, { isDuplicateWarning: true, existingRecord: dup, message: 'Aynı gün mükerrer uyarısı' }];
      }
      const stu = students.find(s => s.id === body.studentId) || students[0];
      const rec = {
        id: 'rec_' + (records.length + 1),
        schoolId: currentUser.schoolId,
        academicYearId: body.academicYearId || 'ay_2526',
        studentId: stu.id,
        studentClass: stu.class,
        category: body.category,
        description: body.description || '',
        dateTime: body.dateTime || new Date().toISOString(),
        createdBy: currentUser.displayName,
        isDuplicateConfirmed: Boolean(body.isDuplicateConfirmed),
        duplicateReason: body.duplicateReason || null,
        status: 'active',
        studentNo: stu.studentNo,
        firstName: stu.firstName,
        lastName: stu.lastName,
      };
      records.unshift(rec);
      return [201, { success: true, record: rec }];
    }
    if (p.endsWith('/observations/index.php')) return [200, { observations }];
    if (p.endsWith('/observations/create.php')) {
      const stu = students.find(s => s.id === body.studentId) || students[0];
      const obs = { id: 'obs_' + (observations.length + 1), schoolId: currentUser.schoolId, academicYearId: 'ay_2526', studentId: stu.id, studentClass: stu.class, category: body.category, location: body.location, source: body.source, verificationStatus: body.verificationStatus === 'observed' ? 'verified' : (body.verificationStatus || 'reported'), description: body.description, dateTime: body.dateTime || new Date().toISOString(), createdBy: currentUser.displayName, firstName: stu.firstName, lastName: stu.lastName, studentNo: stu.studentNo };
      observations.unshift(obs);
      return [201, { success: true, observation: obs }];
    }
    if (p.endsWith('/support-cases/index.php')) {
      if (currentUser.role === 'teacher') return [403, { error: 'Forbidden' }];
      return [200, { cases: cases.map(c => currentUser.role === 'counselor' ? c : (({ privateSessionNotes, ...rest }) => rest)(c)) }];
    }
    if (p.endsWith('/reports/index.php')) {
      if (currentUser.role === 'teacher') return [403, { error: 'Forbidden' }];
      return [200, {
        summary: {
          todayOrderCount: records.filter(r => r.status !== 'cancelled').length,
          repeatOrderStudentCount: 1,
          activeSupportCases: cases.filter(c => c.status !== 'closed').length,
          totalObservations: observations.length,
          totalStudents: students.length,
          totalOrderRecords: records.length,
          academicYearId: 'ay_2526',
        },
        categories: [{ category: 'sac', count: 1 }, { category: 'arma', count: 1 }],
        classes: [{ className: '10-A', count: 1 }],
        cases: [{ status: 'in_progress', count: cases.length }],
        trend: [],
      }];
    }
    if (p.endsWith('/admin-actions/index.php')) return [200, { actions }];
    if (p.endsWith('/staff/index.php')) return [200, { staff }];
    if (p.endsWith('/audit/index.php')) return [200, { auditLogs: audits }];
    return [200, { success: true }];
  };
}

async function assertNoHorizontalOverflow(label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth + 1,
    `${label}: Yatay taşma tespit edildi (scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth})`
  );
}

test.before(async () => {
  assert.ok(fs.existsSync(BROWSER_PATH), `Tarayıcı ikili dosyası bulunamadı: ${BROWSER_PATH}`);
  serverObj = await startStaticServer();
  browser = await puppeteer.launch({
    executablePath: BROWSER_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const handleApi = createMockBackendState();

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (!txt.includes('status of 401') && !txt.includes('status of 409')) {
        consoleErrors.push(txt);
      }
    }
  });

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const reqUrl = req.url();
    if (!reqUrl.startsWith(serverObj.baseUrl)) {
      const isCss = reqUrl.includes('fonts.googleapis') || reqUrl.includes('.css');
      req.respond({
        status: 200,
        contentType: isCss ? 'text/css' : 'application/javascript',
        body: '',
      });
      return;
    }
    if (reqUrl.includes('/backend/api/')) {
      const [status, json] = handleApi(reqUrl, req.method(), req.postData());
      req.respond({
        status,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(json),
      });
      return;
    }
    req.continue();
  });
});

test.after(async () => {
  if (browser) await browser.close();
  if (serverObj?.server) await new Promise((r) => serverObj.server.close(r));
});

test('E2E-Browser-1: Login + Ogretmen Çoklu Kategori & Aynı Gün 409 Uyari Akisi', async () => {
  await page.setViewport({ width: 1366, height: 768 });
  await page.goto(`${serverObj.baseUrl}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#login-form');

  await page.type('#login-username', 'ogretmen');
  await page.type('#login-password', 'DemoPass#2026');
  await page.click('#login-btn');

  await page.waitForSelector('.hero-welcome-card');
  await assertNoHorizontalOverflow('Teacher-Home-1366');

  // Navigate to new record for stu_1 (already has 'sac' today!)
  await page.evaluate(() => Router.navigate(Router.ROUTES.NEW_RECORD, { id: 'stu_1' }));
  await page.waitForSelector('#new-record-form');

  // Select 'sac' (duplicate) and 'arma' (new)
  await page.click('.category-option[data-value="sac"]');
  await page.click('.category-option[data-value="arma"]');
  await page.click('#save-record-btn');

  // Duplicate warning modal appears cleanly!
  await page.waitForSelector('#dup-reason');
  await page.type('#dup-reason', 'Sabah da uyarıldı, öğleden sonra devam ediyor');
  await page.click('#btn-dup-confirm');

  await page.waitForSelector('#student-card-tabs');
  const timelineHtml = await page.$eval('#panel-tab-orders', el => el.textContent);
  assert.ok(timelineHtml.includes('Saç'), 'Yeni kayıt öğrenci kartında görüntülenmeli');
});

test('E2E-Browser-2: Admin Dashboard Orphan StatCard Kontrolu, Yil Modal, Esik PostAdminWindow & Audit', async () => {
  await page.evaluate(async () => {
    if (window.UI?.closeModal) UI.closeModal();
    await Auth.logout();
    Router.navigate(Router.ROUTES.LOGIN);
  });
  await page.waitForSelector('#login-form');
  await page.type('#login-username', 'mudur');
  await page.type('#login-password', 'DemoPass#2026');
  await page.click('#login-btn');

  await page.waitForSelector('#admin-body .stats-grid');
  const cardStats = await page.evaluate(() => ({
    totalCards: document.querySelectorAll('#admin-body .stat-card').length,
    inGridCards: document.querySelectorAll('#admin-body .stats-grid .stat-card').length,
  }));
  assert.equal(cardStats.totalCards, 4, 'Orphan stat-card olmamalı');
  assert.equal(cardStats.inGridCards, 4, 'Tüm 4 stat-card .stats-grid içinde olmalı');

  // Academic Year Manager Modal opens and lists archived year too
  await page.click('#btn-manage-years');
  await page.waitForSelector('#create-ay-form');
  const ayModalText = await page.$eval('.modal', el => el.textContent);
  assert.ok(ayModalText.includes('2024-2025') && ayModalText.includes('Arşivlenmiş'), 'Arşivlenmiş yıllar yönetici modalında görünmeli');
  await page.click('.modal .modal-close');

  // Cancellations tab displays flat API cancellationRequestedBy & reason
  await page.click('.sidebar-nav-item[data-section="cancellations"]');
  await page.waitForSelector('#admin-body .data-table');
  await page.waitForFunction(() => document.getElementById('admin-body')?.textContent?.includes('Öğrenci okul armasını göstermişti'));
  const cancelText = await page.$eval('#admin-body', el => el.textContent);
  assert.ok(cancelText.includes('Ahmet Yılmaz') && cancelText.includes('Öğrenci okul armasını göstermişti'), 'Bekleyen iptal talebi düz alanlardan doğru okunmalı');

  // Thresholds tab exposes th-post-admin-window and accepts green=0
  await page.click('.sidebar-nav-item[data-section="thresholds"]');
  await page.waitForSelector('#th-post-admin-window');
  await page.evaluate(() => {
    document.getElementById('th-green-max').value = '0';
    document.getElementById('th-post-admin-window').value = '15';
  });
  await page.click('#btn-save-thresholds');
  await page.waitForFunction(() => {
    const g = document.getElementById('th-green-max');
    const p = document.getElementById('th-post-admin-window');
    return g && p && g.value === '0' && p.value === '15' && document.querySelectorAll('.toast-success').length > 0;
  });
  const savedPostWin = await page.$eval('#th-post-admin-window', el => el.value);
  const savedGreen = await page.$eval('#th-green-max', el => el.value);
  assert.equal(savedPostWin, '15', 'postAdminWindowDays kaydedilmeli');
  assert.equal(savedGreen, '0', '0 eşik değeri fallback ile 2 ye ezilmemeli');

  // Audit tab renders detailsText instead of undefined/raw JSON
  await page.click('.sidebar-nav-item[data-section="audit"]');
  await page.waitForSelector('#admin-body .data-table');
  await page.waitForFunction(() => document.getElementById('admin-body')?.textContent?.includes('Eşikler doğrulandı.'));
  const auditText = await page.$eval('#admin-body', el => el.textContent);
  assert.ok(auditText.includes('Eşikler doğrulandı.'), 'Denetim günlüğü detailsText alanını göstermeli');
});

test('E2E-Browser-3: Counselor Dinamik Avatar & Coklu Cozunurluk (375, 390, 768, 1366, 1920) Responsive Tasma Kontrolu', async () => {
  await page.evaluate(async () => {
    if (window.UI?.closeModal) UI.closeModal();
    await Auth.logout();
    Router.navigate(Router.ROUTES.LOGIN);
  });
  await page.waitForSelector('#login-form');
  await page.type('#login-username', 'rehber');
  await page.type('#login-password', 'DemoPass#2026');
  await page.click('#login-btn');

  await page.waitForSelector('#counselor-tabs');
  const chipText = await page.$eval('.user-profile-chip', el => el.textContent);
  assert.ok(chipText.includes('Selin Danışman'), 'Danışman başlığı giriş yapan kullanıcıyı göstermeli');

  for (const vp of VIEWPORTS) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.evaluate(async () => {
      await Router.navigate(Router.ROUTES.COUNSELOR_DASHBOARD);
    });
    await page.waitForSelector('#counselor-tabs');
    await assertNoHorizontalOverflow(`Counselor-${vp.name}`);

    await page.evaluate(async () => {
      await Router.navigate(Router.ROUTES.NEW_OBSERVATION, { id: 'stu_1' });
    });
    await page.waitForSelector('#new-obs-form');
    await assertNoHorizontalOverflow(`NewObservation-${vp.name}`);

    await page.evaluate(async () => {
      await Router.navigate(Router.ROUTES.STUDENT_CARD, { id: 'stu_1' });
    });
    await page.waitForSelector('#student-card-tabs');
    await assertNoHorizontalOverflow(`StudentCard-${vp.name}`);

    await page.evaluate(async () => {
      await Router.navigate(Router.ROUTES.NEW_RECORD, { id: 'stu_1' });
    });
    await page.waitForSelector('#new-record-form');
    await assertNoHorizontalOverflow(`NewRecord-${vp.name}`);

    await page.evaluate(async () => {
      await Router.navigate(Router.ROUTES.STUDENT_SEARCH);
    });
    await page.waitForSelector('#student-search-input');
    await assertNoHorizontalOverflow(`StudentSearch-${vp.name}`);
  }

  // Counselor sees private clinical notes on StudentCard support tab
  await page.evaluate(async () => {
    await Router.navigate(Router.ROUTES.STUDENT_CARD, { id: 'stu_1' });
  });
  await page.waitForSelector('#student-card-tabs');
  const counselorSupportHtml = await page.$eval('#panel-tab-support', el => el.textContent);
  assert.ok(counselorSupportHtml.includes('GİZLİ_KLİNİK_NOT_TEST'), 'Rehberlik kullanıcısı özel klinik notu görebilmeli');

  // Admin panel responsive check at all viewports + Admin KVKK UI lock check
  await page.evaluate(async () => {
    await Auth.logout();
    await Auth.login('mudur', 'DemoPass#2026');
    await Router.navigate(Router.ROUTES.STUDENT_CARD, { id: 'stu_1' });
  });
  await page.waitForSelector('#student-card-tabs');
  const adminSupportHtml = await page.$eval('#panel-tab-support', el => el.textContent);
  assert.ok(!adminSupportHtml.includes('GİZLİ_KLİNİK_NOT_TEST'), 'KVKK: Yönetici arayüzünde özel klinik not görünmemeli');
  assert.ok(adminSupportHtml.includes('Öğrenciyle ön görüşme yapıldı.'), 'Yönetici arayüzünde ortak İdareye Sonuç Notu görünmeli');

  await page.evaluate(async () => {
    await renderAdminDashboard('home');
  });
  for (const vp of VIEWPORTS) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.waitForSelector('#admin-body');
    await assertNoHorizontalOverflow(`AdminDashboard-${vp.name}`);
  }

  assert.deepEqual(pageErrors, [], `Sayfa JS çalışma hatası olmamalı: ${pageErrors.join(' | ')}`);
  assert.deepEqual(consoleErrors, [], `Tarayıcı konsol hatası olmamalı: ${consoleErrors.join(' | ')}`);
});
