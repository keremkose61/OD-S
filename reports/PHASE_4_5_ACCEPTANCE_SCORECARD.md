# ODİS — AŞAMA 4.5 100 PUANLIK ÖĞRETMEN KABUL CETVELİ (ACCEPTANCE SCORECARD)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.5  
**Tarih:** 29 Kasım 2026  
**Durum:** Şablon Hazırlandı (Puanlama Alanları Heyet Tarafından Doldurulacaktır)  
**Hedef Kitle:** Öğretmen Kabul Heyeti, Zümre Başkanları, Rehberlik Servisi ve Okul Yönetimi  

---

## 1. DEĞERLENDİRME İLKELERİ VE PUANLAMA YÖNERGESİ

Bu kabul cetveli, ODİS sisteminin öğretmen ve idari heyet tarafından nesnel kriterlerle puanlanmasını sağlamak üzere hazırlanmıştır.

### 1.1. Baraj ve Karar Kriterleri
- **Kabul Eşiği (Geçer Not):** En az **85 / 100** puan alınmalıdır.
- **Şartlı Kabul (Conditional):** 70 - 84 puan arası. Tespit edilen eksikliklerin 14 gün içinde giderilmesi şartıyla pilot kullanıma izin verilir.
- **Ret (Rejected):** 70 puanın altı. Sistem canlıya alınamaz, yeniden geliştirme fazına döner.

### 1.2. Mutlak Veto Kuralı (Critical Veto Policy)
> ⚠️ **DİKKAT — KESİN GÜVENLİK VE VERİ BÜTÜNLÜĞÜ KURALI:**  
> Toplam puan kaç olursa olsun (örneğin 95/100 dahi olsa), sistemde **P0 seviyesinde bir kritik güvenlik açığı, veri kaybı riski, rehberlik özel notlarının yetkisiz açığa çıkması veya tenant/okul izolasyonu ihlali** tespit edilirse kabul cetveli **OTOMATİK OLARAK GEÇERSİZ SAYILIR VE PROJE REDDEDİLİR**.

---

## 2. 100 PUANLIK DEĞERLENDİRME MATRİSİ

### KATEGORİ 1: Temel Kullanım ve İş Akışı (Maksimum: 20 Puan)
| No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Heyet Değerlendirme Notu |
|:---:|---|:---:|:---:|---|
| 1.1 | Sisteme giriş, kullanıcı adı doğrulaması ve oturum stabilitesi | 5 | `[   ]` | |
| 1.2 | Öğrenci arama hızı (<1 sn), isim/numara/şube filtre doğruluğu | 5 | `[   ]` | |
| 1.3 | Nöbet esnasında 3 tıklamada hızlı gözlem kaydı oluşturma akışı | 5 | `[   ]` | |
| 1.4 | Mobil ve masaüstü arayüzün akıcılığı, butonların dokunmatik ergonomisi | 5 | `[   ]` | |
| **TOPLAM** | **Kategori 1 Alt Toplamı** | **20** | `[   ]` | |

---

### KATEGORİ 2: Renk ve Dinamik Eşik Sistemi (Maksimum: 20 Puan)
| No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Heyet Değerlendirme Notu |
|:---:|---|:---:|:---:|---|
| 2.1 | Durum renklerinin (Yeşil/Turuncu/Kırmızı) pedagojik netliği | 5 | `[   ]` | |
| 2.2 | Kayıt eklendiğinde sayaçların ve durum rozetlerinin anında güncellenmesi | 5 | `[   ]` | |
| 2.3 | Mükerrer kayıt engelleme mekanizmasının (aynı gün + aynı kategori uyarısı ve onay modalı) işlerliği | 5 | `[   ]` | |
| 2.4 | Eşik aşımında rehberlik yönlendirme bildiriminin doğru tetiklenmesi | 5 | `[   ]` | |
| **TOPLAM** | **Kategori 2 Alt Toplamı** | **20** | `[   ]` | |

---

### KATEGORİ 3: Rol ve Gizlilik Güvenliği (Maksimum: 15 Puan)
| No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Heyet Değerlendirme Notu |
|:---:|---|:---:|:---:|---|
| 3.1 | Öğretmen, Rehberlik ve İdare yetki ayrımının ekranlarda tam yansıması | 5 | `[   ]` | |
| 3.2 | Rehberlik özel görüşme notlarının öğretmenlere kesin olarak gizlenmesi | 5 | `[   ]` | |
| 3.3 | Ortak bilgisayarda güvenli çıkış (Logout) ve oturum düşürme güvenliği | 5 | `[   ]` | |
| **TOPLAM** | **Kategori 3 Alt Toplamı** | **15** | `[   ]` | |

