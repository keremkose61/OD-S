# ODİS — AŞAMA 2.1: GÜVENLİK VE KVKK UYUMLULUK RAPORU

**Tarih:** 28 Kasım 2026  
**Dal:** `feature/phase2-api-completion`  
**İncelenen Katmanlar:** 19 yeni PHP endpoint, 8 güncellenen mevcut PHP endpoint, `backend/src/schema.php`, `backend/src/helpers.php`, `js/api-client.js`, güncellenen JS modülleri

---

## 1. HER ENDPOINT İÇİN DOĞRULANAN GÜVENLİK KONTROLLERİ

1. **HTTP Metodu ve Oturum Doğrulaması:**
   - Tüm uç noktalar başlangıçta `require_method('GET'|'POST')` (`settings/thresholds.php` yalnızca `GET`/`POST`, diğerleri 405) ve `require_user($pdo)` çağırır (`users.active = 1 AND schools.active = 1` canlı DB doğrulaması, hata `HTTP 401`).
2. **CSRF Koruması (`require_csrf()`):**
   - Tüm 17 mutating (`POST`) uç nokta (ve `settings/thresholds.php` `POST` kolu) `X-CSRF-Token` başlığını `hash_equals()` ile doğrular; eksik veya eşleşmeyen belirteçlerde `HTTP 419` döndürülür.
3. **Rol Tabanlı Yetkilendirme (RBAC — `require_role()`):**
   - `staff/*`, `academic-years/create|set-active|archive.php`, `settings/thresholds` (`POST`), `settings/thresholds-reset.php`, `records/update.php`, `records/review-cancel.php`, `admin-actions/update|cancel.php`: Yalnızca **`admin`**.
   - `records/request-cancel.php`: **`teacher`, `admin`** (öğretmen kendi okulunda hatalı kayıt bildirimi yapabilir, fakat onaylama yetkisi yalnızca `admin`'dedir).
   - `observations/update.php`: **`counselor`, `admin`** (`teacher` `403` alır).
   - `observations/cancel.php`: **`admin`, `counselor`**.
   - `observations/show.php` ve `settings/thresholds.php` (`GET`): Okul içi doğrulanmış kullanıcılar (hassas alanlar rol filtrelidir).
4. **Çoklu Okul İzolasyonu (`$user['schoolId']`):**
   - Hiçbir yeni veya güncellenmiş endpoint istemciden `schoolId` veya `school_id` parametresi kabul etmez.
   - Tüm `SELECT`, `UPDATE` ve `DELETE` sorguları `WHERE id = :id AND school_id = :school_id` koşuluyla sınırlandırılmıştır.
   - Çapraz okul kimliği denemelerinde varlık bilgisi sızdırmamak için tüm uç noktalar `HTTP 404` ("bulunamadı veya bu okul kapsamında değil") döndürür.
   - `staff/create.php` içinde opsiyonel `userId` bağlaması yapılırsa hedef kullanıcının da aynı `school_id`'ye ait olduğu doğrulanır (`422`).
5. **SQL Injection Koruması ve Atomik Transactionlar:**
   - Tüm parametreler PDO prepared statements ile bağlanır; dinamik `LIMIT` yalnızca `(int) min(..., max(1, ...))` tam sayı aralığından üretilir.
   - Tüm çok adımlı yazma ve audit işlemleri `$pdo->beginTransaction()` / `commit()` / `rollBack()` bloğu içinde çalışır.
6. **Eksik Şema Güvenliği (`501 SCHEMA_MIGRATION_REQUIRED`):**
   - Genişletilmiş şema henüz uygulanmamışsa ham veritabanı kolon/tablo adlarını ifşa edebilecek PDO istisnaları yerine `backend/src/schema.php` üzerinden kontrollü `HTTP 501` döner; istemci katmanı sahte başarı göstermez ve yerel depolara düşmez.

---

## 2. REHBERLİK GİZLİLİĞİ (KVKK) GÜVENCESİ

- **`observations/show.php` ve `observations/index.php`:** `$isCounselor = can_view_counseling_notes($user)` kontrolü yapılmaksızın `counselorNote` anahtarı sorguya ve JSON yanıtına eklenmez (`admin` ve `teacher` JSON çıktılarında `counselorNote` alanı hiç bulunmaz).
- **`observations/update.php`:** `admin` rolü `counselorNote` göndermeye çalışırsa sunucu **`HTTP 403`** döndürür ve JS katmanı da non-counselor kullanıcılar için `counselorNote` alanını payloaddan siler.
- **`students/show.php` ve `support-cases/update.php`:** `support_cases` `teacher` rolüne kapalıdır; `counseling_session_notes` / `privateNote` yalnızca `counselor` tarafından okunup yazılabilir (`admin` `privateNote` gönderirse sunucu `403` ile reddeder).
- **Denetim İzi (`audit_logs`):** `UPDATE_OBSERVATION` ve `UPDATE_SUPPORT_STATUS` audit özetleri yalnızca durum ve idari işlem bilgisini içerir; **özel rehberlik notu metni hiçbir koşulda audit kayıtlarına yazılmaz**.

---

## 3. İSTEMCİ TARAFINDAN AUDIT ENJEKSİYONU ENGELİ

- `Audit.log()` istemci tarafında `501 NOT_IMPLEMENTED` fırlatmaya devam eder; denetim kayıtları yalnızca yetkili PHP uç noktalarında sunucu oturumu, gerçek IP ve sunucu zaman damgasıyla (`write_audit()`) üretilir.
