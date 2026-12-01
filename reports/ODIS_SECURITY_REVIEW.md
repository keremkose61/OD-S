# ODİS — GÜVENLİK VE KVKK GİZLİLİK İNCELEME RAPORU

**Tarih:** 1 Aralık 2026  
**Depo:** `odis-analysis` (`feature/phase3-security-e2e-audit`)  
**Denetim Kapsamı:** Kimlik Doğrulama, Oturum Sertleştirme, CSRF, RBAC, Multi-Tenancy, KVKK Gizliliği, XSS ve Hata Sızıntısı

---

## 1. GÜVENLİK KONTROL MATRİSİ

| Alan | Uygulama Mekanizması | Durum | Aşama 5 İyileştirmesi / Notu |
|---|---|:---:|---|
| **Oturum Çerezi** | `backend/src/bootstrap.php` (`use_strict_mode=1`, `use_only_cookies=1`, `HttpOnly=true`, `SameSite=Lax`, `use_trans_sid=0`, `entropy_length=32`, 1800 sn idle timeout) | **PASS** | Yerel HTTP (WampServer) ve HTTPS uyumlu `SameSite=Lax`; üretim HTTPS üzerinde `force_secure=true` yapılmalıdır. |
| **Brute-Force Koruması** | `backend/api/auth/login.php` + `login_attempts` tablosu (SHA-256 username key + IP) | **PASS** | `password_verify()` ve yeniden hashleme korumalı. |
| **CSRF Koruması** | `backend/src/http.php` `require_csrf()` (`hash_equals`) + `X-CSRF-Token` başlığı | **PASS** | Tüm state-changing PHP POST uçlarında zorunlu. |
| **Rol Yetkilendirme (RBAC)** | PHP `require_role()` + JS `Router.enforceViewAccess()` + `admin.view.js` | **PASS** | `js/admin.view.js` `renderAdminDashboard()` içine `Router` yüklenmemiş senaryolar için ek `!Auth.canManageSystem()` kalkanı eklendi. |
| **Okul İzolasyonu (Multi-Tenancy)** | Tüm SQL sorgularında oturumdan gelen `school_id = $user['schoolId']` zorunluluğu | **PASS** | Başka okul kimliği gönderilse dahi 404/422 dönülür (`students/show.php`, `records/create.php` vb.). |
| **KVKK Rehberlik Gizliliği** | `can_view_counseling_notes()` (`counselor` rolüne münhasır) + `counseling_session_notes` + `observations.counselor_note` | **PASS** | `support-cases/index.php`, `students/show.php` ve `js/student.view.js` üzerinde özel seans notları yalnızca `counselor`'a döner; `admin` sadece `adminResultNote` / `counselorRecommendation` görür; `audit_logs`'a özel not metni asla yazılmaz. |
| **Hata / Stack Trace Gizliliği** | `backend/src/bootstrap.php`, `backend/src/http.php`, `backend/api/students/import.php` | **PASS (Aşama 5 Onarıldı)** | `display_errors=0`, yakalanmayan hatalarda global JSON `set_exception_handler`, DB hatasında 503 JSON, ve `students/import.php` içindeki `$e->getMessage()` JSON sızıntısı kapatıldı (`error_log()` arkasına alındı). |
| **XSS & Attribute Kaçışı** | `UI.escapeHtml()` + `StatusEngine.renderStatusPill()` | **PASS (Aşama 5 Sertleştirildi)** | `StatusEngine.renderStatusPill` içindeki `onclick` gerekçe dizisinde tek tırnak (`'`) `%27` olarak kodlandı; `admin.view.js` & `student.view.js` içindeki kaçışsız action/ID interpolasyonları `UI.escapeHtml()` altına alındı. |
| **SQL Injection Önleme** | `Database.php` `PDO::ATTR_EMULATE_PREPARES => false` + tüm CRUD uçlarında prepared statements | **PASS** | Dinamik `LIMIT` değerleri integer sınırlarına (`min`/`max`) kilitlenmiştir. |

---

## 2. ÜRETİM ORTAMI ÖNCESİ OPERASYONEL GÜVENLİK ÖNERİLERİ

1. **HTTPS ve Çerez `force_secure`:** Canlı sunucuda TLS (HTTPS) aktif edilip `config.local.php` içinde `session.force_secure = true` ayarlanmalıdır.
2. **DB Kullanıcı En Az Yetki (Least Privilege):** Canlı uygulama DB kullanıcısına `DROP`/`ALTER` yetkisi verilmemeli ve `audit_logs` üzerinde yalnızca `SELECT, INSERT` tanımlanmalıdır.
3. **Demo Hesapları ve Şifre Hijyeni:** Canlı ortamda test hesapları/parolaları kullanılmamalıdır.
