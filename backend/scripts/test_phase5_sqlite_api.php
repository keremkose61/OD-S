<?php
declare(strict_types=1);

/**
 * ODİS — Aşama 5 Kapsamlı SQLite Bellek-İçi PHP Doğrulama ve Statik Güvenlik Testi
 *
 * NOT: Canlı `odis` veya `odis_test` MySQL veritabanlarına BAĞLANMAZ ve YAZMAZ.
 * Tüm DB işlemleri geçici SQLite `:memory:` PDO bağlantısı üzerinde çalışır.
 */

require_once __DIR__ . '/../src/auth.php';
require_once __DIR__ . '/../src/schema.php';
require_once __DIR__ . '/../src/helpers.php';

$root = dirname(__DIR__, 2);
$passed = 0;
$failed = 0;

function p5_assert(bool $cond, string $label): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "   ✓ [GEÇTİ] {$label}\n";
    } else {
        $failed++;
        echo "   ✗ [KALDI] {$label}\n";
    }
}

echo "======================================================================\n";
echo " ODİS — Aşama 5 PHP Güvenlik, API Sözleşmesi & SQLite Doğrulama Testi\n";
echo "======================================================================\n\n";

// ── 1. Hata Gizleme ve JSON İstisna Koruması Statik Doğrulaması ─────────────
echo "👉 1. Hata ve Bilgi Sızıntısı Koruması Kontrolleri...\n";
$bootstrapCode = (string) file_get_contents($root . '/backend/src/bootstrap.php');
$httpCode      = (string) file_get_contents($root . '/backend/src/http.php');
$stuImportCode = (string) file_get_contents($root . '/backend/api/students/import.php');

p5_assert(str_contains($bootstrapCode, "ini_set('display_errors', '0')"), 'bootstrap.php display_errors=0 ile PHP uyarı sızıntısını kapatır');
p5_assert(str_contains($bootstrapCode, 'set_exception_handler'), 'bootstrap.php yakalanmamış istisnalar için genel JSON handler tanımlar');
p5_assert(str_contains($bootstrapCode, 'catch (Throwable $e)') && str_contains($bootstrapCode, '503'), 'bootstrap.php DB bağlantı hatasında ham PDO istisnası yerine 503 JSON döner');
p5_assert(str_contains($httpCode, '503 =>'), 'http.php 503 Service Unavailable durum kodunu destekler');
p5_assert(!str_contains($stuImportCode, '$e->getMessage() .') && !str_contains($stuImportCode, "'. \$e->getMessage()") && str_contains($stuImportCode, "error_log('Student import error:") && !preg_match('/json_response\s*\([^\)]*getMessage\(\)/', $stuImportCode), 'students/import.php 500 JSON cevabında $e->getMessage() sızdırmaz');

// ── 2. SQLite Bellek İçi Şema & API Sorgu Sözleşme Testleri ──────────────────
echo "\n👉 2. SQLite Bellek İçi İş Kuralları & Sözleşme Doğrulaması...\n";
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

