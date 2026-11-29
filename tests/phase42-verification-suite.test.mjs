/**
 * ODİS — Phase 4.2: Bağımsız Güvenlik ve Öğretmen Kabul Doğrulama Paketi
 * Testler:
 * 1. Güvenlik Regresyon Kontrolleri:
 *    - Rehberlik özel seans notu gizliliği (Öğretmen 403, Admin undefined, Audit leak = 0)
 *    - Çapraz okul veri izolasyonu (404 Not Found)
 *    - CSRF zorunluluğu (419 Authentication Timeout)
 *    - Session Fixation koruması (Login sonrası session ID değişimi)
 *    - SQL Parametreli arama sağlamlığı (:q1..:q4 fix doğrulaması)
 * 2. Öğretmen Kabul Kriterleri Doğrulaması:
 *    - Öğrenci arama ve profil detayı
 *    - Düzen kaydı oluşturma ve mükerrer kontrolü (409 Conflict -> 201 Onaylı)
 *    - Hatalı kayıt iptal akışı (Öğretmen talep -> İdare onay)
 *    - Eşik ve tolerans limitleri (Get, Save, Reset)
 *    - Personel yönetimi ve aktif/pasif statü değişimi
 *    - Akademik dönem yönetimi (Oluşturma ve aktif yapma)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEST_CONFIG } from './test-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = TEST_CONFIG.baseUrl;
const PHP_EXE = 'C:\\wamp64\\bin\\php\\php8.3.28\\php.exe';

function queryAuditLeak(secretText) {
  const script = path.join(__dirname, 'helpers', 'db-query.php');
  const res = execFileSync(PHP_EXE, [script, 'count_secret_audit', secretText], { encoding: 'utf8' });
  return JSON.parse(res);
}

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

// ── BÖLÜM 1: GÜVENLİK REGRESYON TESTLERİ ──────────────────────────────────────

test('SEC-REG 01: Rehberlik seans notu rol bazlı gizliliği ve sıfır sızıntı', async () => {
  const counselor = await loginUser(TEST_CONFIG.counselor);
  const teacher = await loginUser(TEST_CONFIG.teacher);
  const admin = await loginUser(TEST_CONFIG.admin);

  // Öğrenci bul
  const stuRes = await fetch(`${BASE_URL}/students/index.php?limit=1`, { headers: { 'Cookie': counselor.cookie } });
  const student = (await stuRes.json()).students[0];

  // Vaka oluştur
  const secretText = `KLINIK_NOT_PHASE42_${Date.now()}`;
  const caseRes = await fetch(`${BASE_URL}/support-cases/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': counselor.csrfToken, 'Cookie': counselor.cookie },
    body: JSON.stringify({ studentId: student.id, title: 'Phase 4.2 Güvenlik Doğrulama', priority: 'high' }),
  });
  const caseId = (await caseRes.json()).case.id;

  // Özel not ekle
  await fetch(`${BASE_URL}/support-cases/update.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': counselor.csrfToken, 'Cookie': counselor.cookie },
    body: JSON.stringify({ id: caseId, privateSessionNote: secretText }),
  });

  // 1. Rehberlik okuyabilir
  const listCounselor = await (await fetch(`${BASE_URL}/support-cases/index.php`, { headers: { 'Cookie': counselor.cookie } })).json();
  const foundCase = listCounselor.cases.find(c => c.id === caseId);
  assert.ok(foundCase.privateSessionNotes.some(n => n.note.includes(secretText)), 'Rehberlik özel notu görebilmelidir');

  // 2. Öğretmen 403 alır
  const teacherRes = await fetch(`${BASE_URL}/support-cases/index.php`, { headers: { 'Cookie': teacher.cookie } });
  assert.equal(teacherRes.status, 403, 'Öğretmen vaka listesine erişemez (403)');

  // 3. Admin privateSessionNotes göremez
  const listAdmin = await (await fetch(`${BASE_URL}/support-cases/index.php`, { headers: { 'Cookie': admin.cookie } })).json();
  const adminCase = listAdmin.cases.find(c => c.id === caseId);
  assert.equal(adminCase.privateSessionNotes, undefined, 'Admin yanıtında özel not alanı bulunamaz');
  assert.ok(!JSON.stringify(listAdmin).includes(secretText), 'Admin yanıtında gizli metin sızamaz');

  // 4. Audit log sızıntısı sıfır
  const auditRes = queryAuditLeak(secretText);
  assert.equal(auditRes.count, 0, 'Audit loglarına özel not sızmamalıdır');
});

test('SEC-REG 02: Çapraz okul veri izolasyonu ve IDOR engellemesi', async () => {
  const adminKasif = await loginUser(TEST_CONFIG.admin);
  const adminAfl = await loginUser(TEST_CONFIG.altSchool.admin);

  // AFL öğrencisini bul
  const aflStudents = (await (await fetch(`${BASE_URL}/students/index.php?limit=1`, { headers: { 'Cookie': adminAfl.cookie } })).json()).students;
  const foreignStudent = aflStudents[0];

  // Kaşif idarecisi AFL öğrencisinin detayına erişemez (404)
  const idorRes = await fetch(`${BASE_URL}/students/show.php?id=${foreignStudent.id}`, { headers: { 'Cookie': adminKasif.cookie } });
  assert.equal(idorRes.status, 404, 'Çapraz okul öğrencisine erişim 404 dönmelidir');
});

test('SEC-REG 03: CSRF zorunluluğu ve Session Fixation koruması', async () => {
  // Pre-auth session al
  const csrfRes = await fetch(`${BASE_URL}/auth/csrf.php`);
  const { csrfToken } = await csrfRes.json();
  const preAuthSessionId = csrfRes.headers.get('set-cookie').match(/ODISSESSID=([^;]+)/)[1];

  // Login ol
  const loginRes = await fetch(`${BASE_URL}/auth/login.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, 'Cookie': `ODISSESSID=${preAuthSessionId}` },
    body: JSON.stringify({ username: TEST_CONFIG.teacher.username, password: TEST_CONFIG.teacher.password }),
  });
  const postAuthSessionId = loginRes.headers.get('set-cookie').match(/ODISSESSID=([^;]+)/)[1];
  assert.notEqual(preAuthSessionId, postAuthSessionId, 'Login sonrasında session ID yenilenmelidir');

  // CSRF eksik POST -> 419
  const noCsrfRes = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': `ODISSESSID=${postAuthSessionId}` },
    body: JSON.stringify({}),
  });
  assert.equal(noCsrfRes.status, 419, 'CSRF başlığı olmadan yapılan POST 419 dönmelidir');
});

test('SEC-REG 04: SQL Injection direnci ve parametreli arama (:q fix doğrulaması)', async () => {
  const teacher = await loginUser(TEST_CONFIG.teacher);

  // Öğrenci aramasında SQLi yükü
  const res = await fetch(`${BASE_URL}/students/index.php?q=${encodeURIComponent("' OR 1=1 UNION SELECT 1,2,3 --")}`, {
    headers: { 'Cookie': teacher.cookie },
  });
  assert.equal(res.status, 200, 'Parametreli arama çökmeksizin 200 dönmelidir');
  const data = await res.json();
  assert.ok(Array.isArray(data.students), 'Öğrenci listesi geçerli dizi dönmelidir');
});

// ── BÖLÜM 2: ÖĞRETMEN KABUL KRİTERLERİ DOĞRULAMASI ────────────────────────────

test('TEACHER-VAL 01: Öğrenci arama, filtreleme ve detay görüntüleme akışı', async () => {
  const teacher = await loginUser(TEST_CONFIG.teacher);

  // Arama yap
  const searchRes = await fetch(`${BASE_URL}/students/index.php?limit=5`, { headers: { 'Cookie': teacher.cookie } });
  assert.equal(searchRes.status, 200);
  const students = (await searchRes.json()).students;
  assert.ok(students.length > 0, 'Öğrenci listesi dolu olmalı');

  // Detay görüntüle
  const detailRes = await fetch(`${BASE_URL}/students/show.php?id=${students[0].id}`, { headers: { 'Cookie': teacher.cookie } });
  assert.equal(detailRes.status, 200);
  const detail = await detailRes.json();
  assert.equal(detail.student.id, students[0].id);
  assert.ok(Array.isArray(detail.records), 'Detay düzen kayıtları dizisi içermeli');
});

test('TEACHER-VAL 02: Düzen kaydı oluşturma, mükerrer kontrolü (409) ve onaylı kayıt (201)', async () => {
  const teacher = await loginUser(TEST_CONFIG.teacher);
  const student = (await (await fetch(`${BASE_URL}/students/index.php?limit=1`, { headers: { 'Cookie': teacher.cookie } })).json()).students[0];
  const category = 'kilik-kiyafet';

  // 1. İlk kayıt
  const r1 = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': teacher.csrfToken, 'Cookie': teacher.cookie },
    body: JSON.stringify({ studentId: student.id, category, description: 'Öğretmen kabul testi', isDuplicateConfirmed: false }),
  });
  assert.ok([201, 409].includes(r1.status));

  // 2. Mükerrer denemesi -> 409
  const rDup = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': teacher.csrfToken, 'Cookie': teacher.cookie },
    body: JSON.stringify({ studentId: student.id, category, description: 'Tekrar kayıt', isDuplicateConfirmed: false }),
  });
  assert.equal(rDup.status, 409, 'Aynı gün aynı kategori onaysız mükerrer kaydı 409 dönmelidir');

  // 3. Onaylı ve gerekçeli mükerrer kayıt -> 201
  const rConf = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': teacher.csrfToken, 'Cookie': teacher.cookie },
    body: JSON.stringify({
      studentId: student.id,
      category,
      description: 'Onaylı tekrar kayıt',
      isDuplicateConfirmed: true,
      duplicateReason: 'Öğretmen tarafından bizzat tespit edildi.',
    }),
  });
  assert.equal(rConf.status, 201, 'Gerekçeli mükerrer kayıt 201 ile kaydedilmelidir');
});

test('TEACHER-VAL 03: Hatalı kayıt iptal akışı (Öğretmen talep -> İdareci onay)', async () => {
  const teacher = await loginUser(TEST_CONFIG.teacher);
  const admin = await loginUser(TEST_CONFIG.admin);
  const student = (await (await fetch(`${BASE_URL}/students/index.php?limit=1`, { headers: { 'Cookie': teacher.cookie } })).json()).students[0];

  // Kayıt oluştur
  const createRes = await fetch(`${BASE_URL}/records/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': teacher.csrfToken, 'Cookie': teacher.cookie },
    body: JSON.stringify({ studentId: student.id, category: 'gec-gelme', description: 'İptal edilecek kayıt', isDuplicateConfirmed: true }),
  });
  const recordId = (await createRes.json()).record.id;

  // Öğretmen iptal talebi gönderir
  const reqRes = await fetch(`${BASE_URL}/records/request-cancel.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': teacher.csrfToken, 'Cookie': teacher.cookie },
    body: JSON.stringify({ id: recordId, reason: 'Sehven yanlış öğrenci numarası girildi.' }),
  });
  assert.equal(reqRes.status, 200, 'Öğretmen iptal talebi gönderebilmeli');

  // İdareci iptal talebini onaylar
  const reviewRes = await fetch(`${BASE_URL}/records/review-cancel.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrfToken, 'Cookie': admin.cookie },
    body: JSON.stringify({ id: recordId, decision: 'approved', reviewNote: 'Öğretmen talebi incelendi ve onaylandı.' }),
  });
  assert.equal(reviewRes.status, 200, 'İdareci iptal talebini onaylayabilmeli');
});

test('TEACHER-VAL 04: Kurum eşik ayarları (Get, Save, Reset)', async () => {
  const admin = await loginUser(TEST_CONFIG.admin);

  // Eşik oku
  const getRes = await fetch(`${BASE_URL}/settings/thresholds.php`, { headers: { 'Cookie': admin.cookie } });
  assert.equal(getRes.status, 200);

  // Eşik kaydet
  const saveRes = await fetch(`${BASE_URL}/settings/thresholds.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrfToken, 'Cookie': admin.cookie },
    body: JSON.stringify({
      yellowThreshold: 3,
      orangeThreshold: 5,
      redThreshold: 8,
      repeatDays: 14,
      totalDays: 30,
    }),
  });
  assert.equal(saveRes.status, 200, 'İdareci eşik ayarlarını güncelleyebilmeli');

  // Eşik sıfırla
  const resetRes = await fetch(`${BASE_URL}/settings/thresholds-reset.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrfToken, 'Cookie': admin.cookie },
    body: JSON.stringify({}),
  });
  assert.equal(resetRes.status, 200, 'İdareci eşik ayarlarını sıfırlayabilmeli');
});

test('TEACHER-VAL 05: Personel yönetimi ve aktif/pasif statü değişimi', async () => {
  const admin = await loginUser(TEST_CONFIG.admin);

  // Personel listele
  const listRes = await fetch(`${BASE_URL}/staff/index.php`, { headers: { 'Cookie': admin.cookie } });
  assert.equal(listRes.status, 200);
  const staffList = (await listRes.json()).staff;
  assert.ok(staffList.length > 0);

  // Yeni personel ekle
  const uniqueName = `Öğretmen_${Date.now()}`;
  const createRes = await fetch(`${BASE_URL}/staff/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrfToken, 'Cookie': admin.cookie },
    body: JSON.stringify({ name: uniqueName, role: 'teacher', branch: 'Bilişim Teknolojileri', dutyDay: 'Salı' }),
  });
  assert.equal(createRes.status, 201, 'Yeni personel eklenebilmeli');
  const staffId = (await createRes.json()).staff.id;

  // Statü değiştir
  const statusRes = await fetch(`${BASE_URL}/staff/status.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrfToken, 'Cookie': admin.cookie },
    body: JSON.stringify({ id: staffId, active: false }),
  });
  assert.equal(statusRes.status, 200, 'Personel statüsü değiştirilebilmeli');
});

test('TEACHER-VAL 06: Akademik dönem yönetimi (Oluşturma ve aktif yapma)', async () => {
  const admin = await loginUser(TEST_CONFIG.admin);

  // Benzersiz bir yıl kodu üret (2200..2699)
  const startYear = 2200 + Math.floor((Date.now() / 1000) % 400);
  const code = `${startYear}-${startYear + 1}`;
  const createRes = await fetch(`${BASE_URL}/academic-years/create.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrfToken, 'Cookie': admin.cookie },
    body: JSON.stringify({ code, label: `${code} Eğitim-Öğretim Yılı`, startDate: `${startYear}-09-15`, endDate: `${startYear + 1}-06-20` }),
  });
  assert.equal(createRes.status, 201, 'Akademik dönem oluşturulabilmeli');
  const termId = (await createRes.json()).academicYear.id;

  const activeRes = await fetch(`${BASE_URL}/academic-years/set-active.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': admin.csrfToken, 'Cookie': admin.cookie },
    body: JSON.stringify({ id: termId }),
  });
  assert.equal(activeRes.status, 200, 'Akademik dönem aktif yapılabilmeli');
});
