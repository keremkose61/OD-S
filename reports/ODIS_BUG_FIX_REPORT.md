# ODİS — HATA TESPİT VE DÜZELTME RAPORU (BUG FIX REPORT)

**Tarih:** 1 Aralık 2026  
**Depo:** `odis-analysis` (`feature/phase3-security-e2e-audit`)  
**Özet:** Aşama 5 denetimi sırasında **19 doğrulanmış hata ve tutarsızlık** tespit edilip kod bazında giderilmiştir.

---

## 1. DÜZELTİLEN HATALAR ENVANTERİ

### 1.1. Backend (PHP 8.3) Düzeltmeleri

| ID | Dosya | Kök Neden (Tespit Edilen Hata) | Uygulanan Düzeltme |
|---|---|---|---|
| **BUG-01** | `backend/src/bootstrap.php`, `backend/src/http.php` | `display_errors` kapalı değildi; `Database::connection($config)` veya beklenmeyen `Throwable` fırladığında HTML/PDO hata mesajı JSON yanıtını bozabiliyordu; `http.php` içinde `503` durum metni yoktu. | `ini_set('display_errors','0')`, `ini_set('display_startup_errors','0')`, genel JSON `set_exception_handler`, DB bağlantısında `try/catch -> HTTP 503` ve `X-Content-Type-Options: nosniff` eklendi. |
| **BUG-02** | `backend/api/students/import.php` | `catch (Throwable $e)` bloğu HTTP 500 JSON yanıtında `. $e->getMessage()` döndürüyor, `$pdo->inTransaction()` kontrolü yapmadan `rollBack()` çağırıyor ve `commit()` işlemini `write_audit()` öncesinde yapıyordu. | `staff/import.php` ile uyumlu `$manageTx` + `$pdo->inTransaction()` güvenli rollback, `write_audit()` sonrası commit, `error_log(...)` ve ham istisna metnini gizleyen jenerik JSON hata mesajı uygulandı. |
| **BUG-03** | `backend/api/records/index.php` | `cancelledBy` (`cancelled_by_name`), `cancellationReviewedBy` ve `cancellationReviewedAt` alanları SQL SELECT listesinde yoktu. | Kolon varlık kontrolüne bu alanlar eklendi ve API çıktısına dahil edildi. |
| **BUG-04** | `backend/api/students/show.php` | `order_records` sorgusu iptal iş akışı/tekrar onay kolonlarını döndürmüyordu; `admin_actions` sorgusu `status != 'cancelled'` filtresini uygulamıyordu. | İptal iş akışı kolonları `odis_has_columns` ile eklendi; iptal edilmiş `admin_actions` kayıtları `show.php` çıktısından filtrelendi. |
| **BUG-05** | `backend/api/records/create.php` | İstemciden gönderilen `academicYearId` yok sayılıyor (yalnızca öğrencinin başlangıç yılı yazılıyordu); mükerrerlik kontrolü ile insert ayrı transaction güvencesinde değildi; yanıt nesnesinde `duplicateReason` dönmüyordu. | Okul kapsamlı `academicYearId` doğrulaması eklendi, 1000 karakter gerekçe sınırı getirildi, atomik transaction bloğu içine alındı. |
| **BUG-06** | `backend/api/academic-years/index.php` | `WHERE active = 1` sabiti nedeniyle arşivlenmiş yıllar idareci yönetim ekranı tarafından bile listelenemiyordu. | Yalnızca `admin` rolü için `?include_archived=1` parametresi eklendi; diğer roller/varsayılan davranış korundu. |
| **BUG-07** | `backend/api/observations/create.php` | `dateTime`, `verificationStatus` ve `needsCounseling` parametreleri yok sayılıyordu; UI'daki `'observed'` anahtarı MySQL ENUM ile uyumsuzdu. | Tarih doğrulaması, `'observed' => 'verified'` eşlemesi ve aynı transaction içinde `needsCounseling=true` olduğunda `support_cases` başvurusu üretimi eklendi. |
| **BUG-08** | `backend/api/support-cases/create.php` | Frontend'den gelen `status` (`new`, `pending_evaluation`, `unconfirmed` vb.) alanını okumuyor, her vakayı `'open'` açıyor ve try/catch transaction kullanmıyordu. | Durum eşleme tablosu + atomik transaction + tam yanıt alanları eklendi. |

### 1.2. Frontend İş Mantığı & Görünüm (JS ES6) Düzeltmeleri

