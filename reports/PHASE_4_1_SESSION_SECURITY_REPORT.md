# ODİS — Aşama 4.1: Oturum (Session) ve IP Güvenliği Denetim Raporu

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Tarih:** 29 Kasım 2026  
**Çalışma Dalı:** `feature/phase3-security-e2e-audit`  
**Test Dosyası:** `tests/phase41-session-and-ip-audit.test.mjs`  
**Durum:** DOĞRULANDI & RAPORLANDI  

---

## 1. GİRİŞ VE AMAÇ

Bu rapor; ODİS backend sistemindeki oturum (PHP session) yapılandırması, oturum sabitleme (session fixation) koruması, çerez parametreleri, CSRF koruması, boşta kalma zaman aşımı (idle timeout) ve önceki dokümantasyonda iddia edilen "IP bağlama (IP binding)" mekanizmasının teknik gerçekliğini bağımsız testlerle ortaya koymak amacıyla hazırlanmıştır.

---

## 2. PHP OTURUM YAPILANDIRMASI KOD İNCELEMESİ

Oturum yönetimi `backend/src/bootstrap.php` içerisinde şu direktiflerle yapılandırılmıştır:

```php
// ── Session hardening ────────────────────────────────────────────────────────
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
ini_set('session.cookie_httponly', '1');
ini_set('session.use_trans_sid', '0');
ini_set('session.entropy_length', '32');

$sessionConfig = $config['session'] ?? [];
session_name((string) ($sessionConfig['name'] ?? 'ODISSESSID'));

$isSecure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
$forceSecure = (bool) ($sessionConfig['force_secure'] ?? false);

session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'secure'   => $isSecure || $forceSecure,
    'httponly' => true,
    'samesite' => 'Lax',
]);

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

// ── Idle timeout ─────────────────────────────────────────────────────────────
$idleTimeout = (int) ($sessionConfig['idle_timeout'] ?? 1800);
if (isset($_SESSION['last_activity']) && time() - (int) $_SESSION['last_activity'] > $idleTimeout) {
    $_SESSION = [];
    session_regenerate_id(true);
}
$_SESSION['last_activity'] = time();
```

---

## 3. BAĞIMSIZ TEST BULGULARI VE KANITLAR

Aşağıdaki testler `tests/phase41-session-and-ip-audit.test.mjs` üzerinden doğrudan canlı Apache ve PHP ortamına karşı icra edilmiştir.

### 3.1. Session Fixation (Oturum Sabitleme) Koruması
- **Test:** `SESS 01: Pre-auth ve Post-auth Session Fixation koruması`
- **İnceleme:** Kullanıcı anonim olarak `/backend/api/auth/csrf.php` çağırdığında bir `ODISSESSID` oturum çerezi alır (pre-auth session). Ardından bu çerezle `/backend/api/auth/login.php` adresine geçerli kimlik bilgileri gönderilir.
- **Sonuç:** `login.php` içerisindeki `session_regenerate_id(true);` çağrısı sayesinde, giriş sonrasında sunucudan dönen Set-Cookie başlığındaki `ODISSESSID` değeri giriş öncesindeki değerden tamamen farklılaşmıştır. Eski oturum ID'si geçersiz kılınmıştır.
- **Durum:** ✅ GEÇTİ (PASS)

### 3.2. Çerez Güvenlik Özellikleri
- **Test:** `SESS 02: Oturum çerezinin güvenlik özellikleri (HttpOnly, SameSite, Path)`
- **İnceleme:** Sunucunun ürettiği `Set-Cookie` başlığı incelenmiştir.
  - `HttpOnly`: Var. İstemci tarafındaki JavaScript (XSS saldırıları) ile oturum çerezi okunamaz.
  - `SameSite=Lax`: Var. Çapraz site istek sahteciliği (CSRF) riskini sınırlar.
  - `Path=/`: Var. Çerez tüm uygulama yollarında geçerlidir.
  - `Secure`: Yerel HTTP ortamında `false`, HTTPS üzerinde veya `force_secure=true` yapıldığında `true`.
- **Durum:** ✅ GEÇTİ (PASS)

