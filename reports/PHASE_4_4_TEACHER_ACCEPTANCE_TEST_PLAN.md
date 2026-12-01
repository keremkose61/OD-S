# ODİS — AŞAMA 4.4 ÖĞRETMEN KABUL TEST PLANI VE 8 GERÇEK KULLANIM SENARYOSU

**Proje:** ODİS — Okul Düzen, Gözlem ve Rehberlik Sistemi  
**Aşama:** 4.4  
**Tarih:** 29 Kasım 2026  
**Hedef Kitle:** Öğretmen Kabul Heyeti, Nöbetçi Öğretmenler ve Branş Öğretmenleri  
**Uygulama Amacı:** Kurul toplantısı ve canlı sunum sırasında öğretmenler tarafından bizzat uygulanacak adım adım test senaryoları  
**Durum:** Şablon Hazırlandı (Gerçekleştirilen Öğretmen Testi Sonrası İmzalanacaktır)  

> **UYGULAMA VE DOLDURMA YÖNERGESİ:**  
> Bu dokümandaki adımlar sunum sırasında veya pilot deneme oturumunda gerçek öğretmenler tarafından bizzat icra edilecektir. "Gerçekleşen Sonuç", "Başarı / Başarısızlık" ve "Öğretmen Açıklaması / Değerlendirmesi" alanları öğretmen heyeti tarafından doldurulmak üzere boş bırakılmıştır. Otomatik test sonuçları bu alanlara önceden yazılmamıştır.

---

## SENARYO 1: Sisteme Giriş ve Oturum Davranışı

- **Senaryo No:** `SCN-01`
- **Amaç:** Öğretmenin kendi kullanıcı bilgileriyle sorunsuz giriş yapabildiğini, oturumun güvenle oluştuğunu ve sayfa yenilendiğinde oturumun korunduğunu doğrulamak.
- **Ön Koşullar:**
  - Web tarayıcısında ODİS giriş sayfası açık olmalı.
  - Öğretmen test hesabı tanımlı olmalı.
- **Uygulama Adımları:**
  1. Giriş ekranında **"Öğretmen"** rol sekmesine dokunun.
  2. Kullanıcı adı ve şifrenizi girip **"Giriş Yap"** butonuna basın.
  3. Açılan ana ekranda öğretmen adınızı ve nöbet bilginizi kontrol edin.
  4. Tarayıcının yenile (F5 / Refresh) butonuna basın.
- **Beklenen Sonuç:**
  - Giriş başarılı olmalı, kullanıcı Öğretmen Ana Ekranına yönlendirilmeli.
  - Sayfa yenilendiğinde tekrar şifre sormamalı, oturum devam etmeli.
  - Çerez `HttpOnly` ve `SameSite=Lax` ile saklanmalı.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `tests/phase41-session-and-ip-audit.test.mjs (SESS 01, SESS 02)`

---

## SENARYO 2: Hızlı Öğrenci Arama ve Filtreleme

- **Senaryo No:** `SCN-02`
- **Amaç:** Koridor ve nöbet ortamında öğrencinin numara, ad-soyad veya sınıf bilgisiyle 1 saniyenin altında bulunabildiğini ve bulunamayan öğrenci durumunda sistemin doğru mesaj verdiğini doğrulamak.
- **Ön Koşullar:** Öğretmen oturumu açık olmalı.
- **Uygulama Adımları:**
  1. Arama kutusuna bilinen bir öğrenci numarası (ör. `104`) yazın.
  2. Arama kutusunu temizleyip öğrencinin adını (ör. `Ahmet`) yazın.
  3. Sınıf filtresinden öğrencinin şubesini (ör. `9-A`) seçin.
  4. Sistemde olmayan bir numara (ör. `99999`) yazarak sonucu gözlemleyin.
- **Beklenen Sonuç:**
  - Harf/rakam yazıldığı anda 300ms içinde sonuçlar listelenmeli.
  - Öğrenci kartında isim, numara, sınıf ve durum rozeti (Yeşil/Turuncu/Kırmızı) görünmeli.
  - Olmayan öğrenci arandığında "Eşleşen öğrenci bulunamadı" uyarısı çıkmalı, sistem kilitlenmemeli.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `backend/api/students/index.php`, `tests/phase42-verification-suite.test.mjs (TEACHER-VAL 01)`

---

## SENARYO 3: Öğrenci Kaydı ve Profil İnceleme

