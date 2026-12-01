# ODİS — AŞAMA 4.5 ÖĞRETMEN TEST İCRA GÜNLÜĞÜ (TEST EXECUTION LOG)

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.5  
**Tarih:** 29 Kasım 2026  
**Oturum Durumu:** `NOT EXECUTED` (Gerçek Öğretmen Oturumu Bekleniyor)  
**Hedef Kitle:** Öğretmen Kabul Heyeti, Nöbetçi Öğretmenler, Rehberlik Uzmanları ve İdare  

> **ÖNEMLİ YÖNERGE:**  
> Bu icra günlüğü, kabul toplantısı ve pilot deneme oturumu sırasında gerçek öğretmenler tarafından doldurulacaktır.  
> Yazılım ekibi öğretmen yerine değerlendirme yapmaz; "Gerçekleşen Sonuç", "Başarı Durumu", "Öğretmen Görüşü" ve "İmza" alanları kasıtlı olarak boş bırakılmıştır.  
> Otomasyon testleri başarılı olsa dahi bu günlüğün durum kodu oturum tamamlanana kadar **`NOT EXECUTED`** olarak kalacaktır.

---

## GENEL İCRA VE KATILIMCI BİLGİLERİ

- **Oturum Tarihi / Saati:** `.... / .... / 2026  -- : --`
- **Uygulama Ortamı:** Güvenli Sentetik Demo Ortamı (Localhost / Kapalı Ağ)
- **Katılımcı Öğretmen Sayısı:** `[     ]`
- **Oturum Başkanı / Moderatör:** `....................................................`
- **Genel İcra Durumu:** **`NOT EXECUTED`**

---

## 8 GERÇEK KULLANIM SENARYOSU VE İCRA ÇİZELGESİ

### SENARYO 1: Sisteme Giriş, Rol Doğrulama ve Oturum Korunumu
- **Senaryo No:** `SCN-01`
- **Test Amacı:** Öğretmenin kendi kullanıcı bilgileriyle sorunsuz giriş yapabilmesi, doğru paneli görmesi ve sayfa yenilendiğinde oturumun korunması.
- **Gerekli Rol:** Branş / Nöbetçi Öğretmen
- **Başlangıç Koşulları:** Tarayıcıda ODİS giriş ekranı açık, sentetik öğretmen hesabı hazır.
- **Uygulama Adımları:**
  1. Giriş ekranında "Öğretmen" sekmesini seçin.
  2. Test kullanıcı adı ve parolasını girerek "Giriş Yap" butonuna tıklayın.
  3. Açılan öğretmen karşılama ekranını ve kullanıcı adını kontrol edin.
  4. Tarayıcının yenile (F5 / Refresh) butonuna basarak oturumun devam ettiğini gözlemleyin.
- **Beklenen Sonuç:** Giriş 1 saniye altında gerçekleşmeli, öğretmen adı doğru görünmeli, yenilemede oturum düşmemelidir.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

### SENARYO 2: Hızlı Öğrenci Arama ve Akıllı Filtreleme
- **Senaryo No:** `SCN-02`
- **Test Amacı:** Koridor ve nöbet ortamında öğrencinin numara, ad-soyad veya şube ile 1 saniyenin altında bulunabilmesi, hatalı aramada doğru bilgilendirme yapılması.
- **Gerekli Rol:** Branş / Nöbetçi Öğretmen
- **Başlangıç Koşulları:** Öğretmen oturumu aktif.
- **Uygulama Adımları:**
  1. Arama çubuğuna bilinen sentetik öğrenci numarasını (örn. `104`) yazın.
  2. Arama çubuğunu temizleyip öğrenci adını (örn. `Ahmet`) yazın.
  3. Şube filtresinden `9-A` seçerek sınıf listelemesini test edin.
  4. Sistemde olmayan rastgele bir numara (`99999`) yazarak sonucu gözlemleyin.
- **Beklenen Sonuç:** Sonuçlar anlık (debounced <300ms) gelmeli; bulunamayan öğrencide açık bilgilendirme yapılmalı.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

