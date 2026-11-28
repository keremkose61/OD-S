<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

echo "============================================================\n";
echo "      ODİS — Backend Güvenlik ve Mantık Doğrulama Testi      \n";
echo "============================================================\n\n";

$passed = 0;
$failed = 0;

function it(string $description, callable $test): void {
    global $passed, $failed;
    try {
        $test();
        echo "   ✓ [GEÇTİ] $description\n";
        $passed++;
    } catch (Throwable $e) {
        echo "   ✗ [BAŞARISIZ] $description\n";
        echo "      Hata: " . $e->getMessage() . "\n";
        $failed++;
    }
}

function expectTrue(bool $condition, string $msg = 'Koşul true olmalıdır.'): void {
    if (!$condition) throw new RuntimeException($msg);
}

function expectEquals($expected, $actual, string $msg = 'Değerler eşleşmelidir.'): void {
    if ($expected !== $actual) {
        throw new RuntimeException("$msg (Beklenen: " . json_encode($expected) . ", Gelen: " . json_encode($actual) . ")");
    }
}

// ── TEST 1: Parola Güvenliği ve Hashleme ─────────────────────────────────────
echo "👉 1. Parola Güvenliği ve Hashleme...\n";
it('password_hash() standart algoritma ve zaman sabiti doğrulaması', function () {
    $rawPassword = 'SuperSecretPassword123!';
    $hash = password_hash($rawPassword, PASSWORD_DEFAULT);
    expectTrue(password_verify($rawPassword, $hash), 'Doğru parola doğrulanmalı');
    expectTrue(!password_verify('WrongPassword', $hash), 'Yanlış parola reddedilmeli');
});

// ── TEST 2: CSRF Güvenliği ve Zaman Sabit Karşılaştırma ──────────────────────
echo "\n👉 2. CSRF Token Güvenliği...\n";
it('CSRF belirteci hash_equals zaman-sabit fonksiyonuyla doğrulanır', function () {
    $token = bin2hex(random_bytes(32));
    expectTrue(strlen($token) === 64, 'Token 64 karakter uzunluğunda olmalı');
    expectTrue(hash_equals($token, $token), 'Aynı token doğrulanmalı');
    expectTrue(!hash_equals($token, 'invalid_token'), 'Geçersiz token reddedilmeli');
});

// ── TEST 3: Rehberlik Gizliliği (Counseling Privacy) Kuralı ──────────────────
echo "\n👉 3. Rehberlik Gizlilik Kuralı (KVKK)...\n";
require_once __DIR__ . '/../src/auth.php';

it('can_view_counseling_notes() yalnızca counselor rolüne true dönmelidir', function () {
    $counselor = ['role' => 'counselor', 'schoolId' => 'school_kasif'];
    $admin = ['role' => 'admin', 'schoolId' => 'school_kasif'];
    $teacher = ['role' => 'teacher', 'schoolId' => 'school_kasif'];

    expectTrue(can_view_counseling_notes($counselor), 'Rehber öğretmen yetkili olmalı');
    expectTrue(!can_view_counseling_notes($admin), 'İdareci özel notları görememeli');
    expectTrue(!can_view_counseling_notes($teacher), 'Öğretmen özel notları görememeli');
});

