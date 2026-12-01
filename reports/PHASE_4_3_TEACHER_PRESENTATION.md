# ODİS — ÖĞRETMEN KURULU VE İDARE SUNUM PAKETİ

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Hedef Kitle:** Öğretmenler Kurulu, Okul Yönetimi, Rehberlik Servisi  
**Sunum Süresi:** ~20 Dakika (15 dk Anlatım + 5 dk Canlı Demo) + Soru-Cevap  
**Sürüm:** Aşama 4.3 (Üretim Öncesi Kabul Sürümü)  

---

## 1. SLAYT PLANI VE KONUŞMACI NOTLARI

### SLAYT 1: Kapak ve Giriş
- **Başlık:** ODİS: Okul Düzen, Gözlem ve Rehberlik Sistemi
- **Alt Başlık:** Okul İklimini Güçlendiren, Adaletli ve Şeffaf Takip Platformu
- **Konuşmacı Notu:**
  > "Değerli meslektaşlarım ve sayın idarecilerim; bugün okulumuzun düzenini, koridor ve nöbet süreçlerimizi kağıt kalabalığından kurtaran, ceza odaklı değil rehberlik ve önleyici destek odaklı yeni nesil dijital takip sistemimiz ODİS'i tanıtmak için bir aradayız."

---

### SLAYT 2: Neden ODİS? (Mevcut Sorunlar ve İhtiyaç)
- **Mevcut Durum:**
  - Nöbet defterlerinde kaybolan veya okunamayan öğrenci notları.
  - Aynı öğrencinin gün içinde farklı öğretmenlerce mükerrer yazılması ve öğrenciyle gereksiz gerginlik yaşanması.
  - Hangi öğrencinin ne sıklıkla kural ihlali yaptığının veriye dayalı izlenememesi.
  - Rehberlik servisinin vakalardan geç haberdar olması.
- **Konuşmacı Notu:**
  > "Mevcut sistemde en büyük sıkıntımız nöbet defterlerine yazılan kayıtların takipsiz kalması veya aynı gün 3 farklı öğretmenin aynı öğrenciyi yazarak adalet duygusunu zedelemesiydi. ODİS, anlık mükerrer uyarısı ve dinamik risk eşikleri ile bu sorunları kökten çözüyor."

---

### SLAYT 3: ODİS'in Temel Felsefesi: Ceza Değil, Destek ve Takip
- **Ana İlkeler:**
  - **Objektif Veri:** Kimsenin sübjektif kanaatiyle değil, somut gözlem kayıtlarıyla süreç işler.
  - **Erken Uyarı (Trafik Işıkları):** Yeşil (Normal) $\rightarrow$ Turuncu (Dikkat/İzleme) $\rightarrow$ Kırmızı (Yoğun Tekrar/Müdahale).
  - **Rehberlik Odaklılık:** Tekrar eden durumlarda öğrenci disipline sevk edilmeden önce rehberlik servisine yönlendirilir.
- **Konuşmacı Notu:**
  > "ODİS bir 'fişleme' veya 'ceza' sistemi değildir. Aksine, bir öğrencimiz alışkanlık düzeyinde kural ihlali yapmaya başladığında, henüz kriz büyümeden onu erken fark edip rehberlik servisiyle buluşturmayı hedefler."

---

### SLAYT 4: Nöbetçi Öğretmen Deneyimi: 10 Saniyede Kayıt
- **Özellikler:**
  - Cep telefonundan tek elle kullanım.
  - Okul numarası veya isimle anlık arama (300ms debounced).
  - Tek dokunuşla kategori seçimi: Kılık-Kıyafet, Geç Gelme, Saç, Sakal vb.
  - İsteğe bağlı kısa açıklama.
- **Konuşmacı Notu:**
  > "Koridorda veya bahçede nöbet tutarken bir öğrenciyi durdurup defter açmak, isim yazmak dakikalar alıyordu. ODİS ile cebinizdeki telefondan numarayı tuşlayıp tek dokunuşla kaydı tamamlayabilirsiniz; tüm işlem 10 saniye sürer."

---

