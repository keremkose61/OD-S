# ODİS — AŞAMA 2: BACKEND API ENVANTERİ VE ŞEMA BOŞLUK ANALİZİ

**Tarih:** 28 Kasım 2026  
**Dal:** `feature/phase2-data-api-integration`  
**İncelenen Kaynaklar:** `backend/api/**/*.php`, `backend/src/*.php`, `backend/database/schema.sql`, `js/*.js`  
**Yöntem:** Salt okunur statik kaynak kod ve şema incelemesi (veritabanı bağlantısı kurulmamıştır)

---

## 1. GENEL MİMARİ ÖZETİ

Mevcut PHP 8 backend altyapısı `backend/src/bootstrap.php` üzerinden katı oturum ayarlarını (`HttpOnly`, `SameSite=Lax`, `use_strict_mode=1`, `use_only_cookies=1`, `idle_timeout=1800s`) ve `Database::connection()` (`PDO::ATTR_EMULATE_PREPARES => false`) bağlantısını başlatır. Tüm korumalı uç noktalar:
- `require_method('GET'|'POST')`
- `POST` işlemlerinde `require_csrf()` (`X-CSRF-Token` başlığı + `hash_equals()`, hata durumunda HTTP `419`)
- `require_user($pdo)` (DB üzerinden `users.active = 1 AND schools.active = 1` canlı kontrolü, hata `401`)
- `require_role($user, [...])` (rol kontrolü, hata `403`)
- Okul yalıtımı: `$user['schoolId']` **her zaman sunucu oturumundan** alınır; istemciden gelen `schoolId` yok sayılır.

---

## 2. MODÜL BAZLI API ENVANTERİ

### 2.1. Authentication & System Health

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/health.php` | `GET` | — | `200 { status: "ok", database: "connected" }` / `503 { status: "error", error }` | Hayır | Herkese açık | N/A | Bağlantı testi (`SELECT 1`) |
| `backend/api/auth/csrf.php` | `GET` | — | `200 { csrfToken }` | Hayır | Herkese açık | N/A | PHP Session |
| `backend/api/auth/login.php` | `POST` | JSON: `{ username, password }` | `200 { user, csrfToken }` / `401` / `419` / `422` / `429` | **Evet** | Giriş öncesi | Kullanıcı okulunun `active = 1` olması | `users`, `schools`, `login_attempts`, `audit_logs` |
| `backend/api/auth/me.php` | `GET` | — | `200 { user, csrfToken }` veya `200 { user: null }` | Hayır | Oturum kontrolü | `schools.active = 1` | `users`, `schools` |
| `backend/api/auth/logout.php` | `POST` | `{}` | `200 { success: true }` | **Evet** | Oturumlu/opsiyonel | Audit varsa `$user['schoolId']` | `audit_logs` |

- **Eksik Endpoint'ler:** Yok (Auth modülü tam).
- **Eksik Doğrulamalar:** Yok. Brute-force koruması (15 dk / 5 hatalı deneme), session regeneration ve `password_verify()` mevcut.

---

### 2.2. Students (Öğrenciler)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/students/index.php` | `GET` | Query: `q`, `class`, `academic_year_id` | `200 { students: [...] }` (`active = 1` kayıtlar) | Hayır | Tüm giriş yapmış roller | `WHERE school_id = :school_id` | `students` |
| `backend/api/students/show.php` | `GET` | Query: `id` | `200 { student, records, actions, observations, cases }` / `404` | Hayır | Tüm giriş yapmış roller | Tüm alt sorgular `school_id = $user['schoolId']` | `students`, `order_records`, `admin_actions`, `observations`, `support_cases` |
| `backend/api/students/create.php` | `POST` | JSON: `{ studentNo, firstName, lastName, class, academicYearId?, gender?, birthDate?, avatarColor? }` | `201 { success: true, student }` / `409` / `422` | **Evet** | `admin` | `academicYearId` okul aidiyeti doğrulanır; `school_id` oturumdan | `students`, `academic_years`, `audit_logs` |
| `backend/api/students/update.php` | `POST` | JSON: `{ id/studentId, studentNo?, firstName?, lastName?, class?, academicYearId?, gender?, birthDate?, avatarColor? }` | `200 { success, message, student }` / `404` / `409` / `422` | **Evet** | `admin` | `WHERE id = :id AND school_id = :school_id`, `school_id` değiştirilemez | `students`, `academic_years`, `audit_logs` |
| `backend/api/students/delete.php` | `POST` | JSON: `{ id/studentId }` | `200 { success, message, studentId, active: 0 }` / `404` | **Evet** | `admin` | Soft-delete (`active = 0`), `WHERE id = :id AND school_id = :school_id` | `students`, `audit_logs` |
| `backend/api/students/import.php` | `POST` | JSON: `{ students: [...], academicYearId? }` | `200 { success, importedCount, errorCount, errors }` | **Evet** | `admin` | Tüm satırlara `$user['schoolId']` atanır | `students`, `academic_years`, `audit_logs` |