---

### KATEGORİ 4: Veri Bütünlüğü ve Arşivleme (Maksimum: 15 Puan)
| No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Heyet Değerlendirme Notu |
|:---:|---|:---:|:---:|---|
| 4.1 | Öğretmenin kaydı doğrudan silememesi, gerekçeli iptal talebi süreci | 5 | `[   ]` | |
| 4.2 | İptal talebinin yönetici onayına düşmesi ve denetim izinin (audit log) korunması | 5 | `[   ]` | |
| 4.3 | Dönem sonu arşivleme yapısının şeffaflığı ve geçmiş kayıt güvencesi | 5 | `[   ]` | |
| **TOPLAM** | **Kategori 4 Alt Toplamı** | **15** | `[   ]` | |

---

### KATEGORİ 5: Kod, Veritabanı ve Sunum Kalitesi (Maksimum: 20 Puan)
| No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Heyet Değerlendirme Notu |
|:---:|---|:---:|:---:|---|
| 5.1 | Sunum esnasında sistemin kesintisiz, hatasız ve donmadan çalışması | 5 | `[   ]` | |
| 5.2 | Sunucu hata ve uyarı loglarının temiz olması, ekranda SQL/kod hatası çıkmaması | 5 | `[   ]` | |
| 5.3 | Kullanıcı kılavuzlarının, hızlı başlangıç rehberinin açıklığı ve yeterliliği | 5 | `[   ]` | |
| 5.4 | Öğretmen sunumunda yapılan açıklamaların ve demo senaryolarının netliği | 5 | `[   ]` | |
| **TOPLAM** | **Kategori 5 Alt Toplamı** | **20** | `[   ]` | |

---

### KATEGORİ 6: Zamanlama ve Teslim (Maksimum: 10 Puan)
| No | Kriter Açıklaması | Maks. Puan | Verilen Puan | Heyet Değerlendirme Notu |
|:---:|---|:---:|:---:|---|
| 6.1 | Belirlenen sunum takvimine ve zaman planına tam uyum | 5 | `[   ]` | |
| 6.2 | Heyet sorularına tatmin edici ve teknik olarak tutarlı yanıt verilmesi | 5 | `[   ]` | |
| **TOPLAM** | **Kategori 6 Alt Toplamı** | **10** | `[   ]` | |

---

## 3. GENEL PUANLAMA ÖZETİ VE HEYET NİHAİ KARARI

| Kategori | Azami Puan | Gerçekleşen Puan |
|---|:---:|:---:|
| 1. Temel Kullanım ve İş Akışı | 20 | `[     ]` |
| 2. Renk ve Dinamik Eşik Sistemi | 20 | `[     ]` |
| 3. Rol ve Gizlilik Güvenliği | 15 | `[     ]` |
| 4. Veri Bütünlüğü ve Arşivleme | 15 | `[     ]` |
| 5. Kod, Veritabanı ve Sunum Kalitesi | 20 | `[     ]` |
| 6. Zamanlama ve Teslim | 10 | `[     ]` |
| **GENEL TOPLAM** | **100** | `[     ] / 100` |

### HEYET KARARI:
`[ ] KABUL EDİLDİ (>= 85 Puan ve Sıfır P0 Bulgu)`  
`[ ] ŞARTLI KABUL (70 - 84 Puan Arası — İyileştirme Gerekli)`  
`[ ] REDDEDİLDİ (< 70 Puan VEYA P0 Seviyesinde Bloker Mevcut)`  

---

## 4. HEYET ÜYELERİ ONAY VE İMZA TABLOSU

| Görev / Rol | Adı Soyadı | Branşı | Karar Görüşü | İmza |
|---|---|---|:---:|---|
| **Kurul Başkanı (Müdür / Md.Yrd.)** | `........................` | `........................` | `[ ] Kabul  [ ] Ret` | `........................` |
| **Öğretmen Temsilcisi (Nöbetçi)** | `........................` | `........................` | `[ ] Kabul  [ ] Ret` | `........................` |
| **Öğretmen Temsilcisi (Branş)** | `........................` | `........................` | `[ ] Kabul  [ ] Ret` | `........................` |
| **Rehberlik Servisi Uzmanı** | `........................` | `........................` | `[ ] Kabul  [ ] Ret` | `........................` |
| **Bilişim / Teknik Danışman** | `........................` | `........................` | `[ ] Kabul  [ ] Ret` | `........................` |

**Karar Tarihi:** `.... / .... / 2026`