### SLAYT 5: Mükerrer Kayıt Güvencesi: Öğrenci ve Öğretmen Hakları Koruma Altında
- **Çalışma Mantığı:**
  - Bir öğrenciye aynı gün içinde aynı kategoride kayıt girilmişse sistem kaydetmeyi DURDURUR.
  - Ekrana önceki kaydı giren öğretmenin adı ve saati gelir.
  - Öğretmen isterse "Gerekçe" belirterek (ör. 'Öğleden sonra tekrar ikaz edildi') onaylı giriş yapabilir.
- **Konuşmacı Notu:**
  > "Sistem 'Bu öğrenciye zaten sabah 08:30'da Matematik öğretmeni tarafından kılık-kıyafet kaydı girildi' diyerek sizi uyarır. Böylece hem öğrenciye haksızlık yapılmaz hem de mükerrer kayıtlar engellenir."

---

### SLAYT 6: Hatalı Kayıt İptal Süreci: Hata Yapmaktan Korkmayın!
- **İptal Akışı:**
  - Yanlış öğrenci veya yanlış kategori seçildiğinde öğretmen sistem üzerinden 'İptal Talebi' oluşturur.
  - İptal gerekçesi yazılır (ör. 'Numara yanlış girildi').
  - İdarecinin ekranına bekleyen talep düşer; idare onayladığında kayıt iptal edilir ve istatistiklerden düşer.
- **Konuşmacı Notu:**
  > "İnsanlık hali; yanlış numara tuşlayabilirsiniz. Sistemde silme yetkisi keyfiyeti önlemek için idare onaylı bir iş akışına bağlanmıştır. İptal talebiniz idarece onaylandığı an öğrencinin durumundan düşülür."

---

### SLAYT 7: Dinamik Eşik Sistemi (Yeşil, Turuncu, Kırmızı)
- **Eşik Kuralları:**
  - **Yeşil:** Son 30 günde en fazla 2 kayıt (Normal).
  - **Turuncu:** Son 30 günde 3–5 kayıt VEYA son 14 günde aynı kategoride 3 tekrar.
  - **Kırmızı:** Son 30 günde 6+ kayıt VEYA son 30 günde aynı kategoride 5+ tekrar.
  - **İdari Checkpoint (⚡):** İdarenin yaptığı görüşme/işlem sonrasında gelen yeni kayıtlar ayrıca işaretlenir.
- **Konuşmacı Notu:**
  > "Eşikler keyfi değildir; okulumuzun disiplin kurulunun ve idaresinin belirlediği kriterlere göre dinamik çalışır. İdare öğrenciyle görüştükten sonra öğrenci kurala uyarsa durumu yeşile döner, tekrar ederse şimşek uyarısıyla dikkat çeker."

---

### SLAYT 8: Rehberlik Servisi ve Özel Not Gizliliği (Etik ve Hukuki Teminat)
- **Kesin Gizlilik Kuralları:**
  - Öğretmen veya idareci öğrenciyi rehberliğe sevk edebilir.
  - Rehberlik uzmanının tuttuğu derinlemesine görüşme notları YALNIZCA rehberlik uzmanının oturumunda görünür.
  - İdareciler sadece genel vaka sürecini görebilir; öğretmenler ise hiçbir özel notu göremez.
  - Sistem seviyesinde (API ve veritabanı sorguları) sıfır sızıntı garantisi.
- **Konuşmacı Notu:**
  > "En hassas olduğumuz konu öğrenci psikolojisi ve rehberlik mahremiyetidir. Rehberlik uzmanımızın sisteme girdiği özel görüşme notlarını ne bir öğretmen ne de okul müdürü görebilir. Bu ayrım yazılım kodunda kesin yetki kuralıyla kilitlenmiştir."

---

### SLAYT 9: İdareci Yönetim Paneli: Kurumsal Hafıza ve Karar Destek
- **İdareye Sağlanan Güç:**
  - Anlık okul düzen nabzı ve grafikler.
  - Bekleyen iptal taleplerini tek tıkla onaylama/reddetme.
  - Sınıf ve kategori bazında yoğunlaşan sorunları tespit etme.
  - Dönem sonu disiplin ve onur kurullarına somut, itiraz edilemez veri sunma.
