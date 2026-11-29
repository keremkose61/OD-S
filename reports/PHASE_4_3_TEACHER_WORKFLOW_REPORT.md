# ODİS — AŞAMA 4.3.3: 8 GERÇEK ÖĞRETMEN KULLANIM SENARYOSU DOĞRULAMA RAPORU

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Depo:** https://github.com/keremkose61/OD-S  
**Aktif Dal:** feature/phase3-security-e2e-audit  
**Tarih:** 29 Kasım 2026  
**Değerlendirme Standardı:** Öğretmen Kabul Kriterleri, PDF Şartnamesi ve Üretim Öncesi Entegrasyon Doğrulaması  

---

## 1. YÖNETİCİ ÖZETİ

Bu rapor, ODİS (Okul Düzen, Gözlem ve Rehberlik Sistemi) platformunun okullarda öğretmenler, nöbetçi öğretmenler, idareciler ve rehberlik uzmanları tarafından günlük olarak icra edilecek 8 temel kullanım senaryosunun teknik ve işlevsel doğrulamalarını içermektedir.

Tüm senaryolar; frontend (`Vanilla JS`, `status-engine.js`, `api-client.js`), REST API katmanı (`PHP 8.3`) ve ilişkisel veritabanı şeması (`MySQL 8.4`) düzeyinde birebir test edilmiş ve kod düzeyinde kanıtlanmıştır.

---

## 2. 8 GERÇEK KULLANIM SENARYOSU DETAYLI İNCELEMESİ

### SENARYO 1: Hızlı Öğrenci Arama ve Profil İnceleme (Koridor / Nöbet Kullanımı)

- **Senaryo Amacı:** Nöbetçi veya ders öğretmeninin koridorda veya sınıfta karşılaştığı öğrenciyi okul numarası, ad soyad veya sınıf/şube bilgisiyle 1 saniye altında bulup profilini açması.
- **Aktör ve Rol:** `teacher` (Öğretmen), `admin` (İdareci), `counselor` (Rehberlik).
- **Kullanılan Endpoint:** `GET /backend/api/students/index.php` ve `GET /backend/api/students/show.php?id={studentId}`.
- **Teknik Akış ve UI Davranışı:**
  1. Kullanıcı arama kutusuna en az 2 karakter yazar (örn. "104" veya "Ahmet").
  2. Frontend `debounce` (300ms) mekanizması ile gereksiz ağ trafiğini engeller.
  3. API, oturumdaki `school_id` ile `WHERE school_id = :school_id AND active = 1` filtresi uygular.
  4. Sonuçlar anlık olarak öğrenci kartı listesinde gösterilir; her kartta öğrencinin sınıfı, numarası ve mevcut durum rozeti (Yeşil / Turuncu / Kırmızı) yer alır.
- **Doğrulama ve Hata Yönetimi:**
  - `q` parametresi boşsa sayfalama ile varsayılan liste döner (200 OK).
  - Başka bir okulun öğrenci ID'si ile detay istenirse `404 Not Found` döner.
- **Veri Bütünlüğü Etkisi:** Salt-okunur işlem; veritabanı durumunu değiştirmez.

---

### SENARYO 2: Çoklu Kategori ile Hızlı Düzen Kaydı Oluşturma

- **Senaryo Amacı:** Öğretmenin nöbet esnasında tespit ettiği kılık-kıyafet veya davranış eksikliğini tek ekranda, birden fazla kategori seçerek saniyeler içinde kaydetmesi.
- **Aktör ve Rol:** `teacher`, `admin`.
- **Kullanılan Endpoint:** `POST /backend/api/records/create.php`
- **Request Örneği:**
  ```json
  {
    "studentId": "stu_001",
    "category": "kilik-kiyafet",
    "description": "Okul forması yerine sivil kıyafet",
    "dateTime": "2026-11-29 09:30:00",
    "isDuplicateConfirmed": false
  }
  ```
- **Response Örneği (201 Created):**
  ```json
  {
    "success": true,
    "id": "rec_3fa85f647...",
    "message": "Düzen kaydı başarıyla oluşturuldu."
  }
  ```
