# ODİS — AŞAMA 2: BACKEND VERİ API ENTEGRASYON RAPORU

**Tarih:** 28 Kasım 2026  
**Çalışma Dalı:** `feature/phase2-data-api-integration` (temel alınan dal: `feature/security-auth-hardening`)  
**Durum:** Kısmi REST API Geçişi Tamamlandı — Güvenlik Kapısı (`ODIS_RUNTIME_STATUS.dataApiIntegrated = false`) Aktif Korunuyor

---

## 1. YÖNETİCİ ÖZETİ

Aşama 2 çalışmasında ODİS istemci veri katmanı tarayıcı içi `IndexedDB` (`Database.*`) ve statik varsayılan listeler (`DEFAULT_SCHOOLS`, `DEFAULT_ACADEMIC_YEARS`) yerine merkezi `ApiClient` (`js/api-client.js`) üzerinden PHP 8 REST API uç noktalarına bağlanmıştır.

Mevcut MySQL veritabanı şemasına (`backend/database/schema.sql`) ve WampServer (`C:\wamp64\www\odis`) çalışma dizinine **hiçbir müdahale yapılmamış**, canlı veya test veritabanlarına (`odis` / `odis_test`) bağlanılmamış ve tarayıcıdaki eski IndexedDB verileri silinmemiştir.

---

## 2. MİMARİ DEĞİŞİKLİKLER VE MODÜL BAZLI DURUM

### 2.1. İstemci API Çekirdeği (`js/api-client.js`, `js/auth.js`, `index.html`, `sw.js`)
- `window.ApiClient` oluşturuldu (`get`, `post`, `put`, `patch`, `delete`, `request`, `notImplemented`, `ApiError`).
- Tüm istekler `credentials: 'same-origin'` ve `cache: 'no-store'` ile gönderilir.
- Yazma metotlarında (`POST`, `PUT`, `PATCH`, `DELETE`) `Auth.getCsrfToken()` ile `X-CSRF-Token` başlığı zorunlu kılındı.
- HTTP durum kodları deterministik ele alındı:
  - `401 Unauthorized` -> `Auth.invalidateLocalSession()` + `#login` yönlendirmesi
  - `419 CSRF Invalid` -> `Auth.invalidateCsrfToken()` + hata fırlatma (bir sonraki istek taze CSRF alır)
  - `403`, `404`, `409` (ör. mükerrer düzen kaydı uyarısı `isDuplicateWarning`), `422`, `429`, `5xx` ve ağ hataları (`NETWORK_ERROR`) -> Yapılandırılmış `ApiError` üretir; **hiçbir koşulda IndexedDB'ye geri dönüş yapılmaz**.
- `index.html` ve `sw.js` önbellek listesine `./js/api-client.js` eklendi.
- `js/ui.js` içindeki `initToasts()` fonksiyonunda DOM'da `#toast-container` zaten mevcutsa referansın `toastContainer` değişkenine atanmaması kaynaklı `null.appendChild` hatası giderildi.

