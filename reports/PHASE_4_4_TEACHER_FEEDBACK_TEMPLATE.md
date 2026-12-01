# ODİS — AŞAMA 4.4 ÖĞRETMEN GERİ BİLDİRİM VE SORUN TAKİP ŞABLONU

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.4  
**Tarih:** 29 Kasım 2026  
**Format:** Doküman Tabanlı (Veritabanı Müdahalesiz Markdown Kayıt Kütüğü)  
**Amacı:** Öğretmen sunumu, pilot uygulama ve kabul toplantısı esnasında öğretmenlerden gelecek görüş, öneri, hata ve geliştirme taleplerini yapılandırılmış şekilde kayıt altına almak  

---

## 1. GERİ BİLDİRİM SINIFLANDIRMA KURALLARI

### Sorun / Talep Öncelik Seviyeleri:
- 🔴 **Kritik:** Sistemin çalışmasını tamamen engelleyen, veri kaybına veya yetki aşımına yol açan durumlar.
- 🟠 **Yüksek:** Temel iş akışını (arama, kayıt, iptal) aksatan veya kullanıcıyı kilitleyen önemli hatalar.
- 🟡 **Orta:** İşlevin çalıştığı ancak kullanıcı deneyimini (ergonomi, yavaşlık, mesaj anlaşılırlığı) zorlaştıran durumlar.
- 🟢 **Düşük:** Kozmetik eksiklikler, yazım hataları veya isteğe bağlı görsel iyileştirme önerileri.

### Takip Durumları (Lifecycle States):
- `Yeni`: Geri bildirim alındı, henüz değerlendirilmedi.
- `İnceleniyor`: Teknik ekip tarafından incelenmekte ve tekrarlanmaya çalışılmaktadır.
- `Düzeltme Bekliyor`: Sorun/talep onaylandı, geliştirme planına alındı.
- `Test Ediliyor`: Düzeltme yapıldı, test ortamında doğrulanıyor.
- `Çözüldü`: Testi geçti ve tamamlandı.
- `Kabul Edilmedi`: Teknik/hukuki gerekçelerle uygun görülmedi (gerekçe notunda açıklanır).

---

## 2. GERİ BİLDİRİM GİRİŞ ŞABLONU (BOŞ FORM)

Aşağıdaki şablonu kopyalayarak her yeni öğretmen geri bildirimi için Bölüm 3'e ekleyiniz:

```markdown
### GERİ BİLDİRİM KAYDI: FB-[NUMARA]

- **Geri Bildirim No:** FB-....
- **Tarih / Saat:** ..... / ..... / 2026 — ....:....
- **Bildiren Kullanıcı Rolü:** [ ] Öğretmen  |  [ ] İdareci  |  [ ] Rehberlik Servisi  |  [ ] Nöbetçi Öğretmen
- **İlgili Ekran / Modül:** [Örn: Giriş Ekranı, Öğrenci Arama, Düzen Kaydı Ekleme, İptal Talebi, Profil, Raporlar]
- **Sorun / Talep Türü:** [ ] Hata (Bug)  |  [ ] Kullanıcı Deneyimi (UX)  |  [ ] Eksik Özellik Talebi  |  [ ] Performans
- **Öncelik Seviyesi:** [ ] Kritik  |  [ ] Yüksek  |  [ ] Orta  |  [ ] Düşük
- **Mevcut Durum:** [ ] Yeni  |  [ ] İnceleniyor  |  [ ] Düzeltme Bekliyor  |  [ ] Test Ediliyor  |  [ ] Çözüldü  |  [ ] Kabul Edilmedi

#### Sorun Açıklaması:
> [Öğretmenin ilettiği sorunun veya önerinin net ve özet ifadesi]

#### Tekrarlama Adımları:
1. ...
2. ...
3. ...

#### Beklenen Davranış:
> [Kullanıcının gerçekleşmesini beklediği sonuç]

#### Gerçekleşen Davranış:
> [Sistemde fiilen ortaya çıkan ekran, mesaj veya durum]

#### Çözüm / Karar Notu:
> [Geliştirici veya komisyon teknik değerlendirme notu]
```

---

## 3. ÖĞRETMEN GERİ BİLDİRİM KÜTÜĞÜ (CANLI TAKİP ÇİZELGESİ)

*(Kurul toplantısı ve sunum sırasında alınan geri bildirimler aşağıya kronolojik olarak işlenecektir)*

### GERİ BİLDİRİM KAYDI: FB-001 (ÖRNEK ŞABLON KAYDI)
- **Geri Bildirim No:** `FB-001`
- **Tarih / Saat:** 29 / 11 / 2026 — 10:00
- **Bildiren Kullanıcı Rolü:** Öğretmen (Nöbetçi)
- **İlgili Ekran / Modül:** Öğrenci Arama Çubuğu
- **Sorun / Talep Türü:** Kullanıcı Deneyimi (UX)
- **Öncelik Seviyesi:** Orta
- **Mevcut Durum:** İnceleniyor
- **Sorun Açıklaması:** Arama yaparken klavye açıldığında mobil ekranda temizleme (çarpı) butonunun daha belirgin olması önerildi.
- **Tekrarlama Adımları:**
  1. Cep telefonunda arama kutusuna dokun.
  2. Bir numara yaz.
  3. Numarayı tek tıkla silmek için buton ara.
- **Beklenen Davranış:** Input alanının sağında tek dokunuşla temizleyen 'X' ikonu bulunması.
- **Gerçekleşen Davranış:** Öğretmen klavyeden backspace ile silmek durumunda kalıyor.
- **Çözüm / Karar Notu:** Ön yüz `search.view.js` içine `input-clear-btn` bileşeni eklenecek.

---

### GERİ BİLDİRİM KAYDI: FB-002
- **Geri Bildirim No:** `FB-002`
- **Tarih / Saat:** ..... / ..... / 2026 — ....:....
- **Bildiren Kullanıcı Rolü:** [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]
- **İlgili Ekran / Modül:** ................................................................
- **Sorun / Talep Türü:** ................................................................
- **Öncelik Seviyesi:** [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]
- **Mevcut Durum:** Yeni
- **Sorun Açıklaması:**  
  `................................................................................................................................`
- **Tekrarlama Adımları:**  
  `1. ............................................................................................................................`  
  `2. ............................................................................................................................`
- **Beklenen Davranış:**  
  `................................................................................................................................`
- **Gerçekleşen Davranış:**  
  `................................................................................................................................`
- **Çözüm / Karar Notu:**  
  `................................................................................................................................`

---

## 4. GERİ BİLDİRİM ÖZET İSTATİSTİK TABLOSU

| Öncelik | Yeni | İnceleniyor | Düzeltme Bekliyor | Test Ediliyor | Çözüldü | Kabul Edilmedi | Toplam |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Kritik** | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Yüksek** | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Orta** | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| **Düşük** | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **TOPLAM** | **0** | **1** | **0** | **0** | **0** | **0** | **1** |
