# ODİS — Aşama 4.0: Öğretmen Değerlendirme ve Kabul Paketi (Teacher Acceptance Package)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Uygulanan Kurum:** Kaşif Kalkavan Anadolu Lisesi  
**Teknoloji:** PHP 8.3 + MySQL 8.4 + Apache 2.4 + Vanilla ES6 JavaScript (PWA)  
**Tarih:** 28 Kasım 2026  
**Doküman Seviyesi:** Eğitim Yöneticileri, Rehberlik Servisi ve Öğretmen Değerlendirme Heyeti Sunumu  

---

## 1. ÖĞRETMEN SUNUMU İÇİN TEKNİK VE PEDAGOJİK ÖZET

ODİS; öğrencileri yargılamayan, cezalandırıcı ve etiketleyici disiplin anlayışı yerine, **nesnel gözleme ve rehberlik temelli erken müdahaleye** dayanan modern bir okul iklimi yönetim platformudur.

### Pedagojik İlkelerimiz:
1. **Etiketlememe İlkesi:** Sistemde öğrencinin kişiliğine veya karakterine yönelik subjektif yargılar ("tembel", "yaramaz", vb.) bulunmaz; yalnızca somut, tarihli ve nesnel davranış olayları kayıt altına alınır.
2. **Kural Düzeni ile Rehberliğin Ayrımı:** Kılık-kıyafet veya geç gelme gibi okul düzeni ihlalleri ile rehberlik servisinin psikolojik destek süreçleri kesin bir çizgiyle birbirinden ayrılmıştır.
3. **Gizlilik ve Etik:** Rehberlik servisinin tuttuğu seans ve özel görüşme notları idareciler dahil üçüncü kişilere kapalıdır.
4. **Hatalı Kayıt Güvencesi:** Öğretmen sehven yanlış bir öğrenciye kayıt girdiğinde, doğrudan iptal talebi oluşturabilir; okul idaresi bu talebi inceleyip onayladığında kayıt pasife alınır ve öğrencinin sicili korunur.

---

## 2. PROJE ÖZELLİKLERİ VE YENİLİKLERİ

- **Merkezi Sunucu Güvencesi:** Çevrimdışı sahte oturumlar ve demo hesaplar kaldırılmış; her işlem güvenli PHP 8 + MySQL sunucusu üzerinden doğrulanmaktadır.
- **8 Standart Düzen Kategorisi:** Kılık-Kıyafet, Saç, Sakal, Arma, Makyaj, Aksesuar, Geç Gelme, Diğer Kural İhlalleri.
- **Dinamik Eşik Algoritması:** Son 30 günlük toplam kayıtlar ve son 14 günlük tekrarlar üzerinden durum renkleri (Yeşil: Normal, Turuncu: İzleme, Kırmızı: Rehberlik/İdari Sevk) otomatik belirlenir. İdari işlem yapıldığında eşik değerlendirme noktası (checkpoint) güncellenir.
- **Çok Kiracılı (Multi-Tenant) Okul Mimarisi:** Farklı okullar aynı altyapıyı güvenle kullanabilir; hiçbir okul başka bir okulun öğrenci veya kayıt verisine erişemez.
- **Mobil ve Koridor Uyumlu Tasarım:** Nöbetçi öğretmenlerin koridorda veya bahçede telefon/tablet üzerinden saniyeler içinde işlem yapabilmesi için optimize edilmiş responsive mobil arayüz.

---

## 3. KULLANICI ROLLERİ VE YETKİ MATRİSİ

| İşlem / Modül | Öğretmen (`teacher`) | Rehberlik Servisi (`counselor`) | Okul Müdürü / İdareci (`admin`) |
|:---|:---:|:---:|:---:|
| **Öğrenci Arama ve Profil Görüntüleme** | ✓ | ✓ | ✓ |
| **Düzen Kaydı Ekleme (Kıyafet, Geç Gelme)** | ✓ | — | ✓ |
| **Düzen Kaydı İptal Talebi Gönderme** | ✓ (Kendi girdiği kayıt) | — | ✓ |
| **İptal Taleplerini İnceleme ve Onaylama** | — | — | ✓ |
| **Davranış Gözlemi Kaydetme** | ✓ | ✓ | ✓ |
| **Rehberlik Destek Vakası Açma** | — | ✓ | ✓ |
| **Özel Klinik Seans Notu Ekleme & Okuma** | — | **✓ (YALNIZCA REHBERLİK)**| **— (YETKİSİZ - GİZLİ)** |
| **İdari İşlem & Veli Görüşmesi Kaydetme**| — | — | ✓ |
| **Personel ve Nöbet Günü Yönetimi** | — | — | ✓ |
| **Akademik Dönem / Yıl Yönetimi** | — | — | ✓ |
| **Okul Eşik Ayarlarını Değiştirme** | — | — | ✓ |
| **Sistem Denetim Günlüğü (Audit)** | — | — | ✓ |