### SENARYO 3: Öğrenci Kaydı ve Profil İnceleme
- **Senaryo No:** `SCN-03`
- **Test Amacı:** Öğrencinin geçmiş gözlem özetinin incelenebilmesi; ancak yetkisiz idari veya gizli rehberlik tutanaklarının öğretmene kapalı olduğunun doğrulanması.
- **Gerekli Rol:** Branş / Nöbetçi Öğretmen
- **Başlangıç Koşulları:** Arama ekranında hedeflenen öğrenci seçilmiş.
- **Uygulama Adımları:**
  1. Bulunan öğrencinin detay kartına tıklayın.
  2. Öğrencinin genel kılık-kıyafet / düzen geçmiş özetini inceleyin.
  3. Ekranda rehberlik özel görüşme içeriğinin veya idari disiplin butonlarının yer almadığını teyit edin.
- **Beklenen Sonuç:** Gözlem özeti net görünmeli; gizli psikolojik/özel notlar ve idari yönetim araçları ekranda bulunmamalıdır.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

### SENARYO 4: Yeni Düzen / Gözlem Kaydı Oluşturma
- **Senaryo No:** `SCN-04`
- **Test Amacı:** Nöbetçi öğretmenin 3 tıklamada hızlı gözlem kaydı girebilmesi, öğrenci durum rozetinin anında güncellenmesi.
- **Gerekli Rol:** Nöbetçi Öğretmen
- **Başlangıç Koşulları:** Öğrenci kartı açık.
- **Uygulama Adımları:**
  1. "Yeni Kayıt Ekle" butonuna dokunun.
  2. Kategori olarak "Kılık-Kıyafet Düzeni", alt kategori olarak "Uygun Olmayan Kıyafet" seçin.
  3. İsteğe bağlı kısa açıklama girin veya hazır şablonu seçip "Kaydet"e dokunun.
  4. Öğrencinin durum renginin değişip değişmediğini kontrol edin.
- **Beklenen Sonuç:** Kayıt başarıyla eklenmeli, yeşil başarı mesajı gösterilmeli ve sayaç/rozet anında yenilenmelidir.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

### SENARYO 5: Mükerrer Kayıt Engelleme Kontrolü (Aynı Gün + Aynı Kategori Kuralı)
- **Senaryo No:** `SCN-05`
- **Test Amacı:** Aynı öğrenciye aynı gün içinde aynı kategoride mükerrer/çift kayıt girildiğinde sistemin uyarı verip gerekçesiz istemsiz tekrarı engelleme (ve gerekçe girilirse onaylı kaydetme) mekanizmasının sahadaki işlerliğini doğrulamak.
- **Gerekli Rol:** Nöbetçi Öğretmen
- **Başlangıç Koşulları:** SCN-04 kaydı girilmiş öğrenci profili açık.
- **Uygulama Adımları:**
  1. Aynı öğrenci için aynı gün tekrar "Yeni Düzen Kaydı" ekranını açın.
  2. Aynı kategoriyi seçip tekrar "Kaydet" butonuna tıklayın.
  3. Sistemin vereceği uyarı modalını ve isteğe bağlı onay davranışını gözlemleyin.
- **Beklenen Sonuç:** Sistem işlemi durdurmalı, `HTTP 409 Conflict` / **"Bugün benzer bir kayıt var."** uyarı modalını göstermeli ve ancak kullanıcı gerekçe belirterek "Yine de Kaydet" onayını verirse kaydı tamamlamalıdır.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

### SENARYO 6: Hatalı Kayıt İptal Talebi Oluşturma
- **Senaryo No:** `SCN-06`
- **Test Amacı:** Öğretmenin yanlışlıkla girdiği bir kaydı doğrudan silemediğini, gerekçe belirterek yöneticinin onayına iptal talebi gönderebildiğini doğrulamak.
- **Gerekli Rol:** Nöbetçi / Branş Öğretmeni
- **Başlangıç Koşulları:** Öğretmenin kendi eklediği aktif bir kayıt bulunmalı.
- **Uygulama Adımları:**
  1. Kendi eklediğiniz kaydın yanındaki "İptal Talebi Gönder" butonuna tıklayın.
  2. Gerekçe kutusuna "Yanlış öğrenci seçildi, sehven girildi" yazın.
  3. "Talebi İlet" butonuna dokunun.
