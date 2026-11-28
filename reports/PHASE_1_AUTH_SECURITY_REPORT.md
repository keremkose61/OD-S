# ODİS — AŞAMA 1: AUTHENTICATION HARDENING GÜVENLİK RAPORU

**Tarih:** 28 Kasım 2026  
**Dal (Branch):** `feature/security-auth-hardening` (temel alınan dal: `main` @ `bcb4441`)  
**Depo:** `https://github.com/keremkose61/OD-S`  
**Genel Üretim Hazırlık Durumu:** **ÜRETİM KULLANIMINA HAZIR DEĞİL (NOT PRODUCTION-READY)**

---

## 1. YÖNETİCİ ÖZETİ

Bu aşamada, ODİS istemci tarafında yer alan tüm demo hesaplar, sabit demo şifreleri, çevrimdışı oturum düşüş (fallback) mekanizmaları ve `localStorage` tabanlı sahte oturum doğrulamaları kaldırılarak **yalnızca PHP 8 + MySQL oturum tabanlı kimlik doğrulaması** tek geçerli yöntem haline getirilmiştir.

Güvenlik ve veri bütünlüğü açısından kritik bulgu: **Kimlik doğrulama ve yönlendirici katmanı sertleştirilmiş olmakla birlikte, öğrenci, düzen kaydı, gözlem, rehberlik vakası ve okul modülleri (`students.js`, `records.js`, `schools.js`, `admin-actions.js`, `dashboard.js`) hâlâ istemci tarafında `IndexedDB` kullanmaktadır.** Yetkisiz veya API'ye taşınmamış yerel verilerin gerçek üretim verisi gibi görünmesini önlemek amacıyla korumalı veri ekranları Aşama 2 veri API entegrasyonu tamamlanana kadar geçici olarak kilitlenmiştir.

---

## 2. YAPILAN DEĞİŞİKLİKLER VE KALDIRILAN DEMO MEKANİZMALARI

### 2.1. Kaldırılan Demo Giriş ve Sahte Oturum Mekanizmaları
- `js/auth.js`:
  - `DEMO_USERS` dizisi (6 demo hesabı ve sabit `odis123` şifresi) tamamen kaldırıldı.
  - `loginLocalDemo()` fonksiyonu ve çevrimdışı/demo login fallback mantığı tamamen kaldırıldı.
  - Node.js ortamında sabit demo şifreleriyle senkron oturum açma ve `'mock_node_csrf_token'` sahte belirteci döndürme yolu kapatıldı.
  - Modül yüklenirken `localStorage.getItem('odis_auth')` okuma, oturum başarılı olduğunda `localStorage.setItem('odis_auth', ...)` yazma ve `initSession()` içinde ağ hatasında `localStorage`'dan oturum kurtarma blokları tamamen silindi.
  - Giriş ve kimlik doğrulama akışından bağımsız olarak her açılışta ve oturum başarısızlıklarında `odis_auth` ve `odis_active_school_id` anahtarları `clearLegacyClientStorage()` ile proaktif olarak temizlenmektedir.
- `js/teacher.view.js`:
  - Giriş formundaki varsayılan `value="ogretmen"` ve `value="odis123"` değerleri temizlendi.
  - Tek tıkla demo rol/okul dolduran `#login-role-tabs` ve `.demo-quick-section` (5 hızlı demo butonu ve `odis123` tıklama olayları) tamamen kaldırıldı.
- `backend/scripts/migrate.php`:
  - `seedStaffUsers()` içindeki sabit `'odis123'` demo kullanıcı listesi kaldırıldı. Canlı `odis` veritabanına varsayılan kullanıcı ekleme engellendi; `odis_test` için yalnızca `ODIS_TEST_SEED_PASSWORD` (>= 12 karakter) ortam değişkeniyle çalıştırılacak şekilde ayrıldı.
- `README.md`, `test-all-scenarios.mjs`, `test-lifecycle.mjs`, `test-scenario.html`:
  - Herkese açık demo kullanıcı adları ve `odis123` şifresi kaynak koddan temizlendi.

