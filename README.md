# ODİS — Okul Düzen, Gözlem, Rehberlik ve Yönetim Sistemi

![Durum](https://img.shields.io/badge/A%C5%9Fama-4.3_Öğretmen_Kabul_ve_Sunum_Hazırlığı-blue)
![Mimari](https://img.shields.io/badge/Mimari-PHP_8.3_%2B_MySQL_8.4_%2B_REST_API-emerald)
![Yetkilendirme](https://img.shields.io/badge/Auth-PHP_Session_%2B_CSRF_%2B_RBAC-green)
![Testler](https://img.shields.io/badge/Testler-61_%2F_61_Ge%C3%A7ti_(%25100)-success)
![Üretim Durumu](https://img.shields.io/badge/%C3%9Cretim-Canl%C4%B1_Yay%C4%B1n_Onay%C4%B1_Bekliyor-amber)

> **📌 PROJE DURUM BİLDİRİMİ (AŞAMA 4.3):**  
> ODİS projesinde Aşama 1 (Kimlik Doğrulama Sertleştirmesi), Aşama 2 & 2.1 (Tüm Domain Modüllerinin PHP REST API'ye Entegrasyonu), Aşama 3.1 (Canlı E2E API Testleri, Rehberlik Gizliliği, Çok Kiracılı Okul İzolasyonu), Aşama 4.1 (Güvenlik Düzeltmeleri ve Bağımsız Doğrulama), Aşama 4.2 (Bağımsız Geri Yükleme Tatbikatı) ve Aşama 4.3 (Öğretmen Kabul Hazırlığı, Gerçek Kullanım Senaryoları ve Sunum Paketi) başarıyla tamamlanmıştır.  
> Tüm istemci modülleri (`students.js`, `records.js`, `admin-actions.js`, `schools.js`, `status-engine.js`, vb.) IndexedDB bağımlılığından arındırılarak merkezi REST API'ye bağlanmıştır.  
> **Üretim Durumu (`productionReady: false`):** Sistemin canlı üretim yayını (`productionReady: true`), canlı `odis` veritabanına şema genişletme migrasyonunun uygulanması ve öğretmen değerlendirme heyetinin resmi onayının ardından aktive edilecektir.

---

## 🏛️ Mimari ve Güvenlik Modeli

### 1. Sunucu Tarafı Kimlik Doğrulama (Tek Geçerli Mekanizma)
- Tüm kimlik doğrulama işlemleri PHP 8.3 backend (`/backend/api/auth/*`) ve MySQL `users` tablosu üzerinden yürütülür.
- **Oturum Güvenliği:** `HttpOnly`, `SameSite=Lax`, `session.use_strict_mode=1`, `session.use_only_cookies=1`, 32 bayt rastgele entropi ve 1800 saniye (30 dakika) hareketsizlik zaman aşımı. IP bağlama uygulanmamıştır; oturum güvenliği modern standartlara uygun HttpOnly çerezler, SameSite ve istek başına dinamik CSRF belirteçleri ile korunmaktadır.
- **CSRF Koruması:** Giriş, çıkış ve tüm durum değiştiren isteklerde `X-CSRF-Token` başlığı zorunludur ve sunucuda `hash_equals()` ile kriptografik olarak doğrulanır.
- **Kaba Kuvvet (Brute-Force) Koruması:** `login_attempts` tablosu üzerinden IP ve kullanıcı bazında hız sınırlaması (HTTP 429) uygulanır.
- **İstemci Depolama Yasağı:** `localStorage` veya `sessionStorage` oturum kanıtı olarak kabul edilmez. Sunucu oturumu sonlandığında tüm korumalı ekranlar anında kilitlenir.

### 2. Çok Kiracılı (Multi-Tenant) Okul İzolasyonu
- Her okul benzersiz bir `school_id` ile ayrılır (`schools` tablosu).
- Kullanıcının okul kimliği yalnızca doğrulanmış sunucu oturumundan (`$_SESSION['user']['schoolId']`) okunur; istemciden gönderilen `schoolId` veya `school_id` parametreleri yok sayılır.
- Farklı bir okulun öğrencisine veya kaydına erişilmeye çalışıldığında bilgi sızıntısını önlemek için `404 Not Found` dönülür.

### 3. Rol Tabanlı Yetkilendirme (RBAC) ve Rehberlik Notu Gizliliği
- **Kullanıcı Rolleri:**
  - `teacher` (Öğretmen): Düzen kaydı oluşturma, iptal talebi gönderme, davranış gözlemi girme, öğrenci arama.
  - `counselor` (Rehberlik Servisi): Destek vakası açma, genel durum takibi ve **yalnızca rehberliğe özel rol bazlı erişim korumalı görüşme notları** (`counseling_session_notes`). Veritabanında at-rest şifreleme bulunmamakta olup; gizlilik sunucu tarafı RBAC ve API filtreleme katmanlarıyla kesin olarak sağlanır.
  - `admin` (Okul Müdürü / İdareci): Personel yönetimi, akademik yıl yönetimi, okul eşik ayarları, iptal onay/ret kararları, idari işlemler ve genel vaka takibi.
- **Çift Katmanlı Rehberlik Gizliliği:** Özel psikolojik danışmanlık görüşme notları idarecilerden ve öğretmenlerden rol bazlı API filtresiyle tamamen yalıtılmıştır. İdareci öğrenci detayında vakayı görse dahi `privateSessionNotes` alanı idareciye iletilmez (undefined/gizli). Özel not metinleri denetim kütüklerine (`audit_logs`) veya hata loglarına asla yazılmaz.

### 4. Dinamik Eşik Motoru ve Objektif İzleme
- **8 Düzen Kategorisi:** `kilik-kiyafet`, `sac`, `sakal`, `arma`, `makyaj`, `aksesuar`, `gec-gelme`, `diger`.
- **Eşik Algoritması:** Son 30 günlük kayıtlar ve son 14 günlük tekrarlar üzerinden yeşil (normal), turuncu (dikkat) ve kırmızı (müdahale) durumları dinamik hesaplanır.
- **Okul Bazlı Yapılandırma:** Eşik değerleri `school_thresholds` tablosunda saklanır, yönetim panelinden değiştirilebilir ve sıfırlanabilir.

---

## 🚀 Kurulum ve Çalıştırma Yönergesi

ODİS, PHP 8.1+ (önerilen: PHP 8.3) ve MySQL 8.0+ (önerilen: MySQL 8.4) çalıştıran bir Apache web sunucusu gerektirir.

### 1. Gereksinimler
- Apache 2.4+ (`mod_headers`, `mod_rewrite`, `.htaccess` `AllowOverride All` etkin)
- PHP 8.1+ (`pdo_mysql`, `mbstring`, `json`, `session` eklentileri)
- MySQL 8.0+ / 8.4+

### 2. Adım Adım Kurulum

1. **Depoyu Klonlayın veya WAMP/Apache Dizinine Alın:**
   ```bash
   git clone https://github.com/keremkose61/OD-S.git
   ```

2. **Yerel Yapılandırmayı Oluşturun:**
   `backend/config/config.example.php` dosyasını `backend/config/config.local.php` olarak kopyalayın ve veritabanı bağlantı bilgilerinizi tanımlayın:
   ```php
   return [
       'database' => [
           'host'     => '127.0.0.1',
           'port'     => 3306,
           'name'     => 'odis',
           'username' => 'root',
           'password' => 'guclu_veritabani_sifreniz',
           'charset'  => 'utf8mb4',
       ],
       'session' => [
           'name'         => 'ODISSESSID',
           'idle_timeout' => 1800,
           'force_secure' => false, // Üretimde HTTPS ile true yapın
       ],
   ];
   ```

3. **Veritabanı Şemasını Yükleyin:**
   ```bash
   # Test ortamı için:
   php backend/scripts/migrate.php --target=odis_test
   ```

4. **Yetkili Kullanıcı Oluşturun (CLI):**
   ```bash
   php backend/scripts/create_user.php <kullanici_adi> <teacher|counselor|admin> <school_id>
   ```

5. **Testleri Çalıştırın:**
   ```bash
   # Ortam yapılandırmasını hazırlayın (.env)
   cp .env.example .env
   # Test paketlerini koşturun (Node.js v20+)
   node --test tests/live-e2e-apache.test.mjs
   node --test tests/phase31-security-and-isolation.test.mjs
   node --test tests/phase31-browser-e2e.test.mjs
   ```

---

## 📊 Test Başarı Raporu Özeti

| Test Paketi | Dosya | Test Sayısı | Başarılı | Başarısız | Kapsam |
|:---|:---|:---:|:---:|:---:|:---|
| **Canlı Apache API Testleri** | `tests/live-e2e-apache.test.mjs` | 12 | 12 | 0 | 19 yeni API endpoint'i, Staff CRUD, Eşikler, İptal Akışı |
| **Güvenlik & Okul İzolasyonu** | `tests/phase31-security-and-isolation.test.mjs` | 17 | 17 | 0 | 7 KVKK Rehberlik kriteri, 10 Çapraz Okul Yalıtım senaryosu |
| **Tarayıcı Uçtan Uca (E2E)** | `tests/phase31-browser-e2e.test.mjs` | 18 | 18 | 0 | Gerçek Headless Chrome ile 18 kullanıcı akışı, DOM & UI |
| **TOPLAM** | **3 Test Paketi** | **47** | **47** | **0** | **%100 Başarı Oranı** |

---

## 📁 Proje Dosya Yapısı

```text
odis/
├── index.html                  # Ana Single Page Application (SPA) kabuğu
├── manifest.json / sw.js       # PWA tanımları ve Service Worker
├── .env.example                # Güvenli ortam değişkenleri şablonu
├── backend/
│   ├── api/                    # 44 adet PHP REST API uç noktası
│   │   ├── academic-years/     # Dönem listeleme, ekleme, arşivleme, aktif yapma
│   │   ├── admin-actions/      # İdari işlem kaydı, güncelleme, iptal
│   │   ├── audit/              # Okul denetim kütüğü listeleme
│   │   ├── auth/               # csrf.php, login.php, logout.php, me.php
│   │   ├── observations/       # Davranış gözlem CRUD ve iptal akışı
│   │   ├── records/            # Düzen kayıtları, mükerrer kontrolü, iptal talep/onay
│   │   ├── reports/            # Yönetim analitik ve durum göstergeleri
│   │   ├── schools/            # Okul detay bilgisi
│   │   ├── settings/           # Dinamik eşik ayarları (get, save, reset)
│   │   ├── staff/              # Personel CRUD, statü ve toplu içe aktarma
│   │   ├── students/           # Öğrenci CRUD, detay ve arama
│   │   └── support-cases/      # Rehberlik vakaları ve gizli seans notları
│   ├── config/                 # config.php, config.example.php
│   ├── database/               # schema.sql, migrations/ (draft & rollback)
│   ├── scripts/                # migrate.php, create_user.php, test_backend.php
│   └── src/                    # bootstrap.php, Database.php, auth.php, http.php, helpers.php
├── js/
│   ├── api-client.js           # Merkezi REST API istemcisi (CSRF ve oturum yönetimi)
│   ├── app.js                  # Başlatma orkestratörü ve çalışma zamanı durumu
│   ├── auth.js                 # Sunucu oturumu ve RBAC istemci mantığı
│   ├── router.js               # İstemci yönlendiricisi ve korumalı ekran bekçisi
│   ├── ui.js                   # Modal, toast ve tasarım bileşenleri
│   ├── status-engine.js        # Dinamik eşik ve durum hesaplama motoru
│   ├── students.js             # Öğrenci REST API servis katmanı
│   ├── records.js              # Düzen kayıtları REST API servis katmanı
│   ├── admin-actions.js        # İdari işlemler REST API servis katmanı
│   ├── schools.js              # Okul ve dönem REST API servis katmanı
│   ├── teacher.view.js         # Öğretmen ana sayfası ve giriş ekranı görünümü
│   ├── admin.view.js           # Yönetici paneli ve idari görünüm
│   ├── counselor.view.js       # Rehberlik paneli ve seans görünümü
│   └── student.view.js         # Öğrenci arama ve profil görünümü
├── reports/                    # Aşama 1 - 4.0 teknik denetim ve faz raporları
└── tests/                      # Canlı Apache API, Güvenlik, İzolasyon ve Tarayıcı E2E testleri
```

---

## 📄 Lisans ve Telif Hakları
ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
Tüm hakları saklıdır © 2026.
