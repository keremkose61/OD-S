# ODİS — AŞAMA 4.5 GÜVENLİK, GİZLİLİK VE BİLİNEN SINIRLAMALAR KONTROL RAPORU

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.5  
**Tarih:** 29 Kasım 2026  
**Denetçi:** Uygulama Güvenliği ve Sistem Mimarisi Ekibi  
**Durum:** Güvenlik Mekanizmaları Doğrulandı / Sınırlamalar Şeffaf Olarak İlan Edildi  

---

## 1. TEMEL GÜVENLİK VE GİZLİLİK MEKANİZMALARI

Öğretmen kabulü ve canlı sunum öncesinde sistemin güvenlik ve veri gizliliği katmanları incelenmiş ve durumları teyit edilmiştir:

| Güvenlik Alanı | Uygulanan Mekanizma | İlgili Dosya / Kod Referansı | Doğrulama Durumu |
|---|---|---|:---:|
| **Okul İzolasyonu (Multi-Tenancy)** | `$_SESSION['school_id']` bazlı filtreleme; başka okulun verilerine erişim engeli (404/403) | `backend/src/Student/StudentRepository.php` | ✅ ETKİN |
| **Rol Tabanlı Erişim (RBAC)** | `teacher`, `counselor`, `admin` rolleri. Yetkisiz API çağrıları reddedilir | `backend/src/Auth/AuthService.php` | ✅ ETKİN |
| **Rehberlik Özel Notları Gizliliği** | Öğretmen sorgularında psikolojik/özel görüşme detayları SQL ve API seviyesinde filtrelenir | `backend/api/records/index.php` | ✅ ETKİN |
| **CSRF Koruması** | State değiştiren (POST/PUT/DELETE) tüm isteklerde CSRF token doğrulaması | `backend/src/Security/CsrfService.php` | ✅ ETKİN |
| **Session Sertleştirmesi** | `HttpOnly=true`, `SameSite=Lax`, `use_strict_mode=1`, `ODISSESSID`, 1800 sn idle timeout | `backend/src/bootstrap.php` | ✅ ETKİN |
| **Sentetik Veri Güvencesi** | Test ve sunum alanında gerçek şahıs verisi bulunmaz, sentetik okul kimlikleri geçerlidir | `tests/phase42-verification-suite.test.mjs` | ✅ DOĞRULANDI |
| **Hata Mesajı Sanitasyonu** | İstemciye ham SQL exception veya stack trace döndürülmez; jenerik JSON hata mesajları iletilir | `backend/src/bootstrap.php` | ✅ ETKİN |

---

## 2. BİLİNEN TEKNİK SINIRLAMALAR (TRANSPARENT LIMITATIONS)

Yazılım kalitesi ve mühendislik dürüstlüğü gereğince, sistemdeki bilinen kısıtlar kurul heyetine açıkça beyan edilmektedir:

### 2.1. Disk Üzerinde Durağan Veri Şifrelemesi (At-Rest Encryption) Yoktur
- Veritabanındaki metin alanları (öğrenci gözlem notları, gerekçeler) disk üzerinde MySQL InnoDB tablolarında açık metin (plaintext) saklanmaktadır.
- Bu veriler işletim sistemi ve veritabanı erişim izinleri (RBAC, dosya izinleri) ile korunmaktadır. TDE (Transparent Data Encryption) veya uygulama içi asimetrik alan şifrelemesi henüz mevcut değildir.

### 2.2. IP Adresi Bağlama (IP Binding) Uygulanmamaktadır
- Kullanıcı oturumları IP adresine kilitlenmemiştir.
- Neden: Öğretmenlerin nöbet sırasında okul WiFi ağları ile hücresel veri (4G/5G) arasında geçiş yaparken oturumlarının kopmaması ve mağduriyet yaşamaması amaçlanmıştır.
- Güvenlik Karşılığı: Oturum çalınma riskine karşı `HttpOnly`, `SameSite=Lax`, `use_strict_mode=1` ve 30 dakikalık boşta kalma zaman aşımı (idle timeout) devrededir.

### 2.3. Çerez SameSite Politikası `Lax` Olarak Yapılandırılmıştır
- `SameSite=Strict` yerine `SameSite=Lax` kullanılmaktadır.
- Neden: Kullanıcıların okul e-posta veya portal bağlantılarından ODİS'e yönlenirken oturum çerezinin güvenle taşınması ve gezinme akışının bozulmaması sağlanmıştır.

### 2.4. Gerçek Öğretmen Kabulü Henüz Yapılmamıştır
- 61 adet otomatik entegrasyon testinin başarılı olması teknik bir olgunluk kanıtıdır; insan kullanıcının resmî kabulü yerine geçmez.
- `teacherAcceptanceCompleted = false` bayrağı kurul kararı çıkana kadar geçerlidir.

### 2.5. Canlı Veritabanı Migrasyonu Henüz Onaylanmamıştır
- Canlı `odis` veritabanı şeması ve verileri el değmemiş durumdadır.
- Kurul kabulü ve okul yönetimi onayı alınmadan üretim veritabanında hiçbir migration çalıştırılmayacaktır (`productionReady = false`).

---

## 3. SUNUM ÖNCESİ GÜVENLİK TAVSİYELERİ

1. Sunum bilgisayarında tarayıcı gizli pencere (Incognito) veya temiz bir kullanıcı profili kullanılmalıdır.
2. Projektör veya harici ekrana yansıtma yapılırken geliştirici araçları (DevTools Network sekmesi) açılmamalıdır (çerez ve oturum kimliklerinin görünmemesi için).
3. Sunum sonunda SCN-08 adımıyla oturum mutlaka kapatılmalıdır.