### 2.2. Uygulanan Kimlik Doğrulama ve Başlatma Kontrolleri
- **Tek Geçerli Oturum Doğrulaması (`js/auth.js`):**
  - `initSession()` yalnızca `GET ./backend/api/auth/me.php` sonucunu esas alır. Sunucudan dönen kullanıcı nesnesi `isValidServerUser()` ile şema kontrolünden geçirilir (`id`, `username`, `role` beyaz listesi, `schoolId`).
  - Ağ hatası (`network_error`), sunucu hatası (`server_error`, HTTP 5xx) ve oturumsuz durum (`unauthenticated`, HTTP 200 `{ user: null }` veya 401/403) birbirinden net biçimde ayrılmıştır.
  - `login()` fonksiyonu giriş isteği (`POST /auth/login.php`) öncesinde taze CSRF belirtecini (`GET /auth/csrf.php`) doğrulamayı zorunlu kılar; CSRF alınamazsa `login.php` isteğini hiç göndermez.
  - `logout()` fonksiyonu ağ isteği başarısız olsa dahi hem çağrı başında hem `finally` bloğunda istemci oturumunu ve CSRF belirtecini sıfırlar.
  - `getCurrentSchoolId()` yalnızca sunucu oturumu aktifken `_currentUser.schoolId` döner; aksi halde `null` döner.
- **Okul Kapsamı Güvenliği (`js/schools.js`):**
  - `Schools.getActiveSchoolId()` ve `setActiveSchool()` fonksiyonlarının `localStorage.getItem('odis_active_school_id')` değerini okuyarak okul kapsamını değiştirmesi engellendi; okul kimliği yalnızca sunucu doğrulanmış `Auth.getCurrentSchoolId()` üzerinden alınır.
- **Güvenli Başlatma ve Korumalı Ekran Kilidi (`js/app.js`, `js/seed-data.js`, `index.html`):**
  - Sayfa açılışında otomatik `SeedData.seed()` çağrısı durduruldu. `SeedData.seed()` normal tarayıcı oturumlarında çalışmayacak şekilde yalnızca açık test yapılandırması (`__ODIS_TEST_CONFIG__.enableAutoSeed === true` veya Node.js test yürütücüsü) ile sınırlandırıldı.
  - Mevcut `IndexedDB` kayıtları otomatik olarak silinmez veya değiştirilmez.
  - `DOMContentLoaded` sırasında önce `Auth.initSession()` beklenir; sunucu erişilemiyorsa `Router.lock()` çağrılarak kullanıcıya bağlantı/servis hatası ekranı gösterilir ve uygulama kilitlenir.
  - Sunucu oturumu doğrulansa dahi domain veri modülleri (`students.js`, `records.js`, `schools.js`, `admin-actions.js`, `dashboard.js`) hâlâ `IndexedDB` üzerinde çalıştığından, `ODIS_RUNTIME_STATUS.dataApiIntegrated = false` kapısı ile korumalı ekranlar yerine doğrulanmış oturum bilgisini ve güvenli çıkış butonunu içeren **"Korumalı Modüller Geçici Olarak Kilitli — Üretime Hazır Değil"** ekranı gösterilir.
- **Router ve Görünüm Korumaları (`js/router.js`, `*.view.js`):**
  - `Router.navigate()` artık `handleHashChange()` dışında doğrudan çağrıldığında da `!Auth.isLoggedIn()` kontrolü yapıp `#login` adresine yönlendirir ve kilitliyken tüm yönlendirmeleri engeller.
  - URL hash değişikliklerinde (`hashchange`) korumalı rotalara geçerken `Auth.verifyActiveSession()` ile sunucu oturumunun süresi dolmuş mu kontrol edilir; süresi dolmuşsa oturum temizlenerek `#login` ekranına yönlendirilir.
  - İstemci tarafı rol kontrolleri (`admin`, `counselor`) yalnızca arayüz koruması olarak konumlandırılmıştır; gerçek yetkilendirme PHP backend tarafında (`backend/src/auth.php` + `backend/api/*`) doğrulanmaktadır.
  - Tüm korumalı görünüm fonksiyonlarının başına `Router.enforceViewAccess()` koruması eklendi ve çıkış düğmeleri `await Auth.logout()` ile senkronize edildi.

---

## 3. DEĞİŞTİRİLEN VE EKLENEN DOSYALAR

