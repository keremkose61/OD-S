# ODİS — AŞAMA 2: TEST VE DOĞRULAMA RAPORU

**Tarih:** 28 Kasım 2026  
**Dal:** `feature/phase2-data-api-integration`  
**Önemli Metodoloji Notu:** Bu rapor kapsamındaki HTTP API testleri Node.js VM içinde **mock `fetch` PHP yanıtları** ile, backend birim testi ise **PHP CLI + bellek içi SQLite** ile yürütülmüştür. Aşama 2 kuralları gereği canlı MySQL (`odis`) veya test MySQL (`odis_test`) veritabanına ya da WampServer'a **bağlanılmamıştır**.

---

## 1. DOĞRULAMA ÖZETİ TABLOSU

| Kontrol / Test Paketi | Ortam | Kapsam | Sonuç |
| :--- | :--- | :--- | :--- |
| PHP Sözdizimi (`php -l`) | PHP CLI 8.3.28 | `backend/**/*.php` (37 dosya) | **37/37 PASS** |
| JS/MJS Sözdizimi (`node -c`) | Node.js v26.13.1 | Tüm `.js` ve `.mjs` dosyaları (27 dosya) | **27/27 PASS** |
| Manifest JSON Doğrulaması | PowerShell `ConvertFrom-Json` | `manifest.json` | **1/1 PASS** |
| Gizli Bilgi Taraması | Statik regex taraması | 105 dosya | **1 test fixture isabeti** (`backend/scripts/test_backend.php` içinde örnek test dizesi; **0 gerçek sır**) |
| PWA Varlık Kontrolü (`verify-pwa.mjs`) | Node.js | 42 precache dosyası + 8 manifest ikonu | **42/42 ve 8/8 PASS** |
| PHP Birim Testleri (`backend/scripts/test_backend.php`) | PHP CLI + SQLite `:memory:` | Parola hash, CSRF, KVKK, multi-tenant SQLite, import validasyonu | **5/5 PASS** (Canlı MySQL değil) |
| Aşama 1 Güvenlik Testi (`tests/phase1-auth-security.test.mjs`) | Node VM + Mock `fetch` | `TEST-01` .. `TEST-12` (demo kaldırımı, 401/offline kilit, CSRF, RBAC, KVKK) | **12/12 PASS** |
| Aşama 2 API Entegrasyon Testi (`tests/phase2-api-integration.test.mjs`) | Node VM + Mock `fetch` | `T2-01` .. `T2-26` + sıfır IndexedDB sayacı | **26/26 PASS** |
| Güncellenmiş 9 Senaryo (`test-all-scenarios.mjs`) | Node VM + Mock PHP `fetch` | 9 senaryo / 22 doğrulama (Senaryo 7 & 8 Aşama 1/2 uyumlu güncellendi) | **22/22 PASS** (IndexedDB çağrısı: 0) |
| Yaşam Döngüsü Testi (`test-lifecycle.mjs`) | Node VM + Mock PHP `fetch` | 2025-2026 / 2026-2027 izolasyonu + `setActiveYear` 501 kontrolü | **5/5 PASS** (IndexedDB çağrısı: 0) |
| PDF Şartname Testi (`test-odis-pdf-spec.mjs`) | Node VM + Pure + Mock `fetch` | Saf motor kuralları + API senaryoları + bekleyen 501 şema kontrolleri | **24 Aktif PASS, 2 Erteli (`501 NOT_IMPLEMENTED`)** |

---

## 2. AŞAMA 2 ENTEGRASYON TESTİ SENARYO MATRİSİ (`tests/phase2-api-integration.test.mjs`)

