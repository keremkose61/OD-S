<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
// Öğretmen ve İdare kural kaydı girebilir
require_role($user, ['teacher', 'admin']);

$input = request_json();

$studentId = trim((string) ($input['studentId'] ?? ''));
$category  = trim((string) ($input['category'] ?? ''));
$description = trim((string) ($input['description'] ?? ''));
$dateTime    = trim((string) ($input['dateTime'] ?? ''));
$academicYearIdInput = trim((string) ($input['academicYearId'] ?? ''));
$isDuplicateConfirmed = !empty($input['isDuplicateConfirmed']);
$duplicateReason = trim((string) ($input['duplicateReason'] ?? ''));

if ($studentId === '') {
    json_response(['error' => 'Öğrenci kimliği zorunludur.'], 422);
}

$allowedCategories = ['kilik-kiyafet', 'sac', 'sakal', 'arma', 'makyaj', 'aksesuar', 'gec-gelme', 'diger'];
if (!in_array($category, $allowedCategories, true)) {
    json_response(['error' => 'Geçersiz disiplin/düzen kategorisi.'], 422);
}

if (mb_strlen($duplicateReason) > 1000) {
    json_response(['error' => 'Tekrar onay gerekçesi en fazla 1000 karakter olabilir.'], 422);
}

// Öğrencinin bu okulda kayıtlı olduğunu doğrula
$stuStmt = $pdo->prepare(
    'SELECT id, student_no, first_name, last_name, class_name, academic_year_id
     FROM students
     WHERE id = :id AND school_id = :school_id AND active = 1
     LIMIT 1'
);
$stuStmt->execute(['id' => $studentId, 'school_id' => $user['schoolId']]);
$student = $stuStmt->fetch();

if (!$student) {
    json_response(['error' => 'Öğrenci bulunamadı veya bu okul kapsamında değil.'], 404);
}

$targetAcademicYearId = $student['academic_year_id'];
if ($academicYearIdInput !== '') {
    $ayStmt = $pdo->prepare(
        'SELECT id FROM academic_years WHERE id = :id AND school_id = :school_id LIMIT 1'
    );
    $ayStmt->execute([
        'id'        => $academicYearIdInput,
        'school_id' => $user['schoolId'],
    ]);
    $matchedYear = $ayStmt->fetch();
    if (!$matchedYear) {
        json_response(['error' => 'Geçersiz eğitim-öğretim yılı kimliği.'], 422);
    }
    $targetAcademicYearId = $matchedYear['id'];
}

if ($dateTime !== '') {
    $parsedTs = strtotime($dateTime);
    if ($parsedTs === false) {
        json_response(['error' => 'Geçersiz tarih/saat formatı.'], 422);
    }
    $recordDate = date('Y-m-d H:i:s', $parsedTs);
} else {
    $recordDate = date('Y-m-d H:i:s');
}
$todayDate  = date('Y-m-d', strtotime($recordDate));

$id = 'rec_' . bin2hex(random_bytes(16));
$hasDuplicateReasonCol = odis_column_exists($pdo, 'order_records', 'duplicate_reason');
$storedDuplicateReason = ($isDuplicateConfirmed && $duplicateReason !== '') ? $duplicateReason : null;

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    // Aynı gün aynı kategori mükerrerlik kontrolü (PDF Şartnamesi Bölüm 4)
    if (!$isDuplicateConfirmed) {
        $dupStmt = $pdo->prepare(
            "SELECT id, recorded_at AS dateTime, created_by_name AS createdBy
             FROM order_records
             WHERE school_id = :school_id
               AND student_id = :student_id
               AND category = :category
               AND status = 'active'
               AND DATE(recorded_at) = :today
             LIMIT 1"
        );
        $dupStmt->execute([
            'school_id'  => $user['schoolId'],
            'student_id' => $studentId,
            'category'   => $category,
            'today'      => $todayDate,
        ]);
        $duplicate = $dupStmt->fetch();

        if ($duplicate) {
            if ($manageTx && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            json_response([
                'isDuplicateWarning' => true,
                'existingRecord'     => $duplicate,
                'message'            => 'Bu öğrenci hakkında bugün aynı kategoride zaten bir kayıt girilmiş. Devam etmek için onaylayın.',
            ], 409);
        }
    }

    if ($hasDuplicateReasonCol) {
        $insert = $pdo->prepare(
            "INSERT INTO order_records (id, school_id, academic_year_id, student_id, student_class,
                                        category, description, recorded_at, created_by_id, created_by_name,
                                        is_duplicate_confirmed, duplicate_reason, status)
             VALUES (:id, :school_id, :ay_id, :student_id, :class,
                     :category, :description, :recorded_at, :creator_id, :creator_name,
                     :is_dup, :dup_reason, 'active')"
        );

        $insert->execute([
            'id'           => $id,
            'school_id'    => $user['schoolId'],
            'ay_id'        => $targetAcademicYearId,
            'student_id'   => $studentId,
            'class'        => $student['class_name'],
            'category'     => $category,
            'description'  => $description,
            'recorded_at'  => $recordDate,
            'creator_id'   => $user['id'],
            'creator_name' => $user['displayName'],
            'is_dup'       => $isDuplicateConfirmed ? 1 : 0,
            'dup_reason'   => $storedDuplicateReason,
        ]);
    } else {
        $insert = $pdo->prepare(
            "INSERT INTO order_records (id, school_id, academic_year_id, student_id, student_class,
                                        category, description, recorded_at, created_by_id, created_by_name,
                                        is_duplicate_confirmed, status)
             VALUES (:id, :school_id, :ay_id, :student_id, :class,
                     :category, :description, :recorded_at, :creator_id, :creator_name,
                     :is_dup, 'active')"
        );

        $insert->execute([
            'id'           => $id,
            'school_id'    => $user['schoolId'],
            'ay_id'        => $targetAcademicYearId,
            'student_id'   => $studentId,
            'class'        => $student['class_name'],
            'category'     => $category,
            'description'  => $description,
            'recorded_at'  => $recordDate,
            'creator_id'   => $user['id'],
            'creator_name' => $user['displayName'],
            'is_dup'       => $isDuplicateConfirmed ? 1 : 0,
        ]);
    }

    $auditAction = $isDuplicateConfirmed ? 'CONFIRM_DUPLICATE_RECORD' : 'CREATE_ORDER_RECORD';
    $auditMessage = "Disiplin/düzen kaydı eklendi: {$student['first_name']} {$student['last_name']} ({$category})";
    if ($isDuplicateConfirmed) {
        $auditMessage .= $duplicateReason !== '' ? " (Tekrar onay gerekçesi: {$duplicateReason})" : ' (Aynı gün tekrarı onaylandı)';
    }

    write_audit(
        $pdo,
        $user,
        $auditAction,
        'order_record',
        $id,
        $auditMessage
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Order record create error: ' . $e->getMessage());
    json_response(['error' => 'Düzen kaydı oluşturulurken veritabanı hatası oluştu.'], 500);
}

$recordPayload = [
    'id'                   => $id,
    'schoolId'             => $user['schoolId'],
    'academicYearId'       => $targetAcademicYearId,
    'studentId'            => $studentId,
    'studentClass'         => $student['class_name'],
    'category'             => $category,
    'description'          => $description,
    'dateTime'             => $recordDate,
    'createdBy'            => $user['displayName'],
    'isDuplicateConfirmed' => $isDuplicateConfirmed,
    'status'               => 'active',
];
if ($hasDuplicateReasonCol) {
    $recordPayload['duplicateReason'] = $storedDuplicateReason;
}

json_response([
    'success' => true,
    'record'  => $recordPayload,
], 201);