| Dosya | Değişiklik Türü | Özet |
| :--- | :---: | :--- |
| `js/auth.js` | Güncellendi | Demo kullanıcılar, offline fallback ve `localStorage` oturum kullanımı kaldırıldı; sıkı PHP `/auth/*` + CSRF doğrulaması eklendi. |
| `js/app.js` | Güncellendi | Başlatmada sunucu oturumu kontrolü, backend kapalıyken kilit ekranı, otomatik seed durdurma ve veri API entegrasyonu geçici kilidi eklendi. |
| `js/router.js` | Güncellendi | Kilit mekanizması (`lock`/`unlock`), `navigate` auth koruması, `hashchange` sunucu oturum yenilemesi ve `enforceViewAccess` eklendi. |
| `js/schools.js` | Güncellendi | `localStorage` tabanlı `odis_active_school_id` okuması ve oturum dışı okul değiştirme engellendi. |
| `js/seed-data.js` | Güncellendi | `seedDatabase()` normal tarayıcı açılışında çalışmayacak şekilde test ortamı bayrağıyla sınırlandırıldı. |
| `js/teacher.view.js` | Güncellendi | Login ekranındaki demo butonları, ön tanımlı `ogretmen`/`odis123` değerleri kaldırıldı; görünüm korumaları ve `async` logout eklendi. |
| `js/admin.view.js` | Güncellendi | `Router.enforceViewAccess(..., ['admin'])` koruması ve `async` logout eklendi. |
| `js/counselor.view.js` | Güncellendi | `Router.enforceViewAccess(..., ['counselor', 'admin'])` koruması ve `async` logout eklendi. |
| `js/student.view.js` | Güncellendi | `renderStudentSearch`, `renderStudentCard`, `renderStudentDetail` başlarına `Router.enforceViewAccess()` eklendi. |
| `index.html` | Güncellendi | Çevrimdışı banner metni çevrimdışı modun güvenlik nedeniyle kapalı olduğunu belirtecek şekilde güncellendi. |
| `README.md` | Güncellendi | Demo giriş tablosu ve şifreler kaldırıldı; PHP/MySQL mimarisi, kurulum, test/üretim ayrımı ve üretime hazır olmama uyarısı eklendi. |
| `backend/scripts/migrate.php` | Güncellendi | Sabit `'odis123'` demo şifreleri kaldırıldı; canlı DB'ye seed engellendi. |
| `test-all-scenarios.mjs` | Güncellendi | Sabit `'odis123'` dizesi kaldırıldı (`process.env.ODIS_TEST_PASSWORD` okumasına çevrildi). |
| `test-lifecycle.mjs` | Güncellendi | Sabit `'odis123'` dizesi kaldırıldı. |
| `test-scenario.html` | Güncellendi | Sabit `'odis123'` dizesi kaldırıldı. |
| `tests/phase1-auth-security.test.mjs` | Yeni | Aşama 1 kapsamındaki 12 kimlik doğrulama ve yetkilendirme senaryosunu (Mock PHP Fetch + Node VM ile) test eden yeni paket. |
| `reports/PHASE_1_AUTH_SECURITY_REPORT.md` | Yeni | Aşama 1 güvenlik ve doğrulama raporu (bu dosya). |

---

## 4. KALİTE KONTROLLERİ VE TEST SONUÇLARI

*(Not: Bölüm 7 veritabanı güvenlik kuralları gereği MySQL `odis` veya `odis_test` veritabanlarına bağlantı kurulmamış, SQL/migration/seed çalıştırılmamış ve WampServer dosyalarına dokunulmamıştır.)*

### 4.1. Statik Kalite ve Sır Taraması Kontrolleri
- **PHP Sözdizimi Kontrolü (`php -l`):** `37 / 37` PHP dosyası **PASS** (0 hata).
- **JavaScript Sözdizimi Kontrolü (`node -c`):** `25 / 25` JS/MJS dosyası **PASS** (0 hata).
- **JSON Doğrulaması (`manifest.json`):** PowerShell `ConvertFrom-Json` ile **PASS**.
- **PWA Varlık Kontrolü (`node verify-pwa.mjs`):** `41 / 41` precache varlığı ve `8 / 8` ikon doğrulandı (**PASS**).
- **Demo Şifre ve Gizli Bilgi Taraması (`odis123` & regex taraması):**
  - Çalışma alanı disk taramasında `odis123` için **0 eşleşme** doğrulandı.
  - 100 dosya üzerindeki sır taramasında yalnızca `backend/scripts/test_backend.php` içinde `password_hash()` birim testine girdi olarak verilen sahte test dizesi dışında hiçbir parola/anahtar tespit edilmedi (**PASS**).