- **Eksik Endpoint'ler:**
  - `students/classes.php` yok (`students/index.php` çıktısından benzersiz sınıflar türetilebilir veya uç nokta eklenebilir).
- **Kritik Güvenlik ve Eksik Doğrulama Bulguları:**
  1. **`students/show.php` satır 72-82 (YETKİSİZ VERİ İFŞASI RİSKİ):** `support_cases` tablosundaki kayıtlar `teacher` rolü dahil herkese döndürülmektedir. Oysa `support-cases/index.php` erişimi yalnızca `['counselor', 'admin']` rolleriyle sınırlar. Ayrıca `counselor` rolü `students/show.php` içinden `counseling_session_notes` verisini doğrudan alamamaktadır.
  2. **`students/import.php` satır 25:** `academicYearId` boş geldiğinde geçerli yıl yoksa `'ay_default'` uydurulmakta (FK hatasına yol açar) ve verilen `academicYearId` değerinin `$user['schoolId']` aidiyeti doğrulanmamaktadır.
  3. **`students/index.php` satır 36:** SQL içinde `" "` çift tırnak kullanılmıştır (`ANSI_QUOTES` modunda hata riski — `' '` tek tırnak kullanılmalıdır).

---

### 2.3. Records (Okul Düzeni / Disiplin Kayıtları)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/records/index.php` | `GET` | Query: `student_id`, `category`, `limit` | `200 { records: [...] }` | Hayır | Tüm giriş yapmış roller | `WHERE r.school_id = :school_id` | `order_records`, `students` |
| `backend/api/records/create.php` | `POST` | JSON: `{ studentId, category, description?, dateTime?, isDuplicateConfirmed? }` | `201 { success, record }` / `409 { isDuplicateWarning: true, existingRecord, message }` / `404` / `422` | **Evet** | `teacher`, `admin` | Öğrenci `students.school_id = $user['schoolId']` doğrulanır | `order_records`, `students`, `audit_logs` |
| `backend/api/records/cancel.php` | `POST` | JSON: `{ recordId, reason? }` | `200 { success, message }` / `404` / `422` | **Evet** | `admin` | `WHERE id = :id AND school_id = :school_id` (Soft delete) | `order_records`, `audit_logs` |

- **Eksik Endpoint'ler:**
  - `backend/api/records/request-cancel.php` (`POST` — `teacher`, `admin`): Öğretmenin hatalı kayıt iptal talebi (`cancellation_requested`) oluşturması için uç nokta **YOK**.
  - `backend/api/records/review-cancel.php` (`POST` — `admin`): İdarenin iptal talebini onaylama (`cancelled`) veya reddetme (`active`) işlemi için uç nokta **YOK**.
  - `backend/api/records/update.php` (`POST` — `admin`): Kayıt güncelleme uç noktası **YOK**.
- **Eksik Doğrulama ve Şema Bulguları:**
  1. **Şema (`schema.sql:143-171`):** `order_records.status` yalnızca `ENUM('active','cancelled')` değerlerini destekler; `'cancellation_requested'` durumu şemada **yoktur**.
  2. **Şema:** Mükerrer kayıt onay gerekçesi (`duplicate_reason`) ile iptal talep eden/onaylayan/karar notu alanları (`cancellation_requested_by_id`, `cancellation_requested_at`, `cancellation_decision`, `cancellation_decision_notes`) şemada **eksiktir**.
  3. **`records/index.php`:** `academic_year_id`, `status`, `include_cancelled`, `date_from`, `date_to`, `class`, `created_by`, `repeat_only`, `q` filtrelerini desteklememektedir ve varsayılan olarak `cancelled` kayıtları gizlememektedir.
  4. **`records/create.php`:** Aynı gün aynı kategori mükerrer kontrolü backend'de vardır (`409` döner), ancak `duplicateReason` saklama alanı şemada olmadığı için yalnızca audit detayına yazılabilir; ayrıca `categories` dizisiyle toplu gönderim desteklenmez (`"active"` çift tırnağı da SQL'de mevcuttur).

