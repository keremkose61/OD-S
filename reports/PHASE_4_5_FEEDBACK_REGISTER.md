# ODİS — AŞAMA 4.5 ÖĞRETMEN GERİ BİLDİRİM VE SORUN TAKİP DEFTERİ (FEEDBACK REGISTER)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.5  
**Tarih:** 29 Kasım 2026  
**Durum:** Şablon ve Takip Sistemi Hazır (Kayıtlı Geri Bildirim: 0 — Gerçek Oturum Bekleniyor)  
**Hedef Kitle:** Öğretmen Kabul Heyeti, Pilot Kullanıcılar, QA ve Geliştirme Ekibi  

---

## 1. YÖNETİM İLKELERİ VE YAŞAM DÖNGÜSÜ

Gerçek öğretmen sunumu ve kullanıcı kabul oturumu sırasında bildirilecek her türlü hata, eksiklik, kullanılabilirlik sıkıntısı veya geliştirme önerisi bu deftere kaydedilecektir.

Yazılım etiği ve kalite güvence kuralları gereği **hiçbir kurgusal/uydurma geri bildirim girilmemiştir**. Canlı oturum başladığında öğretmenlerden gelen geri bildirimler sırasıyla listelenecektir.

### 1.1. Öncelik Seviyeleri (Priority Taxonomy)

| Öncelik | Seviye Adı | Tanım ve Kriter | Müdahale Hedefi |
|:---:|---|---|---|
| **P0** | **Kritik (Blocker)** | Güvenlik açığı, veri kaybı, tenant/okul izolasyonu ihlali veya sistem çökmesi. Canlıya geçişi doğrudan engeller. | Anında durdurma, acil düzeltme (Hotfix) |
| **P1** | **Yüksek (Major)** | Temel iş akışının (arama, kayıt ekleme, oturum açma) çalışmaması veya verilerin yanlış kaydedilmesi. | 24-48 saat içinde düzeltme |
| **P2** | **Orta (Minor / UX)** | Kullanılabilirlik sorunları, ekran yerleşimi karmaşası, yavaş yanıt verme veya mobil görünüm kaymaları. | Bir sonraki sprint/sürüm |
| **P3** | **Düşük (Trivial / Suggestion)** | Görsel iyileştirmeler, metin/yazım düzeltmeleri, opsiyonel buton yerleşimi önerileri. | İyileştirme havuzu |

### 1.2. Durum Yaşam Döngüsü (Status Workflow)

```
[ New ] ➔ [ Triaged ] ➔ [ In Progress ] ➔ [ Ready for Retest ] ➔ [ Verified ] ➔ [ Closed ]
```

1. **New:** Öğretmen veya heyet üyesi tarafından yeni iletildi.
2. **Triaged:** Yazılım mimarı ve QA tarafından önceliği ve sorumlusu belirlendi.
3. **In Progress:** Düzeltme veya kod çalışması devam ediyor.
4. **Ready for Retest:** Çözüm test ortamına aktarıldı, yeniden denemeye hazır.
5. **Verified:** Öğretmen veya QA tarafından test edilip çözüldüğü teyit edildi.
6. **Closed:** Kayıt başarıyla kapatıldı ve arşive alındı.

---

## 2. GERİ BİLDİRİM KAYIT ŞABLONU (STANDART FORM)

Her bir geri bildirim için aşağıdaki veri alanları zorunludur:

```markdown
### KAYIT ID: FB-XXX
- **Kısa Başlık:** [Örn: Nöbetçi ekranında arama kutusu odağının kaybolması]
- **Öncelik Seviyesi:** [P0 / P1 / P2 / P3]
- **Bildiren Rol / Kişi:** [Öğretmen / Rehberlik / İdareci / Heyet Üyesi]
- **İlgili Senaryo / Ekran:** [Örn: SCN-02, Mobil Arama Çubuğu]
- **Tarih / Saat:** [GG.AA.YYYY --:--]
- **Yeniden Üretme Adımları:**
  1. ...
  2. ...
- **Beklenen Davranış:** ...
- **Fiilen Gerçekleşen Davranış:** ...
- **Ekran Görüntüsü / Kanıt Referansı:** ...
- **Atanan Geliştirici:** ...
- **Mevcut Durum:** [New / Triaged / In Progress / Ready for Retest / Verified / Closed]
- **Çözüm Notu / Kapatma Onayı:** ...
```

---

## 3. CANLI GERİ BİLDİRİM İZLENEBİLİRLİK LİSTESİ

*(Bu tablo gerçek öğretmen kabul oturumu esnasında moderatör tarafından doldurulacaktır.)*

| Kayıt ID | Öncelik | Bildiren Rol | Sorun / Öneri Özeti | İlgili Ekran | Durum | Kapatma Tarihi |
|:---:|:---:|:---:|---|:---:|:---:|:---:|
| — | — | — | *Henüz gerçek oturum icra edilmedi* | — | — | — |

---

## 4. İSTATİSTİKSEL ÖZET (CURRENT METRICS)

- **Toplam Bildirilen Kayıt:** 0
- **Açık Durumdaki Kayıtlar (New / Triaged / In Progress):** 0
- **Yeniden Test Bekleyenler (Ready for Retest):** 0
- **Doğrulanmış ve Kapatılanlar (Verified / Closed):** 0
- **P0 Seviyesinde Bloker Sayısı:** 0

**Sonuç:** Geri bildirim kayıt ve eskalasyon mekanizması eksiksiz yapılandırılmıştır. Gerçek oturumda toplanacak bulgular bu defter üzerinden izlenecektir.