### 4.2. Backend Birim Testi (`php backend/scripts/test_backend.php`)
- `5 / 5` birim testi **PASS** (SQLite bellek içi ve saf PHP fonksiyonları; canlı veya test MySQL sunucusuna bağlanmaz):
  - `password_hash()` doğrulaması: **PASS**
  - CSRF `hash_equals()` zaman sabiti doğrulaması: **PASS**
  - `can_view_counseling_notes()` yalnızca `counselor` rolü: **PASS**
  - Çok okullu kullanıcı yalıtımı (SQLite in-memory): **PASS**
  - Toplu öğrenci aktarım doğrulaması: **PASS**

### 4.3. Aşama 1 Güvenlik Senaryoları (Bölüm 6 — 12 Senaryo)

**Test Kapsamı:**  
- **İstemci Davranışı & Protokol Doğrulaması:** `node tests/phase1-auth-security.test.mjs` komutuyla gerçek `js/auth.js`, `js/app.js`, `js/router.js`, `js/schools.js`, `*.view.js` dosyaları Node.js VM içinde çalıştırılmış, PHP backend yanıtları sahte `fetch` katmanıyla simüle edilmiştir (`12 / 12 PASS`).  
- **Sunucu Tarafı Doğrulaması:** PHP endpoint'leri (`backend/api/auth/*`, `students/*`, `support-cases/*`, `observations/*`, `admin-actions/*`, `src/auth.php`, `src/http.php`) statik kod incelemesi, `php -l` ve `test_backend.php` ile incelenmiştir. **Canlı HTTP + MySQL (`odis_test`) uçtan uca entegrasyon çalıştırması Bölüm 7 kısıtlamaları nedeniyle bu aşamada yapılmamıştır.**

| No | Senaryo | İstemci / Mock Test | PHP Sunucu Kodu | Genel Durum | Kanıt / Açıklama |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **1** | Geçerli kullanıcı adı ve şifre ile giriş | **PASS** | Statik İncelendi (`login.php`) | **PASS** (Mock/Statik) | `TEST-01`: CSRF sonrası `login.php` çağrılır, yalnızca sunucu `user` nesnesi belleğe alınır, `localStorage` boş kalır. Canlı MySQL `users` round-trip henüz yapılmadı. |
| **2** | Hatalı şifre ile giriş | **PASS** | Statik İncelendi (`login.php:52-64`) | **PASS** (Mock/Statik) | `TEST-02`: Sunucu 401 döndüğünde fallback olmadan reddeder, `isLoggedIn() === false`. |
| **3** | Olmayan kullanıcı ile giriş | **PASS** | Statik İncelendi (`login.php:42-64`) | **PASS** (Mock/Statik) | `TEST-03`: Demo/offline fallback yoktur, oturum açılmaz. |
| **4** | Backend kapalıyken giriş denemesi | **PASS** | N/A | **PASS** | `TEST-04`: Başlatmada `initSession()` ağ hatası (`network_error`) döner, `Router.lock()` uygulamayı `SERVİS KİLİTLİ` ekranıyla kilitler; `login()` `isNetworkError: true` ile reddeder. |
| **5** | PHP oturumu olmayan kullanıcı | **PASS** | Statik İncelendi (`me.php`, `require_user`) | **PASS** (Mock/Statik) | `TEST-05`: `me.php` `{ user: null }` döndüğünde `status: 'unauthenticated'` döner; korumalı rota `#login` adresine yönlendirilir. |
| **6** | Süresi dolmuş oturum | **PASS** | Statik İncelendi (`bootstrap.php:37-41`) | **PASS** (Mock/Statik) | `TEST-06`: Korumalı rotaya geçişte `verifyActiveSession()` sunucudan `{ user: null }` alınca istemci oturumunu temizler ve `#login` ekranına atar. |
| **7** | Logout sonrası tekrar korumalı sayfaya erişim | **PASS** | Statik İncelendi (`logout.php`) | **PASS** (Mock/Statik) | `TEST-07`: `Auth.logout()` istemci oturumunu sıfırlar; `Router.navigate(ADMIN_DASHBOARD)` ve doğrudan `renderAdminDashboard()` `#login` yönlendirmesi yapar. |
| **8** | `localStorage` içine sahte kullanıcı eklenmesi | **PASS** | N/A | **PASS** | `TEST-08`: `odis_auth` ve `odis_active_school_id` yok sayılır, `initSession()` bu anahtarları temizler; `getCurrentSchoolId() === null`. |
| **9** | `localStorage` içine sahte admin rolü eklenmesi | **PASS** | N/A | **PASS** | `TEST-09`: Hem online oturumsuz hem offline kilitli durumda `Auth.canManageSystem() === false`, yönetici paneli açılmaz. |
| **10** | CSRF token alınamaması | **PASS** | Statik İncelendi (`login.php:8`, `http.php:28-34`) | **PASS** (Mock/Statik) | `TEST-10`: `/auth/csrf.php` 503 döndüğünde `login.php` isteği hiç gönderilmez (`isCsrfError: true`). |
| **11** | Öğretmenin yönetici ekranına erişim denemesi | **PASS** | Statik İncelendi (`require_role(['admin'])`) | **PASS** (Mock/Statik) | `TEST-11`: `Router.navigate` ve `renderAdminDashboard()` öğretmen rolünü toast ile reddeder; PHP `admin-actions/*`, `audit/*`, `students/create|update|delete.php` sunucuda `403` döner. |
| **12** | Rehberlik özel notlarına yetkisiz erişim | **PASS** | `test_backend.php` + Statik (`support-cases/index.php`) | **PASS** (Birim/Statik) | `TEST-12`: İdareci ve öğretmende `canViewPrivateCounselingNotes() === false`; korumalı IndexedDB ekranları da kilitli; PHP `support-cases/index.php` yalnızca `counselor` için `privateSessionNotes` ekler. |

