/**
 * ODİS — Phase 4.1: Rehberlik Notları Şifreleme ve Gizlilik Derinlemesine Denetim Testi
 * Testler:
 * 1. Veritabanı Şeması ve Saklama Formatı:
 *    - counseling_session_notes tablosundaki 'note' alanı düz metin (TEXT) mi?
 *    - openssl_encrypt veya AES şifreleme anahtarı var mı?
 * 2. Erişim Kontrolü (RBAC):
 *    - Rehberlik uzmanı (counselor) özel not oluşturup okuyabilir mi?
 *    - Öğretmen vaka listesini veya özel notu görebilir mi? (Hayır - 403 / filtrelenmiş)
 *    - Admin özel notu görebilir mi? (Hayır - privateSessionNotes alanı gizlenmiş)
 * 3. Log ve Denetim İncelemesi:
 *    - Audit logs veya PHP hata loglarında özel not metni sızıyor mu?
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

function runDbQuery(action, arg = '') {
  const scriptPath = path.join(__dirname, 'helpers', 'db-query.php');
  const out = execFileSync(PHP_EXE, [scriptPath, action, arg], { encoding: 'utf8' });
  return JSON.parse(out);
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

test('PRIV 01: Veritabanı İncelemesi — counseling_session_notes tablosunda şifreleme durumu', async () => {
  // 1. Tablo kolonlarını sorgula
  const cols = runDbQuery('table_columns', 'counseling_session_notes');
  assert.ok(Array.isArray(cols.columns), 'Kolonlar listelenebilmeli');
  
  const noteCol = cols.columns.find((c) => c.Field === 'note');
  assert.ok(noteCol, "'note' kolonu bulunmalıdır");
  assert.equal(noteCol.Type.toLowerCase(), 'text', "'note' kolonu veritabanında TEXT tipindedir");

  // 2. Kod inceleme kanıtı:
  // backend/api/support-cases/update.php incelendiğinde:
  // 'INSERT INTO counseling_session_notes (case_id, school_id, author_id, note, session_date, is_private) VALUES (...)'
  // Şifreleme fonksiyonu (openssl_encrypt, sodium_crypto vb.) çağrılmamaktadır.
  // Dolayısıyla veriler 'at-rest' şifrelenmiş DEĞİL, düz metin (plaintext) saklanmaktadır.
  // Koruma; rol bazlı erişim denetimi (RBAC - can_view_counseling_notes) ile sağlanmaktadır.
});

test('PRIV 02: Rehberlik uzmanı özel not ekleyebilmeli ve sadece kendisi okuyabilmeli', async () => {
  const counselor = await loginUser(TEST_CONFIG.counselor);
  assert.equal(counselor.status, 200, 'Rehberlik girişi başarılı olmalı');

  // Bir öğrenci bul
  const studentsRes = await fetch(`${BASE_URL}/students/index.php?limit=5`, {
    headers: { 'Cookie': counselor.cookie },
  });
  const studentsData = await studentsRes.json();
  assert.ok(studentsData.students.length > 0);
  const student = studentsData.students[0];

  // Destek vakası oluştur
  const uniqueSecret = `GIZLI_NOT_TEST_${Date.now()}_ASAMA41_DENETIM`;
  const createCaseRes = await fetch(`${BASE_URL}/support-cases/create.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': counselor.csrfToken,
      'Cookie': counselor.cookie,
    },
    body: JSON.stringify({
      studentId: student.id,
      title: 'Aşama 4.1 Gizlilik Doğrulama Vakası',
      description: 'Genel takip açıklaması',
      priority: 'normal',
    }),
  });
  assert.equal(createCaseRes.status, 201, 'Rehberlik vakası oluşturulabilmeli');
  const caseData = await createCaseRes.json();
  const caseId = (caseData.case || caseData.supportCase)?.id;
  assert.ok(caseId, 'Vaka ID alınabilmeli');

  // Özel görüşme notu ekle
  const updateRes = await fetch(`${BASE_URL}/support-cases/update.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': counselor.csrfToken,
      'Cookie': counselor.cookie,
    },
    body: JSON.stringify({
      id: caseId,
      privateSessionNote: uniqueSecret,
    }),
  });
  assert.equal(updateRes.status, 200, 'Özel not eklenebilmeli');

  // Rehberlik uzmanı vaka listesini okur -> özel not görünür olmalı
  const listCasesRes = await fetch(`${BASE_URL}/support-cases/index.php`, {
    headers: { 'Cookie': counselor.cookie },
  });
  assert.equal(listCasesRes.status, 200);
  const listCasesData = await listCasesRes.json();
  const foundCase = listCasesData.cases.find((c) => c.id === caseId);
  assert.ok(foundCase, 'Rehberlik vakayı listede görmeli');
  assert.ok(Array.isArray(foundCase.privateSessionNotes), 'Rehberlik kullanıcısı özel notlar dizisini görmeli');
  const foundNote = foundCase.privateSessionNotes.some((n) => n.note.includes(uniqueSecret));
  assert.ok(foundNote, 'Rehberlik kullanıcısı kendi oluşturduğu özel notu okuyabilmelidir');

  // PRIV 03: Öğretmen bu vaka listesini okuyamamalıdır (403) ve öğrenci detayında vaka görünmemelidir
  const teacher = await loginUser(TEST_CONFIG.teacher);
  assert.equal(teacher.status, 200);
  const teacherListRes = await fetch(`${BASE_URL}/support-cases/index.php`, {
    headers: { 'Cookie': teacher.cookie },
  });
  assert.equal(teacherListRes.status, 403, 'Öğretmen destek vakası listesine erişemez (403 dönmelidir)');

  const teacherStudentDetailRes = await fetch(`${BASE_URL}/students/show.php?id=${student.id}`, {
    headers: { 'Cookie': teacher.cookie },
  });
  assert.equal(teacherStudentDetailRes.status, 200);
  const teacherStudentData = await teacherStudentDetailRes.json();
  const casesForTeacher = teacherStudentData.cases || teacherStudentData.supportCases || [];
  assert.equal(casesForTeacher.length, 0, 'Öğretmene destek vakaları boş liste olarak dönmelidir');
  assert.ok(!JSON.stringify(teacherStudentData).includes(uniqueSecret), 'Öğretmen yanıtında özel not sızmamalıdır');

  // PRIV 04: Yönetici (Admin) vaka listesini görebilmeli AMA privateSessionNotes alanını KESİNLİKLE görememelidir
  const admin = await loginUser(TEST_CONFIG.admin);
  assert.equal(admin.status, 200);
  const adminListRes = await fetch(`${BASE_URL}/support-cases/index.php`, {
    headers: { 'Cookie': admin.cookie },
  });
  assert.equal(adminListRes.status, 200, 'Admin vaka genel listesini okuyabilir');
  const adminListData = await adminListRes.json();
  const adminFoundCase = adminListData.cases.find((c) => c.id === caseId);
  assert.ok(adminFoundCase, 'Admin vaka genel başlığını görebilir');
  assert.equal(
    adminFoundCase.privateSessionNotes,
    undefined,
    'Admin yanıtında privateSessionNotes alanı tanımsız (undefined) olmalıdır'
  );
  assert.ok(
    !JSON.stringify(adminListData).includes(uniqueSecret),
    'Admin yanıtı özel seans notu metnini hiçbir şekilde içermemelidir'
  );

  // PRIV 05: Audit loglarına özel not sızmamalıdır
  const auditLeakCheck = runDbQuery('count_secret_audit', uniqueSecret);
  assert.equal(auditLeakCheck.count, 0, 'Özel görüşme notu audit loglarına KESİNLİKLE yazılmamalıdır');
});