- **Senaryo No:** `SCN-03`
- **Amaç:** Öğrencinin geçmiş düzen kayıtlarının öğretmen tarafından incelenebilmesi, ancak yetkisiz idari ve rehberlik alanlarının öğretmene kapatıldığının doğrulanması.
- **Ön Koşullar:** Arama sonucunda öğrenci kartı ekranda olmalı.
- **Uygulama Adımları:**
  1. Arama listesindeki öğrenci kartına tıklayarak profil detayını açın.
  2. Öğrencinin geçmiş düzen kayıtlarını ve varsa genel gözlemleri inceleyin.
  3. Ekranda İdareye özel ceza/disiplin kararları veya Rehberlik özel görüşme notları alanlarının bulunup bulunmadığını kontrol edin.
- **Beklenen Sonuç:**
  - Öğrencinin aktif dönemdeki kural kayıtları tarih ve öğretmen ismiyle listelenmeli.
  - Rehberlik özel seans notları (`counseling_session_notes`) kesinlikle görünmemeli (`cases: []`).
  - İdari yetki butonları ekranda yer almamalı.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `backend/api/students/show.php`, `tests/phase31-security-and-isolation.test.mjs (SEC 03)`

---

## SENARYO 4: Yeni Düzen / Disiplin Kaydı Oluşturma

- **Senaryo No:** `SCN-04`
- **Amaç:** Nöbetçi öğretmenin tek ekranda kategori seçerek 10 saniye içinde yeni bir düzen kaydı oluşturabilmesi.
- **Ön Koşullar:** Öğrenci profil sayfası açık olmalı.
- **Uygulama Adımları:**
  1. **"+ Yeni Düzen Kaydı"** butonuna basın.
  2. Kategori seçeneklerinden birini (ör. `Kılık/Kıyafet` veya `Geç Gelme`) seçin.
  3. Açıklama kutusuna kısa bir not yazın (ör. "Okul forması yoktu").
  4. **"Kaydet"** butonuna basın.
- **Beklenen Sonuç:**
  - Yeşil toast bildirimi ile "Düzen kaydı başarıyla oluşturuldu" mesajı gelmeli.
  - Kayıt anında öğrencinin listesine eklenmeli, ders saati ve öğretmenin adı doğru görünmeli.
  - Öğrencinin sayaçları ve risk rozeti güncellenmeli.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `backend/api/records/create.php`, `tests/phase42-verification-suite.test.mjs (TEACHER-VAL 02)`

---

## SENARYO 5: Tekrarlı ve Mükerrer Kayıt Kontrolü

- **Senaryo No:** `SCN-05`
- **Amaç:** Aynı öğrenciye aynı gün içinde aynı kategoride mükerrer kayıt girilmesinin engellenmesi; zorunlu durumlarda onay ve gerekçe mekanizmasının test edilmesi.
- **Ön Koşullar:** Senaryo 4'te kayıt girilmiş olan öğrenci açık olmalı.
- **Uygulama Adımları:**
  1. Aynı öğrenciye hemen tekrar **"+ Yeni Düzen Kaydı"** butonuna basın.
  2. Az önce seçtiğiniz aynı kategoriyi (ör. `Kılık/Kıyafet`) tekrar seçin.
  3. Doğrudan **"Kaydet"** butonuna basın.
  4. Açılan uyarı penceresinde önceki kaydın bilgilerini inceleyin.
  5. İptal etmek isterseniz "Vazgeç", kaydetmek isterseniz gerekçe yazarak "Onayla ve Kaydet" seçeneğini deneyin.
- **Beklenen Sonuç:**
  - Sistem kaydı doğrudan eklememeli, sarı uyarı penceresi (HTTP 409 Conflict) açmalı.
  - "Bu öğrenci hakkında bugün aynı kategoride zaten kayıt var" uyarısı gösterilmeli.
  - Gerekçe yazılmadan onaylı tekrar kaydedilememeli.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `backend/api/records/create.php`, `tests/phase41-api-contracts.test.mjs (CONTRACT 05)`

---

## SENARYO 6: Hatalı Kayıt İptal Talebi Workflow

- **Senaryo No:** `SCN-06`
- **Amaç:** Öğretmenin sehven yanlış girdiği kaydı doğrudan silemediğini, gerekçeli iptal talebi oluşturarak sürecin idare onayına bağlandığını doğrulamak.
- **Ön Koşullar:** Öğrenci profilinde öğretmenin az önce girdiği kayıt bulunmalı.
- **Uygulama Adımları:**
  1. Hatalı kaydın yanındaki **"İptal Talep Et"** butonuna tıklayın.
  2. Açılan formda gerekçe yazmadan göndermeyi deneyin.
  3. Gerekçe kutusuna "Öğrenci numarası yanlış girildi" yazıp **"Talebi Gönder"** butonuna basın.
  4. Kaydın yeni durumunu ve etiketini gözlemleyin.
