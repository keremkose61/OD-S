# ODİS — Okul Düzen, Gözlem, Rehberlik ve Yönetim Sistemi

![Durum](https://img.shields.io/badge/Durum-Geli%C5%9Ftirme_%2F_A%C5%9Fama_1_G%C3%BCvenlik-orange)
![Mimari](https://img.shields.io/badge/Mimari-PHP_8.3_%2B_MySQL_8.4-blue)
![Yetkilendirme](https://img.shields.io/badge/Auth-HttpOnly_Session_%2B_CSRF-green)
![Üretim Durumu](https://img.shields.io/badge/%C3%9Cretim-Haz%C4%B1r_De%C4%9Fil-red)

> **⚠️ ÖNEMLİ DURUM BİLDİRİMİ (ÜRETİME HAZIR DEĞİLDİR):**  
> Bu sürüm (**Aşama 1: Kimlik Doğrulama Sıkılaştırması**), demo girişlerini, çevrimdışı oturum düşüşlerini ve `localStorage` tabanlı sahte oturumları kaldırarak yalnızca **PHP 8 + MySQL oturum tabanlı kimlik doğrulamayı** geçerli kılmıştır.  
> Ancak **öğrenci, okul düzeni, gözlem, rehberlik destek süreci ve idari işlem veri modülleri** (`js/students.js`, `js/records.js`, `js/schools.js`, `js/admin-actions.js`, `js/dashboard.js`) henüz istemci tarafında `IndexedDB` kullanmaktadır ve PHP REST API'ye tam olarak bağlanmamıştır. Bu nedenle henüz API'ye taşınmamış verilerin gerçek okul verisi gibi gösterilmemesi için korumalı veri ekranları geçici olarak kilitlenmiştir. **Sistem şu anki haliyle üretim kullanımı için hazır değildir.**

---

## 🏛️ Gerçek PHP 8 + MySQL 8 Mimari ve Güvenlik Modeli

### 1. Sunucu Tarafı Kimlik Doğrulama (Tek Geçerli Mekanizma)
- Tüm oturum doğrulamaları PHP 8.3 backend (`backend/api/auth/login.php`, `me.php`, `logout.php`, `csrf.php`) ve MySQL `users` tablosu üzerinden gerçekleştirilir.
- **Oturum Güvenliği:** `HttpOnly`, `SameSite=Lax`, `session.use_strict_mode=1`, `session.use_only_cookies=1` ve 1800 saniye (30 dk) hareketsizlik zaman aşımı.
- **CSRF Koruması:** Giriş, çıkış ve tüm yazma istekleri `X-CSRF-Token` başlığı ile gönderilir ve sunucuda `hash_equals()` ile doğrulanır. CSRF belirteci alınamazsa istemci istek göndermez.
- **Kaba Kuvvet (Brute-Force) Koruması:** `login_attempts` tablosu üzerinden 15 dakika içinde aynı kullanıcı anahtarı (`SHA-256`) + IP adresinden 5 başarısız deneme sonrası hız sınırlaması (HTTP 429) uygulanır.
- **İstemci Depolama Yasağı:** `localStorage` üzerinde kullanıcı, rol veya okul kimliği saklanmaz ve oturum kanıtı olarak kabul edilmez. Sunucu erişilemediğinde uygulama güvenli biçimde kilitlenir.

### 2. Çok Okullu Veri Yalıtımı (Multi-Tenant Isolation)
- Her okul benzersiz `school_id` kimliği ile ayrılır (`schools` tablosu).
- Kullanıcının `school_id` bilgisi yalnızca sunucu oturumundan (`current_user($pdo)`) okunur; istemci gövdesinden veya URL parametresinden gönderilen `school_id` değerleri backend tarafında yok sayılır.

### 3. Rol Tabanlı Yetkilendirme (RBAC) ve KVKK Rehberlik Gizliliği
- **Roller:** `teacher` (Öğretmen), `counselor` (Rehberlik Servisi), `admin` (İdareci).
- İstemci tarafındaki yönlendirici (`js/router.js`) yalnızca arayüz gizliliği ve UX koruması sağlar; asıl yetkilendirme her PHP API uç noktasında `require_user()` ve `require_role()` ile zorunlu kılınır.
- **Çift Katmanlı Rehberlik Gizliliği:** Özel klinik görüşme notları (`counseling_session_notes` tablosu) yalnızca `counselor` rolüne açıktır (`can_view_counseling_notes()`). İdareciler ve öğretmenler bu notlara erişemez; özel notlar `audit_logs` tablosuna yazılmaz.

### 4. Akademik Yıl, Tekrar Kontrolü ve Soft Delete
- **8 Düzen Kategorisi:** `kilik-kiyafet`, `sac`, `sakal`, `arma`, `makyaj`, `aksesuar`, `gec-gelme`, `diger`.
- Öğrenci ve düzen kayıtları `academic_year_id` kapsamındadır; önceki dönem kayıtları arşivde korunur.
- İptal edilen düzen kayıtları fiziksel olarak silinmez (`status = 'cancelled'`), denetim izinde saklanır.

---

## 🛠️ Backend Kurulum Talimatları (Apache / WampServer)

ODİS, PHP 8.1+ ve MySQL 8.0+ çalıştıran bir Apache web sunucusu gerektirir. Statik dosya sunucuları (`Live Server`, `python -m http.server`, `npx serve`) backend API'sini çalıştıramadığı için kullanılamaz.

### Gereksinimler
- PHP 8.1 veya üzeri (önerilen: PHP 8.3)
- MySQL 8.0+ / MariaDB 10.4+
- Apache (`mod_headers`, `.htaccess` `AllowOverride All` etkin)
- PHP Eklentileri: `pdo_mysql`, `mbstring`, `json`, `session`

### Kurulum Adımları

1. **Yerel Yapılandırma Dosyasını Oluşturun:**
   `backend/config/config.example.php` dosyasını `backend/config/config.local.php` adıyla kopyalayın ve yalnızca yerel/ortama özel veritabanı bilgilerinizi tanımlayın (`config.local.php` `.gitignore` kapsamındadır, sürüm kontrolüne gönderilmez).

2. **Veritabanı Şemasını Uygulayın:**
   - **Test Ortamı (`odis_test`):**
     ```bash
     php backend/scripts/migrate.php --target=odis_test
     ```
   - **Canlı Ortam (`odis` — Yalnızca yetkili kurulumda):**
     ```bash
     php backend/scripts/migrate.php --target=odis --force-live --skip-seed
     ```
   *(Not: Güvenlik gereği varsayılan/demo şifreler kaldırılmıştır. `--dry-run` parametresi ile önceden yapısal denetim yapılabilir.)*

3. **Personel Hesabı Oluşturun (CLI):**
   Yetkili personel hesapları yalnızca komut satırından ve **en az 12 karakterli güçlü parola** kuralıyla oluşturulur:
   ```bash
   php backend/scripts/create_user.php <kullanici_adi> <teacher|counselor|admin> <school_id>
   ```

4. **Backend Birim Kontrollerini Çalıştırın (Veritabanı Bağımsız):**
   ```bash
   php backend/scripts/test_backend.php
   ```

---

## 🔒 Test ve Üretim Ortamlarının Ayrılması

| Özellik | Test Ortamı (`odis_test`) | Üretim / Canlı Ortam (`odis`) |
| :--- | :--- | :--- |
| **Veritabanı Adı** | `odis_test` | `odis` |
| **Migration Onayı** | `--target=odis_test` | `--target=odis --force-live` |
| **Varsayılan Kullanıcı Tohumlama** | Yalnızca `ODIS_TEST_SEED_PASSWORD` ortam değişkeni (`>=12` karakter) tanımlıysa | Devre dışı (yalnızca `create_user.php`) |
| **HTTPS / Çerez Politikası** | Yerel HTTP testlerinde `force_secure => false` | Üretimde HTTPS zorunlu (`force_secure => true`) |
| **İstemci Seed Verisi (`SeedData`)** | Yalnızca test yapılandırması açıkça etkinse | Tamamen kapalı |

> **Uyarı:** Üretim veritabanı üzerinde asla otomatik test, seed veya deneme betiği çalıştırmayın.

---

## 📁 Proje Dosya Yapısı ve Mevcut Entegrasyon Durumu

```text
odis/
├── index.html                  # Ana SPA iskeleti
├── manifest.json / sw.js       # PWA tanımları
├── backend/
│   ├── api/                    # PHP 8 REST API uç noktaları (Auth, Students, Records, Support, Audit...)
│   ├── config/
│   │   ├── config.php          # Hata sızıntısını engelleyen failsafe yapılandırıcı
│   │   └── config.example.php  # Örnek yerel yapılandırma şablonu
│   ├── database/schema.sql     # 13 tablolu ilişkisel MySQL şeması
│   ├── scripts/                # CLI kurulum (migrate.php, create_user.php, test_backend.php)
│   └── src/                    # bootstrap.php, Database.php, auth.php, http.php
├── js/
│   ├── auth.js                 # ✅ Hardened: Yalnızca PHP + MySQL oturumu (/auth/*)
│   ├── router.js               # ✅ Hardened: Sunucu oturumu ve kilit kontrolü
│   ├── app.js                  # ✅ Hardened: Başlatma kilidi & entegrasyon durumu kapısı
│   ├── teacher.view.js         # ✅ Demo girişleri ve sabit şifreler temizlendi
│   ├── admin.view.js           # ⏳ Korumalı kapı arkasında (API geçişi bekliyor)
│   ├── counselor.view.js       # ⏳ Korumalı kapı arkasında (API geçişi bekliyor)
│   ├── student.view.js         # ⏳ Korumalı kapı arkasında (API geçişi bekliyor)
│   ├── students.js             # ⏳ IndexedDB kullanıyor -> Aşama 2 API entegrasyonu bekliyor
│   ├── records.js              # ⏳ IndexedDB kullanıyor -> Aşama 2 API entegrasyonu bekliyor
│   ├── schools.js              # ⏳ IndexedDB kullanıyor -> Aşama 2 API entegrasyonu bekliyor
│   ├── admin-actions.js        # ⏳ IndexedDB kullanıyor -> Aşama 2 API entegrasyonu bekliyor
│   └── dashboard.js            # ⏳ IndexedDB kullanıyor -> Aşama 2 API entegrasyonu bekliyor
└── reports/                    # Güvenlik ve faz denetim raporları
```

---

## 📌 Sonraki Aşama Yol Haritası (Aşama 2)

Üretime geçiş öncesinde tamamlanması gereken adımlar:
1. `js/students.js`, `js/records.js`, `js/schools.js`, `js/admin-actions.js` ve `js/dashboard.js` modüllerinin `IndexedDB` çağrılarından arındırılarak mevcut `/backend/api/*` REST uç noktalarına bağlanması.
2. Tüm yazma işlemlerinde `Auth.apiPost()` üzerinden `X-CSRF-Token` başlığının zorunlu olarak iletilmesi.
3. İzole `odis_test` ortamı üzerinde uçtan uca entegrasyon testlerinin (API + UI) geçirilmesi.
