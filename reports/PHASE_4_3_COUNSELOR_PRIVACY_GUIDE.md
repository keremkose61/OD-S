# ODİS — REHBERLİK SERVİSİ VE GİZLİLİK REHBERİ

**Sistem Adı:** ODİS (Okul Düzen, Gözlem ve Rehberlik Sistemi)  
**Hedef Kitle:** Psikolojik Danışmanlar, Rehber Öğretmenler ve Okul Yönetimi  
**Kapsam:** Öğrenci Mahremiyeti, Görüşme Notları İzolasyonu ve Etik İlkeler  
**Tarih:** 29 Kasım 2026  

---

## 1. REHBERLİK SERVİSİNİN SİSTEMDEKİ YERİ VE ETİK STANDARTLAR

Okul ortamında yürütülen psikolojik danışmanlık ve rehberlik hizmetlerinin temeli **güven ve gizliliktir**. Türk PDR Derneği Etik İlkeleri ve 6698 Sayılı Kişisel Verilerin Korunması Kanunu (KVKK) gereğince öğrencinin ailevi durumu, kişisel sırları, ruhsal sağlığı ve travmatik yaşantıları mutlak bir gizlilik içinde korunmalıdır.

ODİS mimarisi, rehberlik servisinin mesleki bağımsızlığını ve görüşme notlarının mahremiyetini yazılım düzeyinde güvence altına alacak şekilde tasarlanmıştır.

---

## 2. VERİ AYRIMI: GENEL VAKA BİLGİSİ VE ÖZEL GÖRÜŞME NOTLARI

ODİS'te rehberlik verileri iki kesin kategoriye ayrılmıştır:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   ODİS REHBERLİK VERİ MİMARİSİ                         │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
         ┌─────────────────────────┴─────────────────────────┐
         ▼                                                   ▼
┌─────────────────────────────────┐       ┌──────────────────────────────────┐
│   1. GENEL DESTEK VAKASI        │       │   2. ÖZEL GÖRÜŞME NOTLARI        │
│   (support_cases)               │       │   (counseling_session_notes)     │
├─────────────────────────────────┤       ├──────────────────────────────────┤
│ • Vaka Başlığı                  │       │ • Öğrencinin özel ailevi durumu  │
│ • Açılış / Kapanış Tarihi       │       │ • Psikolojik analiz ve gözlemler │
│ • Sevk Kaynağı (Öğretmen/İdare) │       │ • Terapi/Görüşme seans tutanakları│
│ • Öncelik Düzeyi                │       │ • Hassas ve gizli beyanlar       │
│ • İdari Sonuç / Tavsiye Özeti   │       │                                  │
├─────────────────────────────────┤       ├──────────────────────────────────┤
│ 👁️ Rehberlik: TAM ERİŞİM       │       │ 👁️ Rehberlik: TAM ERİŞİM        │
│ 👁️ İdare: GENEL ÖZET (Sınırlı)  │       │ 🚫 İdare: KESİNLİKLE ERİŞEMEZ    │
│ 🚫 Öğretmen: ERİŞEMEZ           │       │ 🚫 Öğretmen: KESİNLİKLE ERİŞEMEZ │
└─────────────────────────────────┘       └──────────────────────────────────┘
```

---

## 3. YETKİ TABLOSU: KİM NEYİ GÖREBİLİR?

| Veri Alanı | Rehber Öğretmen (`counselor`) | Okul İdarecisi (`admin`) | Branş / Nöbetçi Öğrt. (`teacher`) |
|---|:---:|:---:|:---:|
| **Öğrenci Temel Bilgisi** | GÖRÜR | GÖRÜR | GÖRÜR |
| **Düzen Kayıtları (Kıyafet, Geç Kalma vb.)** | GÖRÜR | GÖRÜR | GÖRÜR |
| **Rehberliğe Sevk Talebi** | GÖRÜR | GÖRÜR | OLUŞTURABİLİR |
| **Vaka Başlığı ve Durumu (Açık/Kapalı)** | GÖRÜR | GÖRÜR | GÖREMEZ |
| **İdari Sonuç Notu (`admin_result_note`)** | GÖRÜR | GÖRÜR / GÜNCELLER | GÖREMEZ |
| **Özel Görüşme Notları (`counseling_session_notes`)** | **GÖRÜR / DÜZENLER** | **KESİNLİKLE GÖREMEZ** | **KESİNLİKLE GÖREMEZ** |
| **Gözlem Notu Rehberlik Görüşü** | **GÖRÜR / DÜZENLER** | **GÖREMEZ** | **GÖREMEZ** |

---

## 4. YAZILIMSAL GÜVENLİK VE İZOLASYON KANITLARI

1. **Sunucu Tarafı Rol Denetimi:**
   Görüşme notları, istemciye gönderilmeden önce sunucuda (`backend/api/students/show.php` ve `support-cases/index.php`) filtrelenir. Eğer kullanıcının rolü `'counselor'` değilse, veritabanından `counseling_session_notes` sorgulanmaz ve JSON yanıtına hiç eklenmez.

2. **Ağ Trafiği ve Tarayıcı Güvenliği:**
   İdarecinin veya öğretmenin tarayıcısına giden ağ paketlerinde (Network tab) rehberlik notları yer almaz. Dolayısıyla tarayıcı geliştirici konsolundan veya kaynak koddan notların sızdırılması teknik olarak imkansızdır.

3. **Audit Log İzolasyonu:**
   Sistem denetim günlüklerinde (audit log) özel görüşme metinleri kaydedilmez; yalnızca "Vaka açıldı", "Vaka kapatıldı" gibi metadata düzeyinde olaylar kaydedilir.

4. **Dürüst Teknik Beyan (Veritabanı Saklama Standardı):**
   Özel görüşme notları veritabanında rol tabanlı erişim kontrolü (RBAC) ile sıkı şekilde korunur. *Not: Disk düzeyinde at-rest şifreleme bulunmamakta olup, erişim koruması uygulama ve veritabanı kullanıcı izinleri düzeyinde sağlanmaktadır.*

---

## 5. REHBERLİK UZMANLARI İÇİN EN İYİ UYGULAMALAR

- **Genel Not ile Özel Notu Ayırın:** İdarecinin bilmesi gereken somut rehberlik tavsiyelerini (ör. "Öğrencinin haftada 1 gün rehberlik görüşmesine alınması kararlaştırıldı") `admin_result_note` alanına yazınız.
- **Hassas Ailevi Detayları Özel Nota Yazın:** Öğrencinin aile sırları, ekonomik zorlukları veya özel psikolojik durumlarını yalnızca `privateSessionNotes` bölümüne giriniz.
- **Oturum Güvenliği:** Rehberlik odasından ayrılırken sistemden mutlaka çıkış (Logout) yapınız.
