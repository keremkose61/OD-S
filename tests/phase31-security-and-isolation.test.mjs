/**
 * ODİS — Aşama 3.1: Güvenlik, Rehberlik Notu Gizliliği ve Çok Kiracılı Okul İzolasyonu Testleri
 * Canlı Apache + PHP 8.3 + MySQL 8.4 (odis_test) üzerinde çalışır.
 * Sabit parolalar kullanılmaz, TEST_CONFIG (.env) üzerinden yüklenir.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { TEST_CONFIG } from './test-config.mjs';

const BASE_URL = TEST_CONFIG.baseUrl;
const PHP_EXE = 'C:\\wamp64\\bin\\php\\php8.3.28\\php.exe';
const DB_HELPER = path.resolve('tests/helpers/db-query.php');

function queryDb(action, arg = '') {
  const stdout = execFileSync(PHP_EXE, [DB_HELPER, action, arg], { encoding: 'utf8' });
  return JSON.parse(stdout.trim());
}

class ApiSession {
  constructor() {
    this.cookie = null;
    this.csrfToken = null;
    this.user = null;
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
    if (res.data && res.data.user) {
      this.user = res.data.user;
    }
    return res;
  }

  async logout() {
    return this.fetch('/auth/logout.php', { method: 'POST', body: JSON.stringify({}) });
  }
}

// Paylaşımlı test durumu
const SHARED = {
  caseId: null,
  secretText: null,
  studentId: null,
};

// ============================================================================
// BÖLÜM 1: REHBERLİK NOTU GİZLİLİĞİ (KVKK & ETİK İLKELER - 7 KRİTER)
// ============================================================================

test('SEC 01: Rehberlik kullanıcısı özel görüşme notu oluşturabilmeli', async () => {
  const counselor = new ApiSession();
  const loginRes = await counselor.login(TEST_CONFIG.counselor.username, TEST_CONFIG.counselor.password);
  assert.equal(loginRes.status, 200, 'Rehberlik kullanıcısı giriş yapabilmeli');

  // Öğrenciyi bul
  const studentsRes = await counselor.fetch('/students/index.php');
  assert.equal(studentsRes.status, 200);
  const student = studentsRes.data.students[0];
  assert.ok(student, 'Öğrenci mevcut olmalı');
  SHARED.studentId = student.id;

  // Destek vakası aç
  const caseRes = await counselor.fetch('/support-cases/create.php', {
    method: 'POST',
    body: JSON.stringify({
      studentId: student.id,
      title: 'Özel Danışmanlık Dosyası - ' + Date.now(),
      description: 'Genel yönlendirme açıklaması',
      priority: 'high',
    }),
  });
  assert.equal(caseRes.status, 201, 'Vaka oluşturma 201 Created dönmeli');
  const caseId = (caseRes.data.case || caseRes.data.supportCase)?.id;
  assert.ok(caseId, 'Oluşturulan vaka ID içermeli');
  SHARED.caseId = caseId;

  // Özel görüşme notu ekle
  SHARED.secretText = 'GİZLİ_REHBERLİK_NOTU_' + Date.now() + ': Ailevi travma öyküsü mevcuttur.';
  const updateRes = await counselor.fetch('/support-cases/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: caseId,
      privateSessionNote: SHARED.secretText,
    }),
  });
  assert.equal(updateRes.status, 200, 'Özel not ekleme başarılı olmalı');
});

test('SEC 02: Rehberlik kullanıcısı kendi yetkisi kapsamındaki özel notu okuyabilmeli', async () => {
  assert.ok(SHARED.caseId, 'Önceki test vaka ID oluşturmuş olmalı');
  const counselor = new ApiSession();
  await counselor.login(TEST_CONFIG.counselor.username, TEST_CONFIG.counselor.password);

  // 1. /support-cases/index.php üzerinden kontrol
  const listRes = await counselor.fetch('/support-cases/index.php');
  assert.equal(listRes.status, 200);
  const foundCase = listRes.data.cases.find((c) => c.id === SHARED.caseId);
  assert.ok(foundCase, 'Rehberlik vakayı listede görmeli');
  assert.ok(foundCase.privateSessionNotes, 'privateSessionNotes alanı mevcut olmalı');
  assert.ok(
    foundCase.privateSessionNotes.some((n) => n.note.includes(SHARED.secretText)),
    'Özel not metni rehberlik kullanıcısına dönmeli'
  );

  // 2. /students/show.php üzerinden kontrol
  const studentDetailRes = await counselor.fetch(`/students/show.php?id=${SHARED.studentId}`);
  assert.equal(studentDetailRes.status, 200);
  const casesList = studentDetailRes.data.cases || studentDetailRes.data.supportCases || [];
  const caseInDetail = casesList.find((c) => c.id === SHARED.caseId);
  assert.ok(caseInDetail, 'Öğrenci detayında vaka bulunmalı');
  assert.ok(caseInDetail.privateSessionNotes, 'Rehberlik için student show özel notları içermeli');
});

test('SEC 03: Öğretmen destek vakalarını ve özel görüşme notlarını okuyamamalı', async () => {
  const teacher = new ApiSession();
  const loginRes = await teacher.login(TEST_CONFIG.teacher.username, TEST_CONFIG.teacher.password);
  assert.equal(loginRes.status, 200, 'Öğretmen giriş yapabilmeli');

  // 1. Öğretmen /support-cases/index.php çağırdığında 403 Forbidden almalı
  const listRes = await teacher.fetch('/support-cases/index.php');
  assert.equal(listRes.status, 403, 'Öğretmen vaka listesine erişememeli (403)');

  // 2. Öğretmen /students/show.php çağırdığında cases boş/gizli olmalı
  const studentDetailRes = await teacher.fetch(`/students/show.php?id=${SHARED.studentId}`);
  assert.equal(studentDetailRes.status, 200, 'Öğrenci bilgisi okunabilir');
  const cases = studentDetailRes.data.cases || studentDetailRes.data.supportCases || [];
  assert.equal(cases.length, 0, 'Öğretmene rehberlik vakaları kesinlikle dönmemeli');

  // Yanıtta gizli metnin kesinlikle bulunmadığını teyit et
  const rawJson = JSON.stringify(studentDetailRes.data);
  assert.ok(!rawJson.includes(SHARED.secretText), 'Öğretmen yanıtında özel not sızıntısı olmamalı');
});

test('SEC 04: Admin özel görüşme notunu okuyamamalı', async () => {
  const admin = new ApiSession();
  const loginRes = await admin.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);
  assert.equal(loginRes.status, 200, 'Admin giriş yapabilmeli');

  // 1. /support-cases/index.php çağrısı
  const listRes = await admin.fetch('/support-cases/index.php');
  assert.equal(listRes.status, 200);
  const foundCase = listRes.data.cases.find((c) => c.id === SHARED.caseId);
  assert.ok(foundCase, 'Admin vaka başlığını görebilir');
  assert.equal(
    foundCase.privateSessionNotes,
    undefined,
    'Admin yanıtında privateSessionNotes alanı kesinlikle bulunmamalı (undefined)'
  );

  // 2. /students/show.php çağrısı
  const detailRes = await admin.fetch(`/students/show.php?id=${SHARED.studentId}`);
  assert.equal(detailRes.status, 200);
  const casesInDetail = detailRes.data.cases || detailRes.data.supportCases || [];
  const caseInDetail = casesInDetail.find((c) => c.id === SHARED.caseId);
  assert.ok(caseInDetail);
  assert.equal(
    caseInDetail.privateSessionNotes,
    undefined,
    'Öğrenci detayında Admin için privateSessionNotes alanı bulunmamalı'
  );

  // Yanıtta gizli metnin kesinlikle bulunmadığını teyit et
  const rawListJson = JSON.stringify(listRes.data);
  const rawDetailJson = JSON.stringify(detailRes.data);
  assert.ok(!rawListJson.includes(SHARED.secretText), 'Admin vaka listesinde özel not sızıntısı olmamalı');
  assert.ok(!rawDetailJson.includes(SHARED.secretText), 'Admin öğrenci detayında özel not sızıntısı olmamalı');
});

test('SEC 05: Admin yalnızca kendisine yetki verilen genel vaka bilgilerini görebilmeli', async () => {
  const admin = new ApiSession();
  await admin.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  const listRes = await admin.fetch('/support-cases/index.php');
  const foundCase = listRes.data.cases.find((c) => c.id === SHARED.caseId);
  assert.ok(foundCase);

  // Genel alanlar mevcut olmalı
  assert.ok(foundCase.id);
  assert.ok(foundCase.studentId);
  assert.ok(foundCase.title);
  assert.ok(foundCase.status);
  assert.ok(foundCase.priority);
  assert.ok(foundCase.description);
});

test('SEC 06: admin_result_note ile privateSessionNotes kesinlikle birbirine karıştırılmamalı', async () => {
  const admin = new ApiSession();
  await admin.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  const counselor = new ApiSession();
  await counselor.login(TEST_CONFIG.counselor.username, TEST_CONFIG.counselor.password);

  // Admin idari sonuç notu ekler
  const adminNoteText = 'İDARE_SONUÇ_NOTU: Veli ile disiplin kurulu öncesi ön görüşme yapıldı.';
  const updateRes = await admin.fetch('/support-cases/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: SHARED.caseId,
      adminResultNote: adminNoteText,
    }),
  });
  assert.equal(updateRes.status, 200, 'Admin idari sonuç notunu güncelleyebilmeli');

  // Admin sorguladığında: adminResultNote GÖRÜR, privateSessionNotes GÖRMEZ
  const adminView = await admin.fetch('/support-cases/index.php');
  const adminCase = adminView.data.cases.find((c) => c.id === SHARED.caseId);
  assert.equal(adminCase.adminResultNote, adminNoteText, 'Admin kendi idari notunu görmeli');
  assert.equal(adminCase.privateSessionNotes, undefined, 'Admin özel rehberlik notlarını göremez');

  // Rehberlik sorguladığında: adminResultNote GÖRÜR ve privateSessionNotes GÖRÜR
  const counselorView = await counselor.fetch('/support-cases/index.php');
  const counselorCase = counselorView.data.cases.find((c) => c.id === SHARED.caseId);
  assert.equal(counselorCase.adminResultNote, adminNoteText, 'Rehberlik idari sonucu görebilmeli');
  assert.ok(counselorCase.privateSessionNotes, 'Rehberlik özel notları görebilmeli');
  assert.ok(counselorCase.privateSessionNotes.some((n) => n.note.includes(SHARED.secretText)));
});

test('SEC 07: Özel notlar audit log kayıtlarına veya hata loglarına sızmamalı', async () => {
  // Veritabanındaki audit_logs tablosunu sorgula
  const result = queryDb('count_secret_audit', 'GİZLİ_REHBERLİK_NOTU');
  assert.equal(result.count, 0, 'Audit log tablosuna özel görüşme notu kesinlikle sızmamalı! Bulunan: ' + result.count);
});

// ============================================================================
// BÖLÜM 2: ÇOK KİRACILI OKUL İZOLASYONU (CROSS-SCHOOL TENANT ISOLATION)
// ============================================================================

test('TENANT 01: Okul idarecisi yalnızca kendi okulunun öğrencilerini listelemeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  const res = await session.fetch('/students/index.php');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.data.students));

  // AFL öğrencileri (stu_afl_01, stu_afl_02) Kaşif listesinde kesinlikle OLMAMALI
  const foundAfl = res.data.students.some((s) => s.id === 'stu_afl_01' || s.id === 'stu_afl_02');
  assert.equal(foundAfl, false, 'Kaşif listesinde AFL öğrencisi bulunamaz');
});

test('TENANT 02: URL/Sorgu parametresiyle okul değiştirme teşebbüsü engellenmeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  // query param tampering: schoolId=school_ataturk
  const res1 = await session.fetch('/students/index.php?schoolId=school_ataturk');
  assert.equal(res1.status, 200);
  const foundAfl1 = res1.data.students.some((s) => s.id === 'stu_afl_01' || s.id === 'stu_afl_02');
  assert.equal(foundAfl1, false, 'schoolId parametresi yetki aşımına yol açmamalı');

  // query param tampering: school_id=school_ataturk
  const res2 = await session.fetch('/students/index.php?school_id=school_ataturk');
  assert.equal(res2.status, 200);
  const foundAfl2 = res2.data.students.some((s) => s.id === 'stu_afl_01' || s.id === 'stu_afl_02');
  assert.equal(foundAfl2, false, 'school_id parametresi yetki aşımına yol açmamalı');
});

test('TENANT 03: Çapraz okul öğrenci detay görüntüleme 404 dönmeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  // Kaşif idarecisi AFL öğrencisinin detayını ister
  const res = await session.fetch('/students/show.php?id=stu_afl_01');
  assert.equal(res.status, 404, 'Farklı okul öğrencisi için 404 Not Found dönmeli');
});

test('TENANT 04: Çapraz okul öğrenci güncelleme 404 dönmeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  // Kaşif idarecisi AFL öğrencisini güncellemeye çalışır
  const res = await session.fetch('/students/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: 'stu_afl_01',
      firstName: 'Hacklenmiş',
      lastName: 'Öğrenci',
    }),
  });
  assert.equal(res.status, 404, 'Farklı okul öğrencisini güncelleme teşebbüsü 404 dönmeli');
});

test('TENANT 05: Gönderilen schoolId parametresiyle öğrencinin okulu değiştirilememeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  const listRes = await session.fetch('/students/index.php');
  const ownStudent = listRes.data.students[0];
  assert.ok(ownStudent);

  // Kendi öğrencisinin okulunu school_ataturk yapmaya çalışır
  const res = await session.fetch('/students/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: ownStudent.id,
      firstName: ownStudent.firstName,
      lastName: ownStudent.lastName,
      schoolId: 'school_ataturk',
      school_id: 'school_ataturk',
    }),
  });
  // API başarılı dönebilir ancak school_id değişmemelidir
  assert.ok(res.status === 200 || res.status === 400 || res.status === 422);

  // Veritabanında okulun değişmediğini doğrula
  const dbRes = queryDb('get_student_school', ownStudent.id);
  assert.equal(dbRes.schoolId, 'school_kasif', 'Öğrencinin okulu manipüle edilemez!');
});

test('TENANT 06: Çapraz okul düzen kaydı iptal inceleme teşebbüsü 404 dönmeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  // AFL okulunun düzen kaydını (rec_afl_01) incelemeye çalışır
  const res = await session.fetch('/records/review-cancel.php', {
    method: 'POST',
    body: JSON.stringify({
      id: 'rec_afl_01',
      decision: 'approved',
    }),
  });
  assert.equal(res.status, 404, 'Başka okulun düzen kaydı üzerinde işlem yapılamaz (404)');
});

test('TENANT 07: Çapraz okul gözlem kaydı güncelleme teşebbüsü 404 dönmeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  const res = await session.fetch('/observations/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: 'obs_afl_01',
      description: 'Yetkisiz müdahale denemesi',
    }),
  });
  assert.equal(res.status, 404, 'Başka okulun gözlem kaydı güncellenemez (404)');
});

test('TENANT 08: Çapraz okul idari işlem güncelleme/iptal teşebbüsü 404 dönmeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.admin.username, TEST_CONFIG.admin.password);

  const res = await session.fetch('/admin-actions/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: 'act_afl_01',
      description: 'Yetkisiz müdahale',
    }),
  });
  assert.equal(res.status, 404, 'Başka okulun idari işlemi güncellenemez (404)');
});

test('TENANT 09: Çapraz okul destek vakası güncelleme teşebbüsü 404 dönmeli', async () => {
  const session = new ApiSession();
  await session.login(TEST_CONFIG.counselor.username, TEST_CONFIG.counselor.password);

  const res = await session.fetch('/support-cases/update.php', {
    method: 'POST',
    body: JSON.stringify({
      id: 'sc_afl_01',
      status: 'resolved',
    }),
  });
  assert.equal(res.status, 404, 'Başka okulun rehberlik vakası güncellenemez (404)');
});

test('TENANT 10: İkinci okul idarecisi (afl_admin) birinci okulun hiçbir verisini görmemeli', async () => {
  const aflSession = new ApiSession();
  const loginRes = await aflSession.login(TEST_CONFIG.altSchool.admin.username, TEST_CONFIG.altSchool.admin.password);
  assert.equal(loginRes.status, 200, 'AFL Müdürü giriş yapabilmeli');

  // Öğrenci listesi sadece AFL öğrencilerini içermeli
  const studentsRes = await aflSession.fetch('/students/index.php');
  assert.equal(studentsRes.status, 200);
  assert.ok(studentsRes.data.students.length > 0);
  for (const stu of studentsRes.data.students) {
    assert.equal(stu.schoolId || 'school_ataturk', 'school_ataturk');
    assert.ok(stu.id.startsWith('stu_afl_'), 'Sadece AFL öğrencileri dönmeli');
  }

  // Kaşif öğrencisine show ile erişmeye çalıştığında 404 almalı
  const crossDetail = await aflSession.fetch(`/students/show.php?id=${SHARED.studentId}`);
  assert.equal(crossDetail.status, 404, 'AFL idarecisi Kaşif öğrencisine erişememeli (404)');
});