---

## 4. EKRAN VE MODÜL LİSTESİ

1. **Giriş Ekranı (`#login`):** MEB standartlarında, kurum logolu, brute-force korumalı güvenli yetkili giriş portalı.
2. **Öğretmen Ana Sayfası (`#teacher-home`):** Hızlı kategori butonları, son girilen kayıtlar ve öğrenci arama çubuğu.
3. **Öğrenci Arama Ekranı (`#student-search`):** Ad, soyad, okul numarası ve sınıf filtresiyle anlık dinamik arama.
4. **Öğrenci Detay Ekranı (`#student-detail`):** Öğrencinin geçmiş düzen kayıtları, davranış gözlemleri, idari işlemler zaman tüneli ve rehberlik sevk geçmişi.
5. **Rehberlik Servisi Paneli (`#counselor-dashboard`):** Açık vakalar, öncelik düzeyleri, takip tarihleri ve rol bazlı erişim korumalı özel seans notları.
6. **Yönetici Paneli (`#admin-dashboard`):**
   - *Yönetim Özeti:* Günlük ve haftalık durum analitiği.
   - *Tekrar Takip Listesi:* Eşik aşımı yapan öğrencilerin listesi (🟠 / 🔴).
   - *Hatalı Kayıt Talepleri:* Öğretmenlerden gelen iptal taleplerinin onay/ret ekranı.
   - *Personel Yönetimi:* Öğretmen listesi, görev tanımları ve nöbet günleri.
   - *Eşik Ayarları:* Kurumun sarı, turuncu ve kırmızı tolerans gün/tekrar limitleri.

---

## 5. GÜVENLİK VE VERİTABANI MİMARİSİ

### 5.1. Güvenlik Standartları
- **Session:** `HttpOnly`, `SameSite=Lax`, 30 dk zaman aşımı. IP bağlama uygulanmamıştır (mobil ağ dalgalanmalarında oturum kopmalarını önlemek amacıyla; oturum güvenliği HttpOnly çerezler ve istek başına dinamik CSRF belirteçleri ile sağlanır).
- **CSRF:** Tüm form ve veri gönderme işlemlerinde `X-CSRF-Token` zorunlu.
- **XSS & SQL Injection:** PDO Prepared Statements, çift taraflı girdi temizleme (`htmlspecialchars`).

### 5.2. 14 Tablolu İlişkisel Veritabanı
`schools`, `users`, `academic_years`, `classes`, `students`, `order_records`, `observations`, `support_cases`, `counseling_session_notes`, `admin_actions`, `school_thresholds`, `staff`, `audit_logs`, `login_attempts`.

---

## 6. TEST VE DOĞRULAMA SONUÇLARI

Sistem, WampServer üzerinde çalışan canlı Apache ve MySQL motoru ile test edilmiştir:
- **12 Canlı API Testi:** Tamamı Başarılı (%100).
- **17 Güvenlik & İzolasyon Testi:** 7 KVKK rehberlik gizliliği ve 10 çok kiracılı okul izolasyonu senaryosunun tamamı başarıyla geçmiştir (%100).
- **18 Tarayıcı Uçtan Uca (E2E) Testi:** Google Chrome üzerinde 18 kullanıcı akışı başarıyla simüle edilmiş, sıfır konsol hatası ile tamamlanmıştır (%100).
- **Toplam Test Skoru:** **47 / 47 Başarılı (%100)**.

---

## 7. BİLİNEN SINIRLAMALAR VE CANLI YAYIN ADIMLARI

- **Kamera / QR Okuma:** Nöbetçi öğretmenler için kamera ile kimlik kartı okuma özelliği modern tarayıcılarda `HTTPS` sertifikası gerektirir; yerel HTTP ortamında yalnızca manuel arama kullanılabilir.
- **Canlı Yayın Kontrolü:** Güvenlik ve veri koruma prosedürlerimiz gereğince, canlı `odis` veritabanına aktarım yapılmadan önce sistem `productionReady: false` olarak korunmaktadır. Öğretmenler kurulunun onayının ardından tek bir komutla canlıya alınacaktır.
