/**
 * ODİS — Canlı Apache + PHP 8.3 + MySQL 8.4 E2E API Test Paketi
 * Gerçek HTTP istekleri ile WampServer üzerindeki tüm yeni ve mevcut API endpoint'lerini test eder.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEST_CONFIG } from './test-config.mjs';

const BASE_URL = TEST_CONFIG.baseUrl;

class ApiSession {
  constructor() {
    this.cookie = null;
    this.csrfToken = null;
  }

  async fetch(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const headers = {
      Accept: 'application/json',
      ...(options.headers || {}),
    };

    if (this.cookie) {
      headers['Cookie'] = this.cookie;
    }
    if (this.csrfToken && (options.method === 'POST' || options.method === 'PUT' || options.method === 'DELETE')) {
      headers['X-CSRF-Token'] = this.csrfToken;
      headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    const res = await fetch(url, {
      ...options,
      headers,
    });

    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const match = setCookie.match(/ODISSESSID=[^;]+/);
      if (match) {
        this.cookie = match[0];
      }
    }

    let data = null;
    const text = await res.text();
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }

    return { status: res.status, headers: res.headers, data };
  }

  async getCsrf() {
    const res = await this.fetch('/auth/csrf.php');
    if (res.data && (res.data.csrfToken || res.data.csrf_token)) {
      this.csrfToken = res.data.csrfToken || res.data.csrf_token;
    }
    return res;
  }

  async login(username, password) {
    await this.getCsrf();
    const res = await this.fetch('/auth/login.php', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (res.data && (res.data.csrfToken || res.data.csrf_token)) {
      this.csrfToken = res.data.csrfToken || res.data.csrf_token;
    }
    return res;
  }

  async logout() {
    return this.fetch('/auth/logout.php', { method: 'POST', body: JSON.stringify({}) });
  }
}

test('E2E 01: Health check çalışıyor ve veritabanı bağlı', async () => {
  const session = new ApiSession();
  const res = await session.fetch('/health.php');
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
  assert.equal(res.data.database, 'connected');
});

test('E2E 02: CSRF endpoint geçerli token ve oturum çerezi üretir', async () => {
  const session = new ApiSession();
  const res = await session.getCsrf();
  assert.equal(res.status, 200);
  assert.ok(res.data.csrfToken || res.data.csrf_token, 'CSRF token bulunamadı');
  assert.ok(session.cookie, 'Oturum çerezi alınamadı');
});

test('E2E 03: Boş/geçersiz kimlik bilgisi ile giriş 422 veya 401 döner', async () => {
  const session = new ApiSession();
  // Boş kullanıcı adı 422 döner
  const emptyRes = await session.login('', '');
  assert.equal(emptyRes.status, 422);

  // Yanlış parola 401 döner
  const wrongRes = await session.login('yanlis_kullanici', 'YanlisParola123!');
  assert.equal(wrongRes.status, 401);
});

test('E2E 04: Admin (odisadmin) canlı girişi ve me.php oturum doğrulaması', async () => {
  const session = new ApiSession();
  const loginRes = await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.data.user.role, 'admin');
  assert.equal(loginRes.data.user.schoolId, 'school_kasif');

  const meRes = await session.fetch('/auth/me.php');
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.username, 'odisadmin');
});

test('E2E 05: Akademik Yıllar API tam akışı (Listeleme, Oluşturma, Aktif Yapma)', async () => {
  const session = new ApiSession();
  const loginRes = await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200);

  // Listeleme
  const listRes = await session.fetch('/academic-years/index.php');
  assert.equal(listRes.status, 200);
  assert.ok(Array.isArray(listRes.data.academicYears));

  // Yeni yıl oluşturma (HTTP 201 Created)
  const uniqueCode = `20${Math.floor(28 + Math.random() * 50)}-20${Math.floor(29 + Math.random() * 50)}`;
  const createRes = await session.fetch('/academic-years/create.php', {
    method: 'POST',
    body: JSON.stringify({
      code: uniqueCode,
      label: `${uniqueCode} Test Eğitim Yılı`,
      start_date: '2028-09-15',
      end_date: '2029-06-15',
      is_current: false,
    }),
  });
  assert.equal(createRes.status, 201);
  const newYearId = (createRes.data.academicYear || createRes.data.academic_year)?.id;
  assert.ok(newYearId);

  // Aktif yapma
  const setActiveRes = await session.fetch('/academic-years/set-active.php', {
    method: 'POST',
    body: JSON.stringify({ id: newYearId }),
  });
  assert.equal(setActiveRes.status, 200);
  const activeYear = setActiveRes.data.academicYear || setActiveRes.data.academic_year;
  assert.ok(activeYear.isCurrent || activeYear.is_current);

  // Geri orijinal yılı aktif yap
  await session.fetch('/academic-years/set-active.php', {
    method: 'POST',
    body: JSON.stringify({ id: 'ay_kasif_2627' }),
  });
});

test('E2E 06: Personel (Staff) API tam CRUD ve statü akışı', async () => {
  const session = new ApiSession();
  const loginRes = await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200);

  // Listeleme
  const listRes = await session.fetch('/staff/index.php');
  assert.equal(listRes.status, 200);
  assert.ok(Array.isArray(listRes.data.staff));

  // Oluşturma (HTTP 201 Created döner)
  const createRes = await session.fetch('/staff/create.php', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Dr. Mehmet E2E Test',
      branch: 'Bilişim Teknolojileri',
      role: 'teacher',
      phone: '05551234567',
      email: 'mehmet.e2e@kasifkalkavan.k12.tr',
      dutyDay: 'Çarşamba',
    }),
  });
  assert.equal(createRes.status, 201);
  const staffId = createRes.data.staff.id;
  assert.ok(staffId);

  // Detay gösterme
  const showRes = await session.fetch(`/staff/show.php?id=${encodeURIComponent(staffId)}`);
  assert.equal(showRes.status, 200);
  assert.equal(showRes.data.staff.fullName, 'Dr. Mehmet E2E Test');

  // Güncelleme
  const updateRes = await session.fetch('/staff/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: staffId,
      fullName: 'Dr. Mehmet E2E Güncel',
      branch: 'Yazılım',
      dutyDay: 'Cuma',
    }),
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.staff.fullName, 'Dr. Mehmet E2E Güncel');

  // Statü değiştirme (pasife al)
  const statusRes = await session.fetch('/staff/status.php', {
    method: 'POST',
    body: JSON.stringify({
      id: staffId,
      active: false,
    }),
  });
  assert.equal(statusRes.status, 200);
  assert.equal(Number(statusRes.data.staff.active), 0);
});

test('E2E 07: Toplu Personel İçe Aktarma (Staff Import)', async () => {
  const session = new ApiSession();
  const loginRes = await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200);

  const importRes = await session.fetch('/staff/import.php', {
    method: 'POST',
    body: JSON.stringify({
      staff: [
        { fullName: `Ayşe Import ${Date.now()}`, branch: 'Matematik', role: 'teacher', dutyDay: 'Pazartesi' },
        { fullName: `Fatma Import ${Date.now() + 1}`, branch: 'Fizik', role: 'teacher', dutyDay: 'Salı' },
      ],
    }),
  });
  assert.equal(importRes.status, 200);
  assert.equal(importRes.data.importedCount, 2);
});

test('E2E 08: Okul Eşik Ayarları API (Get, Save, Reset)', async () => {
  const session = new ApiSession();
  const loginRes = await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200);

  // Mevcut eşikleri oku
  const getRes = await session.fetch('/settings/thresholds.php');
  assert.equal(getRes.status, 200);
  assert.ok(getRes.data.thresholds);

  // Eşikleri geçerli sınırlarla güncelle
  const saveRes = await session.fetch('/settings/thresholds.php', {
    method: 'POST',
    body: JSON.stringify({
      thresholds: {
        greenMaxDays30: 2,
        orangeMinDays30: 3,
        orangeMaxDays30: 5,
        redMinDays30: 6,
        orangeSameCatDays: 14,
        redSameCatDays: 30,
        orangeSameCatCount: 2,
        redSameCatCount: 3,
        postAdminWindowDays: 30,
      },
    }),
  });
  assert.equal(saveRes.status, 200);
  assert.equal(saveRes.data.thresholds.greenMaxDays30, 2);
  assert.equal(saveRes.data.thresholds.redMinDays30, 6);

  // Eşikleri sıfırla
  const resetRes = await session.fetch('/settings/thresholds-reset.php', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  assert.equal(resetRes.status, 200);
  assert.ok(resetRes.data.thresholds);
});

test('E2E 09: Düzen Kayıtları ve İptal Onay Akışı (Order Records Cancellation Workflow)', async () => {
  const adminSession = new ApiSession();
  const loginAdmin = await adminSession.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginAdmin.status, 200);

  // Bir öğrenci bul veya oluştur
  const studentsRes = await adminSession.fetch('/students/index.php');
  let studentId = studentsRes.data.students?.[0]?.id;
  if (!studentId) {
    const newStu = await adminSession.fetch('/students/create.php', {
      method: 'POST',
      body: JSON.stringify({
        studentNo: '999',
        firstName: 'E2E Test',
        lastName: 'Öğrenci',
        className: '10-A',
      }),
    });
    studentId = newStu.data.student.id;
  }

  // Düzen kaydı oluştur (mükerrer uyarısını aşmak için isDuplicateConfirmed: true)
  const recRes = await adminSession.fetch('/records/create.php', {
    method: 'POST',
    body: JSON.stringify({
      studentId: studentId,
      category: 'kilik-kiyafet',
      description: 'Derse uygun olmayan kıyafet',
      dateTime: '2026-11-28 09:00:00',
      isDuplicateConfirmed: true,
      duplicateReason: 'E2E Test Onayı',
    }),
  });
  assert.equal(recRes.status, 201);
  const recordId = recRes.data.record.id;

  // Kayıt güncelle
  const updateRes = await adminSession.fetch('/records/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: recordId,
      description: 'Derse uygun olmayan kıyafet (veli arandı)',
    }),
  });
  assert.equal(updateRes.status, 200);

  // Öğretmen oturumu ile iptal talebi oluştur
  const teacherSession = new ApiSession();
  const loginTeacher = await teacherSession.login(TEST_CONFIG.teacher.username, TEST_CONFIG.teacher.password);
  assert.equal(loginTeacher.status, 200);

  const cancelReqRes = await teacherSession.fetch('/records/request-cancel.php', {
    method: 'POST',
    body: JSON.stringify({
      id: recordId,
      reason: 'Yanlış öğrenci seçildi, sehven girildi.',
    }),
  });
  assert.equal(cancelReqRes.status, 200);
  assert.equal(cancelReqRes.data.status, 'cancellation_requested');

  // İdareci ile iptal talebini onayla
  const reviewRes = await adminSession.fetch('/records/review-cancel.php', {
    method: 'POST',
    body: JSON.stringify({
      id: recordId,
      decision: 'approved',
    }),
  });
  assert.equal(reviewRes.status, 200);
  assert.equal(reviewRes.data.status, 'cancelled');
});

test('E2E 10: Gözlem Kayıtları API (Observations show, update, cancel)', async () => {
  const session = new ApiSession();
  const loginRes = await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200);

  const studentsRes = await session.fetch('/students/index.php');
  const studentId = studentsRes.data.students[0].id;

  // Gözlem oluştur (HTTP 201 Created)
  const createRes = await session.fetch('/observations/create.php', {
    method: 'POST',
    body: JSON.stringify({
      studentId: studentId,
      description: 'Derste çok başarılı ve ilgili bir katılım gösterdi.',
      source: 'Öğretmen Gözlemi',
      category: 'academic',
      location: 'Sınıf',
    }),
  });
  assert.equal(createRes.status, 201);
  const obsId = createRes.data.observation.id;

  // Detay göster
  const showRes = await session.fetch(`/observations/show.php?id=${encodeURIComponent(obsId)}`);
  assert.equal(showRes.status, 200);
  assert.equal(showRes.data.observation.id, obsId);

  // Güncelle
  const updateRes = await session.fetch('/observations/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: obsId,
      description: 'Derste çok başarılı ve örnek bir katılım gösterdi (güncellendi).',
      category: 'academic',
    }),
  });
  assert.equal(updateRes.status, 200);

  // İptal et (soft delete)
  const cancelRes = await session.fetch('/observations/cancel.php', {
    method: 'POST',
    body: JSON.stringify({
      id: obsId,
      reason: 'Mükerrer gözlem girişi iptali.',
    }),
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.status, 'cancelled');
});

test('E2E 11: İdari İşlemler API (Admin Actions update, cancel)', async () => {
  const session = new ApiSession();
  const loginRes = await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200);

  const studentsRes = await session.fetch('/students/index.php');
  const studentId = studentsRes.data.students[0].id;

  // İdari işlem oluştur (HTTP 201 Created)
  const createRes = await session.fetch('/admin-actions/create.php', {
    method: 'POST',
    body: JSON.stringify({
      studentId: studentId,
      actionType: 'counseling_referral',
      description: 'Rehberlik servisiyle görüşme başlatıldı',
    }),
  });
  assert.equal(createRes.status, 201);
  const actionId = (createRes.data.action || createRes.data.adminAction)?.id;

  // Güncelle
  const updateRes = await session.fetch('/admin-actions/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: actionId,
      description: 'Rehberlik servisiyle görüşme tamamlandı',
    }),
  });
  assert.equal(updateRes.status, 200);

  // İptal et
  const cancelRes = await session.fetch('/admin-actions/cancel.php', {
    method: 'POST',
    body: JSON.stringify({
      id: actionId,
      reason: 'Planlama değişikliği nedeniyle iptal edildi',
    }),
  });
  assert.equal(cancelRes.status, 200);
  assert.equal((cancelRes.data.action || cancelRes.data.adminAction)?.status || cancelRes.data.status, 'cancelled');
});

test('E2E 12: KVKK Özel Rehberlik Notu Gizliliği (Admin göremez, Rehberlik görür)', async () => {
  const counselor = new ApiSession();
  const loginCounselor = await counselor.login(TEST_CONFIG.counselor.username, TEST_CONFIG.counselor.password);
  assert.equal(loginCounselor.status, 200);

  const studentsRes = await counselor.fetch('/students/index.php');
  const studentId = studentsRes.data.students[0].id;

  // Rehberlik vakası oluştur (HTTP 201 Created)
  const caseRes = await counselor.fetch('/support-cases/create.php', {
    method: 'POST',
    body: JSON.stringify({
      studentId: studentId,
      title: 'Özel Görüşme Dosyası',
      description: 'Genel görünür not',
      priority: 'medium',
    }),
  });
  assert.equal(caseRes.status, 201);
  const caseId = (caseRes.data.case || caseRes.data.supportCase)?.id;

  // Rehberlik kullanıcısı vakayı görür
  const counselorList = await counselor.fetch('/support-cases/index.php');
  assert.equal(counselorList.status, 200);
  const foundCase = counselorList.data.cases.find((c) => c.id === caseId);
  assert.ok(foundCase);

  // Admin kullanıcısı vaka listesini çeker — vakayı görür ancak privateSessionNotes alamaz
  const admin = new ApiSession();
  const loginAdmin = await admin.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginAdmin.status, 200);

  const adminList = await admin.fetch('/support-cases/index.php');
  assert.equal(adminList.status, 200);
  const foundByAdmin = adminList.data.cases.find((c) => c.id === caseId);
  assert.ok(foundByAdmin);
  assert.equal(foundByAdmin.privateSessionNotes, undefined, 'Admin privateSessionNotes görmemeliydi!');
});
