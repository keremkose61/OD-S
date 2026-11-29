# ODİS — AŞAMA 4.5 GÜVENLİ DEMO ORTAMI DEĞERLENDİRME RAPORU

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.5  
**Tarih:** 29 Kasım 2026  
**Denetçi:** Uygulama Güvenliği ve QA Koordinasyonu  
**Durum:** Şartlı / Bloke (Yazma Demosu İçin İzole `odis_demo` Ortamı Yetkisi Bekleniyor)  

---

## 1. DEMO ORTAMI GEREKSİNİMLERİ VE ÖNCELİK HİYERARŞİSİ

Öğretmen kabul heyetine yapılacak canlı gösterim ve öğretmenlerin bizzat test edeceği senaryolar (özellikle SCN-04 yeni kayıt ekleme, SCN-05 mükerrer kayıt testi ve SCN-06 iptal talebi) veritabanına doğrudan veri yazılmasını (INSERT/UPDATE) gerektirmektedir.

Proje yönergesinde belirlenen öncelik sıralaması uyarınca mevcut ortamlar değerlendirilmiştir:

```
[ Öncelik 1: İzole ve Sentetik Demo Ortamı ] ➔ [ Öncelik 2: Salt-Okunur Test Ortamı ] ➔ [ Öncelik 3: Sunumu Başlatmama / Engelleri Raporlama ]
```

---

## 2. MEVCUT VERİTABANI VE SUNUCU ORTAMLARININ DURUMU

| Ortam | Amacı | Canlı Demo Uygunluğu | Güvenlik / Bütünlük Riski | Karar |
|---|---|:---:|---|:---:|
| **Canlı `odis`** | Üretim / Gerçek Okul Veritabanı | ❌ **KESİNLİKLE YASAK** | Gerçek öğrenci verileri, KVKK ihlali, veri kirlenmesi | **SIFIR ERİŞİM** |
| **Tatbikat `odis_drill`** | Aşama 4.2 Geri Yükleme Doğrulama | ❌ **UYGUN DEĞİL** | Bağımsız denetim kanıtı olarak dokunulmazdır | **KORUNDU** |
| **Test `odis_test`** | 61/61 Otomatik Regresyon Testleri | ⚠️ **RİSKLİ / SINIRLI** | Canlı demo sırasında yeni kayıt girilirse test baselinesi değişir | **SALT-OKUNUR OLABİLİR** |
| **İzole `odis_demo`** | Tek Kullanımlık Sentetik Demo | 🟡 **HENÜZ OLUŞTURULMADI** | Aşama 4.5 kuralları gereği izinsiz DB/seed oluşturulamaz | **ONAY BEKLİYOR** |

---

## 3. DEĞERLENDİRME VE BLOKE EDİCİ GEREKÇELER

1. **Canlı Veritabanı İzolasyonu:**
   - Canlı `odis` veritabanına bağlanılmayacak, hiçbir demo hesabı veya sunumu bu veritabanında çalıştırılmayacaktır.
2. **`odis_test` Ortamının Kısıtı:**
   - `odis_test` şu anda 61 adet otomatik entegrasyon ve güvenlik testinin sıfır hata ile geçtiği referans ortamdır.
   - Öğretmenlerin canlı sunumda SCN-04 ve SCN-05 ile veri eklemesi, test tablolarının deterministik durumunu bozacaktır.
3. **Sentetik Demo Veritabanı İhtiyacı:**
   - Öğretmenlerin özgürce deneme yapabilmesi, veri ekleyip iptal edebilmesi için `odis_test`'ten bağımsız, sunum sonunda tek tuşla sıfırlanabilen sentetik bir `odis_demo` şemasına ihtiyaç vardır.
   - Ancak Aşama 4.5 Güvenlik Kuralı 10 ("Migration, rollback, seed veya import çalıştırma") ve Kural 8 ("odis_test veritabanında değişiklik yapma") gereği, yazılım ekibi kullanıcıdan açık izin almadan yeni bir veritabanı oluşturamaz veya seed yükleyemez.

---

## 4. GÜVENLİK VE GİZLİLİK TAAHHÜDÜ

- **Parola Gizliliği:** Raporlarda hiçbir demo hesabının parolası açık metin (plaintext) olarak yazılmamıştır ve yazılmayacaktır. Kullanıcı hesapları sunum esnasında güvenli kimlik kartları ile teslim edilecektir.
- **Kişisel Veri Yasağı:** Raporlarda, test loglarında veya ekran görüntülerinde kesinlikle gerçek öğrenci, veli veya öğretmen ismi/TCKN bilgisi kullanılmayacaktır. Yalnızca jenerik sentetik kimlikler (örn. `Öğrenci 104 - Sentetik Ahmet`) kullanılacaktır.

---

## 5. NİHAİ DEMO ORTAMI HAZIRLIK KARARI

> **KARAR:**  
> **Öncelik 3 Devreye Alınmıştır:** Tamamen izole ve tek kullanımlık sentetik bir `odis_demo` veritabanı kurulması kullanıcı/kurul tarafından onaylanana kadar, veri değiştiren (yazma) gerçek öğretmen test oturumu **GEÇİCİ OLARAK BEKLETİLMELİDİR (BLOCKED FOR LIVE WRITE DEMO)**.  
> Salt-okunur gösterim (SCN-01, SCN-02, SCN-03, SCN-07, SCN-08) `odis_test` üzerinde güvenle sunulabilir; ancak yazma senaryoları (SCN-04, SCN-05, SCN-06) için izole demo sandbox onayı zorunludur.
