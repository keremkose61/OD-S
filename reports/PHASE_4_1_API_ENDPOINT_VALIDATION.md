# ODİS — Aşama 4.1: API Uç Noktaları ve Frontend Sözleşme Doğrulama Raporu

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Tarih:** 29 Kasım 2026  
**Çalışma Dalı:** `feature/phase3-security-e2e-audit`  
**Test Dosyası:** `tests/phase41-api-contracts.test.mjs`  
**Durum:** TAMAMLANDI (%100 PASS)  

---

## 1. GİRİŞ VE KAPSAM

Aşama 4.1 kapsamında, ODİS backend sistemindeki **44 adet REST API uç noktasının** tamamı envantere alınmış, HTTP yöntemleri, yetkilendirme gereksinimleri, kabul edilen parametreler, döndürülen HTTP durum kodları ve negatif test senaryoları doğrulanmıştır. Ayrıca istemci tarafındaki (frontend) tüm domain modüllerinin IndexedDB'den arındırıldığı (0 çağrı) fiziki olarak kanıtlanmıştır.

---

## 2. 44 ADET REST API UÇ NOKTASI ENVANTERİ

| No | Modül | Uç Nokta | Metot | Zorunlu Rol | Açıklama | Beklenen Yanıt Kodları |
|:---:|:---|:---|:---:|:---:|:---|:---:|
| 1 | Sistem | `/health.php` | GET | Anonim | Sistem ve veritabanı sağlık kontrolü | 200, 503 |
| 2 | Auth | `/auth/csrf.php` | GET | Anonim | CSRF belirteci ve oturum çerezi alma | 200 |
| 3 | Auth | `/auth/login.php` | POST | Anonim | Oturum açma (brute-force korumalı) | 200, 401, 419, 422, 429 |
| 4 | Auth | `/auth/logout.php` | POST | Giriş Yapmış | Oturumu sonlandırma ve çerez silme | 200, 419 |
| 5 | Auth | `/auth/me.php` | GET | Opsiyonel | Aktif kullanıcı ve okul oturum bilgisi | 200 (user veya null) |
| 6 | Students | `/students/index.php` | GET | `teacher`, `counselor`, `admin` | Öğrenci arama ve sınıf listeleme | 200, 401 |
| 7 | Students | `/students/show.php` | GET | `teacher`, `counselor`, `admin` | Öğrenci detay ve zaman tüneli | 200, 401, 404 |
| 8 | Students | `/students/create.php` | POST | `admin` | Yeni öğrenci ekleme | 201, 401, 403, 409, 419, 422 |
| 9 | Students | `/students/update.php` | POST | `admin` | Öğrenci bilgisi ve not güncelleme | 200, 401, 403, 404, 419, 422 |
| 10 | Students | `/students/delete.php` | POST | `admin` | Öğrenci kaydını pasife alma | 200, 401, 403, 404, 419 |
| 11 | Students | `/students/import.php` | POST | `admin` | Toplu öğrenci listesi içe aktarma | 200, 401, 403, 419, 422 |
| 12 | Records | `/records/index.php` | GET | `teacher`, `counselor`, `admin` | Düzen kayıtlarını listeleme/filtreleme | 200, 401 |
| 13 | Records | `/records/create.php` | POST | `teacher`, `admin` | Yeni düzen kaydı oluşturma | 201, 401, 403, 404, 409, 419, 422 |
| 14 | Records | `/records/update.php` | POST | `admin` | Kayıt düzeltme ve düzenleme | 200, 401, 403, 404, 419, 422 |
| 15 | Records | `/records/cancel.php` | POST | `admin` | İdarecinin kaydı doğrudan iptal etmesi | 200, 401, 403, 404, 419, 422 |
| 16 | Records | `/records/request-cancel.php` | POST | `teacher` | Öğretmenin hatalı kayıt iptal talebi | 200, 401, 403, 404, 419, 422 |
| 17 | Records | `/records/review-cancel.php` | POST | `admin` | İptal talebini onaylama veya reddetme | 200, 401, 403, 404, 419, 422 |
| 18 | Observations| `/observations/index.php` | GET | `teacher`, `counselor`, `admin` | Davranış gözlem kayıtları listesi | 200, 401 |
| 19 | Observations| `/observations/show.php` | GET | `teacher`, `counselor`, `admin` | Gözlem kaydı detayı | 200, 401, 404 |
| 20 | Observations| `/observations/create.php` | POST | `teacher`, `admin` | Davranış gözlemi bildirme | 201, 401, 403, 404, 419, 422 |
| 21 | Observations| `/observations/update.php` | POST | `admin` | Gözlem inceleme ve statü güncelleme | 200, 401, 403, 404, 419, 422 |
| 22 | Observations| `/observations/cancel.php` | POST | `admin` | Gözlem kaydını iptal etme | 200, 401, 403, 404, 419, 422 |
| 23 | Support Cases| `/support-cases/index.php`| GET | `counselor`, `admin` | Destek vakaları listesi (Admin'e özel not gizli) | 200, 401, 403 |
| 24 | Support Cases| `/support-cases/create.php`| POST | `counselor`, `admin` | Yeni destek vakası açma | 201, 401, 403, 404, 419, 422 |
| 25 | Support Cases| `/support-cases/update.php`| POST | `counselor`, `admin` | Vaka güncelleme (Özel not YALNIZCA Rehberlik) | 200, 401, 403, 404, 419, 422 |
| 26 | Admin Actions| `/admin-actions/index.php` | GET | `admin`, `counselor` | İdari işlem geçmişini listeleme | 200, 401, 403 |
| 27 | Admin Actions| `/admin-actions/create.php`| POST | `admin` | İdari işlem / veli görüşmesi kaydetme | 201, 401, 403, 404, 419, 422 |
| 28 | Admin Actions| `/admin-actions/update.php`| POST | `admin` | İdari işlem detayını güncelleme | 200, 401, 403, 404, 419, 422 |
| 29 | Admin Actions| `/admin-actions/cancel.php`| POST | `admin` | İdari işlemi iptal etme | 200, 401, 403, 404, 419, 422 |
| 30 | Staff | `/staff/index.php` | GET | `teacher`, `counselor`, `admin` | Okul personeli ve nöbet listesi | 200, 401 |
| 31 | Staff | `/staff/show.php` | GET | `teacher`, `counselor`, `admin` | Personel detay bilgisi | 200, 401, 404 |
| 32 | Staff | `/staff/create.php` | POST | `admin` | Yeni personel kaydı ekleme | 201, 401, 403, 409, 419, 422 |
| 33 | Staff | `/staff/update.php` | POST | `admin` | Personel bilgisi ve branş güncelleme | 200, 401, 403, 404, 419, 422 |
| 34 | Staff | `/staff/status.php` | POST | `admin` | Personel aktif/pasif durumu değiştirme| 200, 401, 403, 404, 419, 422 |
| 35 | Staff | `/staff/import.php` | POST | `admin` | Toplu personel içe aktarma | 200, 401, 403, 419, 422 |
| 36 | Academic Years| `/academic-years/index.php`| GET | `teacher`, `counselor`, `admin` | Okul akademik dönemleri listesi | 200, 401 |
| 37 | Academic Years| `/academic-years/create.php`| POST | `admin` | Yeni akademik dönem oluşturma | 201, 401, 403, 409, 419, 422 |
| 38 | Academic Years| `/academic-years/set-active.php`| POST | `admin` | Aktif dönemi belirleme | 200, 401, 403, 404, 419, 422 |
| 39 | Academic Years| `/academic-years/archive.php`| POST | `admin` | Dönemi arşivleme | 200, 401, 403, 404, 419, 422 |
| 40 | Settings | `/settings/thresholds.php` | GET | `admin`, `teacher`, `counselor` | Kurum tolerans ve eşik limitleri | 200, 401 |
| 41 | Settings | `/settings/thresholds.php` | POST | `admin` | Eşik ayarlarını güncelleme | 200, 401, 403, 419, 422 |
| 42 | Settings | `/settings/thresholds-reset.php`| POST | `admin` | Eşik ayarlarını varsayılana sıfırlama | 200, 401, 403, 419 |
| 43 | Reports | `/reports/index.php` | GET | `admin`, `counselor` | İdari göstergeler ve durum raporları | 200, 401, 403 |
| 44 | Schools | `/schools/index.php` | GET | `teacher`, `counselor`, `admin` | Mevcut okul profili ve yapılandırması | 200, 401 |

---

## 3. NEGATİF TEST SENARYOLARI VE SÖZLEŞME DOĞRULAMASI

`tests/phase41-api-contracts.test.mjs` test paketi icra edilerek aşağıdaki negatif durumlar doğrulanmıştır:

1. **401 Unauthorized:** Oturum açmamış anonim kullanıcıların korumalı kaynaklara erişimi engellenmiş; `{"error": "Oturum açmanız gerekiyor."}` yanıtı alınmıştır.
2. **403 Forbidden:** Öğretmen rolünün yetkisiz olduğu yönetim uç noktaları (`/support-cases/index.php`, `/staff/create.php`, `/admin-actions/create.php`, vb.) çağrıldığında `{"error": "Bu işlem için yetkiniz bulunmuyor."}` yanıtı dönmüştür.
3. **404 Not Found (Cross-Tenant):** Yabancı bir okula ait kayıt veya öğrenci ID'si ile yapılan arama veya güncelleme talepleri, veri varlığını ele vermeksizin doğrudan `404 Not Found` dönmüştür.
4. **409 Conflict:** Aynı gün, aynı öğrenciye, aynı kategoride mükerrer onay (`isDuplicateConfirmed: false`) verilmeden ikinci bir kayıt girilmek istendiğinde sunucu işlemi durdurmuş; `{"isDuplicateWarning": true, "message": "..."}` ile 409 döndürmüştür. Mükerrer onayı verildiğinde ise `201 Created` üretilmiştir.
5. **419 Authentication Timeout (CSRF):** Durum değiştiren hiçbir POST isteğinin geçerli `X-CSRF-Token` başlığı olmadan kabul edilmediği kanıtlanmıştır.
6. **422 Unprocessable Entity:** Zorunlu alanlar (öğrenci kimliği, kategori, açıklama) eksik gönderildiğinde sistem tutarlı hata yanıtı üretmiştir.

---

## 4. FRONTEND İNCELENMESİ VE INDEXEDDB BAĞIMSIZLIĞI

`tests/helpers/audit-indexeddb.mjs` aracıyla tüm `js/` dizini taranmıştır:
- `students.js`, `records.js`, `schools.js`, `admin-actions.js`, `dashboard.js`: **0 Aktif IndexedDB çağrısı.**
- Tüm istemci modülleri veriyi doğrudan `js/api-client.js` üzerinden `fetch()` ile sunucu REST API'sinden almakta ve göndermektedir.
- Yerel depolama (IndexedDB), hiçbir canlı veri akışında kaynak olarak kullanılmamaktadır.