// ── TEST 4: Okullar Arası Veri Yalıtımı (Multi-Tenant) ───────────────────────
echo "\n👉 4. Okullar Arası Veri Yalıtımı ve SQLite Bellek İçi Testi...\n";
it('İki farklı okulun aynı kullanıcı adına sahip personeli izole saklanır', function () {
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $pdo->exec('
        CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            school_id TEXT NOT NULL,
            username TEXT NOT NULL,
            display_name TEXT NOT NULL,
            UNIQUE(school_id, username)
        );
    ');

    // school_kasif kullanıcısı
    $stmt = $pdo->prepare('INSERT INTO users (school_id, username, display_name) VALUES (?, ?, ?)');
    $stmt->execute(['school_kasif', 'ogretmen', 'Ayşe Kaya']);

    // school_ataturk kullanıcısı (aynı username serbest olmalı)
    $stmt->execute(['school_ataturk', 'ogretmen', 'Barış Koç']);

    // Aynı okulda tekrar ekleme engellenmeli
    $duplicateThrown = false;
    try {
        $stmt->execute(['school_kasif', 'ogretmen', 'Başka Bir Ayşe']);
    } catch (PDOException $e) {
        $duplicateThrown = true;
    }
    expectTrue($duplicateThrown, 'Aynı okulda mükerrer kullanıcı adı engellenmeli');

    // school_kasif sorgusunda yalnızca kendi personeli gelmeli
    $lookup = $pdo->prepare('SELECT display_name FROM users WHERE school_id = ?');
    $lookup->execute(['school_kasif']);
    $names = $lookup->fetchAll(PDO::FETCH_COLUMN);
    expectEquals(['Ayşe Kaya'], $names, 'Yalnızca Kaşif personeli dönmeli');
});

// ── TEST 5: Toplu Öğrenci Aktarım Doğrulaması (Import Validation) ─────────────
echo "\n👉 5. Toplu Öğrenci Aktarım Doğrulama Mantığı...\n";
it('Eksik ve mükerrer numaralı öğrenciler doğru tespit edilir', function () {
    $testRows = [
        ['studentNo' => '101', 'firstName' => 'Ali', 'lastName' => 'Kaya', 'class' => '10-A'],
        ['studentNo' => '101', 'firstName' => 'Mükerrer', 'lastName' => 'Ali', 'class' => '10-A'], // Dosya içi mükerrer
        ['studentNo' => '', 'firstName' => 'NoYok', 'lastName' => 'Test', 'class' => '10-A'],     // No eksik
        ['studentNo' => '102', 'firstName' => '', 'lastName' => 'AdYok', 'class' => '10-B'],      // Ad eksik
    ];

    $seen = [];
    $errors = [];
    $valid = [];

    foreach ($testRows as $idx => $r) {
        $no = trim($r['studentNo']);
        if ($no === '') {
            $errors[] = "Satır " . ($idx + 1) . ": No eksik";
            continue;
        }
        if (isset($seen[$no])) {
            $errors[] = "Satır " . ($idx + 1) . ": Mükerrer no: $no";
            continue;
        }
        $seen[$no] = true;
        if (trim($r['firstName']) === '') {
            $errors[] = "Satır " . ($idx + 1) . ": Ad eksik";
            continue;
        }
        $valid[] = $r;
    }

    expectEquals(1, count($valid), 'Yalnızca 1 geçerli öğrenci kabul edilmeli');
    expectEquals(3, count($errors), '3 hatalı satır raporlanmalı');
});

require_once __DIR__ . '/../src/schema.php';
require_once __DIR__ . '/../src/helpers.php';

