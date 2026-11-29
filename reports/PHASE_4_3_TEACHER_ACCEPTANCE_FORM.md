# ODİS — ÖĞRETMEN KURULU RESMİ KULLANICI KABUL VE DEĞERLENDİRME FORMU

**Okul Adı:** ............................................................................................  
**Eğitim-Öğretim Yılı:** 2026 – 2027  
**Değerlendirme Tarihi:** ..... / ..... / 2026  
**Yazılım Sürümü:** ODİS v1.0.0-rc (Aşama 4.3 Kabul Adayı)  

---

## 1. KULLANICI KABUL KOMİSYONU BİLGİLERİ

| Sıra | Görevi / Temsiliyeti | Adı Soyadı | Branşı | İmza |
|:---:|---|---|---|:---:|
| 1 | **Komisyon Başkanı (Müdür / Müd. Yrd.)** | ................................................ | ................................ | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] |
| 2 | **Branş Öğretmeni Temsilcisi** | ................................................ | ................................ | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] |
| 3 | **Sınıf Rehber Öğretmeni Temsilcisi** | ................................................ | ................................ | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] |
| 4 | **Okul Rehberlik / Psikolojik Danışman** | ................................................ | Rehberlik / PDR | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] |
| 5 | **Nöbetçi Öğretmen Temsilcisi** | ................................................ | ................................ | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] |

---

## 2. DEĞERLENDİRME KRİTERLERİ VE PUANLAMA CETVELİ (100 PUAN ÜZERİNDEN)

### BÖLÜM 1: TEMEL İŞLEVSELLİK VE AKIŞ (20 PUAN)

| Kriter No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Değerlendirme Sonucu | Komisyon Görüş ve Notları |
|:---:|---|:---:|:---:|:---:|---|
| **1.1** | **Öğrenci Arama:** Okul no, ad soyad ve sınıf bazında hızlı (1 sn altı), doğru ve debounced arama | 5 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **1.2** | **Hızlı Kategori Seçimi:** Kılık-kıyafet, geç gelme, saç vb. tek ekranda pratik ve çoklu seçilebilirlik | 5 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **1.3** | **Mükerrer Kayıt Güvencesi:** Aynı gün aynı öğrenciye mükerrer girişte uyarı verilmesi, onaysız engelleme ve onaylı gerekçenin saklanması | 5 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **1.4** | **Mobil ve Nöbet Uyumu:** Cep telefonunda dar ekranda (360-390px) tek elle hızlı kayıt girilebilirlik | 5 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **ARA TOPLAM (BÖLÜM 1)** | **20** | **[ &nbsp;&nbsp;&nbsp;&nbsp; ]** | | |

---

### BÖLÜM 2: RENKLENDİRMELER VE DİNAMİK EŞİK ALGORİTMASI (20 PUAN)

| Kriter No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Değerlendirme Sonucu | Komisyon Görüş ve Notları |
|:---:|---|:---:|:---:|:---:|---|
| **2.1** | **Durum Rozetleri:** Son 30 gün ve son 14 günlük kayıtlara göre Yeşil / Turuncu / Kırmızı doğru hesaplama | 7 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **2.2** | **Eşik Ayarlanabilirliği:** Eşiklerin sabit kod yerine yönetim panelinden okul bazlı değiştirilebilmesi ve kalıcılığı | 7 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **2.3** | **İdari Checkpoint (⚡):** İdari işlem tarihinden sonra gelen yeni tekrarların anında tespit edilip işaretlenmesi | 6 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **ARA TOPLAM (BÖLÜM 2)** | **20** | **[ &nbsp;&nbsp;&nbsp;&nbsp; ]** | | |

---

### BÖLÜM 3: ROL BAZLI YETKİLENDİRME VE İDARİ İŞLEMLER (20 PUAN)

| Kriter No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Değerlendirme Sonucu | Komisyon Görüş ve Notları |
|:---:|---|:---:|:---:|:---:|---|
| **3.1** | **Rol Ayrımı:** Öğretmen, Rehberlik ve İdare yetkilerinin kesin çizgilerle birbirinden ayrılması | 7 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **3.2** | **İptal Onay Akışı:** Öğretmenin doğrudan silememesi, gerekçeli talep oluşturması ve idarenin onaylaması | 7 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **3.3** | **İptalin Etkisi:** İptal edilen kaydın öğrencinin aktif risk hesaplamasından derhal ve kalıcı düşmesi | 6 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **ARA TOPLAM (BÖLÜM 3)** | **20** | **[ &nbsp;&nbsp;&nbsp;&nbsp; ]** | | |

---

### BÖLÜM 4: REHBERLİK MODÜLÜ VE GÖRÜŞME NOTU GİZLİLİĞİ (20 PUAN)