---

## 5. BAŞARISIZ TESTLER (ESKİ PROTOTİP TESTLERİ)

Mevcut eski v3 prototip testleri kimlik doğrulama sıkılaştırması sonrasında çalıştırılmış ve **beklendiği gibi başarısız olmuştur**:

1. **`node test-all-scenarios.mjs` — FAIL (`EXIT 1`):**  
   - *Hata Noktası:* `SENARYO 1` -> `❌ [HATA]: Kullanıcı rolü "teacher" olarak doğrulandı.`  
   - *Neden:* Eski test `Auth.login('ogretmen', ...)` ile Node.js ortamında demo oturumu açılmasını bekliyordu. Artık Node.js demo girişi devre dışı bırakıldığı için `Auth.login()` kimlik doğrulamasını reddetmiştir.
2. **`node test-lifecycle.mjs` — FAIL (`EXIT 1`):**  
   - *Hata Noktası:* `[ODİS Security] Okul kimliği oturum dışında değiştirilemez.` ve ardından `TypeError: Cannot read properties of null (reading 'records')` (`test-lifecycle.mjs:241`).  
   - *Neden:* `global.Auth.login('mudur', '')` artık demo oturum açmamakta, `Auth.getCurrentSchoolId()` oturum yokken `null` döndürmekte ve `Schools.setActiveSchool()` oturum dışında okul atamayı reddetmektedir.
3. **`node test-odis-pdf-spec.mjs` — FAIL (`EXIT 1`):**  
   - *Hata Noktası:* `KONTROL 5` -> `Error: Kayıt bulunamadı veya bu okul için erişim yetkiniz yok. (js/records.js:127)`.  
   - *Neden:* Test betiği giriş yapmadan (`Auth.isLoggedIn() === false`) `Records.requestCancellation()` çağırmakta ve eski kodun `localStorage`/varsayılan `'school_kasif'` dönmesine güvenmekteydi. Sertleştirme sonrası `Auth.getCurrentSchoolId()` `null` döndüğünden iptal işlemi reddedilmiştir (KONTROL 1–4 saf mantık/durum motoru adımları geçmiştir).

---

## 6. INDEXEDDB BAĞIMLILIKLARI VE ÜRETİME GEÇİŞİ ENGELLEYEN SORUNLAR

