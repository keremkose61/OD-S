# ODİS — AŞAMA 4.4 CANLI SUNUM ÖNCESİ KONTROL LİSTESİ (PRE-FLIGHT CHECKLIST)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.4  
**Tarih:** 29 Kasım 2026  
**Kullanım Zamanı:** Öğretmen Kurulu, Komisyon Kabul Sunumu veya Canlı Demo Öncesi (T-30 Dakika)  
**Amacı:** Canlı sunum sırasında teknik aksaklık, bağlantı kopması, yetki hatası veya veri tutarsızlığı yaşanmasını önlemek için uygulanacak standart kontrol prosedürü  

---

## 1. ALTYAPI VE SUNUCU KONTROLLERİ (T-30 DK)

| No | Kontrol Maddesi | Doğrulama Yöntemi | Beklenen Durum | Kontrol Sonucu |
|:---:|---|---|---|:---:|
| 1.1 | **WampServer Servis Durumu** | Görev çubuğundaki Wamp simgesi kontrolü | Yeşil simge (Apache ve MySQL çalışıyor) | [ ] OK &nbsp; [ ] HATA |
| 1.2 | **Apache Web Sunucusu Erişimi** | Tarayıcıda `http://localhost/odis/` açılması | HTTP 200 OK, Giriş ekranı yükleniyor | [ ] OK &nbsp; [ ] HATA |
| 1.3 | **PHP Sürümü ve Eklentiler** | `php -v` komutu veya `/api/health.php` | PHP 8.3.x, PDO MySQL, mbstring, session aktif | [ ] OK &nbsp; [ ] HATA |
| 1.4 | **MySQL Veritabanı Bağlantısı** | Port 3306 ve test DB sorgulanabilirliği | Bağlantı hatası yok (`odis_test` aktif) | [ ] OK &nbsp; [ ] HATA |
| 1.5 | **Veritabanı Güvenlik İzolasyonu** | Canlı `odis` DB'ye bağlanılmadığının teyidi | Canlı `odis` kesinlikle seçilmemeli | [ ] OK &nbsp; [ ] HATA |

---

## 2. GİRİŞ VE GÜVENLİK KONTROLLERİ (T-20 DK)

| No | Kontrol Maddesi | Doğrulama Yöntemi | Beklenen Durum | Kontrol Sonucu |
|:---:|---|---|---|:---:|
| 2.1 | **Giriş Ekranı Yüklenmesi** | Tarayıcıda login sayfasının açılması | Form ve 3 rol sekmesi (`Öğretmen`, `İdare`, `Rehberlik`) hazır | [ ] OK &nbsp; [ ] HATA |
| 2.2 | **CSRF Token Başlatma** | Ağ (Network) sekmesinde `csrf.php` isteği | HTTP 200 OK, `csrfToken` alınıyor, çerez `SameSite=Lax` | [ ] OK &nbsp; [ ] HATA |
| 2.3 | **Öğretmen Test Hesabı** | Test kullanıcısı ile giriş denemesi | Başarılı giriş, Öğretmen Ana Ekranına yönlendirme | [ ] OK &nbsp; [ ] HATA |
| 2.4 | **İdareci Test Hesabı** | Gizli pencerede idareci hesabı ile giriş | Başarılı giriş, Yönetim Paneline yönlendirme | [ ] OK &nbsp; [ ] HATA |
| 2.5 | **Rehberlik Test Hesabı** | Ayrı pencerede rehberlik hesabı ile giriş | Başarılı giriş, Vaka Yönetim Paneline yönlendirme | [ ] OK &nbsp; [ ] HATA |
| 2.6 | **Hatalı Giriş Engeli** | Yanlış şifre ile giriş denemesi | HTTP 401 Unauthorized, "Hatalı şifre" uyarısı | [ ] OK &nbsp; [ ] HATA |

---

## 3. İŞLEVSELLİK VE DEMO AKIŞI KONTROLLERİ (T-10 DK)