| Kriter No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Değerlendirme Sonucu | Komisyon Görüş ve Notları |
|:---:|---|:---:|:---:|:---:|---|
| **4.1** | **Vaka Yönetimi:** Öğrencinin rehberliğe sevk edilmesi ve sürecin takip edilebilmesi | 6 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **4.2** | **Özel Not İzolasyonu:** Özel görüşme notlarının idareci ve öğretmen oturumlarında teknik olarak kesinlikle görünmemesi | 8 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **4.3** | **Genel ve Özel Not Ayrımı:** İdari tavsiye (`admin_result_note`) ile gizli seans notlarının ayrılması | 6 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **ARA TOPLAM (BÖLÜM 4)** | **20** | **[ &nbsp;&nbsp;&nbsp;&nbsp; ]** | | |

---

### BÖLÜM 5: VERİ BÜTÜNLÜĞÜ, RAPORLAMA VE GÜVENLİK (20 PUAN)

| Kriter No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Değerlendirme Sonucu | Komisyon Görüş ve Notları |
|:---:|---|:---:|:---:|:---:|---|
| **5.1** | **Okul İzolasyonu (Multi-Tenant):** Başka okulun öğrenci veya kayıtlarına çapraz erişimin engellenmesi | 7 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **5.2** | **Denetim İzi (Audit Log):** Kritik işlemlerin (iptal onayı, eşik değişimi, girişler) kullanıcı ve tarih iziyle saklanması | 7 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **5.3** | **Yıllık Arşivleme:** Yeni akademik yıla geçildiğinde eski kayıtların arşivlenip yeni yıla temiz başlanması | 6 | [ &nbsp;&nbsp;&nbsp;&nbsp; ] | [ ] Kabul<br>[ ] Şartlı<br>[ ] Ret | |
| **ARA TOPLAM (BÖLÜM 5)** | **20** | **[ &nbsp;&nbsp;&nbsp;&nbsp; ]** | | |

---

## 3. GENEL DEĞERLENDİRME SONUCU

| Değerlendirme Alanı | Alınan Puan / Toplam Puan |
|---|:---:|
| BÖLÜM 1: Temel İşlevsellik ve Akış | [ &nbsp;&nbsp;&nbsp;&nbsp; ] / 20 |
| BÖLÜM 2: Renklendirmeler ve Dinamik Eşikler | [ &nbsp;&nbsp;&nbsp;&nbsp; ] / 20 |
| BÖLÜM 3: Rol Bazlı Yetkilendirme ve İdari İşlemler | [ &nbsp;&nbsp;&nbsp;&nbsp; ] / 20 |
| BÖLÜM 4: Rehberlik Modülü ve Not Gizliliği | [ &nbsp;&nbsp;&nbsp;&nbsp; ] / 20 |
| BÖLÜM 5: Veri Bütünlüğü, Raporlama ve Güvenlik | [ &nbsp;&nbsp;&nbsp;&nbsp; ] / 20 |
| **GENEL TOPLAM PUAN** | **[ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] / 100** |

---

## 4. KOMİSYON NİHAİ KARARI

Aşağıdaki seçeneklerden birini işaretleyiniz:

- [ ] **KABUL EDİLDİ (85 - 100 Puan):** Sistem okulumuzun tüm idari, rehberlik ve eğitim gereksinimlerini eksiksiz karşılamaktadır. Üretim ortamına canlıya alınması uygundur.
- [ ] **ŞARTLI KABUL / PİLOT UYGULAMA (70 - 84 Puan):** Sistem temel işlevleri karşılamakta olup, belirtilen iyileştirme notlarıyla birlikte 1 ay süreyle pilot uygulamaya alınması uygundur.
- [ ] **REDDEDİLDİ (0 - 69 Puan):** Sistem kritik eksikler barındırmaktadır; eksikler giderilmeden kullanılamaz.

**Komisyon Ek Açıklamaları ve Tavsiyeleri:**  
.............................................................................................................................................................................................  
.............................................................................................................................................................................................  
.............................................................................................................................................................................................  

---

## 5. İMZA VE ONAY

Yukarıda ayrıntıları belirtilen ODİS (Okul Düzen, Gözlem ve Rehberlik Sistemi) yazılımının incelenmesi sonucunda bu tutanak tanzim edilerek müştereken imza altına alınmıştır.

..... / ..... / 2026

| Komisyon Başkanı | Öğretmen Temsilcisi | Sınıf Rehber Öğretmeni | Rehberlik Uzmanı | Nöbetçi Öğretmen |
|:---:|:---:|:---:|:---:|:---:|
| İmza | İmza | İmza | İmza | İmza |