---

### 2.4. Observations (Davranış Gözlem Modülü)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/observations/index.php` | `GET` | Query: `student_id` | `200 { observations: [...] }` (`counselorNote` non-counselor için `NULL`) | Hayır | Tüm giriş yapmış roller | `WHERE o.school_id = :school_id` | `observations`, `students` |
| `backend/api/observations/create.php` | `POST` | JSON: `{ studentId, description, source? }` | `201 { success, observation }` / `404` / `422` | **Evet** | `teacher`, `admin` | Öğrencinin okul aidiyeti kontrol edilir | `observations`, `students`, `audit_logs` |

- **Eksik Endpoint'ler:**
  - `backend/api/observations/show.php` (tekil gözlem detayı **YOK**).
  - `backend/api/observations/update.php` (`POST` — `counselor`, `admin`): `verification_status` ve açıklamayı/notu güncelleme uç noktası **YOK**.
  - `backend/api/observations/cancel.php` (yetkili gözlem iptali **YOK**).
- **Şema & Doğrulama Eksikleri:**
  1. `observations` tablosunda (`schema.sql:174-197`) ön yüzün kullandığı `category` ve `location` kolonları ile iptal/soft-delete alanları (`status`) **eksiktir**.
  2. `observations/index.php` `academic_year_id`, `verification_status` filtrelerini desteklememektedir.
  3. `observations/create.php` yalnızca `['teacher', 'admin']` rollere izin vermekte, `counselor` rolü gözlem oluşturamamaktadır ve `dateTime` girdisi dikkate alınmamaktadır.

---

### 2.5. Support Cases (Rehberlik ve Destek Vakaları)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/support-cases/index.php` | `GET` | — | `200 { cases: [...] }` (`counselor` için `privateSessionNotes` ekli) | Hayır | `counselor`, `admin` | `WHERE c.school_id = :school_id`, notlar `school_id = ?` | `support_cases`, `students`, `counseling_session_notes` |
| `backend/api/support-cases/create.php` | `POST` | JSON: `{ studentId, title?, description?, priority?, referralSource? }` | `201 { success, case }` / `404` / `422` | **Evet** | `counselor`, `admin` | Öğrenci okul aidiyeti kontrol edilir | `support_cases`, `students`, `audit_logs` |
| `backend/api/support-cases/update.php` | `POST` | JSON: `{ caseId, status?, adminResultNote?, privateNote?, followUpDate? }` | `200 { success, caseId, status, message }` / `404` / `422` | **Evet** | `counselor`, `admin` | `WHERE id = :id AND school_id = :school_id` | `support_cases`, `counseling_session_notes`, `audit_logs` |

- **Gizlilik Doğrulaması (KVKK):**
  - `support-cases/index.php`: Öğretmenlere `403` döner; yöneticilere `privateSessionNotes` **hiç eklenmez**. Yalnızca `can_view_counseling_notes($user)` (`counselor`) olanlara döner.
  - `support-cases/update.php`: Yalnızca `counselor` `counseling_session_notes` tablosuna kayıt ekler; `privateNote` içeriği `audit_logs` tablosuna yazılmaz (yalnızca `adminResultNote` audit özetine eklenir).
- **Eksik Endpoint'ler:**
  - `backend/api/support-cases/show.php` (tekil vaka detayı **YOK**).
  - `backend/api/support-cases/archive.php` (veya özel arşivleme uç noktası **YOK**, `update` `status='closed'` kullanıyor).
- **Şema & Doğrulama Eksikleri:**
  1. `support_cases` tablosunda (`schema.sql:201-226`) `admin_result_note`, `follow_up_date`, `counselor_recommendation`, `assigned_to_name`, `observation_id`, `archived_at` kolonları **eksiktir** — bu yüzden `update.php` üzerinden gelen `adminResultNote` ve `followUpDate` `support_cases` kaydında kalıcı saklanamayıp `index.php` ile geri okunamamaktadır!
  2. `support-cases/index.php` `academic_year_id`, `student_id`, `status` filtrelerini desteklememektedir.

---

### 2.6. Schools (Okullar)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/schools/index.php` | `GET` | — | `200 { school: { id, code, name, district, principal, phone, email, active, stats } }` | Hayır | Tüm giriş yapmış roller | Yalnızca `WHERE s.id = :school_id` (`$user['schoolId']`) | `schools`, `students`, `order_records`, `support_cases` |

