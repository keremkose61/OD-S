# ODİS — Aşama 4.1: Rehberlik Notları Şifreleme ve Gizlilik Derinlemesine Denetim Raporu

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Tarih:** 29 Kasım 2026  
**Çalışma Dalı:** `feature/phase3-security-e2e-audit`  
**Test Dosyası:** `tests/phase41-counseling-privacy-deep.test.mjs`  
**Durum:** DOĞRULANDI & DÜZELTİLDİ  

---

## 1. GİRİŞ VE AMAÇ

Bu denetim; ODİS projesindeki psikolojik danışmanlık ve rehberlik servisinin tuttuğu seans notlarının veri akışını, veritabanı saklama biçimini, şifreleme iddialarının doğruluğunu ve erişim denetimi sınırlarını bağımsız incelemelerle netleştirmek amacıyla hazırlanmıştır.

---

## 2. VERİTABANI VE ŞİFRELEME (AT-REST ENCRYPTION) İNCELEMESİ

### 2.1. Veritabanı Şeması Denetimi
`counseling_session_notes` tablosu `tests/helpers/db-query.php` ve MySQL `DESCRIBE` komutu ile incelenmiştir:

```sql
CREATE TABLE `counseling_session_notes` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `case_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `school_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `author_id` bigint unsigned NOT NULL,
  `note` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `session_date` date NOT NULL,
  `is_private` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
);
```

### 2.2. Şifreleme Durumu ve Kod Tespiti
- `counseling_session_notes.note` alanı veritabanında standart `TEXT` tipindedir.
- `backend/api/support-cases/update.php` ve `create.php` dosyalarında yapılan satır satır incelemede:
  - `openssl_encrypt()`, `sodium_crypto_*()` veya benzeri bir simetrik/asimetrik kriptografik fonksiyon **kullanılmamaktadır**.
  - `backend/config/config.php` veya `.env` dosyalarında herhangi bir veri şifreleme anahtarı (encryption key) **tanımlı değildir**.
  - Veritabanına doğrudan yapılan SQL sorgularında girilen test notunun düz metin (plaintext) olarak saklandığı fiziksel olarak doğrulanmıştır.

### 2.3. Rapor ve Belge Düzeltmesi
- **Önceki İddia:** Aşama 4.0 belgelerinde yer alan *"Rehberlik Servisi Paneli: ... şifrelenmiş seans notları"* ifadesi veritabanı seviyesinde gerçeği yansıtmamaktadır.
- **Düzeltme:** Belgelerdeki bu ifade:  
  **"Rol bazlı erişim denetimiyle (RBAC) korunan özel seans notları"**  
  olarak güncellenmiştir.

---

## 3. ROL BAZLI ERİŞİM DENETİMİ (RBAC) VE GİZLİLİK KATMANLARI

Veritabanında at-rest şifreleme bulunmamakla birlikte, uygulama seviyesinde **çok katmanlı ve katı bir erişim kısıtlaması** başarıyla uygulanmaktadır:

### 3.1. Yetki Fonksiyonu (`backend/src/auth.php`)
```php
function can_view_counseling_notes(array $user): bool
{
    return ($user['role'] ?? '') === 'counselor';
}
```
Özel klinik seans notlarını okuma ve yazma izni **yalnızca ve kesin olarak** `counselor` rolüne verilmiştir.

### 3.2. Öğretmen İzolasyonu (`tests/phase41-counseling-privacy-deep.test.mjs`)
- Öğretmen kullanıcısı `/backend/api/support-cases/index.php` adresine istek attığında doğrudan `HTTP 403 Forbidden` almaktadır.
- Öğretmen `/backend/api/students/show.php?id=...` üzerinden bir öğrencinin profiline baktığında, yanıt içerisindeki `cases` veya `supportCases` listesi tamamen boş dizi (`[]`) olarak dönmekte; rehberlik vakalarının varlığı dahi öğretmenden gizlenmektedir.

### 3.3. Okul İdaresi (Admin) İzolasyonu
- Okul müdürü/yöneticisi `/backend/api/support-cases/index.php` ve `/backend/api/students/show.php` uç noktalarında vakaların genel durumunu (başlık, açılış tarihi, öncelik, genel idari sevk durumu) görebilmektedir.
- Ancak idareciye dönen yanıtta `privateSessionNotes` alanı API katmanında filtrelenmekte ve tanımsız (`undefined`) bırakılmaktadır.
- İdarecinin aldığı JSON yanıtında rehberlik uzmanının girdiği özel seans metni harfi harfine taranmış ve **sıfır sızıntı** olduğu kanıtlanmıştır.

### 3.4. Log ve Denetim (Audit) İzolasyonu
- Rehberlik uzmanı özel görüşme notu eklediğinde, `write_audit()` fonksiyonu tetiklense dahi denetim günlüğüne yalnızca işlem adı (`SUPPORT_CASE_UPDATED`) yazılmaktadır.
- MySQL `audit_logs` tablosunda `details` kolonu taranmış, özel not metninin audit loglarına veya PHP hata loglarına **asla sızmadığı** bağımsız testle kanıtlanmıştır (`count_secret_audit = 0`).

---

## 4. BAĞIMSIZ TEST TABLOSU

| Test Kodu | Senaryo | Beklenen Davranış | Gerçekleşen | Durum |
|:---|:---|:---|:---|:---:|
| **PRIV 01** | Veritabanı Şeması İncelemesi | `note` alanı `TEXT` (Plaintext), anahtar yok | Doğrulandı (At-rest şifreleme yok) | ✅ PASS |
| **PRIV 02** | Rehberlik Uzmanı Yazma/Okuma | Vaka ve özel not oluşturup okuyabilme | `201 Created` & `200 OK` (Not görünür) | ✅ PASS |
| **PRIV 03** | Öğretmen Erişimi | Vaka listesi engeli ve detay izolasyonu | `403 Forbidden` & Boş Dizi (`[]`) | ✅ PASS |
| **PRIV 04** | Yönetici (Admin) Erişimi | Genel vaka bilgisi var, özel seans notu yok | `200 OK` & `privateSessionNotes: undefined` | ✅ PASS |
| **PRIV 05** | Audit & Log Sızıntı Kontrolü | Denetim kütüklerinde gizli not metni bulunmaması | SQL Araması: 0 Eşleşme | ✅ PASS |

---

## 5. SONUÇ VE ÖNERİ

1. Rehberlik notlarının güvenliği veritabanı dosyasının disk üzerinde şifrelenmesiyle (AES-256) değil, **uygulama katmanında rol tabanlı sıkı izolasyon (RBAC)** ve **API yanıt filtrelemesi** ile sağlanmaktadır.
2. Bu durum projenin pedagojik ve etik hedeflerini tam olarak karşılamaktadır: Okul idaresi veya öğretmenler sistem arayüzünden veya API üzerinden rehberlik notlarına asla ulaşamaz.
3. Ancak gelecekte sunucuya fiziksel erişim sağlayabilecek sistem yöneticilerine karşı tam koruma hedeflenirse, Aşama 5 kapsamında PHP `openssl_encrypt()` veya MySQL TDE (Transparent Data Encryption) ile at-rest şifreleme bir geliştirme maddesi olarak yol haritasına eklenebilir.