- **Beklenen Sonuç:** Kayıt silinmemeli, statüsü "İptal Onayı Bekliyor" olarak işaretlenmeli ve yönetici havuzuna düşmelidir.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

### SENARYO 7: Yetki ve Gizlilik Sınırlarının Denetlenmesi
- **Senaryo No:** `SCN-07`
- **Test Amacı:** Rehberlik uzmanının girdiği özel görüşme notlarına ve idari ceza/disiplin yetkilerine öğretmenlerin erişemediğini doğrulamak.
- **Gerekli Rol:** Branş Öğretmeni & Rehberlik Uzmanı
- **Başlangıç Koşulları:** Rehberlik birimi tarafından sentetik öğrenciye özel görüşme notu girilmiş olmalı.
- **Uygulama Adımları:**
  1. Öğretmen hesabıyla öğrenci profilini açın; rehberlik özel sekmesine veya doğrudan URL'ye (`/counselor`) erişmeyi deneyin.
  2. Rehberlik uzmanı hesabı ile oturum açıp aynı öğrencinin rehberlik tutanağını görüntüleyin.
- **Beklenen Sonuç:** Öğretmen yalnızca "Rehberlik Yönlendirmesi Yapıldı" bilgisini görebilmeli, özel notlara erişememeli (HTTP 403 / engelleme). Rehberlik uzmanı ise kendi özel alanına tam erişebilmelidir.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

### SENARYO 8: Oturum Güvenli Kapatma (Logout)
- **Senaryo No:** `SCN-08`
- **Test Amacı:** Öğretmenin nöbet veya ders bitiminde ortak bilgisayarda oturumu kapattığında oturum çerezinin sunucuda ve tarayıcıda tamamen geçersiz kılındığını doğrulamak.
- **Gerekli Rol:** Öğretmen
- **Başlangıç Koşulları:** Açık oturum mevcut.
- **Uygulama Adımları:**
  1. Sağ üst köşedeki kullanıcı menüsünden "Güvenli Çıkış Yap" butonuna tıklayın.
  2. Çıkış sonrası giriş ekranına yönlendirildiğinizi doğrulayın.
  3. Tarayıcının "Geri" (Back) butonuna basarak önceki sayfaya dönmeyi deneyin.
- **Beklenen Sonuç:** Oturum sonlandırılmalı, geri tuşuna basıldığında korumalı sayfa yüklenmemeli ve tekrar giriş ekranı açılmalıdır.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Alanı:**  
  `Mevcut Durum: NOT EXECUTED`  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / BLOKE`
- **Öğretmen Görüşü ve Notu:**  
  `................................................................................................................................`
- **Kanıt / Ekran Görüntüsü Referansı:** `[                                              ]`
- **Test Tarihi:** `.... / .... / 2026`
- **Testi Yapan Öğretmen / İmza:** `....................................................`

---

## ÖZET İCRA TABLOSU VE İMZA ALANI

| Senaryo Kodu | Senaryo Tanımı | Gerekli Rol | Test Durumu | Heyet Kararı |
|:---:|---|:---:|:---:|:---:|
| `SCN-01` | Sisteme Giriş ve Oturum Korunumu | Öğretmen | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |
| `SCN-02` | Hızlı Öğrenci Arama ve Filtreleme | Öğretmen | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |
| `SCN-03` | Öğrenci Kaydı ve Profil İnceleme | Öğretmen | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |
| `SCN-04` | Yeni Düzen / Gözlem Kaydı Oluşturma | Nöbetçi Öğretmen | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |
| `SCN-05` | Mükerrer Kayıt Engelleme Kontrolü | Nöbetçi Öğretmen | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |
| `SCN-06` | Hatalı Kayıt İptal Talebi Oluşturma | Öğretmen | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |
| `SCN-07` | Yetki ve Gizlilik Sınırları | Öğretmen / Rehberlik | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |
| `SCN-08` | Oturum Güvenli Kapatma (Logout) | Öğretmen | NOT EXECUTED | `[ ] PASS  [ ] FAIL` |

**Öğretmen Kabul Heyeti Başkanı / Temsilcisi:**  
Adı Soyadı: `....................................................`  
Branşı / Görevi: `....................................................`  
İmza: `....................................................`  
Tarih: `.... / .... / 2026`
