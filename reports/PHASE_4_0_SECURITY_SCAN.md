# ODİS — Aşama 4.0: Güvenlik ve Sır Taraması (Security & Secrets Scan) Raporu

**Rapor Tarihi:** 28 Kasım 2026  
**Aktif Dal:** `feature/phase3-security-e2e-audit`  
**Taranan Dosya Sayısı:** 150 takip edilen dosya  
**Bulunan Güvenlik İhlali:** 0 (SIFIR)  
**Taranan Kategoriler:** Sabit parolalar, API anahtarları, Veritabanı kimlik bilgileri, Session & CSRF güvenliği, `.env` yönetimi, `.gitignore` kuralları, Hata logları sızıntısı, KVKK Rehberlik gizliliği.  

---

## 1. SIR VE KİMLİK BİLGİSİ TARAMASI BULGULARI

Tüm repository üzerinde regex tabanlı otomatik statik kod analizi ve manuel denetim yürütülmüştür:

| Kategori | Taranan Desenler | Tespit Edilen Risk | Açıklama |
|:---|:---|:---:|:---|
| **Sabit Kodlanmış Parolalar** | `password\s*=\s*['"]...['"]`, `admin.*pass` | **0 Bulgu** | Test kodları dahil tüm şifreler `.env` ve `process.env`'e taşındı |
| **API ve Erişim Anahtarları** | `AKIA[0-9A-Z]{16}`, `bearer\s+[a-zA-Z0-9_\-\.]{20,}` | **0 Bulgu** | Kod tabanında harici bulut/hizmet anahtarı bulunmamaktadır |
| **Özel Kriptografik Anahtarlar** | `-----BEGIN (RSA\|EC)? PRIVATE KEY-----` | **0 Bulgu** | Depoya hiçbir özel anahtar dosyası (`.pem`, `.key`) eklenmemiştir |
| **Canlı Veritabanı Parolaları** | `['"]password['"]\s*=>\s*['"][^'"]+['"]` | **0 Bulgu** | `config.php` dosyası şifre içermez, gitignored `config.local.php` okur |
| **`.env` Dosyalarının Durumu** | `git log --all --full-history -- ".env*"` | **0 Bulgu** | Git geçmişinde yalnızca örnek `.env.example` şablonu mevcuttur |

---

## 2. `.GITIGNORE` VE HASSAS DOSYA KORUMA KURALLARI

Depo kökündeki `.gitignore` dosyası çok katmanlı güvenlik kuralları içermektedir:

```gitignore
# Environment and secrets
.env
.env.*
!.env.example

# Dependencies
node_modules/
vendor/

# Logs
*.log
npm-debug.log*

# ODİS local backend secrets & overrides
backend/config/config.local.php
backend/config/config.test.php
config.local.php
config.test.php

# Local databases and runtime data
data/
*.sqlite
*.sqlite3
*.db
*.bak
*.backup
backups/
staging/
*.sql.gz
dump*.sql
```

**Değerlendirme:**
- Gerçek ortam değişkenleri (`.env`), yerel veritabanı şifreleri (`config.local.php`), geçici loglar ve veritabanı yedekleri (`.sql`, `.sql.gz`, `backups/`) otomatik olarak hariç tutulmaktadır.
- Sadece boş/örnek değerler içeren `.env.example` ve `config.example.php` şablonlarının depoya girmesine izin verilmektedir.

---

## 3. SESSION VE CSRF GÜVENLİK MİMARİSİ

### 3.1. PHP Oturum Sertleştirmesi (`backend/src/bootstrap.php`)
- `ini_set('session.use_strict_mode', '1');`: Sunucuda başlatılmamış sahte oturum kimlikleri reddedilir.
- `ini_set('session.use_only_cookies', '1');`: Oturum kimliklerinin URL parametresi üzerinden taşınması engellenir.
- `ini_set('session.cookie_httponly', '1');`: JavaScript üzerinden `document.cookie` ile oturum çerezi çalınması (XSS) önlenir.
- `ini_set('session.use_trans_sid', '0');`: Oturum sızıntısı engellenir.
- `session_set_cookie_params()`: `SameSite=Lax`, `Path=/`, `secure` (HTTPS için dinamik).
- **Hareketsizlik Zaman Aşımı:** 1800 saniye (30 dakika) sonra oturum sıfırlanır ve `session_regenerate_id(true)` çalıştırılır.

### 3.2. CSRF (Cross-Site Request Forgery) Koruması
- Her oturum başlangıcında kriptografik rastgele CSRF token üretilir (`bin2hex(random_bytes(32))`).
- Tüm `POST`, `PUT`, `DELETE` uç noktalarında `require_csrf()` fonksiyonu zorunludur.
- Doğrulama işlemi `hash_equals()` fonksiyonu kullanılarak zamanlama saldırılarına (timing attacks) karşı korumalı yapılır.
- Belirteç eksik veya geçersizse **HTTP 419** durum koduyla işlem durdurulur.

---

## 4. BİLGİ SIZINTISI VE HATA YÖNETİMİ GÜVENLİĞİ

1. **PHP Hata Mesajları:**
   - `backend/config/config.php` içerisinde yapılandırma eksikse, sunucu dosya yolunu veya PHP hata detayını istemciye basmak yerine doğrudan genel ve güvenli `HTTP 503 Servis geçici olarak kullanılamıyor.` JSON yanıtı döndürmektedir.
   - `json_response()` fonksiyonu tüm yanıtlara zorunlu olarak `Cache-Control: no-store, private` başlığı ekleyerek hassas verilerin ara sunucularda veya tarayıcı önbelleğinde saklanmasını engeller.

2. **KVKK Rehberlik Özel Görüşme Notları Denetimi:**
   - Özel klinik notlar yalnızca `counseling_session_notes` tablosunda ve sadece `counselor` rolünün erişimine açık olarak tutulmaktadır.
   - `write_audit()` fonksiyonu hiçbir zaman özel not metnini almamakta, yalnızca idari durum özetini kaydetmektedir.
   - Canlı veritabanı taramasında `audit_logs` tablosunda rehberlik seans metinlerine rastlanmamıştır (0 sızıntı).

---

## 5. GENEL GÜVENLİK DEĞERLENDİRMESİ

Repository üzerinde yapılan güvenlik taramasında hiçbir kritik veya yüksek seviyeli açık tespit edilmemiştir. Proje, MEB ve KVKK standartlarında güvenli yazılım geliştirme prensiplerine tam uyumludur.
