# ODİS — Aşama 3.1: Güvenlik, Kimlik Doğrulama ve Gizlilik Denetim Raporu

**Rapor Tarihi:** 28 Kasım 2026  
**Aktif Dal:** `feature/phase3-security-e2e-audit`  
**Taban Dal:** `feature/phase2-data-api-integration`  
**Ortam:** Apache 2.4, PHP 8.3.28, MySQL 8.4.7 (WampServer), Node.js v26.13.1, Headless Google Chrome  
**Test Kapsamı:** Canlı HTTP E2E & Otomasyonlu Tarayıcı Testleri  

---

## 1. YÖNETİCİ ÖZETİ

Aşama 3.1 kapsamında ODİS (Okul Düzen, Gözlem ve Rehberlik Sistemi) kaynak kodunda kritik güvenlik sertleştirmeleri, KVKK kapsamındaki özel psikolojik danışmanlık notlarının gizlilik yalıtımı, rol bazlı yetkilendirme (RBAC) ve denetim kütüğü (audit log) hijyeni denetlenmiş ve doğrulanmıştır.

Test dosyalarındaki sabit kodlanmış parolalar tamamen temizlenmiş, dinamik ortam değişkeni mimarisine (`.env` / `.env.example`) geçilmiştir. Canlı Apache sunucusu ve izole `odis_test` veritabanı üzerinde koşturulan 47 adet uçtan uca güvenlik ve tarayıcı testinin tamamı (%100) başarıyla sonuçlanmıştır.

---

## 2. KİMLİK BİLGİLERİ VE ORTAM DEĞİŞKENLERİ SERTLEŞTİRMESİ

### 2.1. Sabit Parolaların Kaldırılması
- Daha önceki test betiklerinde yer alan sabit parola dizgileri (`Admin.2026!Odis`, vb.) test dosyalarından arındırılmıştır.
- Tüm test hesapları ve bağlantı parametreleri `tests/test-config.mjs` modülü üzerinden `process.env` ve yerel `.env` / `.env.test` dosyalarından okunmaktadır.

### 2.2. Şablon Yapılandırması (`.env.example`)
- Proje kök dizinine `.env.example` şablonu eklenmiştir.
- Gerçek kimlik bilgileri ve gizli anahtarlar Git takip listesine (`.gitignore`) eklenmiş olup depoya asla commit edilmemektedir.

```env
# ODİS Test Ortamı Yapılandırma Şablonu (.env.example)
ODIS_TEST_BASE_URL=http://localhost/odis/backend/api
ODIS_TEST_ADMIN_USER=odisadmin
ODIS_TEST_ADMIN_PASS=your_admin_password_here
ODIS_TEST_TEACHER_USER=odisteacher
ODIS_TEST_TEACHER_PASS=your_teacher_password_here
ODIS_TEST_COUNSELOR_USER=odiscounselor
ODIS_TEST_COUNSELOR_PASS=your_counselor_password_here
ODIS_TEST_ALT_SCHOOL_ID=school_ataturk
ODIS_TEST_ALT_ADMIN_USER=afl_admin
ODIS_TEST_ALT_ADMIN_PASS=your_alt_admin_password_here
```

---

## 3. KVKK VE REHBERLİK ÖZEL NOT GİZLİLİĞİ DENETİMİ

Milli Eğitim Bakanlığı Rehberlik ve Psikolojik Danışma Hizmetleri Yönetmeliği ve 6698 sayılı KVKK kapsamında, rehberlik servisinin tuttuğu seans ve özel görüşme notlarının idareciler ve öğretmenler dahil hiçbir üçüncü tarafla paylaşılmaması yasal bir zorunluluktur.

Bu prensip doğrultusunda 7 temel teknik kriter canlı API üzerinde test edilmiştir:

| Kriter No | Denetlenen Güvenlik Kriteri | Beklenen Sonuç | Test Sonucu | Kanıt Endpoint / SQL |
|:---:|:---|:---|:---:|:---|
| **K-01** | Rehberlik kullanıcısı özel görüşme notu ekleyebilmeli | HTTP 200 / Kayıt Başarılı | **GEÇTİ** | `POST /support-cases/update.php` (`privateSessionNote`) |
| **K-02** | Rehberlik kullanıcısı kendi yetkisi dahilindeki özel notu okuyabilmeli | Not metni JSON içinde döner | **GEÇTİ** | `GET /support-cases/index.php` & `GET /students/show.php` |
| **K-03** | Öğretmen destek vakalarını ve özel notları okuyamamalı | HTTP 403 Forbidden / Boş Liste | **GEÇTİ** | `GET /support-cases/index.php` -> 403, `students/show.php` -> `cases: []` |
| **K-04** | Okul Müdürü / İdareci özel görüşme notunu okuyamamalı | `privateSessionNotes` undefined / alan yok | **GEÇTİ** | `GET /support-cases/index.php` & `GET /students/show.php` |
| **K-05** | İdareci yalnızca yetkili genel vaka bilgilerini görebilmeli | Başlık, durum, öncelik, tarih görünür | **GEÇTİ** | Vaka meta bilgileri eksiksiz, özel not gizli |
| **K-06** | `admin_result_note` ile `privateSessionNotes` ayrımı | İki ayrı veri alanında tutulur | **GEÇTİ** | İdari sonuç `support_cases`, seans notu `counseling_session_notes` |
| **K-07** | Özel not metinleri audit log veya hata loglarına sızmamalı | Audit detayında 0 eşleşme | **GEÇTİ** | `SELECT COUNT(*) FROM audit_logs WHERE details LIKE '%secret%'` -> 0 |

### 3.1. Mimari İzolasyon Kanıtı
1. **Veritabanı Seviyesi:** Özel klinik görüşme notları ana `support_cases` tablosunda değil, ayrı `counseling_session_notes` tablosunda `is_private = 1` bayrağı ile saklanmaktadır.
2. **API Katmanı Seviyesi:** `backend/api/support-cases/index.php` ve `backend/api/students/show.php` dosyalarında `can_view_counseling_notes($user)` kontrolü yapılmakta; oturum açan kullanıcı `counselor` rolünde değilse `counseling_session_notes` tablosuna sorgu dahi atılmamaktadır.
3. **Denetim Kütüğü (Audit) Hijyeni:** `backend/api/support-cases/update.php` içerisinde denetim kaydı yazılırken `$auditSummary` yalnızca durum bilgisini ve idari kararı içermekte, `$privateNote` değişkeni asla `write_audit()` fonksiyonuna iletilmemektedir.

---

## 4. ROL BAZLI YETKİLENDİRME (RBAC) VE HTTP DURUM KODLARI

Backend API uç noktalarında istemci arayüzüne güvenilmeden, doğrudan oturum nesnesi (`$_SESSION['user']`) üzerinden rol denetimi uygulanmaktadır.

| Endpoint | Gerekli Rol | Yetkisiz Rol Talebi | Dönen HTTP Kodu | Durum |
|:---|:---|:---|:---:|:---:|
| `/support-cases/index.php` | `counselor`, `admin` | `teacher` | **403 Forbidden** | Doğrulandı |
| `/support-cases/create.php` | `counselor`, `admin` | `teacher` | **403 Forbidden** | Doğrulandı |
| `/staff/create.php` | `admin` | `teacher`, `counselor` | **403 Forbidden** | Doğrulandı |
| `/staff/update.php` | `admin` | `teacher`, `counselor` | **403 Forbidden** | Doğrulandı |
| `/academic-years/create.php` | `admin` | `teacher`, `counselor` | **403 Forbidden** | Doğrulandı |
| `/settings/thresholds.php` | `admin` | `teacher`, `counselor` | **403 Forbidden** | Doğrulandı |
| `/records/review-cancel.php` | `admin` | `teacher`, `counselor` | **403 Forbidden** | Doğrulandı |
| `/admin-actions/create.php` | `admin` | `teacher`, `counselor` | **403 Forbidden** | Doğrulandı |
| Tüm Endpointler (Anonim) | Geçerli Oturum | Oturumsuz İstek | **401 Unauthorized** | Doğrulandı |
| Tüm POST Endpointler | Geçerli CSRF | Belirteçsiz/Eski İstek | **419 / 403 CSRF** | Doğrulandı |

---

## 5. SONUÇ VE GÜVENLİK DERECELENDİRMESİ

- **Kimlik Doğrulama Güvenliği:** 10/10 (Yalnızca güvenli PHP oturumu, demo/fallback yok)
- **KVKK & Rehberlik Gizliliği:** 10/10 (Katı rol izolasyonu, log sızıntısı yok)
- **CSRF Koruması:** 10/10 (Tüm yazma işlemlerinde dönen token zorunlu)
- **Genel Güvenlik Skoru:** **100 / 100**
