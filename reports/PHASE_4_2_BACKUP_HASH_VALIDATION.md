# ODİS — Aşama 4.2: Yedek Dosyası ve Kriptografik Hash Doğrulama Raporu

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Tarih:** 29 Kasım 2026  
**Dosya Kaynağı:** `backups/odis_test_phase41_backup.sql`  
**Doğrulama Yöntemi:** PowerShell `Get-FileHash` + İkili (Binary) İnceleme  
**Durum:** %100 EŞLEŞTİ VE DOĞRULANDI  

---

## 1. DOSYA BİLGİLERİ VE HASH KARŞILAŞTIRMASI

Aşama 4.1 kapsamında alınan veritabanı yedek dosyası yeniden bağımsız olarak hesaplanmıştır:

| Parametre | Beklenen Değer (Aşama 4.1) | Yeniden Hesaplanan Değer (Aşama 4.2) | Eşleşme Durumu |
|:---|:---|:---|:---:|
| **Dosya Yolu** | `backups/odis_test_phase41_backup.sql` | `backups/odis_test_phase41_backup.sql` | Doğrulandı |
| **Dosya Boyutu** | 266.202 bayt | 266.202 bayt | ✅ EŞİT |
| **Algoritma** | SHA-256 | SHA-256 | Doğrulandı |
| **Kriptografik Hash** | `1FECDF8058BB578F0BA3ABF75A2D7A4E18D028BA664DDA1DCEAF69DC1026EB65` | `1FECDF8058BB578F0BA3ABF75A2D7A4E18D028BA664DDA1DCEAF69DC1026EB65` | **✅ %100 BİREBİR EŞLEŞTİ** |

---

## 2. DOSYA ENKODİNGİ VE YAPISAL İNCELEME BULGUSU

### 2.1. UTF-16 LE (BOM) Tespiti
Yedek dosyasının ilk baytları ikili (binary) düzeyde incelendiğinde:
- İlk iki bayt: `\xFF\xFE` (UTF-16 Little Endian Byte Order Mark)
- Takip eden baytlar: `2d 00 2d 00 20 00 4d 00 79 00 ...` (`-- MySQL ...`)
- **Teknik Gerekçe:** Windows PowerShell 5.1 ortamında `mysqldump ... > dosya.sql` komutu çalıştırıldığında, PowerShell yönlendirme operatörü (`>`) çıktıyı varsayılan olarak UTF-16 Little Endian formatında kaydetmektedir.
- **Etki ve Çözüm:** Standart MySQL CLI istemcisi varsayılan UTF-8 modunda okuma yaptığında aradaki `\0` null baytlarını algılayarak hata verebilir. Bu nedenle geri yükleme işleminde dosya güvenli bir şekilde UTF-8'e dönüştürülerek içe aktarılmıştır.

### 2.2. Dosya Bütünlüğü (EOF) ve 14 Tablo Envanteri
Yedek dosyasının son satırları denetlenmiş ve dosya bütünlüğünün eksiksiz olduğu görülmüştür:
```sql
-- Dump completed on 2026-11-29  8:35:47
```
Dosya içerisinde aşağıdaki 14 tablonun tamamına ait `CREATE TABLE` ve `INSERT INTO` verileri doğrulanmıştır:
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

**Sonuç:** Yedek dosyası kriptografik olarak doğrulanmış olup, geri yükleme tatbikatına geçiş için güvenlidir.
