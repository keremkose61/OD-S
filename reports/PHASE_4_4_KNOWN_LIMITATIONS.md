# ODİS — AŞAMA 4.4 BİLİNEN SINIRLAMALAR VE TEKNİK KISITLAR (KNOWN LIMITATIONS)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.4  
**Tarih:** 29 Kasım 2026  
**Standart:** Mutlak Şeffaflık ve Dürüst Teknik Beyan  
**Canlı Üretim Durumu:** `productionReady = false`  
**Öğretmen Kabul Durumu:** `teacherAcceptanceCompleted = false`  

---

## 1. GENEL BİLDİRİM

Bu doküman; ODİS platformunun mevcut sürümünde (Aşama 4.4) teknik, yasal ve operasyonel olarak bilinen tüm kısıt ve sınırlamaları açıkça beyan etmek üzere hazırlanmıştır. Projenin üretim ortamına alınabilmesi için bu sınırlamaların bilinmesi ve gerekli kurumsal onayların tamamlanması şarttır.

---

## 2. BİLİNEN TEKNİK VE OPERASYONEL SINIRLAMALAR LİSTESİ

### 1. Gerçek Öğretmen Kabulünün Tamamlanmamış Olması
- **Durum:** `teacherAcceptanceCompleted = false`
- **Açıklama:** Sistem 23 işlevsel kabul kriterini otomatik test paketleri (`TEACHER-VAL`, `SEC-REG`, `live-e2e-apache`) üzerinde başarıyla geçmiştir (%100 Teknik UAT doğrulaması). Ancak gerçek öğretmenlerin, rehberlik uzmanlarının ve okul müdürlerinin katıldığı resmi kurul sunumu henüz icra edilmemiş, ıslak imzalı kabul tutanağı tanzim edilmemiştir.
- **Eylem İhtiyacı:** Kurul sunumu ve canlı demo sonrasında `PHASE_4_4_ACCEPTANCE_CRITERIA.md` formunun imzalanması gerekmektedir.

### 2. At-Rest Şifreleme Bulunmaması (Veritabanı Saklama Modeli)
- **Durum:** Rehberlik özel klinik seans notları (`counseling_session_notes`) veritabanında disk düzeyinde şifreli (at-rest encryption) depolanmamaktadır.
- **Açıklama:** Gizlilik güvencesi; sunucu tarafı PHP sorgu filtreleri, rol tabanlı erişim kontrolü (RBAC) ve yetkisiz rollere sıfır sızıntı mimarisi ile sağlanmaktadır. Veritabanı dosyasına doğrudan fiziksel/kök erişimi olan bir sistem yöneticisi metinleri görebilir.
- **Eylem İhtiyacı:** Canlı üretim aşamasında veritabanı dosya sistemi şifrelemesi (TDE / LUKS) veya uygulama içi AES-256 kolon bazlı şifreleme opsiyonel olarak planlanabilir.

### 3. IP Bağlama (IP Binding) Bulunmaması
- **Durum:** Oturumlar kullanıcının IP adresine bağlanmamaktadır.
- **Açıklama:** Nöbetçi öğretmenlerin okul içinde dolaşırken mobil veri (hücresel baz istasyonu) ile okul Wi-Fi ağı arasında geçiş yapması durumunda oturumun sürekli düşüp öğretmeni mağdur etmesini önlemek amacıyla bilinçli olarak IP bağlama uygulanmamıştır.
- **Güvenlik Dengesi:** Oturum güvenliği HttpOnly çerez, `SameSite=Lax`, dinamik CSRF belirteçleri ve oturum kimliği yenileme (`session_regenerate_id`) ile sağlanmaktadır.

### 4. Responsive Testlerde Fiziksel Ekran Görüntüsü Dosyası Bulunmaması
- **Durum:** Depo içinde 360, 390, 768, 1024, 1366 ve 1920 px genişliklerine ait fiziksel `.png`/`.jpg` screenshot dosyası tutulmamaktadır.
- **Açıklama:** Duyarlılık ve mobil uyum kanıtları `css/responsive.css` içerisindeki medya sorguları, CSS değişkenleri, layout hesaplamaları ve DOM testleri üzerinden kod düzeyinde sağlanmıştır.

### 5. Canlı Veritabanı ve Üretim Ortamına Geçiş Onayı İhtiyacı
- **Durum:** `productionReady = false`
- **Açıklama:** Canlı `odis` veritabanına henüz hiçbir şema genişletme migrasyonu uygulanmamıştır. Testler ve doğrulamalar izole `odis_test` ve `odis_drill` ortamlarında tamamlanmıştır.
- **Eylem İhtiyacı:** Canlı veritabanına geçiş, kullanıcıdan ve okul idaresinden alınacak açık yazılı onay sonrasında gerçekleştirilecektir.

### 6. MEB / Resmi KVKK Sertifikasyonu Bulunmaması
- **Durum:** Üçüncü taraf bağımsız bir resmi KVKK veya MEB akreditasyon sertifikası bulunmamaktadır.
- **Açıklama:** Sistem KVKK genel ilkelerine (Privacy by Design) ve Türk PDR Derneği mesleki mahremiyet standartlarına uygun olarak tasarlanmıştır; ancak bu bir resmi sertifika hükmünde değildir.

---

## 3. SONUÇ

ODİS; yukarıda açıkça sıralanan sınırlamalar haricinde teknik olarak stabil, güvenli ve öğretmen kuruluna sunulmaya hazırdır. Bu kısıtlar kurul sunumunda şeffaf şekilde paylaşılacak ve gizlenmeyecektir.
