<?php
declare(strict_types=1);

/**
 * ODİS — İzole Demo Veritabanı (odis_demo) Sentetik Veri Yükleme ve Sıfırlama Aracı
 *
 * Yalnızca CLI üzerinden ve `ODIS_ENV=demo` (veya `--demo` + config.demo.php -> odis_demo)
 * doğrulamasıyla çalışır. Canlı `odis`, `odis_test` veya `odis_drill` şemalarına ASLA bağlanmaz.
 *
 * Kullanım:
 *   $env:ODIS_ENV='demo'; $env:ODIS_DEMO_DEFAULT_PASS='...'
 *   php backend/database/seed_demo_data.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Bu betik yalnızca CLI üzerinden çalıştırılabilir.\n");
}

putenv('ODIS_ENV=demo');
$_SERVER['ODIS_ENV'] = 'demo';

$configFile = __DIR__ . '/../config/config.demo.php';
if (!is_file($configFile)) {
    fwrite(STDERR, "HATA: config.demo.php bulunamadı. Önce config.demo.example.php dosyasından oluşturun.\n");
    exit(1);
}

$config = require $configFile;
if (!is_array($config) || ($config['database']['name'] ?? '') !== 'odis_demo') {
    fwrite(STDERR, "GÜVENLİK REDDİ: Hedef veritabanı mutlaka 'odis_demo' olmalıdır!\n");
    exit(1);
}

$demoPass = getenv('ODIS_DEMO_DEFAULT_PASS');
if (!is_string($demoPass) || strlen($demoPass) < 8) {
    fwrite(STDERR, "HATA: ODIS_DEMO_DEFAULT_PASS ortam değişkeni en az 8 karakter olarak ayarlanmalıdır.\n");
    exit(1);
}

require_once __DIR__ . '/../src/Database.php';

$pdo = Database::connection($config);
$activeDb = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
if ($activeDb !== 'odis_demo') {
    fwrite(STDERR, "GÜVENLİK İHLALİ: Aktif veritabanı '{$activeDb}' != 'odis_demo'. İşlem durduruldu.\n");
    exit(1);
}

$passHash = password_hash($demoPass, PASSWORD_DEFAULT);

$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
$tablesToReset = [
    'counseling_session_notes',
    'admin_actions',
    'support_cases',
    'observations',
    'order_records',
    'students',
    'classes',
    'staff',
    'academic_years',
    'audit_logs',
    'login_attempts',
    'school_thresholds',
    'users',
    'schools',
];
foreach ($tablesToReset as $tbl) {
    $exists = $pdo->query("SHOW TABLES LIKE '{$tbl}'")->fetchColumn();
    if ($exists) {
        $pdo->exec("DELETE FROM `{$tbl}`");
    }
}
$pdo->exec('SET FOREIGN_KEY_CHECKS = 1');

$pdo->beginTransaction();

try {
    // 1. Sentetik Okullar
    $schStmt = $pdo->prepare(
        'INSERT INTO schools (id, code, name, district, active) VALUES (:id, :code, :name, :district, 1)'
    );
    $schools = [
        ['id' => 'school_kasif_demo', 'code' => 'DEMO-KKAL', 'name' => 'Deneme Şehitler Anadolu Lisesi', 'district' => 'Pendik / İstanbul (Sentetik Demo)'],
        ['id' => 'school_ataturk_demo', 'code' => 'DEMO-AFL', 'name' => 'Deneme Bilim Fen Lisesi', 'district' => 'Kadıköy / İstanbul (Sentetik Demo)'],
        ['id' => 'school_cumhuriyet_demo', 'code' => 'DEMO-CTML', 'name' => 'Deneme Teknik Meslek Lisesi', 'district' => 'Üsküdar / İstanbul (Sentetik Demo)'],
    ];
    foreach ($schools as $sch) {
        $schStmt->execute($sch);
    }

    // 2. Sentetik Eğitim-Öğretim Yılları
    $ayStmt = $pdo->prepare(
        'INSERT INTO academic_years (id, school_id, code, label, start_date, end_date, is_current, active)
         VALUES (:id, :school_id, :code, :label, :start_date, :end_date, :is_current, :active)'
    );
    $ayStmt->execute([
        'id' => 'ay_demo_2025_2026', 'school_id' => 'school_kasif_demo', 'code' => '2025-2026',
        'label' => '2025–2026 Eğitim-Öğretim Yılı (Demo)', 'start_date' => '2025-09-08', 'end_date' => '2026-06-19',
        'is_current' => 1, 'active' => 1,
    ]);
    $ayStmt->execute([
        'id' => 'ay_demo_2024_2025', 'school_id' => 'school_kasif_demo', 'code' => '2024-2025',
        'label' => '2024–2025 Arşiv Dönemi (Demo)', 'start_date' => '2024-09-09', 'end_date' => '2025-06-20',
        'is_current' => 0, 'active' => 0,
    ]);
    $ayStmt->execute([
        'id' => 'ay_demo_afl_2025_2026', 'school_id' => 'school_ataturk_demo', 'code' => '2025-2026',
        'label' => '2025–2026 Eğitim-Öğretim Yılı (AFL Demo)', 'start_date' => '2025-09-08', 'end_date' => '2026-06-19',
        'is_current' => 1, 'active' => 1,
    ]);

    // 3. Sentetik Kullanıcılar
    $userStmt = $pdo->prepare(
        'INSERT INTO users (school_id, username, password_hash, display_name, role, active)
         VALUES (:school_id, :username, :password_hash, :display_name, :role, 1)'
    );
    $demoUsers = [
        ['school_id' => 'school_kasif_demo', 'username' => 'demo_mudur', 'password_hash' => $passHash, 'display_name' => 'Ali Müdür (Demo)', 'role' => 'admin'],
        ['school_id' => 'school_kasif_demo', 'username' => 'demo_ogretmen_1', 'password_hash' => $passHash, 'display_name' => 'Ayşe Öğretmen (Demo)', 'role' => 'teacher'],
        ['school_id' => 'school_kasif_demo', 'username' => 'demo_ogretmen_2', 'password_hash' => $passHash, 'display_name' => 'Mehmet Öğretmen (Demo)', 'role' => 'teacher'],
        ['school_id' => 'school_kasif_demo', 'username' => 'demo_rehberlik', 'password_hash' => $passHash, 'display_name' => 'Zeynep Uzman (Demo)', 'role' => 'counselor'],
        ['school_id' => 'school_ataturk_demo', 'username' => 'demo_afl_ogretmen', 'password_hash' => $passHash, 'display_name' => 'AFL Öğretmeni (Demo)', 'role' => 'teacher'],
    ];
    $userIds = [];
    foreach ($demoUsers as $du) {
        $userStmt->execute($du);
        $userIds[$du['username']] = (int) $pdo->lastInsertId();
    }

    // 4. Sentetik Personel (Staff)
    $stfStmt = $pdo->prepare(
        'INSERT INTO staff (id, school_id, user_id, name, branch, role, role_label, duty_day, active)
         VALUES (:id, :school_id, :user_id, :name, :branch, :role, :role_label, :duty_day, 1)'
    );
    $stfStmt->execute(['id' => 'stf_demo_1', 'school_id' => 'school_kasif_demo', 'user_id' => $userIds['demo_mudur'], 'name' => 'Ali Müdür (Demo)', 'branch' => 'Yönetim', 'role' => 'admin', 'role_label' => 'Okul Müdürü', 'duty_day' => null]);
    $stfStmt->execute(['id' => 'stf_demo_2', 'school_id' => 'school_kasif_demo', 'user_id' => $userIds['demo_ogretmen_1'], 'name' => 'Ayşe Öğretmen (Demo)', 'branch' => 'Türk Dili ve Edebiyatı', 'role' => 'teacher', 'role_label' => 'Nöbetçi Öğretmen', 'duty_day' => 'Pazartesi']);
    $stfStmt->execute(['id' => 'stf_demo_3', 'school_id' => 'school_kasif_demo', 'user_id' => $userIds['demo_ogretmen_2'], 'name' => 'Mehmet Öğretmen (Demo)', 'branch' => 'Matematik', 'role' => 'teacher', 'role_label' => 'Öğretmen', 'duty_day' => 'Salı']);
    $stfStmt->execute(['id' => 'stf_demo_4', 'school_id' => 'school_kasif_demo', 'user_id' => $userIds['demo_rehberlik'], 'name' => 'Zeynep Uzman (Demo)', 'branch' => 'PDR', 'role' => 'counselor', 'role_label' => 'Psikolojik Danışman', 'duty_day' => null]);

    // 5. Sentetik Sınıflar & Öğrenciler
    $clsStmt = $pdo->prepare(
        'INSERT INTO classes (id, school_id, academic_year_id, name, grade, branch) VALUES (:id, :school_id, :ay_id, :name, :grade, :branch)'
    );
    foreach ([['9-A', 9, 'A'], ['10-B', 10, 'B'], ['11-C', 11, 'C'], ['12-A', 12, 'A']] as [$cn, $g, $b]) {
        $clsStmt->execute(['id' => 'cls_demo_' . strtolower($cn), 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026', 'name' => $cn, 'grade' => $g, 'branch' => $b]);
    }
    $clsStmt->execute(['id' => 'cls_demo_afl_9a', 'school_id' => 'school_ataturk_demo', 'ay_id' => 'ay_demo_afl_2025_2026', 'name' => '9-A', 'grade' => 9, 'branch' => 'A']);

    $stuStmt = $pdo->prepare(
        'INSERT INTO students (id, school_id, academic_year_id, student_no, first_name, last_name, class_name, gender, avatar_color, active)
         VALUES (:id, :school_id, :ay_id, :no, :fn, :ln, :cn, :gender, :avatar, 1)'
    );
    $demoStudents = [
        ['id' => 'stu_demo_101', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026', 'no' => '101', 'fn' => 'Sentetik Caner', 'ln' => 'Bulut', 'cn' => '9-A', 'gender' => 'male', 'avatar' => '#2563eb'],
        ['id' => 'stu_demo_102', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026', 'no' => '102', 'fn' => 'Sentetik Beren', 'ln' => 'Kaya', 'cn' => '9-A', 'gender' => 'female', 'avatar' => '#059669'],
        ['id' => 'stu_demo_103', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026', 'no' => '103', 'fn' => 'Sentetik Arda', 'ln' => 'Demir', 'cn' => '10-B', 'gender' => 'male', 'avatar' => '#dc2626'],
        ['id' => 'stu_demo_104', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026', 'no' => '104', 'fn' => 'Sentetik Kerem', 'ln' => 'Yılmaz', 'cn' => '10-B', 'gender' => 'male', 'avatar' => '#7c3aed'],
        ['id' => 'stu_demo_105', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026', 'no' => '105', 'fn' => 'Sentetik Selin', 'ln' => 'Şahin', 'cn' => '11-C', 'gender' => 'female', 'avatar' => '#db2777'],
        ['id' => 'stu_demo_106', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026', 'no' => '106', 'fn' => 'Sentetik Emre', 'ln' => 'Koç', 'cn' => '12-A', 'gender' => 'male', 'avatar' => '#0891b2'],
        ['id' => 'stu_demo_afl_201', 'school_id' => 'school_ataturk_demo', 'ay_id' => 'ay_demo_afl_2025_2026', 'no' => '201', 'fn' => 'Sentetik Deniz', 'ln' => 'Acar', 'cn' => '9-A', 'gender' => 'female', 'avatar' => '#ca8a04'],
    ];
    foreach ($demoStudents as $ds) {
        $stuStmt->execute($ds);
    }

    // 6. Sentetik Düzen Kayıtları (Yeşil=101, Turuncu=102, Kırmızı=103, Temiz=104, İptal Talepli=105)
    $recStmt = $pdo->prepare(
        'INSERT INTO order_records (id, school_id, academic_year_id, student_id, student_class, category, description, recorded_at, created_by_id, created_by_name, is_duplicate_confirmed, status, cancel_reason, cancellation_requested_by_id, cancellation_requested_by_name, cancellation_requested_at, cancellation_decision)
         VALUES (:id, :school_id, :ay_id, :student_id, :class, :cat, :desc, :recorded_at, :uid, :uname, :is_dup, :status, :c_reason, :req_uid, :req_uname, :req_at, :dec)'
    );

    $nowTs = time();
    $demoRecords = [
        // 101: 1 kayıt (Yeşil)
        ['rec_demo_101_1', 'stu_demo_101', '9-A', 'arma', 'Okul arması takılmamış (Sentetik Deneme)', date('Y-m-d H:i:s', $nowTs - 3 * 86400), 'active', null, null, null, null, null],
        // 102: 3 kayıt (Turuncu)
        ['rec_demo_102_1', 'stu_demo_102', '9-A', 'kilik-kiyafet', 'Serbest kıyafet ile katılım (Sentetik Deneme)', date('Y-m-d H:i:s', $nowTs - 10 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_102_2', 'stu_demo_102', '9-A', 'kilik-kiyafet', 'Okul ceketi dışında kıyafet (Sentetik Deneme)', date('Y-m-d H:i:s', $nowTs - 6 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_102_3', 'stu_demo_102', '9-A', 'kilik-kiyafet', 'Belirlenen kıyafet düzenine uyumsuz (Sentetik Deneme)', date('Y-m-d H:i:s', $nowTs - 2 * 86400), 'active', null, null, null, null, null],
        // 103: 6 kayıt (Kırmızı)
        ['rec_demo_103_1', 'stu_demo_103', '10-B', 'gec-gelme', 'Sabah ilk derse geç kalma (Sentetik)', date('Y-m-d H:i:s', $nowTs - 20 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_103_2', 'stu_demo_103', '10-B', 'sac', 'Saç düzeni uyarısı (Sentetik)', date('Y-m-d H:i:s', $nowTs - 16 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_103_3', 'stu_demo_103', '10-B', 'gec-gelme', 'Teneffüs dönüşü geç kalma (Sentetik)', date('Y-m-d H:i:s', $nowTs - 12 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_103_4', 'stu_demo_103', '10-B', 'gec-gelme', 'İlk derse geç giriş (Sentetik)', date('Y-m-d H:i:s', $nowTs - 8 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_103_5', 'stu_demo_103', '10-B', 'arma', 'Okul arması eksik (Sentetik)', date('Y-m-d H:i:s', $nowTs - 4 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_103_6', 'stu_demo_103', '10-B', 'gec-gelme', 'Sabah yoklamasına gecikme (Sentetik)', date('Y-m-d H:i:s', $nowTs - 1 * 86400), 'active', null, null, null, null, null],
        // 105: 2 kayıt (1 bekleyen iptal talebi)
        ['rec_demo_105_1', 'stu_demo_105', '11-C', 'aksesuar', 'Büyük metal takı uyarısı (Sentetik)', date('Y-m-d H:i:s', $nowTs - 5 * 86400), 'active', null, null, null, null, null],
        ['rec_demo_105_2', 'stu_demo_105', '11-C', 'gec-gelme', 'Sehven girilmiş geç kalma kaydı (Sentetik)', date('Y-m-d H:i:s', $nowTs - 1 * 86400), 'cancellation_requested', 'Öğrenci revir izinliydi, sehven eklendi.', $userIds['demo_ogretmen_1'], 'Ayşe Öğretmen (Demo)', date('Y-m-d H:i:s', $nowTs - 3600), 'pending'],
    ];

    foreach ($demoRecords as [$rid, $sid, $cls, $cat, $desc, $dt, $st, $creason, $ruid, $runame, $rat, $dec]) {
        $recStmt->execute([
            'id' => $rid, 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026',
            'student_id' => $sid, 'class' => $cls, 'cat' => $cat, 'desc' => $desc, 'recorded_at' => $dt,
            'uid' => $userIds['demo_ogretmen_1'], 'uname' => 'Ayşe Öğretmen (Demo)', 'is_dup' => 0,
            'status' => $st, 'c_reason' => $creason, 'req_uid' => $ruid, 'req_uname' => $runame,
            'req_at' => $rat, 'dec' => $dec,
        ]);
    }

    // 7. Sentetik Gözlem ve Destek Vakası + Özel Klinik Not
    $obsStmt = $pdo->prepare(
        'INSERT INTO observations (id, school_id, academic_year_id, student_id, student_class, category, location, description, source, verification_status, recorded_at, created_by_id, created_by_name)
         VALUES (:id, :school_id, :ay_id, :student_id, :class, :cat, :loc, :desc, :src, :v_status, :dt, :uid, :uname)'
    );
    $obsStmt->execute([
        'id' => 'obs_demo_103', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026',
        'student_id' => 'stu_demo_103', 'class' => '10-B', 'cat' => 'katilim-dususu', 'loc' => '10-B Sınıfı',
        'desc' => 'Son günlerde ilk derslere yorgun ve geç geldiği gözlendi (Sentetik Gözlem).',
        'src' => 'direct_sight', 'v_status' => 'reported',
        'dt' => date('Y-m-d H:i:s', $nowTs - 2 * 86400), 'uid' => $userIds['demo_ogretmen_2'], 'uname' => 'Mehmet Öğretmen (Demo)',
    ]);

    $caseStmt = $pdo->prepare(
        'INSERT INTO support_cases (id, school_id, academic_year_id, student_id, student_class, title, status, priority, description, referral_source, referred_by_id, admin_result_note, opened_at, created_by_id)
         VALUES (:id, :school_id, :ay_id, :student_id, :class, :title, :status, :priority, :desc, :src, :ref_id, :admin_note, :opened_at, :creator_id)'
    );
    $caseStmt->execute([
        'id' => 'case_demo_103', 'school_id' => 'school_kasif_demo', 'ay_id' => 'ay_demo_2025_2026',
        'student_id' => 'stu_demo_103', 'class' => '10-B',
        'title' => 'Devamlılık ve Uyum Desteği (Sentetik Vaka)', 'status' => 'in_progress', 'priority' => 'medium',
        'desc' => 'Sabah saatleri uyum planlaması için bireysel rehberlik görüşmesi açıldı (Sentetik).',
        'src' => 'İdare Sevk', 'ref_id' => $userIds['demo_mudur'],
        'admin_note' => 'Öğrenciyle ilk değerlendirme görüşmesi yapıldı, takip devam ediyor (Ortak Özet).',
        'opened_at' => date('Y-m-d H:i:s', $nowTs - 5 * 86400), 'creator_id' => $userIds['demo_mudur'],
    ]);

    $noteStmt = $pdo->prepare(
        'INSERT INTO counseling_session_notes (case_id, school_id, author_id, note, session_date, is_private)
         VALUES (:case_id, :school_id, :author_id, :note, :session_date, 1)'
    );
    $noteStmt->execute([
        'case_id' => 'case_demo_103', 'school_id' => 'school_kasif_demo', 'author_id' => $userIds['demo_rehberlik'],
        'note' => 'Öğrenci ile okul kurallarına uyum ve motivasyon görüşmesi yapıldı. Aile ile temas planlandı. (Sentetik Psikolojik Not - KVKK Gizli).',
        'session_date' => date('Y-m-d'),
    ]);

    // 8. Varsayılan Demo Okul Eşik Kaydı
    $thrStmt = $pdo->prepare(
        'INSERT INTO school_thresholds (id, school_id, green_max_days_30, orange_min_days_30, orange_max_days_30, orange_same_cat_days, orange_same_cat_count, red_min_days_30, red_same_cat_days, red_same_cat_count, post_admin_window_days, updated_by_id)
         VALUES (:id, :school_id, 2, 3, 5, 14, 3, 6, 30, 5, 30, :uid)'
    );
    $thrStmt->execute(['id' => 'thr_demo_kasif', 'school_id' => 'school_kasif_demo', 'uid' => $userIds['demo_mudur']]);

    $pdo->commit();
    echo "✅ odis_demo sentetik veri yüklemesi başarıyla tamamlandı (6+1 öğrenci, 12 kayıt, 1 gözlem, 1 KVKK gizli vaka).\n";
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, 'HATA (seed_demo_data): ' . $e->getMessage() . "\n");
    exit(1);
}
