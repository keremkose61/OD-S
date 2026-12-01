/**
 * ODİS — Phase 4.1: API ve Frontend Sözleşme Doğrulama Testi
 * Testler:
 * 1. Negatif Senaryolar:
 *    - Yetkisiz İstek (401 Unauthorized / auth/me null kontrolü)
 *    - Rol Yetkisizliği (403 Forbidden)
 *    - Çapraz Okul Veri İzolasyonu (404 Not Found)
 *    - Eksik/Geçersiz Parametreler (422 Unprocessable Entity)
 *    - Mükerrer Kayıt / Çakışma Yönetimi (409 Conflict)
 *    - Eksik veya Hatalı CSRF Belirteci (419 Authentication Timeout)
 * 2. 44 API Uç Noktasının Metot ve Erişim Doğrulaması
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEST_CONFIG } from './test-config.mjs';

const BASE_URL = TEST_CONFIG.baseUrl;

async function loginUser(credentials) {
  const csrfRes = await fetch(`${BASE_URL}/auth/csrf.php`);
  const csrfData = await csrfRes.json();
  const csrfToken = csrfData.csrfToken || csrfData.csrf_token;
  const initCookie = csrfRes.headers.get('set-cookie').split(';')[0];

  const res = await fetch(`${BASE_URL}/auth/login.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      'Cookie': initCookie,
    },
    body: JSON.stringify({
      username: credentials.username,
      password: credentials.password,
    }),
  });

  const data = await res.json();
  const authCookie = res.headers.get('set-cookie') ? res.headers.get('set-cookie').split(';')[0] : initCookie;
  return { status: res.status, data, cookie: authCookie, csrfToken: data.csrfToken || data.csrf_token };
}

test('CONTRACT 01: Yetkisiz İstekler 401 Unauthorized dönmeli (auth/me ise user:null)', async () => {
  // A) auth/me.php oturum açılmadığında 200 döner ama user: null verir
  const meRes = await fetch(`${BASE_URL}/auth/me.php`);
  assert.equal(meRes.status, 200);
  const meData = await meRes.json();
  assert.equal(meData.user, null, 'Oturumsuz auth/me user: null dönmelidir');

  // B) Korumalı kaynak uç noktaları doğrudan 401 Unauthorized dönmelidir
  const protectedEndpoints = [
    '/students/index.php',
    '/records/index.php',
    '/support-cases/index.php',
    '/observations/index.php',
    '/staff/index.php',
    '/admin-actions/index.php',
    '/settings/thresholds.php',
  ];

  for (const ep of protectedEndpoints) {
    const res = await fetch(`${BASE_URL}${ep}`);
    assert.equal(res.status, 401, `${ep} uç noktası anonim istekte 401 dönmelidir`);
    const data = await res.json();
    assert.ok(data.error, `${ep} hata mesajı içermelidir`);
  }
});

test('CONTRACT 02: Rol Bazlı Yetkisizlik 403 Forbidden dönmeli', async () => {
  const teacher = await loginUser(TEST_CONFIG.teacher);
  assert.equal(teacher.status, 200);

  // Öğretmenin yetkisinin OLMADIĞI admin/counselor uç noktaları
  const forbiddenEndpoints = [
    { url: '/support-cases/index.php', method: 'GET' },
    { url: '/staff/create.php', method: 'POST', body: { name: 'Test', role: 'teacher' } },
    { url: '/admin-actions/create.php', method: 'POST', body: { title: 'Test' } },
    { url: '/settings/thresholds.php', method: 'POST', body: { yellowThreshold: 3 } },
    { url: '/academic-years/create.php', method: 'POST', body: { name: '2026-2027' } },
  ];

  for (const ep of forbiddenEndpoints) {
    const opts = {
      method: ep.method,
      headers: {
        'Cookie': teacher.cookie,
        ...(ep.method === 'POST' ? {
          'Content-Type': 'application/json',
          'X-CSRF-Token': teacher.csrfToken,
        } : {}),
      },
      ...(ep.body ? { body: JSON.stringify(ep.body) } : {}),
    };
    const res = await fetch(`${BASE_URL}${ep.url}`, opts);
    assert.equal(res.status, 403, `Öğretmen için ${ep.url} 403 Forbidden dönmelidir`);
  }
});

test('CONTRACT 03: Çapraz Okul Erişim Teşebbüsleri 404 Not Found dönmeli', async () => {
  const admin = await loginUser(TEST_CONFIG.admin); // school_kasif admin
  const aflAdmin = await loginUser(TEST_CONFIG.altSchool.admin); // school_ataturk admin

  // İkinci okuldan bir öğrenci al
  const aflStuRes = await fetch(`${BASE_URL}/students/index.php?limit=1`, {
    headers: { 'Cookie': aflAdmin.cookie },
  });
  const aflStuData = await aflStuRes.json();
  const foreignStudent = aflStuData.students[0];

  // Birinci okulun yöneticisi yabancı öğrenciyi okumaya veya değiştirmeye çalışır
  const getRes = await fetch(`${BASE_URL}/students/show.php?id=${foreignStudent.id}`, {
    headers: { 'Cookie': admin.cookie },
  });
  assert.equal(getRes.status, 404, 'Çapraz okul öğrenci detay isteği 404 dönmeli');

  const updateRes = await fetch(`${BASE_URL}/students/update.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': admin.csrfToken,
      'Cookie': admin.cookie,
    },
    body: JSON.stringify({
      id: foreignStudent.id,
      notes: 'Hacker note',
    }),
  });
  assert.equal(updateRes.status, 404, 'Çapraz okul öğrenci güncelleme isteği 404 dönmeli');
});

test('CONTRACT 04: Eksik veya Geçersiz Parametreler 422 Unprocessable Entity dönmeli', async () => {
  const teacher = await loginUser(TEST_CONFIG.teacher);

  // Eksik parametreli düzen kaydı oluşturma
  const badRecordRes = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': teacher.csrfToken,
      'Cookie': teacher.cookie,
    },
    body: JSON.stringify({}), // boş gövde
  });
  assert.equal(badRecordRes.status, 422, 'Gerekli parametreler eksik olduğunda 422 dönmelidir');
  const badData = await badRecordRes.json();
  assert.ok(badData.error, '422 yanıtında açıklayıcı hata mesajı bulunmalıdır');
});

test('CONTRACT 05: Mükerrer Kayıt ve Çakışma Yönetimi (409 Conflict)', async () => {
  const teacher = await loginUser(TEST_CONFIG.teacher);

  // Bir öğrenci bul
  const stuRes = await fetch(`${BASE_URL}/students/index.php?limit=1`, {
    headers: { 'Cookie': teacher.cookie },
  });
  const stuData = await stuRes.json();
  const student = stuData.students[0];

  const category = 'kilik-kiyafet';
  // 1. İlk kayıt oluşturulur veya kontrol edilir
  const firstRes = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': teacher.csrfToken,
      'Cookie': teacher.cookie,
    },
    body: JSON.stringify({
      studentId: student.id,
      category,
      description: 'İlk kayıt sözleşme testi',
      isDuplicateConfirmed: false,
    }),
  });
  assert.ok([201, 409].includes(firstRes.status));

  // 2. Aynı gün aynı kategoriye mükerrer onayı (isDuplicateConfirmed=false) olmadan ikinci kayıt denenir -> 409 döner
  const dupRes = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': teacher.csrfToken,
      'Cookie': teacher.cookie,
    },
    body: JSON.stringify({
      studentId: student.id,
      category,
      description: 'Mükerrer kayıt denemesi',
      isDuplicateConfirmed: false,
    }),
  });
  assert.equal(dupRes.status, 409, 'Aynı gün aynı kategoriye mükerrer onaysız kayıt 409 dönmelidir');
  const dupData = await dupRes.json();
  assert.ok(dupData.isDuplicateWarning || dupData.message, '409 yanıtı mükerrer uyarısı içermelidir');

  // 3. Mükerrer onayı ve gerekçesi ile gönderilirse kayıt kabul edilmelidir (201)
  const confirmedRes = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': teacher.csrfToken,
      'Cookie': teacher.cookie,
    },
    body: JSON.stringify({
      studentId: student.id,
      category,
      description: 'Onaylı mükerrer kayıt testi',
      isDuplicateConfirmed: true,
      duplicateReason: 'Öğleden sonra tekrar kural ihlali yapıldığı tespit edildi.',
    }),
  });
  assert.equal(confirmedRes.status, 201, 'Gerekçeli ve onaylı mükerrer kayıt 201 Created ile kaydedilmelidir');
});
