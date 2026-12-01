# ODİS — Aşama 4.0: Veritabanı Yedekleme, Bütünlük Doğrulama ve Geri Alma (Rollback) Planı

**Rapor Tarihi:** 28 Kasım 2026  
**Aktif Dal:** `feature/phase3-security-e2e-audit`  
**Referans Veritabanı:** `odis_test` (MySQL 8.4 WampServer)  
**Canlı Üretim Veritabanı:** `odis` (DOKUNULMAMIŞTIR — Bu fazda canlıya bağlantı ve migrasyon kesinlikle yapılmamıştır)  
**İlgili Betikler:**
- Şema Genişletme Taslağı: `backend/database/migrations/draft_phase2_schema_extensions.sql`
- Geri Alma Taslağı: `backend/database/migrations/rollback_phase2_schema_extensions.sql`

---

## 1. YEDEKLEME METODOLOJİSİ (BACKUP PROCEDURES)

Üretim öncesinde veya şema değişikliklerinde tam, tutarlı ve işlem güvenceli (transactional) yedekleme yöntemi:

### 1.1. `mysqldump` Komut Yapılandırması
```bash
# Windows WAMP Ortamında PowerShell Üzerinden:
$BACKUP_FILE = "C:\wamp64\backups\odis_test_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql"

C:\wamp64\bin\mysql\mysql8.4.7\bin\mysqldump.exe `
  --host=127.0.0.1 `
  --port=3306 `
  --user=root `
  --default-character-set=utf8mb4 `
  --single-transaction `
  --quick `
  --routines `
  --triggers `
  --events `
  --hex-blob `
  --result-file=$BACKUP_FILE `
  odis_test
```

### 1.2. Parametrelerin Güvenlik Gerekçeleri
- `--single-transaction`: InnoDB tablolarında okuma kilidi koymadan, işlem tutarlılığı (snapshot isolation) sağlayarak yedeği alır.
- `--routines` & `--triggers`: Saklı yordamları (`PROCEDURE`) ve tetikleyicileri yedeğe dahil eder.
- `--hex-blob`: İkili (binary) veya özel karakterli alanların bozulmasını önler.
- `--quick`: Büyük tablolarda belleği tüketmeden satır satır akış ile dışa aktarır.

---

## 2. YEDEK DOSYASININ BÜTÜNLÜĞÜNÜ DOĞRULAMA YÖNTEMİ

Yedek dosyasının disk yazma hatası, yarım kalma veya bozulmaya uğramadığını teyit etmek için 3 adımlı doğrulama prosedürü:

### 2.1. Kriptografik Özet (SHA-256 Checksum)
```powershell
Get-FileHash -Path $BACKUP_FILE -Algorithm SHA256 | Export-Clixml -Path "$BACKUP_FILE.sha256"
```

### 2.2. SQL Dosya Sonu (EOF) Bütünlük Kontrolü
`mysqldump` başarıyla tamamlandığında dosyanın en son satırına tamamlama damgası yazar:
```powershell
Get-Content -Tail 5 -Path $BACKUP_FILE
# Beklenen Çıktı:
# -- Dump completed on 2026-11-28 16:30:00
```
Eğer dosya sonunda `-- Dump completed on ...` ibaresi yoksa yedekleme yarım kalmış kabul edilir.

---

## 3. İZOLE TATBİKAT VERİTABANINA GERİ YÜKLEME PLANI (RESTORE DRILL)

Canlı veritabanına dokunmadan önce, yedeğin çalıştığını kanıtlamak üzere izole tatbikat veritabanı (`odis_drill`) prosedürü:

```sql
-- 1. İzole Tatbikat Veritabanı Oluştur
CREATE DATABASE IF NOT EXISTS odis_drill CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```powershell
# 2. Yedeği Tatbikat Veritabanına Geri Yükle
C:\wamp64\bin\mysql\mysql8.4.7\bin\mysql.exe `
  --host=127.0.0.1 `
  --port=3306 `
  --user=root `
  --default-character-set=utf8mb4 `
  odis_drill < $BACKUP_FILE
```

