# ODİS — Aşama 4.1: Veritabanı Yedeği Alma ve Geri Yükleme Tatbikat Planı Raporu

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Tarih:** 29 Kasım 2026  
**Çalışma Dalı:** `feature/phase3-security-e2e-audit`  
**Yedeklenen Veritabanı:** `odis_test` (İzole Test Veritabanı)  
**Canlı Veritabanı Durumu:** DOKUNULMADI (CANLI `odis` VERİTABANINA KESİNLİKLE ERİŞİLMEDİ)  
**Durum:** DOĞRULANDI VE HASH HESAPLANDI  

---

## 1. GİRİŞ VE GÜVENLİK SINIRLARI

Aşama 4.1 kapsamında, veritabanı bütünlüğünün korunması, acil durum kurtarma (Disaster Recovery) ve geri alma (rollback) prosedürlerinin sınanması amacıyla `odis_test` veritabanının fiziksel yedeği alınmış, kriptografik özeti (SHA-256) hesaplanmış ve bağımsız tatbikat planı hazırlanmıştır.

> **ÖNEMLİ GÜVENLİK TAAHHÜDÜ:**  
> Kullanıcı talimatı ve güvenlik protokolleri gereğince; canlı üretim veritabanı olan `odis` veritabanına **kesinlikle bağlanılmamış**, sorgu atılmamış veya migrasyon uygulanmamıştır.  
> Ayrıca yeni bir veritabanı (`odis_drill`) kullanıcı onayı olmadan **oluşturulmamış**, tatbikat süreci adımları kontrollü bir simülasyon planı olarak hazırlanmıştır.

---

## 2. FİZİKSEL YEDEKLEME (MYSQLDUMP) BULGULARI

### 2.1. İcra Edilen Komut
Yedekleme, WampServer içerisindeki MySQL 8.4 resmi aracı kullanılarak UTF-8mb4 ve rutinleri kapsayacak şekilde alınmıştır:
```powershell
& "C:\wamp64\bin\mysql\mysql8.4.7\bin\mysqldump.exe" `
  -h 127.0.0.1 -P 3306 -u root `
  --default-character-set=utf8mb4 `
  --routines --triggers `
  odis_test > backups/odis_test_phase41_backup.sql
```

### 2.2. Yedek Dosyası Doğrulama Parametreleri
- **Dosya Konumu:** `backups/odis_test_phase41_backup.sql`
- **Dosya Boyutu:** 266.202 bayt (~266 KB)
- **Kriptografik SHA-256 Hash Değeri:**  
  `1FECDF8058BB578F0BA3ABF75A2D7A4E18D028BA664DDA1DCEAF69DC1026EB65`
- **Dosya Sonu (EOF) Bütünlüğü:**  
  Dosyanın son 10 satırı incelenmiş ve mysqldump başarı belirtecinin eksiksiz yazıldığı doğrulanmıştır:
  ```sql
  /*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
  /*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
  /*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
  /*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
  /*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
  /*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
  /*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

  -- Dump completed on 2026-11-29  8:35:47
  ```

### 2.3. Yedeklenen 14 Tablonun Envanteri
Yedek dosyasında aşağıdaki 14 tablonun tamamına ait `DROP TABLE IF EXISTS`, `CREATE TABLE` ve `INSERT INTO` veri yükleme komutlarının eksiksiz yer aldığı tespit edilmiştir:
1. `academic_years`
2. `admin_actions`
3. `audit_logs`
4. `classes`
5. `counseling_session_notes`
6. `login_attempts`
7. `observations`
8. `order_records`
9. `school_thresholds`
10. `schools`
11. `staff`
12. `students`
13. `support_cases`
14. `users`

---

## 3. BAĞIMSIZ GERİ YÜKLEME TATBİKAT PLANI (`odis_drill`)

Kullanıcı onay verdiği anda geri yükleme tatbikatı aşağıdaki izole adımlarla gerçekleştirilecektir:

### Adım 1: İzole Tatbikat Veritabanının Oluşturulması (Kullanıcı Onayına Bağlı)
```sql
CREATE DATABASE IF NOT EXISTS `odis_drill` 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;
```

### Adım 2: Alınan Yedeğin Tatbikat Veritabanına Yüklenmesi
```powershell
& "C:\wamp64\bin\mysql\mysql8.4.7\bin\mysql.exe" `
  -h 127.0.0.1 -P 3306 -u root `
  --default-character-set=utf8mb4 `
  odis_drill < backups/odis_test_phase41_backup.sql
```

### Adım 3: Tablo ve Veri Eşitliğinin Otomatik Doğrulanması
Yükleme sonrasında şu kontroller otomatik script ile sınanır:
1. **Tablo Sayısı Kontrolü:** `SHOW TABLES FROM odis_drill;` -> Tam olarak 14 tablo dönmelidir.
2. **Kayıt Sayısı Karşılaştırması:** `odis_test` ile `odis_drill` tablolarındaki satır sayıları (`COUNT(*)`) birebir eşleşmelidir.
3. **Kritik Kayıt Bütünlüğü:** `users`, `schools` ve `school_thresholds` tablolarındaki aktif veriler sorgulanarak veri bozulması olmadığı kanıtlanmalıdır.

### Adım 4: Tatbikat Ortamının Temizlenmesi (Kullanıcı Onayıyla)
```sql
DROP DATABASE IF EXISTS `odis_drill`;
```

---

## 4. GERİ ALMA (ROLLBACK) VE ACİL DURUM POLİTİKASI

1. Canlı üretim veritabanı (`odis`) üzerinde yapılacak her türlü şema güncellemesi öncesinde, otomatik olarak yukarıdaki komutla `odis_pre_migration_YYYYMMDD_HHMM.sql` adıyla tam yedek alınacaktır.
2. Migrasyon esnasında herhangi bir DDL veya DML hatası meydana gelirse, `backend/database/migrations/draft_phase2_rollback.sql` betiği işletilecek veya bu tam yedekten geri yükleme yapılacaktır.
3. Alınan yedek dosyaları `.gitignore` kapsamında olup GitHub'a yüklenmez ve yerel güvenli depolama biriminde saklanır.