### 2.2. Göç Edilen İstemci Veri Modülleri
| Modül | Geçiş Durumu | Bağlanan PHP API Uç Noktaları | IndexedDB / localStorage | `NOT_IMPLEMENTED` (501) Metodlar |
| :--- | :--- | :--- | :---: | :--- |
| `js/students.js` | **Taşındı** | `students/index.php`, `show.php`, `create.php`, `update.php`, `delete.php`, `import.php`, `records/index.php`, `admin-actions/index.php` | Tamamen kaldırıldı (`recentlyViewed` bellek içi, okul bazlı) | — |
| `js/records.js` (`Records`) | **Taşındı** | `records/index.php`, `create.php`, `cancel.php` | Tamamen kaldırıldı | `update`, `requestCancellation`, `reviewCancellation` |
| `js/records.js` (`Observations`) | **Taşındı** | `observations/index.php`, `create.php` | Tamamen kaldırıldı | `updateStatus` / `updateVerification`, `cancel` |
| `js/records.js` (`SupportCases`) | **Taşındı** | `support-cases/index.php`, `create.php`, `update.php` | Tamamen kaldırıldı (`counselor` dışına `privateSessionNotes` soyulur) | — |
| `js/schools.js` (`Schools`, `AcademicYears`) | **Taşındı** | `schools/index.php`, `academic-years/index.php` | `DEFAULT_SCHOOLS`, `DEFAULT_ACADEMIC_YEARS` ve `localStorage` kaldırıldı | `AcademicYears.create`, `setActiveYear`, `archive` (`selectViewingYear` bellek içi görünüm seçimi sunar) |
| `js/schools.js` (`Staff`) | **Kilitli (501)** | Sunucu uç noktası yok | Tamamen kaldırıldı | `getAll`, `getById`, `create`, `update`, `toggleStatus` |
| `js/schools.js` (`Audit`) | **Salt-Okunur** | `audit/index.php` (`limit` 1..100) | İstemci yazımı (`Audit.log`) kaldırıldı | `Audit.log` (sunucu zorunlu `write_audit()` kullanır) |
| `js/schools.js` (`Importer`) | **Kısmen Taşındı** | Öğrenci doğrulama ve aktarım: `students/index.php`, `import.php`, `update.php` | Tamamen kaldırıldı | `validateStaffImport`, `commitStaffImport` |
| `js/admin-actions.js` | **Taşındı** | `admin-actions/index.php`, `create.php` | Tamamen kaldırıldı | `update`, `cancel` |
| `js/dashboard.js` | **Taşındı** | `admin`/`counselor`: `reports/index.php`; `teacher`: `records/index.php` + `observations/index.php` | Tamamen kaldırıldı | — |
| `js/status-engine.js` | **Saf Kural + 501** | — | `localStorage` okuma/yazma tamamen kaldırıldı | `saveThresholds`, `resetThresholds` |

### 2.3. Görünüm Katmanı Güncellemeleri (`js/*.view.js`, `js/app.js`)
- `js/teacher.view.js` ve `js/counselor.view.js` içindeki `Schools.DEFAULT_SCHOOLS` referansları ve sabit Kaşif Kalkavan metin geri dönüşleri kaldırıldı.
- `js/admin.view.js`:
  - `#admin-school-select` çoklu okul değiştirici açılır menüsü kaldırıldı; yerine sunucu oturumundan gelen salt-bilgi `#admin-school-badge` eklendi.
  - `#admin-year-select` sunucu DB aktif yılını değiştirmek yerine `AcademicYears.selectViewingYear()` ile oturum içi arşiv görünüm filtresi olarak güncellendi.
  - `renderAdminStaff()` `Staff.getAll()` `NOT_IMPLEMENTED` hatasını yakalayıp bilgilendirici kilit kartı gösterir; `renderAdminReports()` rapor içindeki `Audit.log()` çağrısını kaldırdı ve `Staff.getAll().catch(() => [])` ile korundu.
  - `renderAdminThresholds()` içindeki eşik kaydetme/sıfırlama işleyicileri `try/catch` ile korundu.
- `js/student.view.js`: Destek vakalarında `sc.adminResultNote || sc.description || sc.notes` ve yalnızca `counselor` rolü için `sc.privateSessionNotes` gösterimi eklendi.
- `js/app.js`: `ODIS_RUNTIME_STATUS.dataApiIntegrated = false` ve `productionReady = false` olarak korundu; `pendingIndexedDbModules = []` ve eksik sunucu gereksinimlerini açıkça belgeleyen `pendingBackendEndpoints` alanı güncellendi.

---

## 3. MEVCUT ŞEMA İLE UYUMLU PHP BACKEND DÜZELTMELERİ

Mevcut MySQL tablolarını değiştirmeden (`backend/database/schema.sql` ile %100 uyumlu kalarak) uygulanan PHP düzeltmeleri:

1. **`backend/api/students/show.php`**: `support_cases` sorgusu yalnızca `['counselor', 'admin']` rolleriyle sınırlandı (`teacher` rolüne veri sızıntısı önlendi) ve `counselor` rolü için `counseling_session_notes` tablosundan `privateSessionNotes` eklendi.
2. **`backend/api/students/import.php`**: `academicYearId` boş ise son tanımlı akademik yıl çözümü yapılıp sahte `'ay_default'` uydurması kaldırıldı; dolu ise `$user['schoolId']` aidiyeti doğrulanıyor.
3. **`ANSI_QUOTES` SQL Uyumluluğu**: `students/index.php`, `schools/index.php`, `records/create.php`, `records/cancel.php`, `observations/create.php`, `support-cases/create.php` dosyalarındaki çift tırnaklı SQL string sabitleri tek tırnağa çevrildi.
4. **`backend/api/records/create.php`**: `studentId` boşluk ve `strtotime($dateTime)` geçerlilik kontrolleri eklendi; `isDuplicateConfirmed = true` durumunda `duplicateReason` audit günlüğüne (`CONFIRM_DUPLICATE_RECORD`) işleniyor.
5. **Sunucu Tarafı Filtreleme ve Akademik Yıl İzolasyonu**:
   - `records/index.php`: `academic_year_id`, `status`, `include_cancelled`, `created_by`, `class`, `date_from`, `date_to`, `repeat_only`, `q`, `mine`, `limit` filtreleri eklendi (varsayılan `status != 'cancelled'`).
   - `observations/index.php`: `academic_year_id`, `verification_status`, `limit` filtreleri eklendi.
   - `support-cases/index.php`: `academic_year_id`, `student_id`, `status` filtreleri eklendi.
   - `admin-actions/index.php`: `academic_year_id` ve `limit` filtreleri eklendi.
   - `reports/index.php`: `academic_year_id` filtresi tüm özet sayaçlara, `trend`, `cases` ve yeni eklenen `summary.todayOrderCount` ile `summary.repeatOrderStudentCount` alanlarına uygulandı.

---

## 4. TASLAK ŞEMA GENİŞLETME DOSYASI (ÇALIŞTIRILMADI)

Yeni uç noktalar için ileriki aşamada (önce `odis_test` üzerinde) incelenip uygulanmak üzere taslak DDL betiği oluşturuldu:
- [`backend/database/migrations/draft_phase2_schema_extensions.sql`](file:///C:/Users/Kose/.gemini/antigravity-ide/scratch/odis/odis-analysis/backend/database/migrations/draft_phase2_schema_extensions.sql) (`DRAFT ONLY — DO NOT RUN IN PHASE 2`):
  - `order_records`: `'cancellation_requested'` durumu, `duplicate_reason`, iptal talep/karar alanları
  - `observations`: `category`, `location`, `status`, iptal alanları
  - `support_cases`: `observation_id`, `assigned_to_id`, `assigned_to_name`, `counselor_recommendation`, `admin_result_note`, `follow_up_date`, `archived_at`
  - `admin_actions`: `status`, iptal alanları
  - `staff`: `phone`, `email`, `duty_day`
  - `school_thresholds`: okula özel tekrar eşikleri tablosu

---

## 5. AÇIK RİSKLER VE CANLI YAYIN ÖNCESİ KOŞULLAR

`ODIS_RUNTIME_STATUS.dataApiIntegrated = false` kilidinin kaldırılabilmesi için aşağıdaki koşullar **zorunludur**:
1. Eksik PHP uç noktalarının (`staff/*`, `academic-years/create|set-active|archive.php`, `settings/thresholds.php`, `records/request-cancel|review-cancel|update.php`, `observations/update|cancel.php`, `admin-actions/update|cancel.php`) geliştirilmesi.
2. Taslak SQL şemasının kontrollü yedekleme sonrasında önce `odis_test` veritabanına uygulanması.
3. Gerçek PHP 8 + Apache + MySQL (`odis_test`) ortamında uçtan uca HTTP oturum, CSRF, KVKK ve çoklu okul yalıtım testlerinin geçirilmesi.