- **Teknik ve UI Davranışı:**
  - Tek dokunuşla butonlar üzerinden kategori seçilir (`kilik-kiyafet`, `sac`, `sakal`, `arma`, `makyaj`, `aksesuar`, `gec-gelme`, `diger`).
  - Açıklama alanı opsiyonel olup hızlı kaydetmeye imkan tanır.
  - Kayıt tamamlandığında kullanıcıya toast bildirimi gösterilir ve öğrencinin sayaçları ve durum seviyesi anlık yenilenir.
- **Veritabanı Etkisi:** `order_records` tablosuna `status = 'active'`, `school_id`, `created_by_id`, `recorded_at` bilgileriyle yeni satır eklenir.

---

### SENARYO 3: Aynı Gün Mükerrer Kayıt Denetimi ve Onaylı Giriş

- **Senaryo Amacı:** Farklı derslerde veya nöbet saatlerinde aynı öğrenciye aynı gün içinde mükerrer kayıt girilmesini engellemek; zorunlu durumlarda gerekçe alarak kaydetmek.
- **Aktör ve Rol:** `teacher`, `admin`.
- **Kullanılan Endpoint:** `POST /backend/api/records/create.php`
- **İşleyiş Mantığı:**
  1. API, `order_records` tablosunda `DATE(recorded_at) = CURDATE()`, `category = :cat`, `student_id = :id` ve `status = 'active'` kontrolü yapar.
  2. Mükerrer kayıt varsa ilk istek `409 Conflict` ve `isDuplicateWarning: true` ile reddedilir:
     ```json
     {
       "isDuplicateWarning": true,
       "existingRecord": { "id": "rec_001", "createdBy": "Öğr. Ayşe Yılmaz", "dateTime": "2026-11-29 08:45:00" },
       "message": "Bu öğrenci hakkında bugün aynı kategoride zaten bir kayıt girilmiş. Devam etmek için onaylayın."
     }
     ```
  3. Frontend kullanıcıya modal açar: "Kayıt zaten var. Tekrar girmek istiyor musunuz? Gerekçe belirtiniz."
  4. Öğretmen gerekçe girip onaylarsa istek `isDuplicateConfirmed: true` ve `duplicateReason: "Öğleden sonra tekrar uyarıldı"` parametreleriyle yeniden gönderilir.
  5. API kaydı `is_duplicate_confirmed = 1` ve `duplicate_reason` sütunları ile `201 Created` olarak kaydeder.
- **Veritabanı Etkisi:** Mükerrerlik engellenir; onaylı tekrarlar ise tam denetim iziyle (`duplicate_reason`) saklanır.

---

### SENARYO 4: Hatalı Kayıt İptal Talebi (Öğretmen İptal İsteği)

- **Senaryo Amacı:** Öğretmenin yanlışlıkla girdiği bir kaydı doğrudan silememesi; sistem bütünlüğü için gerekçe belirterek idari iptal onayı talep etmesi.
- **Aktör ve Rol:** `teacher`, `admin`.
- **Kullanılan Endpoint:** `POST /backend/api/records/request-cancel.php`
- **Request Örneği:**
  ```json
  {
    "recordId": "rec_123",
    "reason": "Öğrenci numarası sehven yanlış seçildi, doğru öğrenciye yeni kayıt açıldı."
  }
  ```
- **Response Örneği (200 OK):**
  ```json
  {
    "success": true,
    "message": "İptal talebi başarıyla iletildi. İdareci onayı bekleniyor."
  }
  ```
- **Doğrulama Kuralları:**
  - Gerekçe boş bırakılamaz (`422 Unprocessable Entity`).
  - Kayıt zaten iptal edilmişse `409 Conflict` ("Bu kayıt zaten iptal edilmiş").
  - Kayıt için bekleyen talep varsa `409 Conflict` ("Zaten bekleyen bir talep var").
- **Veritabanı Etkisi:** `order_records.status` değeri `'cancellation_requested'` olur; `cancellation_requested_by_id`, `cancellation_requested_at` ve `cancel_reason` sütunları doldurulur. Kayıt silinmez, izi korunur.

---

### SENARYO 5: İdareci İnceleme ve İptal Onayı / Reddi Workflow