- **Eksik Endpoint'ler:** Yok (Kullanıcı kendi okulunu görebilir, başka okula geçiş yoktur).
- **Bulgular:** `schools/index.php` satır 25 ve 29 içinde `"active"` ve `"closed"` çift tırnak kullanılmıştır (`ANSI_QUOTES` uyumluluğu için tek tırnak olmalıdır).

---

### 2.7. Academic Years (Akademik Yıllar)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/academic-years/index.php` | `GET` | — | `200 { academicYears: [...] }` | Hayır | Tüm giriş yapmış roller | `WHERE school_id = :school_id AND active = 1` | `academic_years` |

- **Eksik Endpoint'ler:**
  - `backend/api/academic-years/create.php` (`POST` — `admin`): Yeni akademik yıl oluşturma **YOK**.
  - `backend/api/academic-years/set-active.php` (`POST` — `admin`): Aktif akademik yılı (`is_current`) sunucu tarafında değiştirme **YOK**.
  - `backend/api/academic-years/archive.php` (`POST` — `admin`): Akademik yılı arşivleme (`active = 0` veya arşiv bayrağı) **YOK**.

---

### 2.8. Staff (Personel Modülü)

- **Mevcut Endpoint'ler:** **YOK** (`backend/api/staff/` klasörü mevcut değil).
- **Şema Durumu (`schema.sql:269-286`):** `staff` tablosunda `id, school_id, user_id, name, branch, role_label, active, created_at, updated_at` alanları vardır; ancak ön yüzün (`js/admin.view.js`, `js/schools.js`) kullandığı `phone`, `email`, `duty_day` kolonları **eksiktir** ve role bilgisi `users.role` üzerinden mi yoksa `staff` üzerinden mi yönetileceği uç noktalarla birlikte tanımlanmalıdır.
- **Eksik Endpoint'ler:**
  - `staff/index.php` (`GET`)
  - `staff/show.php` (`GET`)
  - `staff/create.php` (`POST` — `admin`, CSRF)
  - `staff/update.php` (`POST` — `admin`, CSRF)
  - `staff/status.php` (`POST` — `admin`, CSRF, aktif/pasif)
  - `staff/import.php` (`POST` — `admin`, CSRF)

---

### 2.9. Admin Actions (İdari İşlemler)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/admin-actions/index.php` | `GET` | Query: `student_id` | `200 { actions: [...] }` | Hayır | `admin` | `WHERE a.school_id = :school_id` | `admin_actions`, `students` |
| `backend/api/admin-actions/create.php` | `POST` | JSON: `{ studentId, actionType, description?, date? }` | `201 { success, action }` / `404` / `422` | **Evet** | `admin` | Öğrenci okul aidiyeti doğrulanır | `admin_actions`, `students`, `audit_logs` |

- **Eksik Endpoint'ler:**
  - `backend/api/admin-actions/update.php` (`POST` — `admin`): İdari işlem güncelleme **YOK**.
  - `backend/api/admin-actions/cancel.php` (`POST` — `admin`): İdari işlem iptali **YOK**.
- **Şema & Doğrulama Eksikleri:**
  1. `admin_actions` tablosunda `status` / `cancelled_at` / `cancel_reason` kolonları **eksiktir**.
  2. `admin-actions/index.php` `academic_year_id` filtresini desteklememektedir ve `teacher` / `counselor` rolleri `admin-actions/index.php` çağrısında `403` alır (checkpoint hesaplaması için sunucuda durum hesaplanması gerekir).

---

### 2.10. Audit (Denetim Günlüğü)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/audit/index.php` | `GET` | Query: `limit` (`1..100`) | `200 { auditLogs: [...] }` | Hayır | `admin` | `WHERE a.school_id = :school_id` | `audit_logs`, `users` |

- **Eksik Endpoint'ler:** Yok (Audit oluşturma yalnızca sunucu tarafı `write_audit()` ile yapılır; istemciden audit ekleme/değiştirme endpoint'i bulunmaması güvenlik gereğidir).

---

### 2.11. Reports & Dashboard (`backend/api/reports/index.php`)

| Endpoint | Metot | Beklenen Parametreler | Dönen JSON Yapısı | CSRF | Roller | Okul Kontrolü | DB Tabloları |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| `backend/api/reports/index.php` | `GET` | Query: `academic_year_id` | `200 { summary, categories, classes, cases, trend }` | Hayır | `admin`, `counselor` | `WHERE school_id = :school_id` | `order_records`, `support_cases`, `students`, `observations` |

