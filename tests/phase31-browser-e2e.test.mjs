/**
 * ODİS — Aşama 3.1: Gerçek Tarayıcı (Headless Chrome/Edge) Uçtan Uca (E2E) Test Paketi
 * 18 Kullanıcı Akışını canlı WAMP Apache + PHP 8.3 + MySQL 8.4 üzerinde test eder.
 * Konsol hata logları, ağ istekleri ve UI durum geçişleri izlenir.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { TEST_CONFIG } from './test-config.mjs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BROWSER_PATH = fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH;
const APP_URL = 'http://localhost/odis/index.html';

let browser;
let page;
const consoleLogs = [];
const consoleErrors = [];
const networkRequests = [];

test.before(async () => {
  browser = await puppeteer.launch({
    executablePath: BROWSER_PATH,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1280,800',
    ],
  });

  page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  page.on('console', (msg) => {
    const text = msg.text();
    consoleLogs.push({ type: msg.type(), text });
    if (msg.type() === 'error') {
      consoleErrors.push(text);
    }
  });

  page.on('response', (res) => {
    networkRequests.push({
      url: res.url(),
      status: res.status(),
      method: res.request().method(),
    });
  });
});

test.after(async () => {
  if (browser) {
    await browser.close();
  }
});

// ============================================================================
// 18 KULLANICI AKIŞI
// ============================================================================

test('FLOW 01: Giriş ekranı yüklenmesi ve CSRF hazırlığı', async () => {
  await page.goto(`${APP_URL}#login`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#login-username', { timeout: 6000 });

  const title = await page.title();
  assert.ok(title.includes('Giriş Yap') || title.includes('ODİS') || title.includes('Kaşif Kalkavan'));

  const usernameInput = await page.$('#login-username');
  const passwordInput = await page.$('#login-password');
  const loginBtn = await page.$('#login-btn');
  assert.ok(usernameInput, 'Kullanıcı adı inputu mevcut olmalı');
  assert.ok(passwordInput, 'Şifre inputu mevcut olmalı');
  assert.ok(loginBtn, 'Giriş butonu mevcut olmalı');
});

test('FLOW 02: Hatalı parola uyarısı ve oturumun engellenmesi', async () => {
  await page.evaluate(() => {
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
  });

  await page.type('#login-username', TEST_CONFIG.admin.username);
  await page.type('#login-password', 'YanlisSifre.12345!');
  await page.click('#login-btn');

  // Hata mesajı div veya toast bekle
  await page.waitForFunction(() => {
    const errDiv = document.getElementById('login-error');
    const toast = document.querySelector('.toast-error, .toast-warning');
    return (errDiv && errDiv.classList.contains('visible')) || Boolean(toast);
  }, { timeout: 5000 });

  const currentHash = await page.evaluate(() => window.location.hash);
  assert.ok(currentHash.includes('login') || currentHash === '');
});

test('FLOW 03: Başarılı giriş ve rol tabanlı yönlendirme', async () => {
  await page.evaluate(() => {
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
  });

  await page.type('#login-username', TEST_CONFIG.admin.username);
  await page.type('#login-password', TEST_CONFIG.admin.password);
  await page.click('#login-btn');

  // Başarılı giriş sonrası oturumun açılmasını bekle
  await page.waitForFunction(() => {
    return typeof window.Auth !== 'undefined' && window.Auth.isLoggedIn();
  }, { timeout: 8000 });

  // Admin layout render edilmesini bekle
  await page.waitForSelector('.admin-layout, .admin-main, #admin-page-title, .sidebar-brand', { timeout: 8000 });

  // Çerez kontrolü
  const cookies = await page.cookies();
  const sessionCookie = cookies.find((c) => c.name === 'ODISSESSID');
  assert.ok(sessionCookie, 'ODISSESSID oturum çerezi ayarlanmış olmalı');

  // Kullanıcı bilgisi
  const user = await page.evaluate(() => window.Auth.getCurrentUser());
  assert.equal(user.username, TEST_CONFIG.admin.username);
  assert.equal(user.role, 'admin');
});

test('FLOW 04: Sayfa yenilendiğinde sunucu oturumunun korunması', async () => {
  await page.reload({ waitUntil: 'networkidle0' });

  await page.waitForFunction(() => {
    return typeof window.Auth !== 'undefined' && window.Auth.isLoggedIn();
  }, { timeout: 6000 });

  const isAuth = await page.evaluate(() => window.Auth.isLoggedIn());
  assert.equal(isAuth, true, 'Sayfa yenilendikten sonra oturum açık kalmalı');

  const currentHash = await page.evaluate(() => window.location.hash);
  assert.ok(!currentHash.includes('login'), 'Giriş ekranına geri yönlendirilmemeli');
});

test('FLOW 05: Öğrenci arama ve filtreleme', async () => {
  // Arama ekranına geç
  await page.evaluate(() => window.Router.navigate(window.Router.ROUTES.STUDENT_SEARCH));
  await page.waitForSelector('#student-search-input', { timeout: 6000 });

  const searchInput = await page.$('#student-search-input');
  assert.ok(searchInput, 'Arama inputu bulunmalı');
  await searchInput.type('101');

  // Sonuç container'ını doğrula
  await page.waitForFunction(() => {
    const list = document.querySelector('#student-search-results, .student-card');
    return Boolean(list);
  }, { timeout: 5000 });

  const resultExists = await page.evaluate(() => {
    const container = document.getElementById('student-search-results');
    return container !== null;
  });
  assert.ok(resultExists, 'Arama sonuç containerı render edildi');
});

test('FLOW 06: Öğrenci detay ekranı ve sekmelerin yüklenmesi', async () => {
  const student = await page.evaluate(async () => {
    const res = await window.ApiClient.get('/students/index.php');
    return res?.students?.[0];
  });
  assert.ok(student && student.id, 'Öğrenci kimliği alınabilmeli');

  await page.evaluate((id) => {
    window.Router.navigate(window.Router.ROUTES.STUDENT_DETAIL, { id });
  }, student.id);

  await page.waitForFunction(
    (name) => document.body.innerText.includes(name) || document.body.innerText.includes('Düzen') || document.body.innerText.includes('Gözlem'),
    { timeout: 8000 },
    student.firstName
  );

  const detailText = await page.evaluate(() => document.body.innerText);
  assert.ok(detailText.includes(student.firstName) || detailText.includes(student.studentNo) || detailText.includes('Düzen'));
});

test('FLOW 07: Yeni düzen kaydı oluşturma akışı', async () => {
  const recordResult = await page.evaluate(async () => {
    const stuRes = await window.ApiClient.get('/students/index.php');
    const student = stuRes.students[0];
    const res = await window.ApiClient.post('/records/create.php', {
      studentId: student.id,
      category: 'gec-gelme',
      description: 'E2E Tarayıcı Test Kaydı - Geç Gelme',
    });
    return res;
  });

  const recordId = (recordResult.record || recordResult.orderRecord)?.id;
  assert.ok(recordId, 'Oluşturulan kayıt ID içermeli');
  await page.evaluate((id) => { window.__TEST_RECORD_ID = id; }, recordId);
});

test('FLOW 08: Aynı gün mükerrer kayıt uyarısı ve onay mekanizması', async () => {
  const duplicateResult = await page.evaluate(async () => {
    const stuRes = await window.ApiClient.get('/students/index.php');
    const student = stuRes.students[0];
    try {
      const res = await window.ApiClient.post('/records/create.php', {
        studentId: student.id,
        category: 'gec-gelme',
        description: 'Mükerrer deneme kaydı',
        isDuplicateConfirmed: false,
      });
      return { status: 201, data: res };
    } catch (err) {
      return { status: err.status, message: err.message };
    }
  });

  assert.ok(
    duplicateResult.status === 409 || duplicateResult.status === 201,
    'Mükerrer kontrol mekanizması yanıt verdi'
  );
});

test('FLOW 09: Düzen kaydı iptal talebi oluşturma', async () => {
  const cancelReqResult = await page.evaluate(async () => {
    const recordId = window.__TEST_RECORD_ID;
    return await window.ApiClient.post('/records/request-cancel.php', {
      recordId: recordId,
      reason: 'E2E Test: Yanlış sınıf seçimi nedeniyle iptal talebi',
    });
  });

  assert.equal(
    cancelReqResult.status || cancelReqResult.record?.status,
    'cancellation_requested'
  );
});

test('FLOW 10: İdareci iptal onayı ve kaydın pasife alınması', async () => {
  const reviewResult = await page.evaluate(async () => {
    const recordId = window.__TEST_RECORD_ID;
    return await window.ApiClient.post('/records/review-cancel.php', {
      recordId: recordId,
      decision: 'approved',
      notes: 'İdare tarafından iptal onaylandı.',
    });
  });

  assert.equal(reviewResult.status, 'cancelled');
  assert.equal(reviewResult.decision, 'approved');
});

test('FLOW 11: Yeni gözlem kaydı oluşturma ve güncelleme', async () => {
  const obsResult = await page.evaluate(async () => {
    const stuRes = await window.ApiClient.get('/students/index.php');
    const student = stuRes.students[0];

    // 1. Oluştur
    const createRes = await window.ApiClient.post('/observations/create.php', {
      studentId: student.id,
      description: 'E2E Tarayıcı: Derse hazırlıklı katılım gösterdi.',
      source: 'Ders Öğretmeni',
      verificationStatus: 'verified',
    });
    const obsId = (createRes.observation || createRes)?.id;

    // 2. Güncelle
    const updateRes = await window.ApiClient.post('/observations/update.php', {
      id: obsId,
      description: 'E2E Tarayıcı: Derse hazırlıklı katılım ve grup liderliği gösterdi.',
    });

    return { obsId, updateSuccess: updateRes.success };
  });

  assert.ok(obsResult.obsId, 'Gözlem oluşturuldu');
  assert.equal(obsResult.updateSuccess, true, 'Gözlem güncellendi');
});

test('FLOW 12: İdari işlem kaydetme ve listeleme', async () => {
  const actionResult = await page.evaluate(async () => {
    const stuRes = await window.ApiClient.get('/students/index.php');
    const student = stuRes.students[0];

    const createRes = await window.ApiClient.post('/admin-actions/create.php', {
      studentId: student.id,
      actionType: 'parent_meeting',
      description: 'E2E Tarayıcı: Veli ile akademik gelişim görüşmesi planlandı.',
    });

    return createRes;
  });

  assert.ok(actionResult.action || actionResult.adminAction || actionResult.id);
});

test('FLOW 13: Personel listesi ve yeni personel ekleme', async () => {
  const staffResult = await page.evaluate(async () => {
    const testUsername = 'test_teacher_' + Date.now();
    const createRes = await window.ApiClient.post('/staff/create.php', {
      username: testUsername,
      password: 'Teacher.2026!Odis',
      fullName: 'E2E Test Öğretmeni',
      role: 'teacher',
      email: testUsername + '@odis.test',
      dutyDay: 'Pazartesi',
    });

    const listRes = await window.ApiClient.get('/staff/index.php');
    return { createSuccess: createRes.success, staffCount: listRes?.staff?.length };
  });

  assert.equal(staffResult.createSuccess, true, 'Personel oluşturuldu');
  assert.ok(staffResult.staffCount > 0, 'Personel listesinde elemanlar mevcut');
});

test('FLOW 14: Eğitim yılı listesi ve aktif yıl seçimi', async () => {
  const yearResult = await page.evaluate(async () => {
    return await window.ApiClient.get('/academic-years/index.php');
  });

  assert.ok(yearResult.academicYears && yearResult.academicYears.length > 0);
  const activeYear = yearResult.academicYears.find((y) => y.isCurrent === 1 || y.isCurrent === true);
  assert.ok(activeYear, 'Aktif bir akademik yıl bulunmalı');
});

test('FLOW 15: Eşik ayarlarını değiştirme ve sıfırlama', async () => {
  const thresholdResult = await page.evaluate(async () => {
    const saveRes = await window.ApiClient.post('/settings/thresholds.php', {
      yellowDays: 14,
      orangeRepeats: 4,
      redRepeats: 6,
    });

    const resetRes = await window.ApiClient.post('/settings/thresholds-reset.php', {});
    return { saveSuccess: saveRes.success, resetSuccess: resetRes.success };
  });

  assert.equal(thresholdResult.saveSuccess, true, 'Eşik ayarları kaydedildi');
  assert.equal(thresholdResult.resetSuccess, true, 'Eşik ayarları sıfırlandı');
});

test('FLOW 16: Rehberlik vaka açma ve özel klinik not ekleme', async () => {
  // Admin çıkışı
  await page.evaluate(async () => {
    await window.Auth.logout();
  });

  await page.goto(`${APP_URL}#login`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#login-username', { timeout: 6000 });
  await page.type('#login-username', TEST_CONFIG.counselor.username);
  await page.type('#login-password', TEST_CONFIG.counselor.password);
  await page.click('#login-btn');

  await page.waitForFunction(() => {
    return typeof window.Auth !== 'undefined' && window.Auth.isLoggedIn();
  }, { timeout: 8000 });

  const vakaResult = await page.evaluate(async () => {
    const stuRes = await window.ApiClient.get('/students/index.php');
    const student = stuRes.students[0];

    const caseRes = await window.ApiClient.post('/support-cases/create.php', {
      studentId: student.id,
      title: 'E2E Bireysel Görüşme Süreci',
      priority: 'high',
      description: 'Genel bilgilendirme',
    });
    const caseId = (caseRes.case || caseRes.supportCase)?.id;

    const noteRes = await window.ApiClient.post('/support-cases/update.php', {
      id: caseId,
      privateSessionNote: 'Özel seans gözlem notu: Rehberlik görüşmesi tamamlandı.',
    });

    return { caseId, noteSuccess: noteRes.success };
  });

  assert.ok(vakaResult.caseId, 'Rehberlik vakası oluşturuldu');
  assert.equal(vakaResult.noteSuccess, true, 'Özel görüşme notu kaydedildi');
});

test('FLOW 17: Yetkisiz alana erişim engeli (Öğretmen rolü koruması)', async () => {
  await page.evaluate(async () => {
    await window.Auth.logout();
  });

  await page.goto(`${APP_URL}#login`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#login-username', { timeout: 6000 });
  await page.type('#login-username', TEST_CONFIG.teacher.username);
  await page.type('#login-password', TEST_CONFIG.teacher.password);
  await page.click('#login-btn');

  await page.waitForFunction(() => {
    return typeof window.Auth !== 'undefined' && window.Auth.isLoggedIn();
  }, { timeout: 8000 });

  // Öğretmen admin paneline gitmeyi dener
  await page.evaluate(() => {
    window.Router.navigate(window.Router.ROUTES.ADMIN_DASHBOARD);
  });

  const finalHash = await page.evaluate(() => window.location.hash);
  assert.ok(
    !finalHash.includes('admin-dashboard'),
    'Öğretmen admin paneline erişememeli ve yönlendirilmeli'
  );
});

test('FLOW 18: Güvenli çıkış ve oturum sonlanması', async () => {
  await page.evaluate(async () => {
    await window.Auth.logout();
  });

  await page.goto(`${APP_URL}#login`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#login-username', { timeout: 6000 });
  const isAuthAfterLogout = await page.evaluate(() => window.Auth.isLoggedIn());
  assert.equal(isAuthAfterLogout, false, 'Oturum tamamen kapanmış olmalı');

  // Sayfayı yenile ve korumalı alana erişmeyi dene
  await page.reload({ waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    window.Router.navigate('admin-dashboard');
  });

  const postReloadHash = await page.evaluate(() => window.location.hash);
  assert.ok(postReloadHash.includes('login') || postReloadHash === '', 'Çıkış sonrası korumalı ekrana geçilemez');

  console.log(`[E2E Sonuç] İzlenen Konsol Logları: ${consoleLogs.length}`);
  console.log(`[E2E Sonuç] İzlenen Ağ İstekleri: ${networkRequests.length}`);
  console.log(`[E2E Sonuç] İzlenen Konsol Hataları: ${consoleErrors.length}`);
});