### 6.1. Hâlâ `IndexedDB` Üzerinden Çalışan Korumalı Veri Modülleri
Aşağıdaki modüllerin hiçbiri henüz `/backend/api/*` uç noktalarını (`fetch`) çağırmamaktadır ve tüm CRUD işlemlerini tarayıcının yerel `IndexedDB` (`js/database.js`) deposu üzerinde yapmaktadır:
- `js/students.js` (`Students.getAll`, `getById`, `create`, `update`, `getWithStats` -> `Database.STORES.STUDENTS`)
- `js/records.js` (`Records`, `Observations`, `SupportCases` -> `ORDER_RECORDS`, `OBSERVATIONS`, `SUPPORT_CASES`)
- `js/schools.js` (`Schools`, `AcademicYears`, `Staff`, `Audit`, `Importer` -> `SCHOOLS`, `ACADEMIC_YEARS`, `STAFF`, `AUDIT_LOGS` + sabit `DEFAULT_SCHOOLS` / `DEFAULT_ACADEMIC_YEARS`)
- `js/admin-actions.js` (`AdminActions` -> `Database.STORES.ACTIONS`)
- `js/dashboard.js` (İstatistikler yerel IndexedDB verisinden hesaplanıyor)

### 6.2. Üretime Geçişi Engelleyen ve Çözülmemiş Sorunlar
1. **Veri Katmanı Eksikliği:** Kimlik doğrulama PHP + MySQL üzerinde çalışırken, domain ekranları backend API ile konuşmamaktadır. Bu nedenle `ODIS_RUNTIME_STATUS.dataApiIntegrated = false` kilidi devrededir ve korumalı veri ekranları kilitlidir.
2. **Canlı HTTP + MySQL Entegrasyon Testi Eksikliği:** Bu aşamada veritabanı ve WampServer yasağı nedeniyle gerçek Apache + PHP 8 + MySQL 8 (`odis_test`) üzerinde canlı oturum çerezi (`ODISSESSID`), brute-force (429), süresi dolmuş oturum ve KVKK not sızıntısı HTTP testleri henüz koşturulmamıştır.
3. **Oturum Süresi Dolan Aktif Kullanıcı İçin Görünüm İçi (AJAX) Hata Yakalama:** Veri API geçişi sırasında tüm `fetch` çağrıları HTTP `401`/`419` yanıtını yakalayıp otomatik `#login` yönlendirmesi yapacak merkezi bir API istemci katmanına (`ApiClient`) bağlanmalıdır.
4. **Pull Request Oluşturma Aracı:** Çalışma ortamında GitHub CLI (`gh`) kurulu olmadığı için uzak PR oluşturma URL'si üretilmiş olup PR'ın GitHub web arayüzünden tek tıkla onaylanması gerekmektedir.

---

## 7. SONRAKİ AŞAMA ÖNERİLERİ (AŞAMA 2 & TEST)

1. **Aşama 2 — Veri Katmanı API Geçişi:**
   - `js/students.js`, `js/records.js`, `js/schools.js`, `js/admin-actions.js` ve `js/dashboard.js` modüllerinin sırasıyla `backend/api/students/*`, `records/*`, `observations/*`, `support-cases/*`, `admin-actions/*`, `schools/*`, `academic-years/*`, `reports/*`, `audit/*` uç noktalarına geçirilmesi.
   - `js/admin.view.js` içindeki okul değiştirme (`#admin-school-select`) ve sabit `DEFAULT_SCHOOLS` fallback yapısının kaldırılarak yalnızca sunucunun döndürdüğü tek okul bağlamının gösterilmesi.
   - Tüm yazma isteklerinde `Auth.apiPost()` kullanılması ve `401` yanıtlarında otomatik oturum sonlandırma eklenmesi.
2. **`odis_test` Üzerinde Canlı Entegrasyon Testleri:**
   - İzole `odis_test` veritabanı üzerinde `migrate.php --target=odis_test` ve gerçek PHP/Apache oturum çerezleriyle Bölüm 6 ve Aşama 4.3-C matrisindeki tüm uçtan uca API testlerinin çalıştırılması.
3. **Eski Prototip Testlerinin Güncellenmesi:**
   - `test-all-scenarios.mjs`, `test-lifecycle.mjs` ve `test-odis-pdf-spec.mjs` betiklerinin sertleştirilmiş `Auth` / `fetch` mock veya gerçek `odis_test` API akışıyla güncellenmesi.