- **Beklenen Sonuç:**
  - Gerekçesiz talep gönderilememeli (validasyon uyarısı).
  - Talep gönderildiğinde kayıt silinmemeli, durumu `İptal Bekliyor` (`cancellation_requested`) rozetine dönmeli.
  - Öğretmen kaydı doğrudan silememeli; idareci onaylayana kadar kayıt izi korunmalı.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `backend/api/records/request-cancel.php`, `tests/phase42-verification-suite.test.mjs (TEACHER-VAL 03)`

---

## SENARYO 7: Yetki ve Çoklu Okul (Multi-Tenant) Gizlilik Sınırları

- **Senaryo No:** `SCN-07`
- **Amaç:** Öğretmenin yetkisi dışındaki idari ayarlara, rehberlik özel klinik notlarına ve başka bir okulun öğrenci kütüğüne erişemediğini doğrulamak.
- **Ön Koşullar:** Öğretmen oturumu aktif olmalı.
- **Uygulama Adımları:**
  1. Tarayıcı adres çubuğunda idari veya rehberlik paneline doğrudan URL üzerinden gitmeyi deneyin (`#/admin` veya `#/counselor`).
  2. Başka bir okula ait öğrenci ID'si ile profil açmayı deneyin.
  3. Sistem ayarları ve eşik değiştirme menüsünün arayüzde görünmediğini kontrol edin.
- **Beklenen Sonuç:**
  - Yetkisiz ekranlara erişim engellenmeli, kullanıcı kendi paneline yönlendirilmeli (HTTP 403 Forbidden).
  - Başka okulun öğrencisi sorgulandığında bilgi sızdırmadan "Öğrenci bulunamadı" (HTTP 404 Not Found) dönmeli.
  - Öğretmen yetkisiz işlem yapamamalıdır.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `tests/phase31-security-and-isolation.test.mjs (TENANT 01-10, SEC 01-07)`

---

## SENARYO 8: Güvenli Çıkış ve Oturumun Sonlandırılması

- **Senaryo No:** `SCN-08`
- **Amaç:** Öğretmenin nöbet bitiminde sistemden güvenle çıkış yapabildiğini, oturumun sunucu tarafında tamamen imha edildiğini ve geri tuşuyla verilere ulaşılamadığını doğrulamak.
- **Ön Koşullar:** Öğretmen ana ekranında olunmalı.
- **Uygulama Adımları:**
  1. Sağ üstteki profil menüsünden **"Çıkış Yap"** butonuna basın.
  2. Çıkış sonrası giriş ekranına yönlendirildiğinizi kontrol edin.
  3. Tarayıcının "Geri" (Back) butonuna basın.
  4. Sayfayı yenileyerek korumalı sayfaya erişilip erişilemediğini test edin.
- **Beklenen Sonuç:**
  - Çıkış yapıldığında oturum çerezi ve sunucu oturumu imha edilmeli.
  - Geri tuşuna basılsa veya URL yazılsa dahi korumalı ekranlar açılmamalı, doğrudan login ekranına yönlendirmeli.
  - `localStorage` içinde sahte oturum verisi bırakılmamalı.
- **Gerçekleşen Sonuç:**  
  `[                                                                                        ]`
- **Başarı / Başarısızlık Durumu:**  
  `[ ] BAŞARILI (PASS)     [ ] BAŞARISIZ (FAIL)     [ ] KISMİ / İNCELEME GEREKLİ`
- **Öğretmen Açıklaması ve Görüşü:**  
  `................................................................................................................................`
- **Kanıt / Referans:** `backend/api/auth/logout.php`, `tests/phase31-browser-e2e.test.mjs (FLOW 18)`

---

## DEĞERLENDİRME VE İMZA ALANI

Bu test planındaki 8 senaryo ..... / ..... / 2026 tarihinde Öğretmen Kabul Heyeti huzurunda bizzat uygulanmıştır.

| Değerlendiren Öğretmen / Unvanı | Branşı / Görevi | Genel Karar (Kabul / Şartlı / Ret) | İmza |
|---|---|:---:|:---:|
| ................................................................ | ................................................ | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] |
| ................................................................ | ................................................ | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] | [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] |
