<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['counselor', 'admin']);

$input         = request_json();
$observationId = trim((string) ($input['id'] ?? $input['observationId'] ?? ''));

if ($observationId === '') {
    json_response(['error' => 'Geçersiz gözlem kimliği.'], 422);
}

$isCounselor = can_view_counseling_notes($user);

// KVKK: Özel rehberlik notunu yalnızca counselor rolü güncelleyebilir.
if (array_key_exists('counselorNote', $input) && trim((string) $input['counselorNote']) !== '' && !$isCounselor) {
    json_response(['error' => 'Özel rehberlik notunu yalnızca rehber öğretmen güncelleyebilir.'], 403);
}

$hasExtended = odis_has_columns($pdo, 'observations', ['category', 'location', 'status']);
$hasCategory = array_key_exists('category', $input);
$hasLocation = array_key_exists('location', $input);

if (($hasCategory || $hasLocation) && !$hasExtended) {
    odis_require_columns($pdo, 'observations', ['category', 'location', 'status'], 'Gözlem Kategori ve Konum Güncelleme');
}

$selectCols = $hasExtended
    ? 'id, school_id, academic_year_id, student_id, student_class, category, location, description, source, verification_status, status, counselor_note, recorded_at, created_by_name'
    : 'id, school_id, academic_year_id, student_id, student_class, description, source, verification_status, counselor_note, recorded_at, created_by_name';

$check = $pdo->prepare("SELECT {$selectCols} FROM observations WHERE id = :id AND school_id = :school_id LIMIT 1");
$check->execute(['id' => $observationId, 'school_id' => $user['schoolId']]);
$existing = $check->fetch();

if (!$existing) {
    json_response(['error' => 'Gözlem kaydı bulunamadı veya bu okul kapsamında değil.'], 404);
}

if ($hasExtended && ($existing['status'] ?? 'active') === 'cancelled') {
    json_response(['error' => 'İptal edilmiş gözlem kaydı güncellenemez.'], 409);
}

$allowedVerification = ['reported', 'investigating', 'verified', 'dismissed'];
$verificationAliases = ['observed' => 'verified'];
$rawVerification     = trim((string) ($input['verificationStatus'] ?? $existing['verification_status']));
$verificationStatus  = $verificationAliases[$rawVerification] ?? $rawVerification;
if (!in_array($verificationStatus, $allowedVerification, true)) {
    json_response(['error' => 'Geçersiz gözlem doğrulama durumu.'], 422);
}

$description = array_key_exists('description', $input)
    ? trim((string) $input['description'])
    : (string) $existing['description'];
if ($description === '') {
    json_response(['error' => 'Gözlem açıklaması boş bırakılamaz.'], 422);
}

$source = array_key_exists('source', $input)
    ? (trim((string) $input['source']) ?: (string) $existing['source'])
    : (string) ($existing['source'] ?? 'Öğretmen Gözlemi');

$counselorNote = $isCounselor && array_key_exists('counselorNote', $input)
    ? trim((string) $input['counselorNote'])
    : $existing['counselor_note'];

$category = $hasExtended
    ? ($hasCategory ? trim((string) $input['category']) : (string) ($existing['category'] ?? ''))
    : null;
$location = $hasExtended
    ? ($hasLocation ? trim((string) $input['location']) : (string) ($existing['location'] ?? ''))
    : null;

if ($category !== null && mb_strlen($category) > 64) {
    json_response(['error' => 'Gözlem kategorisi en fazla 64 karakter olabilir.'], 422);
}
if ($location !== null && mb_strlen($location) > 120) {
    json_response(['error' => 'Gözlem konumu en fazla 120 karakter olabilir.'], 422);
}

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    if ($hasExtended) {
        $upd = $pdo->prepare(
            'UPDATE observations
             SET description = :description,
                 source = :source,
                 category = :category,
                 location = :location,
                 verification_status = :v_status,
                 counselor_note = :c_note,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND school_id = :school_id'
        );
        $upd->execute([
            'description' => $description,
            'source'      => mb_substr($source, 0, 100),
            'category'    => $category !== '' ? $category : null,
            'location'    => $location !== '' ? $location : null,
            'v_status'    => $verificationStatus,
            'c_note'      => $counselorNote !== '' ? $counselorNote : null,
            'id'          => $observationId,
            'school_id'   => $user['schoolId'],
        ]);
    } else {
        $upd = $pdo->prepare(
            'UPDATE observations
             SET description = :description,
                 source = :source,
                 verification_status = :v_status,
                 counselor_note = :c_note,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND school_id = :school_id'
        );
        $upd->execute([
            'description' => $description,
            'source'      => mb_substr($source, 0, 100),
            'v_status'    => $verificationStatus,
            'c_note'      => $counselorNote !== '' ? $counselorNote : null,
            'id'          => $observationId,
            'school_id'   => $user['schoolId'],
        ]);
    }

    // KVKK: counselorNote içeriği KESİNLİKLE audit günlüğüne yazılmaz.
    write_audit(
        $pdo,
        $user,
        'UPDATE_OBSERVATION',
        'observation',
        $observationId,
        "Gözlem kaydı güncellendi (Doğrulama Durumu: {$verificationStatus})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Observation update error: ' . $e->getMessage());
    json_response(['error' => 'Gözlem güncellenirken veritabanı hatası oluştu.'], 500);
}

$responseObs = [
    'id'                 => $observationId,
    'schoolId'           => $user['schoolId'],
    'academicYearId'     => $existing['academic_year_id'],
    'studentId'          => $existing['student_id'],
    'studentClass'       => $existing['student_class'],
    'description'        => $description,
    'source'             => $source,
    'verificationStatus' => $verificationStatus,
    'status'             => $hasExtended ? ($existing['status'] ?? 'active') : 'active',
    'dateTime'           => $existing['recorded_at'],
    'createdBy'          => $existing['created_by_name'],
];

if ($hasExtended) {
    $responseObs['category'] = $category !== '' ? $category : null;
    $responseObs['location'] = $location !== '' ? $location : null;
}

if ($isCounselor) {
    $responseObs['counselorNote'] = $counselorNote !== '' ? $counselorNote : null;
}

json_response([
    'success'     => true,
    'observation' => $responseObs,
]);
