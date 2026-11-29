# ODİS — CANLI DEMO VE SUNUM SENARYOSU (5-10 DAKİKA)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Amaç:** Öğretmen Kurulu veya Kabul Komisyonu Önünde Canlı, Hatasız ve Etkileyici Sistem Gösterimi  
**Gerekli Roller / Hesaplar:** 1 Öğretmen (`ogretmen_demo`), 1 İdareci (`mudur_demo`), 1 Rehberlik (`rehberlik_demo`)  
**Tarih:** 29 Kasım 2026  

---

## 1. DEMO HAZIRLIK KONTROL LİSTESİ

- [ ] Tarayıcıda 2 farklı pencere (biri Gizli Pencere) hazırlandı:
  - Pencere 1: Öğretmen Oturumu
  - Pencere 2: İdareci Oturumu
- [ ] Test öğrencisi belirlendi (ör. No: `104`, Ahmet Yılmaz, 9-A).
- [ ] Ekran çözünürlüğü projeksiyon/akıllı tahtaya uygun şekilde ayarlandı.

---

## 2. CANLI DEMO ADIMLARI VE ANLATIM DİYALOĞU

### ADIM 1: Öğretmen Girişi ve Hızlı Arama (1. Dakika)
- **Eylem:**
  1. Pencere 1'de Öğretmen sekmesinden giriş yapın.
  2. Arama kutusuna `104` yazın.
- **Konuşma:**
  > *"Şu an koridorda nöbette olan bir öğretmenimizin ekranındayız. Öğrencimizin numarasını yazdığımız anda 1 saniye geçmeden öğrenci kartı karşımıza geldi. Ahmet Yılmaz, 9-A sınıfı. Şu anki durumu Yeşil, yani genel olarak kurallara uyumlu bir öğrencimiz."*

---

### ADIM 2: İlk Düzen Kaydının Girilmesi (2. Dakika)
- **Eylem:**
  1. Öğrenci kartına tıklayıp **"+ Yeni Düzen Kaydı"** deyin.
  2. Kategori olarak `Kılık/Kıyafet` seçin.
  3. Açıklama: `"Okul forması yerine sivil sweatshirt"` yazıp **"Kaydet"** butonuna basın.
- **Konuşma:**
  > *"Tek bir dokunuşla kaydı açtık, kategoriyi seçtik ve kaydettik. Sağ üstte 'Kayıt başarıyla oluşturuldu' bildirimi belirdi. Öğrencinin geçmişine bu kayıt anında işlendi."*

---

### ADIM 3: Mükerrer Kayıt Güvenliğinin Gösterilmesi (3. Dakika)
- **Eylem:**
  1. Aynı öğrenciye hemen tekrar **"+ Yeni Düzen Kaydı"** deyin.
  2. Yine `Kılık/Kıyafet` seçip **"Kaydet"**e basın.
- **Beklenen Ekran:**
  - Sarı arka planlı **"Mükerrer Kayıt Uyarısı"** modalı açılır.
  - "Bu öğrenci hakkında bugün aynı kategoride zaten bir kayıt girilmiş (Öğr. Demo, 09:30). Devam etmek için onaylayın." uyarısı gösterilir.
- **Konuşma:**
  > *"İşte ODİS'in en önemli adalet mekanizması! Farklı bir öğretmen arkadaşımız aynı gün aynı öğrenciyi tekrar yazmaya kalktığında sistem durduruyor ve daha önce sabah saatinde kayıt girildiğini gösteriyor. Böylece öğrenciye gereksiz mükerrer ceza/uyarı yazılması engelleniyor."*

---

### ADIM 4: Hatalı Kayıt ve İptal Talebi Oluşturma (4. Dakika)
- **Eylem:**
  1. İlk kaydın yanındaki **"İptal Talep Et"** butonuna basın.
  2. Gerekçe: `"Öğrenci forma giydiğini gösterdi, yanlış gözlem"` yazıp talebi gönderin.
- **Konuşma:**
  > *"Diyelim ki öğretmenimiz sehven yanlış öğrenciyi seçti veya durum sonradan açıklığa kavuştu. Öğretmenimiz kaydı silip sistemi manipüle edemez; ancak gerekçesiyle birlikte bir 'İptal Talebi' gönderir. Kayıt durumu 'İptal Bekliyor' oldu."*

---

### ADIM 5: İdareci Ekranı ve İptal Onayı Workflow (6. Dakika)
- **Eylem:**
  1. Pencere 2'ye (İdareci Paneli) geçin.
  2. Sayfayı yenileyin; bildirim rozetinde `(1) Bekleyen İptal Talebi` görünecektir.
  3. **"İptal Talepleri"** ekranına tıklayın.
  4. Öğretmenin gerekçesini okuyun ve **"Onayla"** (Yeşil) butonuna basın.
- **Konuşma:**
  > *"Şimdi okul müdürümüzün veya müdür yardımcımızın masasındayız. Ekrana öğretmenden gelen talep düştü. İdareci gerekçeyi inceliyor ve 'Onayla' butonuna basıyor. Kayıt iptal edildi ve denetim loglarına kimin iptal ettiği işlendi."*

---

### ADIM 6: Öğretmen Ekranında Durumun Normale Dönüşünün Doğrulanması (7. Dakika)
- **Eylem:**
  1. Pencere 1'e (Öğretmen) geri dönün ve öğrenci profilini yenileyin.
  2. Kaydın üzerinde `İptal Edildi` gri rozetini gösterin.
  3. Öğrencinin aktif sayaçlarından bu kaydın tamamen düştüğünü ve durumunun `Yeşil` olarak korunduğunu gösterin.
- **Konuşma:**
  > *"Gördüğünüz gibi, iptal edilen kayıt öğrencinin aktif risk hesaplamasından anında düşürüldü. Hem sistemin kurumsal hafızası korundu hem de öğrenciye haksızlık yapılması önlendi."*

---

### ADIM 7: Rehberlik Gizliliğinin Kanıtlanması (8. Dakika)
- **Eylem:**
  1. Pencere 2'de (İdareci) Ahmet Yılmaz'ın profiline bakın: `Özel Görüşme Notları` alanı görünmez.
  2. Rehberlik oturumu açıldığında ise aynı öğrencinin rehberlik dosyası ve özel seans notları görünür.
- **Konuşma:**
  > *"Son olarak rehberlik mahremiyetini gösterelim. İdarecimizin ekranında öğrencinin genel bilgileri açık, ancak rehberlik uzmanımızın tuttuğu hiçbir özel seans notu yer almıyor. Bilgi güvenliği yazılım mimarisiyle garanti altındadır."*

---

## 3. DEMO KAPANIS VE SORULARA GEÇİŞ

> *"Değerli komisyon üyeleri; 8 dakikalık bu canlı gösterimde ODİS'in hızını, adalet mekanizmasını, idari onay akışını ve rehberlik gizliliğini canlı olarak izledik. Şimdi sorularınızı yanıtlamaktan memnuniyet duyarız."*
