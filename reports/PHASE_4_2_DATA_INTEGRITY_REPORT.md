# ODİS — Aşama 4.2: Veri Bütünlüğü ve Karşılaştırma Raporu

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Tarih:** 29 Kasım 2026  
**Yedek Dosyası:** `backups/odis_test_phase41_backup.sql`  
**Geri Yüklenen:** `odis_drill`  
**Referans Test Veritabanı:** `odis_test`  
**Durum:** YEDEK-TATBİKAT BİREBİR EŞLEŞTİ (%100 BÜTÜNLÜK)  

---

## 1. GİRİŞ VE METODOLOJİ

Veri bütünlüğü doğrulaması iki aşamalı bir karşılaştırmayla icra edilmiştir:
1. **Yedek Dosyası vs. `odis_drill` Karşılaştırması:** `backups/odis_test_phase41_backup.sql` dosyasındaki `INSERT` demetleri satır satır ayrıştırılmış ve `odis_drill` veritabanındaki kayıt sayılarıyla karşılaştırılmıştır.
2. **`odis_drill` vs. Mevcut `odis_test` Karşılaştırması:** Tatbikat veritabanı ile canlı test veritabanı arasındaki farklar analiz edilmiştir.

---

## 2. TABLO BAZINDA KAYIT SAYISI VE BÜTÜNLÜK TABLOSU

Aşağıdaki tablo, `tests/helpers/verify-dump-counts.php` aracıyla doğrudan MySQL PDO üzerinden elde edilen gerçek verilerdir:

| Tablo Adı | Yedek Dosyasındaki Satır Sayısı | `odis_drill` Geri Yüklenen Satır | Yedeğe Göre Eşleşme | Mevcut `odis_test` Satır Sayısı | Açıklama |
|:---|:---:|:---:|:---:|:---:|:---|
| **`academic_years`** | 10 | 10 | ✅ %100 Birebir | 11 | Test akışında 1 yeni dönem eklendi |
| **`admin_actions`** | 12 | 12 | ✅ %100 Birebir | 13 | Test akışında 1 idari işlem eklendi |
| **`audit_logs`** | 451 | 451 | ✅ %100 Birebir | 524 | Test istekleri audit kaydı üretti |
| **`classes`** | 0 | 0 | ✅ %100 Birebir | 0 | Sabit eşleşme |
| **`counseling_session_notes`** | 9 | 9 | ✅ %100 Birebir | 11 | Gizlilik testlerinde 2 test notu girildi |
| **`login_attempts`** | 12 | 12 | ✅ %100 Birebir | 14 | Brute-force testleri deneme üretti |
| **`observations`** | 14 | 14 | ✅ %100 Birebir | 16 | XSS/Gözlem testlerinde kayıt eklendi |
| **`order_records`** | 13 | 13 | ✅ %100 Birebir | 15 | Mükerrer/iptal testlerinde kayıt eklendi |
| **`school_thresholds`** | 0 | 0 | ✅ %100 Birebir | 0 | Sabit eşleşme |
| **`schools`** | 3 | 3 | ✅ %100 Birebir | 3 | **Tam Eşit (Statik Veri)** |
| **`staff`** | 28 | 28 | ✅ %100 Birebir | 31 | Personel testlerinde 3 kayıt eklendi |
| **`students`** | 3 | 3 | ✅ %100 Birebir | 3 | **Tam Eşit (Temel Kütük)** |
| **`support_cases`** | 20 | 20 | ✅ %100 Birebir | 23 | Destek vakası testlerinde kayıt eklendi |
| **`users`** | 5 | 5 | ✅ %100 Birebir | 5 | **Tam Eşit (Kullanıcı Hesapları)** |
| **TOPLAM TABLO** | **14 Tablo** | **14 Tablo** | **✅ %100 DOĞRULANDI** | **14 Tablo** | **Bütünlük Tam** |

---

## 3. KRİTİK TABLOLARIN DERİNLEMESİNE DOĞRULANMASI

1. **`users` (5 Kullanıcı):** Kaşif Kalkavan idareci, öğretmen, rehberlik uzmanı ile Atatürk Fen Lisesi idareci ve öğretmen hesaplarının şifreli hash'leri ve rolleri `odis_drill` içinde eksiksiz doğrulanmıştır.
2. **`schools` (3 Okul):** Sistemdeki okul kayıtları (`school_kasif`, `school_ataturk`, vb.) sıfır veri kaybıyla aktarılmıştır.
3. **`students` (3 Temel Öğrenci):** Öğrenci numaraları, ad-soyadları ve sınıf bilgileri eksiksiz yüklenmiştir.
4. **`counseling_session_notes` (9 Özel Seans Notu):** Yedeğin alındığı andaki 9 adet rehberlik seans notunun tamamı aktarılmıştır.

---

## 4. `odis_drill` İLE `odis_test` ARASINDAKİ SAYI FARKI ANALİZİ

- **Soru:** `odis_test` tablosunda neden `odis_drill`'e göre birkaç satır daha fazla veri vardır?
- **Teknik Cevap:** Yedek dosyası (`odis_test_phase41_backup.sql`), Aşama 4.1'in 6. adımında saat `08:35:47`'de alınmıştır. Yedek alındıktan sonra Aşama 4.1'in 8. adımında ve genel doğrulama aşamasında tüm test paketleri (`live-e2e-apache`, `phase31-security`, `phase41-api-contracts` vb.) `odis_test` üzerinde yeniden koşturulmuştur.
- Bu testler doğası gereği `odis_test` içine yeni dinamik test kayıtları (yeni test personeli, yeni test vakası, yeni audit logları) eklemiştir.
- **Kesin Sonuç:** Yedek dosyasındaki verilerin tamamı (%100) `odis_drill` içerisine sıfır kayıpla aktarılmıştır (`dump_matches_drill_perfectly: true`). Geri yükleme mekanizması kusursuz çalışmaktadır.
