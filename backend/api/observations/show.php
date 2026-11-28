<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('GET');
$user = require_user($pdo);

$observationId = trim((string) ($_GET['id'] ?? ''));
if ($observationId === '') {
    json_response(['error' => 'Geçersiz gözlem kimliği.'], 422);
}

$isCounselor = can_view_counseling_notes($user);
$hasExtended = odis_has_columns($pdo, 'observations', ['category', 'location', 'status']);

$extraSelect = $hasExtended
    ? 'o.category, o.location, o.status, o.cancel_reason AS cancelReason, o.cancelled_at AS cancelledAt,'
    : "NULL AS category, NULL AS location, 'active' AS status, NULL AS cancelReason, NULL AS cancelledAt,";

$noteSelect = $isCounselor ? 'o.counselor_note AS counselorNote,' : '';

$stmt = $pdo->prepare(
    "SELECT o.id, o.school_id AS schoolId, o.academic_year_id AS academicYearId,
            o.student_id AS studentId, o.student_class AS studentClass,
            {$extraSelect}
            o.description, o.source, o.verification_status AS verificationStatus,
            {$noteSelect}
            o.recorded_at AS dateTime, o.created_by_name AS createdBy,
            s.student_no AS studentNo, s.first_name AS firstName, s.last_name AS lastName
     FROM observations o
     LEFT JOIN students s ON s.id = o.student_id AND s.school_id = o.school_id
     WHERE o.id = :id AND o.school_id = :school_id
     LIMIT 1"
);
$stmt->execute([
    'id'        => $observationId,
    'school_id' => $user['schoolId'],
]);
$observation = $stmt->fetch();

if (!$observation) {
    json_response(['error' => 'Gözlem kaydı bulunamadı veya bu okul kapsamında değil.'], 404);
}

// KVKK savunma derinliği: Yetkisiz roller için JSON anahtarı kesinlikle döndürülmez.
if (!$isCounselor) {
    unset($observation['counselorNote']);
}

json_response([
    'observation'    => $observation,
    'schemaExtended' => $hasExtended,
]);