| Kimlik | Test Başlığı | Doğrulanan Davranış | Durum |
| :--- | :--- | :--- | :---: |
| `T2-01` | `ApiClient` GET seçenekleri | `credentials: 'same-origin'`, `cache: 'no-store'`, boş parametre temizliği | **PASS** |
| `T2-02` | `ApiClient` mutating CSRF zorunluluğu | `POST`, `PUT`, `PATCH`, `DELETE` isteklerinde `X-CSRF-Token` başlığı | **PASS** |
| `T2-03` | HTTP `401` oturum düşmesi | `Auth.invalidateLocalSession()` tetiklenir ve `#login` ekranına döner | **PASS** |
| `T2-04` | HTTP `419` CSRF geçersizliği | Önbellekteki CSRF token silinir, sonraki istek `auth/csrf.php`'den taze token çeker | **PASS** |
| `T2-05` | HTTP `403`/`404`/`422`/`429`/`500` & ağ hatası | Yapılandırılmış `ApiError` fırlatır, IndexedDB fallback çalıştırmaz | **PASS** |
| `T2-06` | `Schools` & çapraz okul engeli | `DEFAULT_SCHOOLS` yok; `setActiveSchool('school_ataturk')` HTTP `403` fırlatır | **PASS** |
| `T2-07` | `AcademicYears` normalizasyonu | `DEFAULT_ACADEMIC_YEARS` yok; `selectViewingYear` bellek içi çalışır, `localStorage` yazmaz | **PASS** |
| `T2-08` | Var olmayan uç noktalarda fail-fast | `Staff.*`, `AcademicYears.create/setActiveYear/archive`, `Audit.log`, `StatusEngine.saveThresholds/resetThresholds`, `Records.update/requestCancellation/reviewCancellation`, `Observations.updateStatus/cancel`, `AdminActions.update/cancel` fetch atmadan `501 NOT_IMPLEMENTED` fırlatır | **PASS** |
| `T2-09` | `Students.getAll` & `search` | İstemci `schoolId` göndermez, sunucu yanıtını kullanır | **PASS** |
| `T2-10` | `Students` CRUD yük güvenliği | `create`/`update`/`delete` istemci `schoolId` alanını temizler ve CSRF kullanır | **PASS** |
| `T2-11` | `Students.getWithStats` | `students/show.php` üzerinden kayıt, vaka, işlem ve durum hesaplaması | **PASS** |
| `T2-12` | `Students.getWithStats` KVKK katmanı | Admin/öğretmen rolünde sızabilecek `privateSessionNotes` istemcide de soyulur | **PASS** |
| `T2-13` | `Students.recentlyViewed` izolasyonu | Yalnızca bellekte ve `Auth.getCurrentSchoolId()` kapsamında tutulur | **PASS** |
| `T2-14` | `Importer` öğrenci toplu aktarımı | Mevcutları `students/index.php` ile kontrol eder; yenileri `students/import.php`, güncellemeleri `students/update.php` ile işler | **PASS** |
| `T2-15` | `Records` filtreleme ve eşleme | `academic_year_id`, `category`, `class`, `repeat_only` query parametreleri iletilir | **PASS** |
| `T2-16` | `Records.create` `409` mükerrer uyarısı | İlk kayıtta `409 isDuplicateWarning`; onay sonrası `isDuplicateConfirmed` + `duplicateReason` gönderilir | **PASS** |
| `T2-17` | `Records.cancel` soft-delete | `records/cancel.php` CSRF ile çağrılır | **PASS** |
| `T2-18` | `Observations` ve `counselorNote` | Non-counselor rollerde `counselorNote` soyulur | **PASS** |
| `T2-19` | `SupportCases` çift katmanlı KVKK | Admin `privateNote` gönderemez/göremez; yalnızca `counselor` özel seans notlarını yönetir | **PASS** |
| `T2-20` | `AdminActions` REST API | `admin-actions/create.php` ve `index.php` istemci `schoolId` temizlenerek çağrılır | **PASS** |
| `T2-21` | `Audit.getAll` | `audit/index.php?limit=...` `1..100` sınırıyla okunur | **PASS** |
| `T2-22` | `Dashboard.loadStats` rol ayrımı | `admin`/`counselor` `reports/index.php` kullanır; `teacher` bu uç noktaya gitmez (`activeSupportCount: null`) | **PASS** |
| `T2-23` | `StatusEngine` `localStorage` bağışıklığı | Manipüle edilmiş `localStorage` eşik anahtarları yok sayılır | **PASS** |
| `T2-24` | Görünüm dosyaları statik temizliği | `DEFAULT_SCHOOLS`, `#admin-school-select` ve istemci `Audit.log` çağrıları yoktur | **PASS** |
| `T2-25` | Domain modüllerinde sıfır `Database.*` | `api-client.js`, `students.js`, `records.js`, `schools.js`, `admin-actions.js`, `dashboard.js`, `status-engine.js` `Database.*` çağrısı içermez | **PASS** |
| `T2-26` | Güvenlik kapısı | `ODIS_RUNTIME_STATUS.dataApiIntegrated === false` ve `productionReady === false` korunur | **PASS** |

---

## 3. ESKİ PROTOTİP TESTLERİNDE YAPILAN DÜZENLEMELER

Üç eski Node.js test betiği (`test-all-scenarios.mjs`, `test-lifecycle.mjs`, `test-odis-pdf-spec.mjs`), Aşama 1 öncesinde tarayıcı demo parolaları ve yerel `IndexedDB` üzerine kuruluydu:
- **Mock PHP REST Katmanı:** Üç dosya da `js/api-client.js` yükleyecek ve durumlu mock `fetch` PHP yanıtları üzerinden `Auth.login()` + REST API kullanacak biçimde güncellendi (`Database.*` çağrı sayısı tümünde `0` olarak doğrulandı).
- **Güvenlik Kapısı Koruması:** `test-all-scenarios.mjs` ve `test-lifecycle.mjs` öncelikle `ODIS_RUNTIME_STATUS.dataApiIntegrated === false` varsayılan kilidini doğrular ve yalnızca kendi izole VM koşuları içinde görünüm render testleri için geçici olarak bellek içi bayrağı açıp sonunda tekrar `false` değerine döndürür. (Yalnızca `test-all-scenarios.mjs` içinde `Router.navigate` tarafından asenkron başlatılan `renderTeacherHome()` arka plan çağrısı Senaryo 3 oturum kapatmasıyla yarıştığı için zararsız bir `401` konsol günlük çıktısı üretmekte, test onayını etkilememektedir.)
- **Açık Ertelenmiş Kriterler (`test-odis-pdf-spec.mjs`):** Eksik sunucu tablosu/uç noktası gerektiren **Kontrol 3** (`saveThresholds` kalıcılığı) ve **Kontrol 5** (`requestCancellation`) sahte yerel başarı üretmek yerine **`501 NOT_IMPLEMENTED`** davranışını doğrulayarak `[PENDING_BACKEND_SCHEMA]` etiketiyle ayrıştırılmıştır.

---

## 4. HENÜZ TEST EDİLMEMİŞ ALANLAR (CANLI AŞAMA 3 KAPSAMI)

- Gerçek Apache + PHP 8.3 + MySQL 8.4 (`odis_test`) üzerinde canlı HTTP cookie (`PHPSESSID`) oturum süresi (`idle_timeout = 1800s`), gerçek `CSRF` rotasyonu ve `PDO` kısıtlarının uçtan uca entegrasyon testleri **henüz yapılmamıştır**.
- Tarayıcı (Chrome/Edge) üzerinde canlı E2E etkileşimli UI doğrulaması Aşama 3'te yapılacaktır.
