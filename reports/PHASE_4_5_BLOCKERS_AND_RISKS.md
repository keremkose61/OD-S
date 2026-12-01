# ODİS — AŞAMA 4.5 KRİTİK ENGELLER VE RİSK ANALİZİ RAPORU (BLOCKERS & RISKS)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.5  
**Tarih:** 29 Kasım 2026  
**Denetçi:** Kalite Güvence (QA), Sistem Mimarisi ve Güvenlik Kurulu  
**Durum:** 3 Kritik Bloker / 5 Açık Onay Maddesi Belirlendi  

---

## 1. CANLIYA GEÇİŞİ VE CANLI TESTİ DURDURAN KRİTİK ENGELLER (BLOCKERS)

| Bloker No | Bloker Tanımı | Etki ve Risk Seviyesi | Çözüm / Gerekli Müdahale | Durum |
|:---:|---|:---:|---|:---:|
| **BLK-01** | **İzole `odis_demo` Veritabanının Bulunmaması** | **YÜKSEK (P1)** | Öğretmenlerin canlı denemede veri yazabilmesi için `odis_test`'ten bağımsız, geçici bir demo şeması kurulmalıdır. İzinsiz DB oluşturma yasağı nedeniyle bu işlem beklemektedir. | 🛑 BLOKE |
| **BLK-02** | **Gerçek Öğretmen Heyeti İcrasının Yapılmamış Olması** | **KRİTİK (P0)** | 61/61 otomatik test geçmiş olsa da, gerçek öğretmenlerin oluşturduğu kabul heyetinin 8 senaryoyu bizzat uygulayıp puanlaması tamamlanmamıştır. | 🛑 BLOKE |
| **BLK-03** | **Canlı Üretim Veritabanı Migrasyon Onayı Yokluğu** | **KRİTİK (P0)** | Canlı `odis` veritabanına Aşama 3/4 güvenlik yamaları ve şema değişiklikleri henüz uygulanmamıştır. Kurul onayı olmadan migrasyon çalıştırılamaz. | 🛑 BLOKE |

---

## 2. RİSK ANALİZİ VE ÖNLEYİCİ TEDBİRLER (RISK MITIGATION)

| Risk No | Olası Risk Durumu | Olasılık | Etki | Alınan Önleyici Tedbir |
|:---:|---|:---:|:---:|---|
| **RSK-01** | Sunum esnasında öğretmenlerin gerçek öğrenci isimleri girmeye çalışması | Orta | Yüksek | Demo koordinatörü yalnızca sentetik numaraların (104, 105, 106) girileceğini peşinen kurala bağlayacaktır. |
| **RSK-02** | `odis_test` üzerinde yazma testi yapılarak otomatik test tabanının bozulması | Yüksek | Orta | Yazma senaryoları (SCN-04, 05, 06) izole `odis_demo` kurulana kadar bekletilecek, yalnızca salt-okunur gösterim yapılacaktır. |
| **RSK-03** | Projektöre yansıtma esnasında şifre veya oturum ID'lerinin ekranda görünmesi | Düşük | Yüksek | Sunum öncesi tarayıcı geliştirici konsolu (DevTools) kapatılacak, şifreler hiçbir slaytta yer almayacaktır. |
| **RSK-04** | Okul internetinde anlık kopma yaşanması | Orta | Düşük | PWA Service Worker statik varlıkları önbellekten sunacak; çevrimdışı durumda anlaşılır uyarı mesajı verilecektir. |

---

## 3. KULLANICI VE KURUL ONAYI BEKLEYEN İŞLER LİSTESİ

Aşağıdaki işler yazılım ekibinin tek taraflı tasarrufunda değildir; kullanıcının ve okul kabul heyetinin resmî onayını beklemektedir:

- [ ] **Onay 1 (Kullanıcı):** Geçici ve tek kullanımlık sentetik `odis_demo` veritabanının oluşturulması ve seed verisi yüklenmesi yetkisi.
- [ ] **Onay 2 (Heyet):** Öğretmen Kabul Oturumunun takvimlenmesi ve 8 adet UAT senaryosunun canlı icra edilmesi.
- [ ] **Onay 3 (Heyet):** 100 Puanlık Kabul Cetvelinin heyet üyelerince doldurulması, puanlanması ve imzalanması.
- [ ] **Onay 4 (Kullanıcı / İdare):** Canlı `odis` veritabanı için Aşama 4.2'de tatbikatı yapılan geri yüklenebilir üretim migrasyon izninin verilmesi.
- [ ] **Onay 5 (Kullanıcı):** `teacherAcceptanceCompleted = true` ve `productionReady = true` bayraklarının resmî olarak güncellenmesi.

---

## 4. SONUÇ VE DURUŞ PRENSİBİ

Mevcut durumda teknik altyapı, senaryo planları ve güvenlik denetimleri tamdır. Ancak yukarıdaki blokerler ve açık onaylar giderilmeden canlı sisteme geçiş (production deployment) yapılamaz.