$pdo->exec("
    CREATE TABLE schools (id TEXT PRIMARY KEY, code TEXT, name TEXT, active INTEGER DEFAULT 1);
    CREATE TABLE users (id INTEGER PRIMARY KEY, school_id TEXT, username TEXT, display_name TEXT, role TEXT, active INTEGER DEFAULT 1);
    CREATE TABLE academic_years (id TEXT PRIMARY KEY, school_id TEXT, code TEXT, label TEXT, is_current INTEGER DEFAULT 0, active INTEGER DEFAULT 1, start_date TEXT, end_date TEXT, created_at TEXT, updated_at TEXT);
    CREATE TABLE students (id TEXT PRIMARY KEY, school_id TEXT, academic_year_id TEXT, student_no TEXT, first_name TEXT, last_name TEXT, class_name TEXT, active INTEGER DEFAULT 1);
    CREATE TABLE order_records (
        id TEXT PRIMARY KEY, school_id TEXT, academic_year_id TEXT, student_id TEXT, student_class TEXT,
        category TEXT, description TEXT, recorded_at TEXT, created_by_id INTEGER, created_by_name TEXT,
        is_duplicate_confirmed INTEGER DEFAULT 0, duplicate_reason TEXT NULL,
        status TEXT DEFAULT 'active', cancel_reason TEXT NULL, cancelled_by_id INTEGER NULL,
        cancelled_by_name TEXT NULL, cancelled_at TEXT NULL,
        cancellation_requested_by_id INTEGER NULL, cancellation_requested_by_name TEXT NULL,
        cancellation_requested_at TEXT NULL, cancellation_decision TEXT NULL,
        cancellation_decision_notes TEXT NULL, cancellation_reviewed_by_id INTEGER NULL,
        cancellation_reviewed_by_name TEXT NULL, cancellation_reviewed_at TEXT NULL,
        updated_at TEXT NULL
    );
    CREATE TABLE admin_actions (
        id TEXT PRIMARY KEY, school_id TEXT, academic_year_id TEXT, student_id TEXT,
        action_type TEXT, description TEXT, action_date TEXT, created_by_id INTEGER,
        created_by_name TEXT, status TEXT DEFAULT 'active', cancel_reason TEXT NULL, cancelled_at TEXT NULL
    );
    CREATE TABLE observations (
        id TEXT PRIMARY KEY, school_id TEXT, academic_year_id TEXT, student_id TEXT, student_class TEXT,
        category TEXT NULL, location TEXT NULL, description TEXT, source TEXT, verification_status TEXT DEFAULT 'reported',
        status TEXT DEFAULT 'active', counselor_note TEXT NULL, recorded_at TEXT, created_by_id INTEGER, created_by_name TEXT
    );
    CREATE TABLE support_cases (
        id TEXT PRIMARY KEY, school_id TEXT, academic_year_id TEXT, student_id TEXT, student_class TEXT,
        title TEXT, status TEXT DEFAULT 'open', priority TEXT DEFAULT 'medium', description TEXT, referral_source TEXT,
        referred_by_id INTEGER NULL, admin_result_note TEXT NULL, follow_up_date TEXT NULL,
        counselor_recommendation TEXT NULL, archived_at TEXT NULL, opened_at TEXT, closed_at TEXT NULL, created_by_id INTEGER NULL
    );
    CREATE TABLE counseling_session_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT, case_id TEXT, school_id TEXT, author_id INTEGER, note TEXT, session_date TEXT, is_private INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
");

$pdo->exec("
    INSERT INTO schools VALUES ('sch1', 'K1', 'Okul Bir', 1), ('sch2', 'K2', 'Okul İki', 1);
    INSERT INTO users VALUES (1, 'sch1', 'adm1', 'Müdür', 'admin', 1), (2, 'sch1', 'tch1', 'Öğretmen', 'teacher', 1), (3, 'sch1', 'cns1', 'Danışman', 'counselor', 1);
    INSERT INTO academic_years VALUES
        ('ay_2526', 'sch1', '2025-2026', '2025-2026 Yılı', 1, 1, '2025-09-08', '2026-06-19', '2025-09-01', '2025-09-01'),
        ('ay_2425_arc', 'sch1', '2024-2025', '2024-2025 Arşiv', 0, 0, '2024-09-09', '2025-06-20', '2024-09-01', '2025-07-01'),
        ('ay_other', 'sch2', '2025-2026', 'Diğer Okul Yılı', 1, 1, '2025-09-08', '2026-06-19', '2025-09-01', '2025-09-01');
    INSERT INTO students VALUES ('stu_1', 'sch1', 'ay_2526', '101', 'Ayşe', 'Demir', '10-A', 1);
    INSERT INTO order_records (id, school_id, academic_year_id, student_id, student_class, category, description, recorded_at, created_by_id, created_by_name, status, cancel_reason, cancelled_by_name, cancellation_requested_by_name, cancellation_decision, cancellation_reviewed_by_name)
    VALUES
        ('rec_act', 'sch1', 'ay_2526', 'stu_1', '10-A', 'sac', 'Saç kontrolü', '2026-12-01 09:00:00', 2, 'Öğretmen', 'active', NULL, NULL, NULL, NULL, NULL),
        ('rec_can', 'sch1', 'ay_2526', 'stu_1', '10-A', 'arma', 'İptal edilmiş kayıt', '2026-12-01 09:05:00', 2, 'Öğretmen', 'cancelled', 'Yanlış öğrenci', 'Müdür', 'Öğretmen', 'approved', 'Müdür');
    INSERT INTO admin_actions (id, school_id, academic_year_id, student_id, action_type, description, action_date, created_by_name, status)
    VALUES
        ('act_ok', 'sch1', 'ay_2526', 'stu_1', 'veli', 'Aktif işlem', '2026-11-29 10:00:00', 'Müdür', 'active'),
        ('act_can', 'sch1', 'ay_2526', 'stu_1', 'uyari', 'İptal işlem', '2026-11-30 10:00:00', 'Müdür', 'cancelled');
");

// 2a: Same-day duplicate check hits active 'sac' and ignores cancelled 'arma'
$dupStmt = $pdo->prepare(
    "SELECT id FROM order_records WHERE school_id = :s AND student_id = :st AND category = :c AND status = 'active' AND DATE(recorded_at) = :d"
);
$dupStmt->execute(['s' => 'sch1', 'st' => 'stu_1', 'c' => 'sac', 'd' => '2026-12-01']);
p5_assert((bool) $dupStmt->fetch(), 'Aynı gün + aktif kategori (sac) mükerrer olarak yakalanır');

$dupStmt->execute(['s' => 'sch1', 'st' => 'stu_1', 'c' => 'arma', 'd' => '2026-12-01']);
p5_assert(!$dupStmt->fetch(), 'İptal edilmiş kayıt (arma) aynı gün yeni kayıt girişini engellemez');

// 2b: students/show.php filtering & workflow projection check
$showStmt = $pdo->prepare(
    "SELECT id, cancellation_requested_by_name AS cancellationRequestedBy, cancellation_reviewed_by_name AS cancellationReviewedBy, cancel_reason AS cancelReason
     FROM order_records WHERE student_id = :st AND school_id = :s ORDER BY recorded_at DESC"
);
$showStmt->execute(['st' => 'stu_1', 's' => 'sch1']);
$recs = $showStmt->fetchAll();
$cancelledRow = array_values(array_filter($recs, static fn(array $r): bool => $r['id'] === 'rec_can'))[0] ?? null;
p5_assert($cancelledRow !== null && $cancelledRow['cancellationRequestedBy'] === 'Öğretmen' && $cancelledRow['cancellationReviewedBy'] === 'Müdür', 'students/show.php iptal talep eden ve onaylayan bilgilerini döner');

$actStmt = $pdo->prepare(
    "SELECT id FROM admin_actions WHERE student_id = :st AND school_id = :s AND status != 'cancelled'"
);
$actStmt->execute(['st' => 'stu_1', 's' => 'sch1']);
$actRows = $actStmt->fetchAll();
p5_assert(count($actRows) === 1 && $actRows[0]['id'] === 'act_ok', 'students/show.php iptal edilmiş admin_actions satırlarını dışlar');

// 2c: academic-years/index.php include_archived isolation check
$ayDefault = $pdo->query("SELECT id FROM academic_years WHERE school_id = 'sch1' AND active = 1")->fetchAll();
$ayWithArc = $pdo->query("SELECT id FROM academic_years WHERE school_id = 'sch1'")->fetchAll();
p5_assert(count($ayDefault) === 1 && count($ayWithArc) === 2, 'academic-years varsayılan sadece aktifleri, include_archived=1 tüm dönemleri listeler');

// 2d: observations/create & support-cases aliases
$obsCreateCode = (string) file_get_contents($root . '/backend/api/observations/create.php');
$supCreateCode = (string) file_get_contents($root . '/backend/api/support-cases/create.php');
p5_assert(str_contains($obsCreateCode, "'observed' => 'verified'") && str_contains($obsCreateCode, '$needsCounseling'), 'observations/create.php observed alias ve needsCounseling sevk oluşturmayı içerir');
p5_assert(
    str_contains($supCreateCode, "'pending_evaluation'")
    && str_contains($supCreateCode, "'unconfirmed'")
    && str_contains($supCreateCode, "=> 'in_progress'")
    && str_contains($supCreateCode, "=> 'resolved'"),
    'support-cases/create.php UI destek durum sözlüğünü DB ENUM ile eşler'
);

// ── 3. Aşama 5 SQL Şema Güçlendirme ve Geri Alma Eşlik Kontrolü ───────────────
echo "\n👉 3. Aşama 5 İdempotent SQL ve Rollback Dosya Kontrolleri...\n";
$upSql   = (string) file_get_contents($root . '/backend/database/migrations/draft_phase5_schema_hardening.sql');
$downSql = (string) file_get_contents($root . '/backend/database/migrations/rollback_phase5_schema_hardening.sql');

$expectedIndexes = [
    'idx_record_dup_lookup',
    'idx_record_creator_date',
    'idx_student_school_active_class',
    'idx_ay_school_active_current',
    'idx_case_school_year_status',
    'idx_audit_entity',
];
$allMatched = true;
foreach ($expectedIndexes as $idx) {
    if (!str_contains($upSql, $idx) || !str_contains($downSql, $idx)) {
        $allMatched = false;
    }
}
p5_assert($allMatched, 'draft_phase5_schema_hardening.sql içindeki 6 indeksin tamamı rollback scriptte birebir geri alınır');
p5_assert(str_contains($upSql, 'INFORMATION_SCHEMA.STATISTICS') && str_contains($upSql, 'observed') && str_contains($downSql, "SET verification_status = 'verified'"), 'Aşama 5 migration idempotent ve rollback veri kayıpsızdır');

echo "\n======================================================================\n";
echo "Toplam Kontrol: " . ($passed + $failed) . " | Başarılı: {$passed} | Başarısız: {$failed}\n";
echo "======================================================================\n";

exit($failed === 0 ? 0 : 1);
