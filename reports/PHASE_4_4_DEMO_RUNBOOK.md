# ODİS — AŞAMA 4.4 CANLI DEMO ÇALIŞTIRMA KILAVUZU (DEMO RUNBOOK)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.4  
**Tarih:** 29 Kasım 2026  
**Hedef Kitle:** Sunumu Gerçekleştirecek Proje Sorumlusu veya Öğretmen Temsilcisi  
**Demo Süresi:** 10 Dakika  
**Gerekli Ortam:** 
- Tarayıcı Pencere 1 (Normal Pencere): Öğretmen Oturumu (`http://localhost/odis/`)
- Tarayıcı Pencere 2 (Gizli / İkinci Pencere): İdareci Oturumu (`http://localhost/odis/`)
- Test Öğrencisi: No `104`, Ahmet Yılmaz (9-A)

---

## DAKİKA DAKİKA CANLI DEMO AKIŞI

### [00:00 – 01:30] GİRİŞ VE SİSTEMİN AMACI
- **Görsel:** Giriş Ekranı (Login Portal) projeksiyona yansıtılır.
- **Konuşmacı:**
  > *"Sayın müdürüm ve değerli meslektaşlarım; bugün okulumuzun nöbet ve düzen süreçlerini kağıt yükünden kurtaran, adil ve şeffaf dijital takip platformumuz ODİS'in canlı gösterimindeyiz. Sistem tamamen okulumuzun iç dinamiklerine uygun ve mobil uyumlu olarak tasarlanmıştır."*
- **Eylem:** 
  - Öğretmen sekmesine dokunulur, test öğretmeni ile giriş yapılır.
  - Öğretmen ana ekranı, nöbet günü bilgisi ve günlük sayaçlar gösterilir.

---

### [01:30 – 03:00] KORİDORDA 10 SANİYEDE ÖĞRENCİ ARAMA VE KAYIT
- **Görsel:** Öğretmen Ana Ekranı $\rightarrow$ Arama Çubuğu $\rightarrow$ Öğrenci Profili.
- **Konuşmacı:**
  > *"Diyelim ki koridorda veya bahçede nöbettesiniz. Öğrencinin numarasını sormanız yeterli. Arama kutusuna 104 yazıyorum; 1 saniye içinde Ahmet Yılmaz karşımızda. Durumu şu an Yeşil, yani genel olarak kurallara uyumlu."*
- **Eylem:**
  - `104` tuşlanır, öğrenci kartına tıklanır.
  - **"+ Yeni Düzen Kaydı"** butonuna basılır.
  - `Kılık/Kıyafet` seçilir, `"Sivil sweatshirt"` yazılıp **"Kaydet"**e basılır.
  - Sağ üstte yeşil başarı bildirimi ve kaydın anında profilde belirdiği gösterilir.

---

### [03:00 – 04:30] ADALET MEKANİZMASI: MÜKERRER KAYIT UYARISI
- **Görsel:** Öğrenci Profili $\rightarrow$ Mükerrer Uyarı Modalı.
- **Konuşmacı:**
  > *"Şimdi en kritik adalet güvencemizi görelim. Öğleden sonra başka bir nöbetçi arkadaşımız aynı öğrenciyi aynı gün tekrar yazmaya kalkarsa ne olur?"*
- **Eylem:**
  - Aynı öğrenciye tekrar **"+ Yeni Düzen Kaydı"** denir.
  - Yine `Kılık/Kıyafet` seçilir ve doğrudan **"Kaydet"** butonuna basılır.
- **Beklenen Ekran:** 
  - Sarı arka planlı **"Mükerrer Kayıt Uyarısı"** açılır.
- **Konuşmacı:**
  > *"Sistem durduruyor! 'Bu öğrenci hakkında bugün sabah saatinde zaten kılık-kıyafet kaydı girildi' diyor. Böylece öğrenciye gereksiz mükerrer ceza/uyarı yazılması engelleniyor. Öğretmen dilerse 'Öğleden sonra tekrar ikaz edildi' gerekçesi yazarak onaylı giriş yapabilir."*