- **Eksik Doğrulamalar ve Boşluklar:**
  1. `reports/index.php` içindeki `trend`, `cases`, `totalStudents`, `totalOrderRecords`, `activeSupportCases`, `totalObservations` sorguları `academic_year_id` filtresini **uygulamamaktadır** (yalnızca `categories` ve `classes` filtrelemektedir).
  2. Günlük kayıt sayısı (`todayOrderCount`), son 14 gün tekrarları, öğrenci bazlı tekrar sayacı ve dinamik `StatusEngine` hesaplamaları (`green`/`orange`/`red`, `isPostAdminRepeat`) rapor JSON'unda **yoktur**.
  3. `teacher` rolü `reports/index.php`'ye `403` ile engellenir; öğretmen ana paneli kendi özetini alabilmek için `records/index.php`, `students/index.php`, `observations/index.php` uç noktalarını veya öğretmen özet endpoint'ini gerektirir.

---

### 2.12. Dinamik Eşikler & Okul Ayarları (`status-engine.js`)

- **Mevcut Endpoint'ler:** **YOK** (Hiçbir ayar API'si mevcut değil).
- **Veritabanı Tablosu:** **YOK** (`schema.sql` içinde eşik/ayar tablosu bulunmuyor).
- **Şu Anki İstemci Durumu:** `js/status-engine.js` eşikleri yalnızca `localStorage` (`odis_thresholds_${schoolId}`) üzerinde saklamaktadır.
- **Gerekli Backend API'leri:**
  - `GET /backend/api/settings/thresholds.php` (Giriş yapmış kullanıcılar okuyabilir, `school_id = $user['schoolId']`)
  - `POST /backend/api/settings/thresholds.php` (CSRF + `admin`, eşik doğrulaması + `audit_logs`)
  - `POST /backend/api/settings/thresholds-reset.php` (CSRF + `admin`)

---

## 3. AŞAMA 2 MİMARİ KARARI VE ÇALIŞMA PLANI

1. **Mevcut PHP Sözleşmelerine Uyum:** İstemci katmanı (`js/api-client.js` ve modüller) hiçbir var olmayan endpoint'i varmış gibi çağırmayacak ve asla `IndexedDB`'ye fallback yapmayacaktır.
2. **Mevcut Şema ile Uyumlu PHP Güvenlik Düzeltmeleri:** Mevcut veritabanı tablolarını bozmadan (`Unknown column` riski doğurmadan) şu kritik PHP iyileştirmeleri güvenle yapılacaktır:
   - `students/show.php`: `support_cases` verisinin `teacher` rolüne sızmasını engelle (`['counselor', 'admin']` ile sınırla) ve `counselor` için `privateSessionNotes` ekle.
   - `records/index.php`, `observations/index.php`, `support-cases/index.php`, `admin-actions/index.php`, `reports/index.php`: Mevcut şema kolonlarıyla tam uyumlu eksik sunucu filtrelerini (`academic_year_id`, `status`, tarih aralığı vb.) ve `reports/index.php` içindeki akademik yıl özet izolasyonunu tamamla.
   - `records/create.php` ve `schools/index.php`, `students/index.php`: `ANSI_QUOTES` çift tırnak SQL uyumluluğunu düzelt ve `records/create.php`'de `duplicateReason` denetim kaydı desteğini ekle.
   - `students/import.php`: `academicYearId` okul aidiyetini doğrula ve varsayılan `'ay_default'` hatasını önle.
3. **Eksik Şema / Endpoint'ler:** Yeni tablolar/kolonlar gerektiren tüm eksik özellikler (`staff` CRUD, `academic_years` yazma/değiştirme, `school_thresholds` tablosu/API, `order_records` iptal talep iş akışı kolonları, `support_cases` `admin_result_note` kolonu, `observations` `category`/`location`) için `backend/database/migrations/draft_phase2_schema_extensions.sql` taslak dosyası hazırlanacak (ÇALIŞTIRILMAYACAK) ve ön yüz modüllerinde bu eksik uç noktalar tahmin edilmeden açıkça `"Backend API / Şema geçişi bekleniyor"` hatası fırlatacaktır.
4. **Güvenlik Kapısı:** Eksik endpoint ve şema geçişleri tamamlanıp canlı `odis_test` üzerinde doğrulanana kadar `ODIS_RUNTIME_STATUS.dataApiIntegrated = false` korunacaktır.