### 3.3. CSRF Koruması ve HTTP 419 Yanıtı
- **Test:** `SESS 03: CSRF doğrulaması (Eksik, Hatalı ve Geçerli Token)`
- **İnceleme:**
  - `X-CSRF-Token` başlığı olmadan yapılan POST istekleri: Reddedildi (`HTTP 419 Authentication Timeout`).
  - Sahte/yanlış `X-CSRF-Token` ile yapılan POST istekleri: Reddedildi (`HTTP 419 Authentication Timeout`).
  - Geçerli token ile yapılan POST istekleri: Kabul edildi (`HTTP 200 OK`).
- **Teknik Düzeltme Notu:** Apache HTTP Server'da varsayılan RFC listesinde 419 durum kodu bulunmadığından, PHP `http.php` modülü güncellenerek `HTTP/1.1 419 Authentication Timeout` başlığı açıkça tanımlanmış ve istemciye tam uyumlu 419 JSON hatası döndürülmesi sağlanmıştır.
- **Durum:** ✅ GEÇTİ (PASS)

---

## 4. KRİTİK TESPİT: IP BAĞLAMA (IP BINDING) DURUMU

### 4.1. Kod Denetimi Bulgusu
- `backend/src/bootstrap.php`, `backend/src/auth.php` ve `backend/api/auth/login.php` dosyalarında yapılan satır satır incelemede:
  - `$_SESSION['client_ip']` veya benzeri bir değişken **tutulmamaktadır**.
  - İstek anında `$_SERVER['REMOTE_ADDR']` ile oturum sahibinin IP'sini karşılaştıran herhangi bir kontrol kodu **bulunmamaktadır**.
  - `$_SERVER['REMOTE_ADDR']` yalnızca `login_attempts` tablosuna brute-force takibi ve `audit_logs` tablosuna denetim amacıyla yazılmaktadır; oturum doğrulamasında girdi olarak kullanılmamaktadır.

### 4.2. Çalışma Zamanı Kanıtı
`tests/phase41-session-and-ip-audit.test.mjs` testinde (SESS 04):
- Geçerli bir öğretmen oturumu açılmıştır.
- Ardından aynı `ODISSESSID` çerezi ile `X-Forwarded-For: 203.0.113.195`, `Client-IP: 203.0.113.195` başlıkları gönderilerek `/backend/api/auth/me.php` çağrılmıştır.
- İstek `200 OK` dönmüş ve oturum sonlandırılmamıştır.

### 4.3. Mimari Değerlendirme ve Düzeltme
- **Tespit:** Önceki proje dokümanlarında (Aşama 4.0 Öğretmen Kabul Paketi) yer alan *"Session: ... IP bağlama"* ifadesi **teknik olarak yanlıştır / uygulanmamıştır**.
- **Pedagojik ve Mobil Gerekçe:** Okul ortamında nöbet tutan veya koridorda dolaşan öğretmenlerin telefon/tabletleri okul Wi-Fi ağı ile 4G/5G mobil verisi arasında sık sık geçiş yapmaktadır. Katı bir IP bağlama mekanizması, öğretmen koridorda yürürken IP değiştiğinde oturumu anında sonlandırarak veri kaybına ve mağduriyete yol açabilirdi.
- **Alınan Aksiyon:** `README.md` ve `reports/PHASE_4_0_TEACHER_ACCEPTANCE_PACKAGE.md` belgelerinden "IP bağlama" iddiası **tamamen kaldırılmış**, oturum güvenliğinin katı çerez bayrakları ve CSRF belirteçleriyle sağlandığı dürüst ve şeffaf biçimde belgelenmiştir.

---

## 5. ÖZET SONUÇ

| Kriter | Tasarım Beyanı | Gerçek Durum | Test Durumu |
|:---|:---|:---|:---:|
| **Session Fixation Koruması** | `session_regenerate_id(true)` | Uygulandı ve kanıtlandı | ✅ PASS |
| **Çerez Güvenliği** | HttpOnly + SameSite=Lax | Uygulandı ve kanıtlandı | ✅ PASS |
| **CSRF Koruması** | İstek başına token + hash_equals | Uygulandı ve kanıtlandı | ✅ PASS |
| **Oturum Zaman Aşımı** | 1800 saniye (30 dk) | Uygulandı | ✅ PASS |
| **IP Bağlama (IP Binding)** | İddia Edilen: Var | **GERÇEK: UYGULANMADI** | ⚠️ Düzeltildi |
