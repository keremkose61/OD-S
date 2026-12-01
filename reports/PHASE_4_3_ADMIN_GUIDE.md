# ODİS — OKUL YÖNETİCİSİ VE İDARECİ KILAVUZU

**Sistem Adı:** ODİS (Okul Düzen, Gözlem ve Rehberlik Sistemi)  
**Hedef Kitle:** Okul Müdürleri, Müdür Başyardımcıları ve Müdür Yardımcıları  
**Rol Tanımı:** `admin`  
**Tarih:** 29 Kasım 2026  

---

## 1. İDARECİ GİRİŞİ VE GENEL BAKIŞ PANELİ

1. Giriş ekranında **"İdareci"** sekmesini seçin.
2. Yetkili kullanıcı adı ve parolanızla giriş yapın.
3. Ana ekranda okulun genel düzen durumunu gösteren göstergeler yer alır:
   - **Toplam Aktif Öğrenci Sayısı**
   - **Bugün Girilen Düzen Kayıtları**
   - **Onay Bekleyen İptal Talepleri Sayısı** (Rozet uyarısı)
   - **Kritik (Kırmızı) Durumdaki Öğrenciler**

---

## 2. İPTAL TALEPLERİNİ İNCELEME VE ONAYLAMA / REDDETME

Öğretmenler sehven girdikleri kayıtları silemez, iptal talebi oluştururlar. Bu talepleri karara bağlamak idarenin sorumluluğundadır:

1. Sol menüden veya bildirim çubuğundan **"İptal Talepleri"** bölümüne tıklayın.
2. Bekleyen talepler listesinde şu bilgiler yer alır:
   - Kaydı giren öğretmen ve kayıt tarihi
   - İptal talep eden öğretmen ve talep tarihi
   - Öğretmenin yazdığı **İptal Gerekçesi**
3. İşlem Butonları:
   - **Onayla (Yeşil):** Kayıt `cancelled` durumuna geçer. Öğrencinin aktif düzen geçmişinden ve risk puanı hesaplamalarından kalıcı olarak düşer. Sistemde izi saklanır (`cancelled_by_id`, `cancelled_at`).
   - **Reddet (Kırmızı):** İptal talebi gerekçeli olarak reddedilir; kayıt aktif kalmaya devam eder.
4. Yapılan tüm kararlar gerekçeleriyle birlikte `audit_logs` tablosuna otomatik olarak işlenir.

---

## 3. RİSK ANALİZİ VE EŞİK AYARLARINI YÖNETME (Karar Destek)

ODİS, her okulun kendi iç dinamiklerine ve öğrenci mevcuduna göre dinamik eşik belirlemesine imkan tanır:

1. Sol menüden **"Sistem Ayarları" $\rightarrow$ "Eşik Ayarları"** sekmesine geçin.
2. Aşağıdaki parametreleri okulunuzun disiplin kurulu kararına göre güncelleyebilirsiniz:
   - **Yeşil Durum Üst Sınırı:** Son 30 günde en fazla kaç kayıt yeşil kalmalı? *(Varsayılan: 2)*
   - **Turuncu Durum Aralığı:** Kaç kayıt arasında öğrenci izlemeye alınmalı? *(Varsayılan: 3 - 5)*
   - **Turuncu Kategori Tekrar Eşiği:** Son 14 günde aynı kategoride kaç tekrar turuncu yapmalı? *(Varsayılan: 3)*
   - **Kırmızı Durum Alt Sınırı:** Son 30 günde kaç kayıt doğrudan kırmızı (kritik) olmalı? *(Varsayılan: 6)*
   - **Kırmızı Kategori Tekrar Eşiği:** Son 30 günde aynı kategoride kaç tekrar kırmızı yapmalı? *(Varsayılan: 5)*
3. **"Eşikleri Kaydet"** butonuna basarak ayarları veritabanında kalıcı hale getirin.
4. İstenirse **"Varsayılanlara Sıfırla"** butonuyla fabrika ayarlarına dönülebilir.

---

## 4. İDARİ İŞLEM VE CHECKPOINT (DEĞERLENDİRME NOKTASI) OLUŞTURMA

Bir öğrenci Kırmızı duruma ulaştığında veya idareye çağrılıp velisiyle/öğrenciyle görüşüldüğünde:

1. Öğrencinin profiline gidin.
2. **"+ İdari İşlem Ekle"** butonuna basın.
3. İşlem türünü seçin:
   - `Veli Görüşmesi`
   - `Sözlü İkaz / Taahhütname`
   - `Disiplin Kurulu Sevki`
   - `Ödül / İyileşme Tespiti`
4. Görüşme özetini yazıp kaydedin.
5. **Checkpoint Etkisi:**
   - Bu işlem sisteme bir idari kontrol noktası olarak kaydedilir.
   - Bu tarihten sonra öğrenci kural ihlali yapmazsa süresi dolduğunda durumu normale döner.
   - Ancak idari işlemden SONRA yeni kayıt girilirse, sistem bu kayıtları **⚡ Şimşek Simgesi** ile etiketleyerek idareciye uyarır ("Son idari işlemden sonra X yeni kayıt").

---

## 5. PERSONEL VE AKADEMİK YIL YÖNETİMİ

### Yeni Personel Tanımlama
1. **"Personel Yönetimi"** sekmesini açın.
2. **"Yeni Personel Ekle"** butonuna basın.
3. Ad soyad, e-posta/kullanıcı adı, branş, nöbet günü ve sistem rolünü (`teacher`, `counselor`, `admin`) seçin.
4. Kullanıcı şifresi güvenli şekilde tanımlanır.

### Akademik Yıl Geçişi
1. Eğitim-öğretim yılı sonunda **"Akademik Yıllar"** menüsüne gidin.
2. **"Yeni Akademik Yıl Tanımla"** (ör. `2027-2028`) butonuna basın.
3. Yeni yılı **"Aktif Yıl Olarak Belirle"** seçeneğiyle etkinleştirin.
4. Eski yılın tüm kayıtları otomatik olarak arşivlenir; yeni yılda öğrenci istatistikleri tertemiz sıfırdan başlar.

---

## 6. DÖNEM SONU RAPORLAMA VE DİSİPLİN KURULU ÇIKTILARI

- **Sınıf Bazında İstatistikler:** Hangi şubelerde kural uyumunun düşük olduğu raporlanır.
- **Kategori Dağılımı:** En çok ihlal edilen kurallar (Kılık-kıyafet %45, Geç kalma %30 vb.) grafiklerle sunulur.
- **Öğrenci Bazlı Kronolojik Çıktı:** Disiplin kuruluna sevk edilen bir öğrencinin yıl boyunca aldığı tüm uyarılar, tarihler, ders saatleri ve öğretmen isimleriyle resmi inceleme çıktısı olarak alınabilir.
