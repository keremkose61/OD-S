# ODİS — AŞAMA 2: VERİ GEÇİŞİ, YEREL VERİ KORUMA VE GERİ ALMA PLANI

**Tarih:** 28 Kasım 2026  
**Dal:** `feature/phase2-data-api-integration`

---

## 1. MEVCUT TARAYICI INDEXEDDB VERİLERİNİN KORUNMASI

Aşama 1 ve Aşama 2 sürecinde istemci veri modülleri (`students.js`, `records.js`, `schools.js`, `admin-actions.js`, `dashboard.js`) `Database.*` çağrılarından tamamen arındırılmış olsa da `js/database.js` dosyası korunmuştur ve **mevcut kullanıcı tarayıcılarındaki `odis_db` (IndexedDB) deposu hiçbir şekilde silinmez veya üzerine yazılmaz**:
- Otomatik `indexedDB.deleteDatabase()` veya `Database.clear()` çağrısı eklenmemiştir.
- `sw.js` precache listesi ve `js/app.js` yalnızca veri kaynağını sunucuya yönlendirir; yerel tarayıcı depolarına dokunmaz.
- Gerçek okul ortamında önceki prototip sürümünü kullanmış cihazlar varsa, veriler salt-okunur kurtarma/aktarım için cihazda saklı kalır.

---

## 2. MANUEL INDEXEDDB -> MYSQL AKTARIM STRATEJİSİ (GEREKTİĞİNDE)

Canlıya geçiş öncesi bir cihazda yalnızca tarayıcı `IndexedDB` içinde kalmış pilot verilerin MySQL veritabanına aktarılması gerekiyorsa kontrollü şu adımlar izlenmelidir:

1. **Veri Dışa Aktarımı (Tarayıcı Konsolundan Salt-Okunur):**
   - Yetkili yönetici cihazda tarayıcı DevTools üzerinden `Database.open()` ardından `students`, `order_records`, `observations`, `support_cases`, `admin_actions` depolarını JSON dosyası olarak dışa alır.
2. **Temizlik ve Doğrulama:**
   - Eski prototip demo verileri (`SeedData` kimlikleri) gerçek öğrenci/kayıtlardan ayrıştırılır.
   - Öğrenci numaraları ve sınıf adları (`student_no`, `class_name`) aktif okul `school_id` ve `academic_year_id` kayıtlarıyla eşleştirilir.
   - `support_cases` içindeki özel rehberlik notları ayrıştırılarak yalnızca `counseling_session_notes` tablosuna ve yetkili `counselor` kullanıcı kimliğine bağlanır (`admin_result_note` alanı ile karıştırılmaz).
3. **Kontrollü Yükleme:**
   - Öğrenciler mevcut `POST /backend/api/students/import.php` uç noktası veya kontrollü tek seferlik CLI içe aktarım betiği ile önce `odis_test` üzerinde denenir, doğrulama sonrası canlı `odis` veritabanına alınır.

---

## 3. ŞEMA GENİŞLETME VE EKSİK ENDPOINT GEÇİŞ SIRASI

[`backend/database/migrations/draft_phase2_schema_extensions.sql`](file:///C:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/migrations/draft_phase2_schema_extensions.sql) dosyasının uygulanma sırası:

1. **Yedek Alma:** Canlı (`odis`) ve test (`odis_test`) veritabanlarının tam `mysqldump` yedeği alınır (Aşama 4.3-B protokolü).
2. **`odis_test` Üzerinde Uygulama:** Taslak SQL yalnızca `odis_test` veritabanında çalıştırılır ve tüm FK/index uyumluluğu doğrulanır.
3. **Eksik PHP API Uç Noktalarının Geliştirilmesi:**
   - `staff/*` (`index.php`, `create.php`, `update.php`, `status.php`, `import.php`)
   - `academic-years/*` (`create.php`, `set-active.php`, `archive.php`)
   - `settings/thresholds.php` (GET/POST/reset)
   - `records/update.php`, `records/request-cancel.php`, `records/review-cancel.php`
   - `observations/show.php`, `observations/update.php`, `observations/cancel.php`
   - `admin-actions/update.php`, `admin-actions/cancel.php`
4. **İstemci Stublarının Açılması:** İlgili uç noktalar hazır oldukça `ApiClient.notImplemented(...)` çağrıları gerçek REST çağrılarıyla değiştirilir.
5. **Canlı Entegrasyon Doğrulaması ve Kapı Açılışı:** WampServer / test ortamında tüm canlı API ve KVKK testleri geçtikten sonra `ODIS_RUNTIME_STATUS.dataApiIntegrated = true` olarak güncellenir.

---

## 4. GERİ ALMA (ROLLBACK) PLANI

- **Git Katmanı:** Tüm Aşama 2 değişiklikleri `feature/phase2-data-api-integration` dalında izoledir; `feature/security-auth-hardening` ve `main` dallarına dokunulmamıştır. Geri alma için önceki `feature/security-auth-hardening` commit'ine (`85ada494a1783891d71319bf245e81c7fca5c120`) dönülmesi yeterlidir.
- **WampServer:** `C:\wamp64\www\odis` çalışma dizinine hiçbir dosya kopyalanmadığı için mevcut çalışan ortam etkilenmemiştir.
- **Veritabanı:** Taslak migration betiği çalıştırılmadığı için şema değişikliği yoktur ve DB rollback gerekmez.
