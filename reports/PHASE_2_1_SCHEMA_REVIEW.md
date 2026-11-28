# ODİS — AŞAMA 2.1: VERİTABANI ŞEMA İNCELEMESİ VE MİGRATİON TASLAĞI RAPORU

**Tarih:** 28 Kasım 2026  
**Temel Alınan Şema:** [`backend/database/schema.sql`](file:///C:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/schema.sql)  
**İleri Geçiş Taslağı (ÇALIŞTIRILMADI):** [`backend/database/migrations/draft_phase2_schema_extensions.sql`](file:///C:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/migrations/draft_phase2_schema_extensions.sql)  
**Geri Alma Taslağı (ÇALIŞTIRILMADI):** [`backend/database/migrations/rollback_phase2_schema_extensions.sql`](file:///C:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/migrations/rollback_phase2_schema_extensions.sql)

---

## 1. MEVCUT `schema.sql` İLE UYUMLULUK VE EKLENEN ALANLAR

| Tablo | Mevcut Eksiklik | Eklenen Kolonlar / Tablo Tanımı | Varsayılan / Mevcut Veri Koruması |
| :--- | :--- | :--- | :--- |
| `order_records` | İptal talep iş akışı (`cancellation_requested`) ve `duplicate_reason` alanı eksik | `status` ENUM içine `'cancellation_requested'`; `duplicate_reason`, `cancelled_by_name`, `cancellation_requested_by_id`, `cancellation_requested_by_name`, `cancellation_requested_at`, `cancellation_decision`, `cancellation_decision_notes`, `cancellation_reviewed_by_id`, `cancellation_reviewed_by_name`, `cancellation_reviewed_at` | Var olan `'active'` ve `'cancelled'` satırları değiştirilmez; tüm yeni alanlar `NULL` uyumludur |
| `observations` | Kategori, konum ve soft-delete durumu eksik | `category`, `location`, `status ENUM('active','cancelled') DEFAULT 'active'`, `cancel_reason`, `cancelled_by_id`, `cancelled_at` | Mevcut tüm gözlem kayıtları otomatik olarak `status = 'active'` kalır; `category`/`location` `NULL` başlar |
| `support_cases` | İdari sonuç notu, takip tarihi, rehber önerisi ve arşiv alanları eksik | `observation_id`, `assigned_to_id`, `assigned_to_name`, `counselor_recommendation`, `admin_result_note`, `follow_up_date`, `archived_at`, `archived_by_id`, `archive_reason` | Mevcut vakalarda tüm yeni alanlar `NULL` kalır; gizli seans notları `counseling_session_notes` içinde ayrı tutulmaya devam eder |
| `admin_actions` | İşlem iptal alanları ve `updated_at` kolonu eksik | `status ENUM('active','cancelled') DEFAULT 'active'`, `cancelled_by_id`, `cancelled_at`, `cancel_reason`, `updated_at` | Mevcut tüm işlemler `status = 'active'` kalır |
| `staff` | Rol enumu, telefon, e-posta ve nöbet günü eksik | `role ENUM('teacher','counselor','admin') DEFAULT 'teacher'`, `phone`, `email`, `duty_day` | Mevcut kayıtların `role` değeri önce bağlı `users.role` ve ardından `role_label` anahtar kelimeleriyle bozmadan doldurulur |
| `school_thresholds` | Okula özel tekrar eşik tablosu hiç yok | `CREATE TABLE IF NOT EXISTS school_thresholds` (9 eşik kolonu + `post_admin_window_days DEFAULT 30` + `updated_by_id`) | Yeni tablo oluşturulur; kaydı olmayan okullar sistem varsayılanlarını kullanır |

---

## 2. FOREIGN KEY İLİŞKİLERİ VE İNDEKS TASARIMI

- **Foreign Key (FK) Kararları:**
  - Kullanıcı referansı taşıyan denetim/sorumlu alanları (`cancellation_requested_by_id`, `cancellation_reviewed_by_id`, `cancelled_by_id`, `assigned_to_id`, `archived_by_id`, `updated_by_id`) **`ON UPDATE CASCADE ON DELETE SET NULL`** olarak bağlandı; böylece bir personel/idareci hesabı silinse dahi geçmiş disiplin/gözlem kayıtları kaybolmaz.
  - `support_cases.observation_id -> observations(id)` **`ON UPDATE CASCADE ON DELETE SET NULL`** ile opsiyonel bağlandı.
  - `school_thresholds.school_id -> schools(id)` **`ON UPDATE CASCADE ON DELETE RESTRICT`** ve `UNIQUE KEY uq_school_thresholds_school (school_id)` ile okul başına tek ayar satırı zorunlu kılındı.
- **İndeks (Index) Değerlendirmesi:**
  - `order_records`: `idx_record_cancel_workflow (school_id, status, cancellation_decision)` — bekleyen iptal onay listesini (`status = 'cancellation_requested'`) tam tablo taraması olmadan çeker.
  - `observations`: `idx_obs_school_row_status (school_id, status)` ve `idx_obs_school_category (school_id, category)` — aktif gözlem sorgularını hızlandırır.
  - `support_cases`: `idx_case_followup (school_id, follow_up_date)` ve `idx_case_archived (school_id, archived_at)` — yaklaşan rehberlik takipleri ve arşiv filtrelerini hızlandırır.
  - `admin_actions`: `idx_action_school_status (school_id, status)` — iptal edilmemiş işlemleri filtreler.
  - `staff`: `idx_staff_school_active (school_id, active)` ve `idx_staff_school_role (school_id, role)` — isteğe bağlı e-posta tekilliği yerine `NULL`-güvenli performans indeksleri tercih edilmiştir.

---

## 3. TEKRARLI ÇALIŞTIRMA GÜVENLİĞİ (IDEMPOTENCY) VE GERİ ALMA STRATEJİSİ

- **MySQL 8.4 İdempotency:** MySQL 8.4 sözdiziminde `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` bulunmadığından migration betiği `INFORMATION_SCHEMA.COLUMNS`, `STATISTICS` ve `TABLE_CONSTRAINTS` tablolarını `DATABASE()` kapsamında sorgulayan geçici yordamlar (`odis_add_col_if_missing`, `odis_add_idx_if_missing`, `odis_add_fk_if_missing`, `odis_upgrade_order_record_status`) kullanır ve betik sonunda bu yordamları temizler. Yarım kalmış veya ikinci kez çalıştırılan bir geçişte hata vermez.
- **Geri Alma (`rollback_phase2_schema_extensions.sql`):** Tüm FK, indeks, kolon ve `school_thresholds` tablosunu ters bağımlılık sırasıyla ve `INFORMATION_SCHEMA` kontrolüyle güvenli biçimde kaldırır. `order_records.status` daraltılmadan önce varsa `'cancellation_requested'` satırlarını veri kaybını önlemek için `'active'` durumuna çeker (`SET` hatasını önler).
- **Uygulama Şartı:** Bu aşamada canlı (`odis`) veya test (`odis_test`) veritabanlarında **çalıştırılmamıştır**. İleri aşamada tam `mysqldump` yedeği sonrası önce `odis_test` üzerinde denenmelidir.
