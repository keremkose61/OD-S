# ODİS — VERİTABANI ŞEMA VE MİGRATION İNCELEME RAPORU

**Tarih:** 1 Aralık 2026  
**İncelenen Veritabanı (Salt-Okunur):** `odis_test` (MySQL 8.4)  
**Hedef Tasarım Dosyaları:**  
- `backend/database/schema.sql` (13 temel InnoDB tablo)  
- `backend/database/migrations/draft_phase2_schema_extensions.sql` & `rollback_phase2_schema_extensions.sql`  
- `backend/database/migrations/draft_phase5_schema_hardening.sql` & `rollback_phase5_schema_hardening.sql` (**YENİ — ÇALIŞTIRILMADI**)

---

## 1. MEVCUT `odis_test` DURUMU (SALT-OKUNUR GÖZLEM)

Aşama 5 denetiminde canlı `odis` veritabanına kesinlikle bağlanılmamış; `odis_test` ve `odis_drill` üzerinde hiçbir yazma veya DDL işlemi icra edilmemiştir. `tests/helpers/db-query.php` ile yapılan salt-okunur şema sorgusunda:

- **`odis_test` tablo sayısı:** **14** (`schools`, `users`, `login_attempts`, `audit_logs`, `academic_years`, `classes`, `students`, `order_records`, `observations`, `support_cases`, `counseling_session_notes`, `admin_actions`, `staff`, `school_thresholds`).
- **Aşama 2.1 Kolonları:** `order_records` üzerinde `duplicate_reason`, `cancellation_requested_by_*`, `cancellation_decision`, `cancellation_reviewed_*` ve `support_cases` üzerinde `admin_result_note`, `follow_up_date`, `archived_at`, `counselor_recommendation` kolonlarının `odis_test`'te halihazırda uygulanmış olduğu doğrulanmıştır.
- **Karakter Seti & Motor:** Tüm tablolar InnoDB, `utf8mb4` / `utf8mb4_unicode_ci` standardındadır.

---

## 2. ŞEMA TASARIMI VE BÜTÜNLÜK DEĞERLENDİRMESİ

### 2.1. İlişkisel Bütünlük (Foreign Keys & Multi-Tenancy)
- Okul izolasyonu temel kolon `school_id` üzerinden tüm varlık tablolarında `CONSTRAINT ... FOREIGN KEY (school_id) REFERENCES schools (id) ON UPDATE CASCADE ON DELETE RESTRICT` ile korunmaktadır.
- Akademik yıl, öğrenci ve destek vakaları `ON DELETE RESTRICT` ile kazara silinmelere karşı korunmuştur; soft-delete (`students.active=0`, `order_records.status='cancelled'`, `admin_actions.status='cancelled'`, `observations.status='cancelled'`, `academic_years.active=0`) modeli benimsenmiştir.
- Kullanıcı silinmesi halinde tarihçenin bozulmaması için `created_by_id`, `cancelled_by_id`, `user_id` alanlarında `ON DELETE SET NULL` ve denormalize isim (`created_by_name`, `cancelled_by_name`) tutulmaktadır.

### 2.2. `audit_logs` Değiştirilemezlik (Append-Only) İncelemesi
- Uygulama katmanında (`backend/api/audit/index.php` + `write_audit()` in `auth.php`) denetim kütüğüne yönelik hiçbir `UPDATE` veya `DELETE` ucu yoktur.
- `BEFORE UPDATE` MySQL trigger'ı eklenmesi değerlendirilmiş, ancak `fk_audit_user` (`ON DELETE SET NULL`) kısıtıyla çakışma riski nedeniyle trigger eklenmemesi daha güvenli görülmüştür. Bunun yerine üretim DB kullanıcısına `audit_logs` üzerinde yalnızca `SELECT, INSERT` yetkisi (Least Privilege DB Grant) verilmesi önerilir.

### 2.3. Tespit Edilen Eksik İndeksler ve ENUM Tutarsızlığı
1. **Aynı Gün + Aynı Kategori Mükerrerlik Sorgusu:** `order_records` üzerinde `(school_id, student_id, category, status, recorded_at)` bileşik indeksi yoktu (`students` veya `category` tekil indeksleri tarama yapıyordu).
2. **Öğretmen "Benim Kayıtlarım" Sorgusu:** `(school_id, created_by_id, recorded_at)` indeksi eksikti.
3. **Aktif Öğrenci Listesi:** `(school_id, active, class_name)` bileşik indeksi eksikti.
4. **Akademik Yıl & Destek Vaka Sorguları & Audit:** `academic_years (school_id, active, is_current, code)`, `support_cases (school_id, academic_year_id, status, opened_at)`, `audit_logs (school_id, entity_type, entity_id, created_at)` indeksleri yoktu.
5. **`observations.verification_status` ENUM Uyumsuzluğu:** `schema.sql` ENUM listesi `('reported','investigating','verified','dismissed')` iken JS sözlüğü (`SeedData.VERIFICATION_STATUSES`) `'observed'` değerini sunmaktadır. Aşama 5 PHP katmanı şu an `'observed' => 'verified'` dönüştürmesiyle veri kaybını önlemektedir; DB katmanında doğrudan saklama için ENUM güncellemesi taslağa eklenmiştir.

---

## 3. UYGULANAN AŞAMA 5 MİGRATION, ROLLBACK VE İZOLE DEMO DOĞRULAMASI

Kullanıcı onayı alındıktan sonra `odis` (canlı) veritabanına dokunulmadan şu işlemler başarıyla icra edilmiştir:

- **Tam Yedek (`odis_test` öncesi):** `backups/odis_test_phase5_pre_migration_20261201.sql` (`208.380` bayt, SHA-256: `0C1EA9A74A3CDEC7F5FEAEA5A40B7ECC7142E899F54873D59AADBEED6BF2E3CB`).
- **İleri-Geri-İleri Migration Testi (`odis_test`):**
  1. [draft_phase5_schema_hardening.sql](file:///c:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/migrations/draft_phase5_schema_hardening.sql) uygulandı: 6 bileşik indeks ve `observations.verification_status` `enum('reported','observed','investigating','verified','dismissed')` doğrulandı.
  2. [rollback_phase5_schema_hardening.sql](file:///c:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/migrations/rollback_phase5_schema_hardening.sql) uygulandı: 6 indeks `0` kalan olarak kaldırıldı, ENUM eski haline döndü.
  3. İleri betik üst üste **2 kez** çalıştırıldı: idempotency hatasız geçti.
- **İzole Demo Şeması (`odis_demo`) Kurulumu:**
  - `schema.sql` + `draft_phase2_schema_extensions.sql` + `draft_phase5_schema_hardening.sql` uygulandı.
  - En az yetkili `'odis_demo_user'@'127.0.0.1'` & `'localhost'` yalnızca `odis_demo.*` üzerinde `SELECT, INSERT, UPDATE, DELETE` izniyle oluşturuldu; PHP ile `odis.schools` ve `odis_test.schools` erişim denemelerinin MySQL düzeyinde `Access denied` ile engellendiği doğrulandı.
  - [seed_demo_data.php](file:///c:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/seed_demo_data.php) (`ODIS_ENV=demo`) ile 3 sentetik okul, 5 sentetik kullanıcı, 7 sentetik öğrenci, 12 düzen kaydı, 1 gözlem ve 1 KVKK gizli vaka yüklendi.
- **Canlı `odis` Veritabanı:** Dokunulmadı (`productionReady = false`; canlı migration ayrı idari/kurul onayı beklemektedir).