| ID | Dosya | Kök Neden | Uygulanan Düzeltme |
|---|---|---|---|
| **BUG-09** | `js/status-engine.js` | (a) Kırmızı aynı-kategori penceresinde `thresholds.redSameCatDays` yerine sabit `30` gün kullanılıyordu; (b) `adminActions` içindeki `status === 'cancelled'` kayıtlar filtrelenmiyordu; (c) `postAdminWindowDays` hiç uygulanmıyordu; (d) `renderStatusPill` içinde tek tırnak (`'`) kaçışsız `onclick` üretiyordu; (e) `showStatusModal` sabit sayılar yazıyordu. | Dinamik `redSameCatDays`, aktif idari işlem filtresi, `diffDaysAfterAction <= postAdminWindowDays` denetimi, `%27` / HTML kaçışı ve dinamik modal açıklamaları uygulandı. |
| **BUG-10** | `js/records.js`, `js/students.js`, `js/schools.js` | (a) `createBatchOrderRecords` tekrarlanan kategori ID'lerini tekilleştirmiyordu; (b) `createObservation` tarih/doğrulama/sevk alanlarını atlıyordu; (c) `updateSupportCaseStatus` 9 destek durumunun çoğunu eşlemiyor ve `counselorRecommendation` göndermiyordu; (d) Düz PHP iptal alanları (`cancellationRequestedBy` vb.) normalize edilmiyordu; (e) `resolved` destek vakaları `active` sayılabiliyordu. | `normalizeOrderRecord`, `[...new Set()]` kategori tekilleştirme, tam destek durum haritası, `includeArchived` opsiyonu ve `resolved` filtresi eklendi. |
| **BUG-11** | `js/admin.view.js` | **Kritik HTML Bozulması (Satır 380–397):** `.stats-grid` dışında fazladan kopyalanmış 2 adet yetim `<div class="stat-card">` ve stray `</div>` bulunuyordu. | Yetim DOM bloğu ve fazladan kapanış etiketi tamamen temizlendi (4 `.stat-card` doğrulandı). |
| **BUG-12** | `js/admin.view.js` | Yeni bir okulda aktif yıl yoksa `activeYear.code` `TypeError` hatası veriyordu. | `activeYear?.code || 'Tüm Dönemler'` null korumaları eklendi; fallback RBAC (`!Auth.canManageSystem()`) güvencesi kondu. |
| **BUG-13** | `js/admin.view.js` | (a) `renderAdminCancellations` yalnızca nested `cancellationRequest`/`cancellationApproval` okuyordu; (b) `renderAdminAudit` `detailsText` yerine ham JSON `l.details` yazıyordu ve Aşama 2/5 action badge'lerini tanımıyordu. | Çift uyumlu alan okuma, `l.detailsText || l.details` + `UI.escapeHtml(l.action)`, genişletilmiş badge sözlüğü uygulandı. |
| **BUG-14** | `js/admin.view.js` | Eşik ayarlarında `parseInt(val, 10) || 2` kullanıldığı için **`0` girilemiyordu**; `postAdminWindowDays` input'u yoktu; istemci doğrulaması yoktu; yönetici yıl oluşturma/arşivleme/aktif yapma modalı yoktu. | `parseIntStrict`, `#th-post-admin-window` input'u, tutarlılık validasyonu ve `showManageAcademicYearsModal()` eklendi. |
| **BUG-15** | `js/admin.view.js` | Bölüm değişiminde (`renderAdminSection`) eski tablo/içerik yükleme tamamlanana kadar ekranda kalıyordu. | `UI.showLoading(body)` eklendi. |
| **BUG-16** | `js/teacher.view.js` | Kayıt formunda `executeSave` catch bloğu sunucu 409 `isDuplicateWarning` uyarısını modal olarak açmıyordu; çift-tıklamayı engelleyen buton kilidi yoktu. | Buton `disabled` kilidi, kategori `[...new Set()]` tekilleştirme ve 409 modal fallback akışı eklendi. |
| **BUG-17** | `js/student.view.js` | İptal gerekçesi/onaylayan gösterimi düz alanlara geri düşmüyordu; destek tabı `undefined` olabilen `sc.notes` alanını okuyordu; action ID'leri escape edilmiyordu. | Düz+nested iptal metni, `privateSessionNotes`/`adminResultNote`/`counselorRecommendation` KVKK-uyumlu gösterimi ve `UI.escapeHtml` eklendi. |
| **BUG-18** | `js/counselor.view.js` | Danışman üst çubuğu tüm rehberlik kullanıcıları için avatar harfini `{ firstName: 'Selin', lastName: 'Danışman' }` olarak sabitliyordu. | Oturum açan kullanıcının `displayName` bilgisinden dinamik baş harf üretimi eklendi. |

### 1.3. Responsive & CSS (`css/components.css`, `css/responsive.css`) Düzeltmeleri

| ID | Dosya(lar) | Kök Neden | Uygulanan Düzeltme |
|---|---|---|---|
| **BUG-19** | `css/components.css`, `css/responsive.css`, `js/teacher.view.js`, `js/student.view.js`, `js/admin.view.js` | Tarih/saat (`1fr 1fr`), gözlem yer/tarih (`2fr 1fr 1fr`), aksiyon butonları ve dashboard iki kolon grid'i inline `style="..."` tanımlandığından 375px–768px ekranlarda kırılmıyordu; `.tabs` ve `.admin-topbar` mobil taşma riski taşıyordu. | `.form-grid-2`, `.form-grid-3`, `.action-buttons-row`, `.content-grid-dashboard` sınıfları ve `@media (max-width: 768px)` altında `1fr` kırılımları, yatay kaydırmalı `.tabs`, 44px dokunmatik buton/sekme yüksekliği eklendi; 5 çözünürlükte (`1920`, `1366`, `768`, `390`, `375`) `0` yatay taşma tarayıcıda doğrulandı. |
