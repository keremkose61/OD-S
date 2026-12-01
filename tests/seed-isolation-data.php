<?php
declare(strict_types=1);

require_once __DIR__ . '/../backend/src/Database.php';
$config = require __DIR__ . '/../backend/config/config.test.php';

try {
    $pdo = Database::connection($config);
    echo "Connected to database: " . $config['database']['name'] . "\n";

    // 1. Okulları kontrol et / ekle
    $stmt = $pdo->prepare("INSERT INTO schools (id, code, name, principal) VALUES ('school_ataturk', 'AFL001', 'Atatürk Fen Lisesi', 'Ahmet Müdür') ON DUPLICATE KEY UPDATE name = VALUES(name)");
    $stmt->execute();
    echo "School school_ataturk ensured.\n";

    // 2. Kullanıcıları kontrol et / ekle (afl_admin ve afl_teacher)
    // Şifre: AflAdmin.2026!Odis ve AflTeacher.2026!Odis
    $hashAdmin = password_hash('AflAdmin.2026!Odis', PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (school_id, username, password_hash, display_name, role, active) 
                           VALUES ('school_ataturk', 'afl_admin', :hash, 'AFL Müdürü', 'admin', 1)
                           ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role), active = 1");
    $stmt->execute([':hash' => $hashAdmin]);

    $hashTeacher = password_hash('AflTeacher.2026!Odis', PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (school_id, username, password_hash, display_name, role, active) 
                           VALUES ('school_ataturk', 'afl_teacher', :hash, 'AFL Öğretmeni', 'teacher', 1)
                           ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role), active = 1");
    $stmt->execute([':hash' => $hashTeacher]);
    echo "AFL users ensured.\n";

    // 3. school_ataturk için aktif akademik yıl
    $stmt = $pdo->prepare("SELECT id FROM academic_years WHERE school_id = 'school_ataturk' AND is_current = 1 LIMIT 1");
    $stmt->execute();
    $yearId = $stmt->fetchColumn();
    if (!$yearId) {
        $yearId = 'ay_afl_2025_2026';
        $stmt = $pdo->prepare("INSERT INTO academic_years (id, school_id, code, label, start_date, end_date, is_current, active) 
                               VALUES (:id, 'school_ataturk', '2025-2026', '2025–2026 Eğitim Yılı', '2025-09-08', '2026-06-19', 1, 1)
                               ON DUPLICATE KEY UPDATE is_current = 1");
        $stmt->execute([':id' => $yearId]);
    }

    // 4. Öğrencileri kontrol et / ekle (stu_afl_01, stu_afl_02)
    $stmt = $pdo->prepare("INSERT INTO students (id, school_id, academic_year_id, student_no, first_name, last_name, class_name, active) 
                           VALUES ('stu_afl_01', 'school_ataturk', :yearId, '9001', 'Can', 'Demir', '10-A', 1)
                           ON DUPLICATE KEY UPDATE first_name = VALUES(first_name), active = 1");
    $stmt->execute([':yearId' => $yearId]);

    $stmt = $pdo->prepare("INSERT INTO students (id, school_id, academic_year_id, student_no, first_name, last_name, class_name, active) 
                           VALUES ('stu_afl_02', 'school_ataturk', :yearId, '9002', 'Elif', 'Yıldız', '10-B', 1)
                           ON DUPLICATE KEY UPDATE first_name = VALUES(first_name), active = 1");
    $stmt->execute([':yearId' => $yearId]);
    echo "AFL students ensured (stu_afl_01, stu_afl_02).\n";

    // AFL admin user id
    $stmt = $pdo->prepare("SELECT id FROM users WHERE school_id = 'school_ataturk' AND username = 'afl_admin' LIMIT 1");
    $stmt->execute();
    $aflAdminId = (int)$stmt->fetchColumn();

    // AFL Düzen kaydı: rec_afl_01
    $stmt = $pdo->prepare("INSERT INTO order_records (id, school_id, academic_year_id, student_id, student_class, category, description, recorded_at, created_by_id, status)
                           VALUES ('rec_afl_01', 'school_ataturk', :yearId, 'stu_afl_01', '10-A', 'gec-gelme', 'AFL geç gelme kaydı', NOW(), :userId, 'active')
                           ON DUPLICATE KEY UPDATE description = VALUES(description)");
    $stmt->execute([':yearId' => $yearId, ':userId' => $aflAdminId]);

    // AFL Gözlem kaydı: obs_afl_01
    $stmt = $pdo->prepare("INSERT INTO observations (id, school_id, academic_year_id, student_id, student_class, description, source, verification_status, recorded_at, created_by_id)
                           VALUES ('obs_afl_01', 'school_ataturk', :yearId, 'stu_afl_01', '10-A', 'AFL olumlu gözlem', 'Sınıf Öğretmeni', 'verified', NOW(), :userId)
                           ON DUPLICATE KEY UPDATE description = VALUES(description)");
    $stmt->execute([':yearId' => $yearId, ':userId' => $aflAdminId]);

    // AFL İdari işlem: act_afl_01
    $stmt = $pdo->prepare("INSERT INTO admin_actions (id, school_id, academic_year_id, student_id, action_type, description, action_date, created_by_id, status)
                           VALUES ('act_afl_01', 'school_ataturk', :yearId, 'stu_afl_01', 'parent_meeting', 'AFL veli görüşmesi', NOW(), :userId, 'active')
                           ON DUPLICATE KEY UPDATE description = VALUES(description)");
    $stmt->execute([':yearId' => $yearId, ':userId' => $aflAdminId]);

    // AFL Rehberlik vakası: sc_afl_01
    $stmt = $pdo->prepare("INSERT INTO support_cases (id, school_id, academic_year_id, student_id, student_class, title, status, priority, description, opened_at, created_by_id)
                           VALUES ('sc_afl_01', 'school_ataturk', :yearId, 'stu_afl_01', '10-A', 'AFL Rehberlik Vakası', 'open', 'high', 'AFL özel rehberlik dosyası', NOW(), :userId)
                           ON DUPLICATE KEY UPDATE title = VALUES(title)");
    $stmt->execute([':yearId' => $yearId, ':userId' => $aflAdminId]);

    echo "AFL test fixtures created successfully.\n";

} catch (Exception $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
    exit(1);
}
