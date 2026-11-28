<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('GET');
$user = require_user($pdo);

$studentId          = trim((string) ($_GET['student_id'] ?? ''));
$academicYearId     = trim((string) ($_GET['academic_year_id'] ?? ''));
$verificationStatus = trim((string) ($_GET['verification_status'] ?? ''));
$includeCancelled   = !empty($_GET['include_cancelled']) && $_GET['include_cancelled'] !== '0' && $_GET['include_cancelled'] !== 'false';
$limit              = min(200, max(1, (int) ($_GET['limit'] ?? 50)));
$isCounselor        = can_view_counseling_notes($user);
$hasExtended        = odis_has_columns($pdo, 'observations', ['category', 'location', 'status']);

$extSelect = $hasExtended
    ? 'o.category, o.location, o.status,'
    : '';
$noteSelect = $isCounselor ? 'o.counselor_note AS counselorNote,' : '';

$sql = "SELECT o.id, o.school_id AS schoolId, o.academic_year_id AS academicYearId,
               o.student_id AS studentId, o.student_class AS studentClass,
               {$extSelect}
               o.description, o.source, o.verification_status AS verificationStatus,
               {$noteSelect}
               o.recorded_at AS dateTime, o.created_by_name AS createdBy,
               s.student_no AS studentNo, s.first_name AS firstName, s.last_name AS lastName
        FROM observations o
        LEFT JOIN students s ON s.id = o.student_id AND s.school_id = o.school_id
        WHERE o.school_id = :school_id";

$params = ['school_id' => $user['schoolId']];

if ($hasExtended && !$includeCancelled) {
    $sql .= " AND o.status != 'cancelled'";
}

if ($academicYearId !== '' && $academicYearId !== 'all') {
    $sql .= ' AND o.academic_year_id = :academic_year_id';
    $params['academic_year_id'] = $academicYearId;
}

if ($studentId !== '') {
    $sql .= ' AND o.student_id = :student_id';
    $params['student_id'] = $studentId;
}

if ($verificationStatus !== '' && $verificationStatus !== 'all') {
    $sql .= ' AND o.verification_status = :verification_status';
    $params['verification_status'] = $verificationStatus;
}

$sql .= ' ORDER BY o.recorded_at DESC LIMIT ' . $limit;

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$observations = $stmt->fetchAll();

json_response(['observations' => $observations]);