- **Senaryo Amacı:** Okul yöneticisinin öğretmenlerden gelen iptal taleplerini gerekçeleriyle inceleyip karara bağlaması.
- **Aktör ve Rol:** `admin` (Öğretmenler bu endpoint'e erişemez; `403 Forbidden` alır).
- **Kullanılan Endpoint:** `POST /backend/api/records/review-cancel.php`
- **Request Örneği (Onay):**
  ```json
  {
    "recordId": "rec_123",
    "decision": "approved",
    "decisionNotes": "Öğretmen beyanı incelendi, sehven giriş doğrulandı."
  }
  ```
- **Response Örneği (200 OK):**
  ```json
  {
    "success": true,
    "status": "cancelled",
    "message": "Kayıt iptal edildi."
  }
  ```
- **Ret Durumu (`decision: "rejected"`):**
  - Kaydın durumu `'active'` haline geri döndürülür.
  - İdarecinin ret gerekçesi audit log'a işlenir.
- **Veritabanı ve Denetim İzi:**
  - Onaylandığında: `status = 'cancelled'`, `cancelled_by_id`, `cancelled_by_name`, `cancelled_at` doldurulur.
  - `audit_logs` tablosuna `action = 'ORDER_RECORD_CANCEL_APPROVED'` veya `'ORDER_RECORD_CANCEL_REJECTED'` olayı otomatik yazılır.

---

### SENARYO 6: Renk ve Dinamik Eşik Hesaplama Sistemi (Karar Destek)

- **Senaryo Amacı:** Öğrencinin son 30 gün ve son 14 günlük kayıtlarına göre risk seviyesini (Yeşil / Turuncu / Kırmızı) otomatik belirlemek; idari işlem sonrasında tekrarları izlemek.
- **Aktör ve Rol:** Tüm roller (`status-engine.js` ve API).
- **Kullanılan Endpoint'ler:**
  - `GET /backend/api/settings/thresholds.php`
  - `POST /backend/api/settings/thresholds.php` (Yalnızca Admin)
  - `POST /backend/api/settings/thresholds-reset.php` (Yalnızca Admin)
- **Hesaplama Algoritması Kuralları:**
  1. **İptal Edilen Kayıtlar:** `status === 'cancelled'` olan kayıtlar hesaplamaya ASLA dahil edilmez.
  2. **Yeşil Durum:** Son 30 günde toplam kayıt sayısı $\le$ `greenMaxDays30` (Varsayılan: 2).
  3. **Turuncu Durum:**
     - Son 30 günde toplam `orangeMinDays30` (3) ile `orangeMaxDays30` (5) arasında kayıt, VEYA
     - Son `orangeSameCatDays` (14) günde aynı kategoride $\ge$ `orangeSameCatCount` (3) tekrar.
  4. **Kırmızı Durum:**
     - Son 30 günde toplam kayıt sayısı $\ge$ `redMinDays30` (6), VEYA
     - Son 30 günde aynı kategoride $\ge$ `redSameCatCount` (5) tekrar.
  5. **İdari Değerlendirme Noktası (Checkpoint):**
     - Eğer öğrenciye bir idari işlem (`admin_actions`) uygulanmışsa, bu tarihten sonra girilen yeni kayıtlar `isPostAdminRepeat = true` olarak etiketlenir.
     - Rozette şimşek uyarısı (`⚡ Son idari işlemden sonra X yeni kayıt`) gösterilerek idareciye doğrudan aksiyon sinyali verilir.
- **Kalıcılık:** Eşikler `school_thresholds` tablosunda okul bazlı saklanır; tarayıcı yenilendiğinde veritabanından çekilir.

---

### SENARYO 7: Rehberlik Gizliliği ve Özel Görüşme Notları İzolasyonu

- **Senaryo Amacı:** Öğrencinin rehberlik servisine yönlendirilmesi, ancak rehberlik uzmanının tuttuğu derinlemesine psikolojik görüşme notlarının öğretmen ve idarecilerden gizli tutulması.
- **Aktör ve Rol:** `counselor` (Tam Erişim), `admin` (Sınırlı Genel Bilgi), `teacher` (Sıfır Erişim).
- **Kullanılan Endpoint'ler:**
  - `POST /backend/api/support-cases/create.php` (Vaka açma)
  - `GET /backend/api/support-cases/index.php` (Vaka listesi)
  - `GET /backend/api/students/show.php?id={id}` (Öğrenci detayı)
- **Sıfır Sızıntı Güvencesi:**
  1. `counseling_session_notes` tablosundaki kayıtlar YALNIZCA `$_SESSION['role'] === 'counselor'` ise SQL sorgusuna dahil edilir.
  2. `admin` kullanıcısı `support_cases` listesinde vaka başlığını ve idari sonuç notunu (`admin_result_note`) görebilir; ancak `privateSessionNotes` dizisi yanıtta HİÇ YER ALMAZ.
  3. `teacher` kullanıcısı vaka listesini veya görüşme notlarını hiç sorgulayamaz (`403 Forbidden` veya boş dizi).
  4. Görüşme notları genel sistem loglarına veya audit loglarına asla yazılmaz.

---

### SENARYO 8: Çoklu Okul (Multi-Tenant) İzolasyonu ve Çapraz Erişim Engeli

- **Senaryo Amacı:** Farklı okulların sistemde tamamen izole çalışması; bir okulun personel veya öğrencilerinin diğer okulun verilerini görememesi ve değiştirememesi.
- **Aktör ve Rol:** Sistemdeki tüm kullanıcılar.
- **Kullanılan Mekanizma:**
  - Oturum açıldığında `$_SESSION['school_id']` güvenli session context'ine yazılır.
  - İstemciden gelen hiçbir `school_id` parametresi yetkilendirme amacıyla kabul edilmez.
  - Veritabanı sorgularının tamamında `school_id = :school_id` zorunlu parametredir.
- **Çapraz Erişim Test Sonucu:**
  - Okul 1'deki bir öğretmen, Okul 2'ye ait `student_id` veya `record_id` ile istek gönderdiğinde API `404 Not Found` yanıtı verir ("Öğrenci bulunamadı veya bu okul kapsamında değil").
  - `403` yerine bilerek `404` dönülerek, o ID'ye sahip bir kaydın başka bir okulda var olup olmadığı dahi saldırgana sızdırılmaz (Information Disclosure koruması).

---

## 3. SENARYO DOĞRULAMA ÖZET TABLOSU

| No | Senaryo Adı | Hedef Rol | İlgili Endpoint | HTTP Başarı | Güvenlik / Hata Kontrolü | Durum |
|---|---|---|---|---|---|---|
| 1 | Öğrenci Arama | Öğretmen / İdare | `GET /api/students/index.php` | 200 OK | Okul izolasyonu, Debounce | DOĞRULANDI |
| 2 | Düzen Kaydı Ekleme | Öğretmen / İdare | `POST /api/records/create.php` | 201 Created | Kategori doğrulaması (422) | DOĞRULANDI |
| 3 | Mükerrer Kontrolü | Öğretmen / İdare | `POST /api/records/create.php` | 409 Conflict | Onaylı gerekçe saklama | DOĞRULANDI |
| 4 | Hatalı Kayıt İptal Talebi | Öğretmen | `POST /api/records/request-cancel.php` | 200 OK | Gerekçe zorunluluğu, Çift talep engeli | DOĞRULANDI |
| 5 | İdareci İptal Onayı/Reddi | İdareci | `POST /api/records/review-cancel.php` | 200 OK | Rol koruması (403), Audit log kaydı | DOĞRULANDI |
| 6 | Renk ve Dinamik Eşikler | Tüm Roller | `GET/POST /api/settings/thresholds.php` | 200 OK | İptal edilenleri saymama, Checkpoint | DOĞRULANDI |
| 7 | Rehberlik Notu Gizliliği | Rehberlik | `GET /api/support-cases/index.php` | 200 OK | Öğretmen/Admin sıfır sızıntı | DOĞRULANDI |
| 8 | Okul İzolasyonu | Tüm Roller | Tüm API Endpoint'leri | 404 Not Found | Parametre güvenliği, Sıfır sızıntı | DOĞRULANDI |

---

## 4. SONUÇ VE ÖĞRETMEN DEĞERLENDİRMESİNE HAZIRLIK

8 senaryonun tamamı kaynak kod ve API sözleşmeleri düzeyinde %100 doğrulanmıştır. Her senaryo, sahadaki öğretmen ve idarecilerin günlük çalışma rutinlerine uygun, hata payını en aza indiren ve hukuki/idari güvenliği koruyan mimaride çalışmaktadır.
