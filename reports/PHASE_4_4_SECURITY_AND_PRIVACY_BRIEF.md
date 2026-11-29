# ODİS — AŞAMA 4.4 GÜVENLİK VE MAHREMİYET BİLGİLENDİRME NOTU (SECURITY & PRIVACY BRIEF)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.4  
**Tarih:** 29 Kasım 2026  
**Hedef Kitle:** Öğretmenler Kurulu, Okul Yönetimi ve Rehberlik Servisi  
**Amacı:** Sistemde uygulanan bilgi güvenliği, mahremiyet ve veri izolasyonu kurallarını şeffaf, dürüst ve teknik sınırlarıyla açıklamak  

---

## 1. GİRİŞ VE TEMEL YAKLAŞIM

ODİS, bir okulun en hassas süreçlerinden olan öğrenci gözlemleri, kılık-kıyafet/düzen takibi ve psikolojik danışmanlık yönlendirmelerini dijital ortamda yönetmektedir. Bu süreçlerin sağlıklı işlemesi; **objektiflik, adalet ve mahremiyet** ilkelerinin yazılım mimarisinde tavizsiz korunmasına bağlıdır.

Aşağıda sistemimizin güvenlik mekanizmaları ve bilinen teknik sınırları tüm açıklığıyla sunulmuştur.

---

## 2. GÜVENLİK VE GİZLİLİK MİMARİSİ

### 1. Rol Tabanlı Yetkilendirme (RBAC) ve Rehberlik Notu İzolasyonu
- **Öğretmen Rolü:** Yalnızca kendi okulunun öğrenci kütüğünü arayabilir, düzen kaydı ve gözlem ekleyebilir, sehven girdiği kayıt için iptal talebi oluşturabilir. Öğretmenler rehberlik destek vakalarını veya özel klinik seans notlarını **kesinlikle göremez**.
- **İdareci Rolü:** Kurumdaki tüm düzen kayıtlarını, istatistikleri ve iptal taleplerini inceler; iptalleri onaylar veya reddeder. Eşik ayarlarını ve personel nöbetlerini yönetir. Destek vakasının açıldığını ve idari sonuç tavsiyesini (`admin_result_note`) görebilir; ancak **özel psikolojik seans notlarına teknik olarak erişemez**.
- **Rehberlik Servisi:** Rehberlik uzmanı öğrencinin psikolojik görüşme notlarını (`counseling_session_notes`) tam metin olarak kaydeder ve inceler. Bu notlar sunucu tarafı PHP sorgularında yalnızca `counselor` rolüne dönecek şekilde kilitlenmiştir.
- **Sıfır Sızıntı (Zero-Leakage):** İdareci veya öğretmenin tarayıcısına rehberlik özel notları ağ paketi düzeyinde iletilmez. Notlar sistem denetim loglarına (`audit_logs`) veya hata günlüklerine asla yazılmaz.

### 2. Çok Kiracılı (Multi-Tenant) Okul İzolasyonu
- Sistem çoklu okul desteğine sahiptir. Her okul bağımsız bir `school_id` ile ayrılır.
- Bir kullanıcının ait olduğu okul bilgisi yalnızca doğrulanmış sunucu oturumundan (`$_SESSION['user']['schoolId']`) okunur; istemciden gelen harici okul parametreleri yok sayılır.
- Başka bir okulun öğrencisine veya kaydına doğrudan ID ile erişilmeye çalışıldığında, sistem varlık hakkında bilgi sızdırmamak adına **HTTP 404 Not Found** döner.

### 3. Oturum ve İstek Güvenliği
- **Oturum Çerezleri:** Çerezler `HttpOnly` (JavaScript ile okunamaz/çalınamaz) ve `SameSite=Lax` (harici sitelerden CSRF saldırılarına karşı koruma) bayraklarıyla üretilir.
- **CSRF Koruması:** Giriş, çıkış ve tüm durum değiştiren (POST) isteklerde oturuma bağlı dinamik `X-CSRF-Token` başlığı zorunludur ve sunucuda `hash_equals()` ile kriptografik olarak denetlenir.
- **Session Fixation Koruması:** Oturum açıldığında ve kapatıldığında `session_regenerate_id(true)` çağrılarak oturum kimliği yenilenir; eski kimlikler geçersiz kılınır.
- **Hareketsizlik Zaman Aşımı:** 1800 saniye (30 dakika) boyunca işlem yapılmadığında oturum otomatik olarak sonlandırılır.

---

## 3. DÜRÜST VE ŞEFFAF TEKNİK SINIRLAMALAR

Öğretmenler kuruluna ve yönetime dürüstlük ilkesi gereğince aşağıdaki teknik sınırlar açıkça beyan edilmelidir:

1. **At-Rest Şifreleme:**  
   Rehberlik özel seans notları ve düzen kayıtları veritabanında disk düzeyinde (at-rest encryption) kriptografik algoritmalarla şifrelenmiş değildir. Gizlilik; **sunucu katmanındaki katı rol tabanlı yetki kontrolleri (RBAC), API filtreleri ve veritabanı kullanıcı izinleri** ile sağlanmaktadır.
2. **IP Bağlama (IP Binding):**  
   Oturumlar kullanıcının IP adresine sabitlenmemiştir (mobil ağlarda baz istasyonu değişiminde öğretmenin oturumunun düşmesini engellemek için). Oturum güvenliği HttpOnly çerez, SameSite ve CSRF token mekanizmalarıyla temin edilmektedir.
3. **KVKK / MEB Sertifikasyonu:**  
   Sistem tasarımı KVKK ilkelerine ve Türk PDR Derneği mesleki mahremiyet standartlarına uygun olarak modellenmiştir; ancak üçüncü taraf bağımsız bir resmi KVKK uyumluluk sertifikası veya MEB entegrasyon belgesi henüz bulunmamaktadır.
4. **Ekran Görüntüsü Kanıtları:**  
   Responsive mobil ve masaüstü uyumluluk doğrulamaları `css/responsive.css` medya sorguları, layout hesaplamaları ve DOM testleri ile kanıtlanmıştır; depoda fiziksel PNG/JPG ekran görüntüsü dosyası tutulmamaktadır.

---

## 4. ÖĞRETMENLER VE İDARECİLER İÇİN GÜVENLİK TAVSİYELERİ

- Nöbet esnasında cep telefonunuzu başkalarının görebileceği şekilde açık bırakmayınız.
- Nöbet veya ders bitiminde profil menüsünden **"Çıkış Yap"** butonuna basarak oturumunuzu sonlandırınız.
- Sisteme giriş şifrenizi öğrencilerle veya meslektaşlarınızla paylaşmayınız; yapılan tüm kayıtlar adınıza denetim kütüklerinde (`audit_logs`) saklanmaktadır.
