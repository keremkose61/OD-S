# ODİS — Aşama 4.2: Öğretmen Kabul Öncesi Fonksiyonel Denetim Listesi

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Tarih:** 29 Kasım 2026  
**Test Dosyası:** `tests/phase42-verification-suite.test.mjs` & `tests/phase31-browser-e2e.test.mjs`  
**Değerlendirme Kapsamı:** Öğretmenler Kurulu ve Yönetim Heyeti Kabul Standartları  
**Durum:** 12 KRİTERİN TAMAMI DOĞRULANDI (%100 PASS)  

---

## 1. GİRİŞ VE AMAÇ

Bu kontrol listesi; ODİS platformunun öğretmenler, nöbetçi öğretmenler, rehberlik servisi ve okul idaresi tarafından günlük okul iklimi yönetiminde kullanılacak 12 temel işlevsel bileşenini bağımsız test kanıtlarıyla belgelemektedir.

---

## 2. 12 ÖĞRETMEN KABUL KRİTERİ VE KANIT TABLOSU

| No | İşlevsel Kriter | Beklenen Davranış ve Standart | Test Kanıtı & API Uç Noktası | Durum |
|:---:|:---|:---|:---|:---:|
| **1** | **Öğrenci Arama** | Okul numarası, ad, soyad ve sınıf/şube ile dinamik arama. | `/students/index.php?q=...` (`TEACHER-VAL 01`) | ✅ PASS |
| **2** | **Öğrenci Detayları** | Öğrencinin geçmiş düzen kayıtları, gözlemleri ve zaman tüneli. | `/students/show.php?id=...` (`TEACHER-VAL 01`) | ✅ PASS |
| **3** | **Düzen Kaydı Oluşturma** | 8 kategori (Kılık-kıyafet, saç, sakal, arma, makyaj, aksesuar, geç gelme, diğer). | `/records/create.php` (`TEACHER-VAL 02`) | ✅ PASS |
| **4** | **Mükerrer Kayıt Uyarısı** | Aynı gün, aynı öğrenciye, aynı kategoride onay olmadan kayıt engeli (`409 Conflict`), gerekçeli onay ile izin (`201 Created`). | `/records/create.php` (`TEACHER-VAL 02` - 409 ve 201 doğrulaması) | ✅ PASS |
| **5** | **Yeşil/Turuncu/Kırmızı Eşik Sistemi** | Tolerans aşımına göre durum renginin dinamik hesaplanması (Normal, İzleme, Müdahale). | `js/status-engine.js` ve `/settings/thresholds.php` | ✅ PASS |
| **6** | **30 Günlük ve 14 Günlük Hesaplama** | Son 30 günlük toplam kayıt ve son 14 günlük tekrar limitlerinin bağımsız hesaplanması. | Eşik algoritmaları ve idari checkpoint tarihine duyarlılık | ✅ PASS |
| **7** | **Öğretmen İptal Talebi** | Öğretmenin sehven girdiği kaydı idareye iptal gerekçesiyle iletebilmesi. | `/records/request-cancel.php` (`TEACHER-VAL 03`) | ✅ PASS |
| **8** | **İdareci İptal Onayı** | İdarecinin talebi inceleyip onaylaması ve kaydı öğrenci sicilinden düşürmesi. | `/records/review-cancel.php` (`TEACHER-VAL 03`) | ✅ PASS |
| **9** | **Rehberlik Özel Notları** | Seans notlarının yalnızca rehberlik uzmanına görünmesi, idare ve öğretmenden gizlenmesi. | `/support-cases/*` (`SEC-REG 01` - Admin undefined, Öğretmen 403) | ✅ PASS |
| **10**| **Personel Yönetimi** | Öğretmen ekleme, branş, nöbet günü tanımlama ve aktif/pasif statü değişimi. | `/staff/create.php`, `/staff/status.php` (`TEACHER-VAL 05`) | ✅ PASS |
| **11**| **Akademik Yıl Yönetimi** | `YYYY-YYYY` biçiminde dönem tanımlama ve aktif dönemi belirleme. | `/academic-years/create.php`, `/set-active.php` (`TEACHER-VAL 06`) | ✅ PASS |
| **12**| **Mobil ve Masaüstü Uyum** | Dar ekran, koridor/nöbet kullanımına uygun responsive mobil arayüz; sıfır IndexedDB bağımlılığı. | `tests/phase31-browser-e2e.test.mjs` (18 UI akışı) ve `audit-indexeddb.mjs` | ✅ PASS |

---

## 3. PEDAGOJİK VE KULLANICI DENEYİMİ (UX) DEĞERLENDİRMESİ

1. **Koridor ve Nöbet Kullanımı:** Mobil cihazlarda arayüz, nöbetçi öğretmenin 15-20 saniye içerisinde öğrenciyi bulup kategoriyi seçip kaydetmesine olanak tanıyacak sadeliktedir.
2. **Hatalı Kayıt Korkusunun Önlenmesi:** Öğretmenler sehven yanlış kayıt girdiklerinde tek tıkla iptal gerekçesi yazabilmekte, okul idaresi bu talebi onaylayarak öğrencinin durum rengini düzeltebilmektedir.
3. **Mükerrerlik Koruması:** Sabah nöbetçi öğretmenin girdiği kılık-kıyafet kaydı sonrasında, öğleden sonra başka bir nöbetçi öğretmen aynı öğrenciye kayıt girmek istediğinde sistem uyararak ikinci kaydı gerekçeli onaya bağlamaktadır.
4. **Rehberlik Etiği ve Güven:** Öğrencilerle yapılan görüşmelerin mahremiyeti sistem güvencesi altındadır; idareciler dahi bu notları göremez.

---

## 4. SONUÇ

ODİS; öğretmen kabul kriterlerinin tamamını (%100) teknik ve pedagojik olarak karşılamaktadır.
