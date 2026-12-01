<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
// Öğretmen ve İdare gözlem kaydı bildirebilir
require_role($user, ['teacher', 'admin']);

$input = request_json();

$studentId          = trim((string) ($input['studentId'] ?? ''));
$description        = trim((string) ($input['description'] ?? ''));
$source             = trim((string) ($input['source'] ?? 'Öğretmen Gözlemi'));
$category           = trim((string) ($input['category'] ?? ''));
$location           = trim((string) ($input['location'] ?? ''));
$dateTime           = trim((string) ($input['dateTime'] ?? ''));
$verificationInput  = trim((string) ($input['verificationStatus'] ?? 'reported'));
$needsCounseling    = !empty($input['needsCounseling']);

$verificationAliases = ['observed' => 'verified'];
$verificationStatus  = $verificationAliases[$verificationInput] ?? $verificationInput;
$allowedVerification = ['reported', 'investigating', 'verified', 'dismissed'];
if (!in_array($verificationStatus, $allowedVerification, true)) {
    json_response(['error' => 'Geçersiz gözlem doğrulama durumu.'], 422);
}

if ($studentId === '' || $description === '') {
    json_response(['error' => 'Öğrenci ve gözlem açıklaması zorunludur.'], 422);
}

if ($dateTime !== '') {
    $parsedTs = strtotime($dateTime);
    if ($parsedTs === false) {
        json_response(['error' => 'Geçersiz tarih/saat formatı.'], 422);
    }
    $recordedAt = date('Y-m-d H:i:s', $parsedTs);
} else {
    $recordedAt = date('Y-m-d H:i:s');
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

$id = 'obs_' . bin2hex(random_bytes(16));
$hasExtended = odis_has_columns($pdo, 'observations', ['category', 'location']);
$referralCaseId = null;

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    if ($hasExtended) {
        $insert = $pdo->prepare(
            'INSERT INTO observations (id, school_id, academic_year_id, student_id, student_class,
                                       category, location, description, source, verification_status, recorded_at, created_by_id, created_by_name)
             VALUES (:id, :school_id, :ay_id, :student_id, :class,
                     :category, :location, :description, :source, :v_status, :recorded_at, :creator_id, :creator_name)'
        );

        $insert->execute([
            'id'           => $id,
            'school_id'    => $user['schoolId'],
            'ay_id'        => $student['academic_year_id'],
            'student_id'   => $studentId,
            'class'        => $student['class_name'],
            'category'     => $category !== '' ? mb_substr($category, 0, 64) : null,
            'location'     => $location !== '' ? mb_substr($location, 0, 120) : null,
            'description'  => $description,
            'source'       => mb_substr($source, 0, 100),
            'v_status'     => $verificationStatus,
            'recorded_at'  => $recordedAt,
            'creator_id'   => $user['id'],
            'creator_name' => $user['displayName'],
        ]);
    } else {
        $insert = $pdo->prepare(
            'INSERT INTO observations (id, school_id, academic_year_id, student_id, student_class,
                                       description, source, verification_status, recorded_at, created_by_id, created_by_name)
             VALUES (:id, :school_id, :ay_id, :student_id, :class,
                     :description, :source, :v_status, :recorded_at, :creator_id, :creator_name)'
        );

        $insert->execute([
            'id'           => $id,
            'school_id'    => $user['schoolId'],
            'ay_id'        => $student['academic_year_id'],
            'student_id'   => $studentId,
            'class'        => $student['class_name'],
            'description'  => $description,
            'source'       => mb_substr($source, 0, 100),
            'v_status'     => $verificationStatus,
            'recorded_at'  => $recordedAt,
            'creator_id'   => $user['id'],
            'creator_name' => $user['displayName'],
        ]);
    }

    if ($needsCounseling) {
        $referralCaseId = 'case_' . bin2hex(random_bytes(16));
        $caseTitle = $category !== ''
            ? "Gözlem Başvurusu: {$category}"
            : 'Öğretmen Gözlem Yönlendirmesi';
        $caseInsert = $pdo->prepare(
            "INSERT INTO support_cases (id, school_id, academic_year_id, student_id, student_class,
                                        title, status, priority, description, referral_source,
                                        referred_by_id, opened_at, created_by_id)
             VALUES (:id, :school_id, :ay_id, :student_id, :class,
                     :title, 'open', 'medium', :description, :source,
                     :referrer_id, :opened_at, :creator_id)"
        );
        $caseInsert->execute([
            'id'          => $referralCaseId,
            'school_id'   => $user['schoolId'],
            'ay_id'       => $student['academic_year_id'],
            'student_id'  => $studentId,
            'class'       => $student['class_name'],
            'title'       => mb_substr($caseTitle, 0, 255),
            'description' => $description,
            'source'      => mb_substr("Gözlem Bildirimi ({$user['displayName']})", 0, 190),
            'referrer_id' => $user['id'],
            'opened_at'   => $recordedAt,
            'creator_id'  => $user['id'],
        ]);
    }

    write_audit(
        $pdo,
        $user,
        'CREATE_OBSERVATION',
        'observation',
        $id,
        "Davranış gözlemi bildirildi: {$student['first_name']} {$student['last_name']}" . ($needsCounseling ? ' (Rehberlik başvurusu oluşturuldu)' : '')
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Observation create error: ' . $e->getMessage());
    json_response(['error' => 'Gözlem kaydedilirken veritabanı hatası oluştu.'], 500);
}

$obsResponse = [
    'id'                 => $id,
    'schoolId'           => $user['schoolId'],
    'academicYearId'     => $student['academic_year_id'],
    'studentId'          => $studentId,
    'studentClass'       => $student['class_name'],
    'description'        => $description,
    'source'             => $source,
    'verificationStatus' => $verificationStatus,
    'dateTime'           => $recordedAt,
    'createdBy'          => $user['displayName'],
];
if ($hasExtended) {
    $obsResponse['category'] = $category !== '' ? mb_substr($category, 0, 64) : null;
    $obsResponse['location'] = $location !== '' ? mb_substr($location, 0, 120) : null;
}
if ($referralCaseId !== null) {
    $obsResponse['referralCaseId'] = $referralCaseId;
}

json_response([
    'success'     => true,
    'observation' => $obsResponse,
], 201);
