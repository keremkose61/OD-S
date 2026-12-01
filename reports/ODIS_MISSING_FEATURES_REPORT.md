# ODİS — EKSİK ÖZELLİKLER VE SÖZLEŞME BOŞLUKLARI RAPORU

**Tarih:** 1 Aralık 2026  
**Kapsam:** Öğretmen, İdareci, Rehberlik, API Sözleşmeleri, Veritabanı ve Sunum Altyapısı

---

## 1. AŞAMA 5 KAPSAMINDA GİDERİLEN ÖZELLİK VE SÖZLEŞME EKSİKLERİ

| Kod | Tespit Edilen Eksiklik | Uygulanan Çözüm | Dosya(lar) |
|---|---|---|---|
| **GAP-01** | Gözlem eklerken öğretmenlerin seçtiği **Doğrulama Durumu**, **Tarih/Saat** ve **Rehberlik Takip Başvurusu (`needsCounseling`)** onay kutusu sunucuya iletilmiyor ve kaydedilmiyordu. | `js/records.js` + `backend/api/observations/create.php` güncellendi; transaction içinde otomatik `support_cases` kaydı üretimi eklendi. | `js/records.js`, `backend/api/observations/create.php` |
| **GAP-02** | Frontend'deki 9 adet `SUPPORT_STATUSES` anahtarının yalnızca 3'ü (`new`, `active`, `follow_up`) backend ENUM (`open`, `in_progress`, `resolved`, `closed`) ile eşleniyordu; ayrıca `counselorRecommendation` alanı `updateSupportCaseStatus` tarafından gönderilmiyordu. | Tüm 9 UI destek durumu ve takma adları hem `js/records.js` hem `backend/api/support-cases/create.php` içinde DB ENUM ile eşlendi; `counselorRecommendation` bağlantısı sağlandı. | `js/records.js`, `backend/api/support-cases/create.php` |
| **GAP-03** | Yönetici arayüzünde `AcademicYears.create / setActiveYear / archive` backend uçları hazır olmasına rağmen yıl oluşturma, sunucu aktif yılını değiştirme ve arşivleme arayüzü yoktu; ayrıca `academic-years/index.php` arşivli yılları gizliyordu. | `include_archived=1` (yalnızca `admin` rolüne) desteği eklendi; yönetim üst çubuğuna **`⚙️ Dönemler` modalı** eklendi. | `backend/api/academic-years/index.php`, `js/schools.js`, `js/admin.view.js` |
| **GAP-04** | Öğrenci kartında rehberlik destek vakaları tabı, backend alanları (`description`, `adminResultNote`, `counselorRecommendation`, `privateSessionNotes`) yerine tanımsız `sc.notes` alanını basıyordu. | Rol bazlı KVKK kurallarına tam uygun olarak rehberlik kullanıcısına özel seans notları + ortak özet, idareye ise yalnızca ortak `adminResultNote` + gizlilik uyarısı gösterilecek şekilde düzeltildi. | `js/student.view.js` |
| **GAP-05** | Eşik ayarları ekranında backend'in desteklediği **`postAdminWindowDays`** (idari işlem sonrası izleme penceresi gün sayısı) alanı arayüzde bulunmuyordu ve `StatusEngine` bu pencereyi uygulamıyordu. | Hem `#th-post-admin-window` form alanı eklendi hem `StatusEngine.calculateStatus` içinde işlem sonrası gün penceresi denetimi aktifleştirildi. | `js/admin.view.js`, `js/status-engine.js` |
| **GAP-06** | `records/index.php` ve `students/show.php` uçlarında iptal talep eden/onaylayan/reddeden üst veri alanları ile `cancelled` idari işlemler tutarsız dönüyordu. | `students/show.php` ve `records/index.php` yanıtları tam iptal iş akışı kolonlarıyla genişletildi; `students/show.php` iptal edilen `admin_actions` kayıtlarını hariç tuttu; `Records.normalizeRecord` eklendi. | `backend/api/records/index.php`, `backend/api/students/show.php`, `js/records.js`, `js/students.js` |

---

## 2. ONAY SONRASI TAMAMLANAN ALTYAPI ADIMLARI VE KALAN SINIRLAMALAR

Kullanıcı onayı sonrası tamamlanan altyapı boşlukları:
- **İzole Demo Veritabanı (`odis_demo`) Kuruldu:** `backend/config/config.php` (`ODIS_ENV=demo` -> `config.demo.php` + fail-safe doğrulama), `backend/config/config.demo.example.php` ve `backend/database/seed_demo_data.php` eklendi; MySQL üzerinde en az yetkili `odis_demo_user` (`SELECT, INSERT, UPDATE, DELETE` sadece `odis_demo.*`) ve sentetik veri seti (`3` okul, `5` kullanıcı, `7` öğrenci, `12` kayıt, `1` gözlem, `1` KVKK gizli vaka) oluşturuldu.
- **WAMP (`C:\wamp64\www\odis`) Senkronizasyonu & Şema Güçlendirme:** Aşama 5 kodları tema korunarak WAMP'a aktarıldı; `odis_test` yedeklenip `draft_phase5_schema_hardening.sql` uygulandı ve canlı **73/73** test geçildi.

Halihazırda süren sınırlamalar (kapsam dışı / kurul oturumu bekleyen):
1. **Harici CDN Bağımlılıkları (`index.html`):** `fonts.googleapis.com`, `unpkg.com/html5-qrcode@2.3.8` ve `cdn.sheetjs.com/xlsx-latest` halen harici CDN üzerinden yüklenmektedir (çevrimdışı ağda manuel arama ve BOM CSV fallback çalışır).
2. **Fiziksel Mobil Cihaz ve Kamera UAT'ı:** Headless Chromium/Edge viewports (`375px`, `390px`, `768px`) doğrulandı; fiziksel telefon dokunmatik ekranı ve gerçek kamera QR okutma testi okul sahasında yapılmalıdır.
3. **Gerçek Öğretmen Kurulu Kabul Oturumu & Zamanlama:** Kurul puanlaması henüz icra edilmemiştir (`teacherAcceptanceCompleted = false`, `productionReady = false`).
4. **Canlı `odis` Veritabanı Dağıtımı:** Kurul imzası ve canlı migrasyon emri verilmeden canlı `odis` şemasına dokunulmamıştır.