- **Konuşmacı Notu:**
  > "İdaremiz artık 'Hangi sınıfta kılık kıyafet sorunu var?', 'Geç kalmalar hangi günlerde yoğunlaşıyor?' gibi soruların cevabını anlık grafiklerle görebilecek."

---

### SLAYT 10: Veri Güvenliği ve Rol Tabanlı Yetkilendirme
- **Güvenlik Prensipleri:**
  - Her okul kendi bağımsız veri havuzunda çalışır; başka okulun verisine erişilemez (Multi-Tenant).
  - HttpOnly ve SameSite=Lax çerezler, dinamik CSRF token koruması.
  - Rehberlik özel seans notları rol tabanlı erişim kontrolü (RBAC) ile izole edilir; idare ve öğretmene sunucu katmanında filtrelenir.
  - Sisteme yetkisiz erişim denemeleri audit log'lara kaydedilir.
- **Konuşmacı Notu:**
  > "Sistemimiz otomatik teknik güvenlik testlerinden başarıyla geçmiştir. Rehberlik görüşme notları rol bazlı yetkilendirme (RBAC) ile sunucu düzeyinde öğretmen ve idarecilere tamamen kapatılmıştır. Hiçbir öğretmen başka bir personelin yerine işlem yapamaz; her işlemin kimin tarafından, ne zaman yapıldığı kayıt altındadır."

---

### SLAYT 11: Canlı Demo Gösterimi (5 Dakika)
- **Demo Akışı:**
  1. Öğretmen girişi ve 104 nolu öğrenci araması.
  2. Kılık-kıyafet kaydı ekleme (201 Created).
  3. Aynı kaydı tekrar eklemeyi deneme ve mükerrer uyarısını görme (409 Conflict).
  4. Hatalı kayıt için iptal talebi oluşturma.
  5. İdareci oturumuna geçip iptali onaylama ve öğrenci kartının güncellendiğini gösterme.

---

### SLAYT 12: Soru-Cevap ve Öğretmenlerin Merak Ettikleri

#### Soru 1: "Telefonumun şarjı biterse veya internetim çekmezse ne olacak?"
- **Cevap:** Sistem hafif bir web uygulamasıdır, çok düşük bant genişliğinde dahi çalışır. Ayrıca sınıflardaki akıllı tahtalardan veya öğretmenler odasındaki bilgisayarlardan tarayıcı ile hemen açıp nöbet bitiminde topluca giriş yapabilirsiniz.

#### Soru 2: "Rehberlik notlarımızı idarenin göremeyeceğinden nasıl emin olabiliriz?"
- **Cevap:** Backend API kodlarımız bağımsız güvenlik testlerinden geçmiştir. Veritabanı sorgusunda `WHERE role = 'counselor'` kontrolü sunucu tarafında yapılmaktadır; idarecinin tarayıcısına bu veriler teknik olarak hiç gitmemektedir.

#### Soru 3: "Eski nöbet kayıtları sene sonunda ne olacak? Öğrencinin siciline işlenir mi?"
- **Cevap:** Hayır, ODİS bir resmi adli sicil sistemi değildir. Yeni eğitim-öğretim yılına geçildiğinde kayıtlar arşivlenir ve sayaçlar her eğitim yılı başında tertemiz sıfırlanır.

#### Soru 4: "Bir öğrenciye haksız yere arka arkaya kayıt girilmesini kim denetleyecek?"
- **Cevap:** Mükerrer kontrolü aynı gün aynı kategoriyi zaten engeller. Ayrıca idare panelinde öğrenciye girilen tüm kayıtlar tarih, saat ve öğretmen ismiyle şeffaf şekilde listelenir; orantısız durumlar anında fark edilir.

---

### SLAYT 13: Kapanış ve Kabul Süreci
- **Özet:** ODİS; okulumuza disiplin değil, adalet, düzen ve rehberlik kültürü getirmek için tasarlanmıştır.
- **Eylem Çağrısı:** Öğretmen Kabul Komisyonumuzun değerlendirme formunu incelemesi ve pilot uygulama onayının verilmesi.
- **Teşekkür:** Katılımınız ve katkılarınız için teşekkür ederiz.