```powershell
# 3. Tablo ve Satır Sayısı Eşitlik Denetimi
C:\wamp64\bin\php\php8.3.28\php.exe -r "
  \$pdoTest = new PDO('mysql:host=127.0.0.1;dbname=odis_test', 'root', '');
  \$pdoDrill = new PDO('mysql:host=127.0.0.1;dbname=odis_drill', 'root', '');
  foreach (['students','users','order_records','observations','support_cases'] as \$t) {
    \$c1 = \$pdoTest->query('SELECT COUNT(*) FROM ' . \$t)->fetchColumn();
    \$c2 = \$pdoDrill->query('SELECT COUNT(*) FROM ' . \$t)->fetchColumn();
    echo \"Table \$t: test=\$c1, drill=\$c2 (Match: \" . (\$c1 === \$c2 ? 'OK' : 'MISMATCH') . \")\n\";
  }
"
```

---

## 4. ŞEMA KARŞILAŞTIRMA VE VERİ KAYBI RİSK ANALİZİ

### 4.1. Temel Şema (`schema.sql`) ile Genişletmeler Arasındaki Farklar

| Tablo Adı | Eklenen / Genişletilen Alanlar | Varsayılan Değer | Veri Kaybı Riski |
|:---|:---|:---:|:---:|
| `order_records` | `cancellation_decision`, `cancellation_decision_notes`, `cancellation_reviewed_by_id`, `cancellation_reviewed_at`, `duplicate_reason` | NULL / Güvenli | **YOK** (Mevcut kayıtlar NULL kalır) |
| `order_records.status` | `ENUM('active', 'cancellation_requested', 'cancelled')` | `'active'` | **YOK** (Mevcut 'active' ve 'cancelled' değerleri korunur) |
| `observations` | `category`, `location`, `status` | DEFAULT NULL / `'active'` | **YOK** (Eski gözlemler 'active' kalır) |
| `support_cases`| `admin_result_note`, `follow_up_date`, `archived_at`, `counselor_recommendation` | DEFAULT NULL | **YOK** (Mevcut vakaların verisi değişmez) |
| `staff` | `role`, `phone`, `email`, `duty_day` | DEFAULT 'teacher' / NULL | **YOK** (Mevcut personel varsayılan role atanır) |
| `school_thresholds`| Yeni Tablo (Okul bazlı eşik ayarları) | `CREATE TABLE IF NOT EXISTS` | **YOK** (Yeni bağımsız tablo) |

### 4.2. İdempotent Yordam Güvencesi
MySQL 8.4 sürümünde yer almayan `ADD COLUMN IF NOT EXISTS` sözdizimi yerine, migrasyon dosyası `INFORMATION_SCHEMA.COLUMNS` tablosunu kontrol eden saklı yordamlar (`odis_add_col_if_missing`) kullanmaktadır. Bu sayede betik 10 kez art arda çalıştırılsa dahi hata vermez ve mevcut veriyi ezmez.

---

## 5. GERİ ALMA (ROLLBACK) BETİĞİNİN GÜVENLİK DEĞERLENDİRMESİ

`rollback_phase2_schema_extensions.sql` betiği acil bir tersine dönüş gerektiğinde:
1. **İlişkisel Bütünlük:** Önce Foreign Key kısıtlamalarını (`odis_drop_fk_if_exists`), ardından indeksleri (`odis_drop_idx_if_exists`) ve en son kolonları (`odis_drop_col_if_exists`) kaldırır. Bu sıra InnoDB dead-lock veya constraint hatasını önler.
2. **Durum Güvenliği:** `order_records` üzerindeki bekleyen `cancellation_requested` kayıtlarını silmek yerine önce `'active'` durumuna çeker, böylece kayıt kaybı yaşanmaz.
3. **Öneri:** Geri alma betiği çalıştırılmadan önce de mutlaka yeni bir diferansiyel yedek alınmalıdır.

---

## 6. SONUÇ VE KISITLAMA ONAYI

Aşama 4.0 kapsamında canlı `odis` veritabanına kesinlikle dokunulmamış, hiçbir DDL/DML migrasyonu yürütülmemiştir. Veritabanı yedekleme ve geri alma planı %100 güvenli, belgelenmiş ve operasyonel tatbikata hazır hale getirilmiştir.
