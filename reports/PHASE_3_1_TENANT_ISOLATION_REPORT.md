# ODİS — Aşama 3.1: Çok Kiracılı (Multi-Tenant) Okul İzolasyonu Denetim Raporu

**Rapor Tarihi:** 28 Kasım 2026  
**Aktif Dal:** `feature/phase3-security-e2e-audit`  
**Test Edilen Kurumlar:**
1. **Okul A:** Kaşif Kalkavan Anadolu Lisesi (`school_kasif`)
2. **Okul B:** Atatürk Fen Lisesi (`school_ataturk`)  
**Test Dosyası:** `tests/phase31-security-and-isolation.test.mjs` (Bölüm 2)  
**Sonuç:** 10/10 Senaryo Başarılı (%100 Tam İzolasyon)

---

## 1. MİMARİ İZOLASYON PRENSİPLERİ

ODİS çok kiracılı mimarisinde, her okul verisi aynı fiziksel veritabanında saklanmakla birlikte, uygulama katmanında **veri izolasyonu mutlak kuralı** uygulanır.

1. **Oturum Güveni İlkesi:** İstemciden (tarayıcıdan) gönderilen `schoolId`, `school_id` veya benzeri parametreler asla güvenilir kabul edilmez. Okul kimliği yalnızca sunucu tarafında doğrulanmış `$_SESSION['user']['schoolId']` üzerinden alınır.
2. **Zorunlu WHERE Koşulu:** Veritabanındaki tüm `SELECT`, `UPDATE` ve `DELETE` sorguları zorunlu olarak `WHERE ... AND school_id = :school_id` filtresi içerir.
3. **Bilgi Sızıntısını Önleme (404 Bilinçli Yanıtı):** Farklı bir okula ait bir kaydın kimliği (`id`) talep edildiğinde, sistem "Yetkiniz Yok (403)" yerine "Kayıt Bulunamadı (404)" dönerek ilgili kaydın varlığını saldırgandan gizler.

---

## 2. GERÇEKLEŞTİRİLEN ÇAPRAZ OKUL SALDIRI VE İZOLASYON TESTLERİ

| Test No | Test Edilen İzolasyon Senaryosu | Saldırı / İstek Yöntemi | Beklenen Güvenlik Sonucu | Canlı Test Çıktısı | Durum |
|:---:|:---|:---|:---|:---:|:---:|
| **T-01** | Öğrenci Listesi Okul Filtresi | `odisadmin` (`school_kasif`) öğrencileri listeler | Yalnızca Kaşif öğrencileri döner; AFL öğrencileri listede yer almaz | AFL öğrencileri listede: **YOK** | **GEÇTİ** |
| **T-02** | URL Sorgu Parametresi Manipülasyonu | `GET /students/index.php?schoolId=school_ataturk` | İstemci parametresi yok sayılır; yalnızca Kaşif öğrencileri döner | AFL öğrencileri listede: **YOK** | **GEÇTİ** |
| **T-03** | Çapraz Okul Öğrenci Detay Görüntüleme | `GET /students/show.php?id=stu_afl_01` (AFL öğrencisi) | Farklı okul öğrencisi için 404 Not Found dönmeli | Dönen HTTP Kodu: **404 Not Found** | **GEÇTİ** |
| **T-04** | Çapraz Okul Öğrenci Bilgisi Güncelleme | `POST /students/update.php` (`id: stu_afl_01`) | Başka okulun öğrencisi güncellenemez; 404 dönmeli | Dönen HTTP Kodu: **404 Not Found** | **GEÇTİ** |
| **T-05** | Öğrenci Okul Değiştirme Teşebbüsü (IDOR) | Kendi öğrencisini güncellerken `schoolId: school_ataturk` gönderme | İstek başarılı olsa dahi veritabanındaki `school_id` değişmemeli | DB'deki Değer: **school_kasif** | **GEÇTİ** |
| **T-06** | Çapraz Okul Düzen Kaydı İptal Onayı | `POST /records/review-cancel.php` (`id: rec_afl_01`) | Başka okulun düzen kaydına müdahale edilemez; 404 dönmeli | Dönen HTTP Kodu: **404 Not Found** | **GEÇTİ** |
| **T-07** | Çapraz Okul Gözlem Kaydı Güncelleme | `POST /observations/update.php` (`id: obs_afl_01`) | Başka okulun gözlem kaydı güncellenemez; 404 dönmeli | Dönen HTTP Kodu: **404 Not Found** | **GEÇTİ** |
| **T-08** | Çapraz Okul İdari İşlem Güncelleme | `POST /admin-actions/update.php` (`id: act_afl_01`) | Başka okulun idari işlemi güncellenemez; 404 dönmeli | Dönen HTTP Kodu: **404 Not Found** | **GEÇTİ** |
| **T-09** | Çapraz Okul Rehberlik Vakası Güncelleme | `POST /support-cases/update.php` (`id: sc_afl_01`) | Başka okulun destek vakası güncellenemez; 404 dönmeli | Dönen HTTP Kodu: **404 Not Found** | **GEÇTİ** |
| **T-10** | İkincil Okul İdarecisi Çift Yönlü İzolasyonu | `afl_admin` (`school_ataturk`) oturum açar | Yalnızca AFL öğrencilerini görür; Kaşif verilerine erişemez (404) | Kaşif Verisi: **0 Erişim** | **GEÇTİ** |

---

## 3. KOD SEVİYESİNDE İNCELENEN KANITLAR

### 3.1. `backend/api/students/update.php` İncelemesi
```php
// Güncelleme sorgusunda school_id SET edilmez ve WHERE ile sınırlandırılır:
$update = $pdo->prepare(
    'UPDATE students
     SET student_no = :student_no, first_name = :first_name, last_name = :last_name,
         class_name = :class_name, gender = :gender, birth_date = :birth_date,
         avatar_color = :avatar_color, updated_at = CURRENT_TIMESTAMP
     WHERE id = :id AND school_id = :school_id'
);
$update->execute([
    // ...
    'id'        => $id,
    'school_id' => $user['schoolId'], // Zorunlu sunucu oturumu
]);
```
Bu sayede, kötü niyetli bir kullanıcı JSON gövdesinde `schoolId: "school_ataturk"` gönderse dahi, sorguda `school_id` güncellenmediği gibi, başka bir okulun öğrencisinin ID'si verilmişse `WHERE` şartı uyuşmadığı için `rowCount() === 0` olmakta ve işlem 404 ile reddedilmektedir.

### 3.2. Çift Yönlü İzolasyon Kanıtı
İkincil okul idarecisi `afl_admin` sisteme giriş yaptığında:
- `students/index.php` API çağrısı yalnızca `school_id = 'school_ataturk'` olan öğrencileri listelemiştir (`stu_afl_01`, `stu_afl_02`).
- Kaşif Kalkavan Anadolu Lisesi öğrencisine ait `stu_01` ID'si ile yapılan detay sorgusu anında `404 Not Found` yanıtı üretmiştir.

---

## 4. İZOLASYON DEĞERLENDİRME SONUCU

ODİS çok kiracılı okul mimarisi, IDOR (Insecure Direct Object Reference) ve çapraz okul parametre manipülasyonlarına karşı tam korumalıdır. Sistem farklı okulların verilerini kesin ve tavizsiz bir biçimde izole etmektedir.