| No | Kontrol Maddesi | Doğrulama Yöntemi | Beklenen Durum | Kontrol Sonucu |
|:---:|---|---|---|:---:|
| 3.1 | **Öğrenci Arama Hızı** | Arama kutusuna `104` ve `Ahmet` yazılması | 1 saniye altında kart listeleme, debounce çalışıyor | [ ] OK &nbsp; [ ] HATA |
| 3.2 | **Düzen Kaydı Ekleme** | Kılık-kıyafet kategorisi ile test kaydı | HTTP 201 Created, yeşil toast bildirimi | [ ] OK &nbsp; [ ] HATA |
| 3.3 | **Mükerrer Kayıt Uyarısı** | Aynı gün aynı kategoriyi tekrar kaydetme | HTTP 409 Conflict, sarı uyarı modalı açılıyor | [ ] OK &nbsp; [ ] HATA |
| 3.4 | **İptal Talebi Oluşturma** | Kaydın yanından "İptal Talep Et" butonuna basma | Statü `cancellation_requested`, gerekçe kaydediliyor | [ ] OK &nbsp; [ ] HATA |
| 3.5 | **İdareci İptal Onayı** | İdareci ekranında bekleyen iptali onaylama | Statü `cancelled` oluyor, risk sayacından düşüyor | [ ] OK &nbsp; [ ] HATA |
| 3.6 | **Rehberlik Mahremiyeti** | İdareci ve öğretmen ekranında profil inceleme | Özel klinik seans notları (`privateSessionNotes`) görünmüyor | [ ] OK &nbsp; [ ] HATA |
| 3.7 | **Çoklu Okul İzolasyonu** | Başka okulun ID'si ile istek gönderme | HTTP 404 Not Found dönüyor, veri sızmıyor | [ ] OK &nbsp; [ ] HATA |
| 3.8 | **Güvenli Çıkış (Logout)** | Profil menüsünden "Çıkış Yap"a basma | Oturum sonlanıyor, login ekranına dönülüyor, geri tuşu engelli | [ ] OK &nbsp; [ ] HATA |

---

## 4. DONANIM VE SUNUM ORTAMI KONTROLLERİ (T-5 DK)

| No | Kontrol Maddesi | Doğrulama Yöntemi | Beklenen Durum | Kontrol Sonucu |
|:---:|---|---|---|:---:|
| 4.1 | **Projeksiyon / Tahta Çözünürlüğü**| Ekranı yansıtma ve çözünürlük ayarı | Tipografi net okunabilir (1080p veya 720p ölçekli) | [ ] OK &nbsp; [ ] HATA |
| 4.2 | **Mobil Görünüm Testi** | F12 DevTools Mobil Emülasyonu (390px) | Yatay taşma %0, dokunma hedefleri min 44px | [ ] OK &nbsp; [ ] HATA |
| 4.3 | **Tarayıcı Konsol Hataları** | F12 Console sekmesi incelemesi | Kırmızı kritik JavaScript hatası yok | [ ] OK &nbsp; [ ] HATA |
| 4.4 | **Hazır Pencereler** | Biri normal, biri gizli 2 tarayıcı sekmesi | Öğretmen ve İdareci oturumları hazır bekletiliyor | [ ] OK &nbsp; [ ] HATA |

---

## 5. ACİL DURUM VE YEDEK PLANI (FALLBACK RUNBOOK)

- **Sorun: Apache veya MySQL yanıt vermiyor.**
  - *Müdahale:* WampServer menüsünden "Restart All Services" seçeneğine tıklayın, 10 saniye bekleyin.
- **Sorun: Tarayıcıda eski CSRF veya oturum çakıştı.**
  - *Müdahale:* `Ctrl + Shift + Delete` ile oturum çerezlerini temizleyin veya doğrudan Gizli Pencere (Incognito) açın.
- **Sorun: Test öğrencisi silinmiş veya bulunamıyor.**
  - *Müdahale:* Varsayılan test öğrencisi No: `104` (Ahmet Yılmaz) yerine okul kütüğündeki başka bir aktif öğrenciyi (No: `101`, `102` veya `103`) aratın.
- **Sorun: Sunum esnasında internet erişimi kesildi.**
  - *Müdahale:* ODİS tamamen yerel WampServer üzerinde (`localhost`) çalışacak şekilde yapılandırılmıştır; dış internet bağlantısına bağımlılığı yoktur, sunum kesintisiz devam eder.

---

## 6. KONTROL ONAYI

Kontroller ..... / ..... / 2026 tarihinde sunum sorumlusu tarafından eksiksiz icra edilmiştir.

**Sunum Sorumlusu Adı Soyadı:** ................................................................  
**İmza:** [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]