---

### [04:30 – 06:00] HATALI KAYIT İPTAL TALEBİ WORKFLOW
- **Görsel:** Düzen Kaydı $\rightarrow$ İptal Talep Formu.
- **Konuşmacı:**
  > *"Peki öğretmenimiz sehven yanlış numara yazdıysa? ODİS'te öğretmenler sistemi manipüle etmemek adına kaydı doğrudan silemez; gerekçeli bir iptal talebi oluşturur."*
- **Eylem:**
  - Kaydın yanındaki **"İptal Talep Et"** butonuna basılır.
  - Gerekçe: `"Öğrencinin forması montunun altındaymış, yanlış gözlem"` yazılıp gönderilir.
  - Kaydın statüsünün `İptal Bekliyor` sarı rozetine dönüştüğü gösterilir.

---

### [06:00 – 07:30] İDARECİ EKRANI: İPTAL ONAYI VE DENETİM İZİ
- **Görsel:** Pencere 2 (İdareci Yönetim Paneli).
- **Konuşmacı:**
  > *"Şimdi okul müdürümüzün masasına geçiyoruz. İdareci ekranında 'Onay Bekleyen İptal Talebi' rozeti belirdi."*
- **Eylem:**
  - İdareci panelinde **"İptal Talepleri"** bölümü açılır.
  - Öğretmenin adı, saati ve yazdığı iptal gerekçesi gösterilir.
  - **"Onayla"** (Yeşil) butonuna basılır.
- **Konuşmacı:**
  > *"İdareci gerekçeyi onayladığı an kayıt iptal edildi statüsüne geçer. Hem denetim loglarına kimin iptal ettiği işlenir hem de öğrencinin aktif risk hesaplamasından kalıcı olarak düşer."*

---

### [07:30 – 08:30] ÖĞRETMEN EKRANINDA GÜNCELLEMENİN KANITI
- **Görsel:** Pencere 1 (Öğretmen Paneli).
- **Eylem:**
  - Öğrenci profili yenilenir.
  - Kaydın üzerinde `İptal Edildi` gri rozeti gösterilir.
  - Öğrencinin aktif durumunun Yeşil kaldığı teyit edilir.

---

### [08:30 – 09:30] REHBERLİK GİZLİLİĞİ (SIFIR SIZINTI KANITI)
- **Görsel:** İdareci Paneli vs Rehberlik Paneli karşılaştırması.
- **Konuşmacı:**
  > *"Son olarak en çok merak edilen rehberlik mahremiyetini gösterelim. İdarecimizin ekranında öğrencinin genel destek vakası açık; ancak rehberlik uzmanımızın tuttuğu hiçbir özel seans notu yer almıyor. Sunucu düzeyinde rol tabanlı yetki kontrolüyle tam gizlilik sağlanmıştır."*

---

### [09:30 – 10:00] KAPANIŞ VE SORULARA GEÇİŞ
- **Konuşmacı:**
  > *"10 dakikalık bu canlı akışta hızımızı, mükerrer engelini, idari onay akışını ve rehberlik mahremiyetini birlikte gördük. Şimdi soru ve görüşlerinizi almaktan memnuniyet duyarız."*

---

## ACİL DURUM VE MÜDAHALE REHBERİ (DEMO SIRASINDA)

- **Beklenmeyen Hata Alınırsa:** Sakin olun, tarayıcıda `F5` yapın. Oturum sunucuda korunmaktadır, kaldığınız yerden devam eder.
- **Arama Yanıt Vermezse:** Tarayıcının yeni bir sekmesinde `http://localhost/odis/` açın.
- **Öğretmen "Öğrenci velisi bunu görebilir mi?" diye sorarsa:** "Sistem şu aşamada yalnızca okul içi iç iletişim ve rehberlik içindir; veli portalı veya dış erişim bulunmamaktadır." cevabını verin.