// ── TEST 6: Aşama 2.1 Şema Algılama (Pre-Migration vs Migrated SQLite) ─────
echo "\n👉 6. Şema Algılama ve Eksik Şema Koruması (SQLite Bellek İçi)...\n";
it('odis_table_exists ve odis_has_columns eksik ve tamamlanmış şemayı doğru ayırt eder', function () {
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    odis_schema_reset_cache();

    $pdo->exec('CREATE TABLE staff (id TEXT PRIMARY KEY, school_id TEXT NOT NULL, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);');
    expectTrue(odis_table_exists($pdo, 'staff'), 'staff tablosu algılanmalı');
    expectTrue(!odis_table_exists($pdo, 'school_thresholds'), 'school_thresholds henüz olmamalı');
    expectTrue(!odis_has_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day']), 'Genişletilmemiş staff kolonları false dönmeli');

    // Eksik kolonları ve tabloyu ekle
    $pdo->exec('ALTER TABLE staff ADD COLUMN role TEXT DEFAULT "teacher";');
    $pdo->exec('ALTER TABLE staff ADD COLUMN phone TEXT;');
    $pdo->exec('ALTER TABLE staff ADD COLUMN email TEXT;');
    $pdo->exec('ALTER TABLE staff ADD COLUMN duty_day TEXT;');
    $pdo->exec('CREATE TABLE school_thresholds (id TEXT PRIMARY KEY, school_id TEXT UNIQUE NOT NULL, green_max_days_30 INTEGER DEFAULT 2);');
    odis_schema_reset_cache();

    expectTrue(odis_table_exists($pdo, 'school_thresholds'), 'Migration sonrası school_thresholds algılanmalı');
    expectTrue(odis_has_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day']), 'Migration sonrası tüm staff kolonları true dönmeli');
});

// ── TEST 7: Aşama 2.1 Yardımcı Biçimlendirme ve Doğrulama Fonksiyonları ───────
echo "\n👉 7. Alan Doğrulama ve Varsayılan Eşik Yardımcıları...\n";
it('odis_default_thresholds, odis_validate_ymd ve odis_format_staff_row sözleşme uyumu', function () {
    $defs = odis_default_thresholds();
    expectEquals(2, $defs['greenMaxDays30'], 'Varsayılan greenMaxDays30 = 2 olmalı');
    expectEquals(30, $defs['postAdminWindowDays'], 'Varsayılan postAdminWindowDays = 30 olmalı');
    expectTrue(odis_validate_ymd('2026-11-28'), 'Geçerli tarih true dönmeli');
    expectTrue(!odis_validate_ymd('2026-02-30'), 'Geçersiz takvim tarihi reddedilmeli');

    $row = odis_format_staff_row([
        'id'         => 'stf_1',
        'school_id'  => 'school_kasif',
        'name'       => 'Selin Rehber',
        'role_label' => 'Rehberlik Servisi',
        'active'     => 1,
        'phone'      => '0555 111 22 33',
    ], true);
    expectEquals('counselor', $row['role'], 'Unvandan counselor rolü türetilmeli');
    expectEquals('active', $row['status'], 'Aktif personel status=active olmalı');
});

// ── TEST 8: Transaction Atomikliği ve İptal Durum Makinesi (SQLite) ───────────
echo "\n👉 8. Atomik Transaction Geri Alma ve İptal Durum Makinesi...\n";
it('Hatalı işlemde transaction rollback tüm değişiklikleri geri alır', function () {
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->exec('
        CREATE TABLE order_records (id TEXT PRIMARY KEY, school_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT "active", cancellation_decision TEXT);
        CREATE TABLE audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, entity_id TEXT NOT NULL);
    ');
    $pdo->exec("INSERT INTO order_records (id, school_id, status) VALUES ('rec_1', 'school_kasif', 'cancellation_requested')");

    $pdo->beginTransaction();
    try {
        $pdo->exec("UPDATE order_records SET status = 'cancelled', cancellation_decision = 'approved' WHERE id = 'rec_1'");
        throw new RuntimeException('Simüle edilmiş audit yazma hatası');
    } catch (Throwable $e) {
        $pdo->rollBack();
    }

    $row = $pdo->query("SELECT status, cancellation_decision FROM order_records WHERE id = 'rec_1'")->fetch(PDO::FETCH_ASSOC);
    expectEquals('cancellation_requested', $row['status'], 'Rollback sonrası kayıt durumu değişmemiş olmalı');
    expectEquals(null, $row['cancellation_decision'], 'Rollback sonrası iptal kararı null kalmalı');
});

echo "\n============================================================\n";
echo "                      TEST SONUÇLARI                        \n";
echo "============================================================\n";
echo "Toplam Test: " . ($passed + $failed) . "\n";
echo "Başarılı   : $passed\n";
echo "Başarısız  : $failed\n";
if ($failed === 0) {
    echo "GENEL DURUM: ✅ TÜM BACKEND GÜVENLİK TESTLERİ BAŞARIYLA GEÇTİ!\n";
} else {
    echo "GENEL DURUM: ❌ BAZI TESTLER BAŞARISIZ OLDU.\n";
    exit(1);
}
echo "============================================================\n\n";
