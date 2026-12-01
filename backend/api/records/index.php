<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('GET');
$user = require_user($pdo);

$studentId        = trim((string) ($_GET['student_id'] ?? ''));
$category         = trim((string) ($_GET['category'] ?? ''));
$academicYearId   = trim((string) ($_GET['academic_year_id'] ?? ''));
$status           = trim((string) ($_GET['status'] ?? ''));
$includeCancelled = !empty($_GET['include_cancelled']) && $_GET['include_cancelled'] !== '0' && $_GET['include_cancelled'] !== 'false';
$createdBy        = trim((string) ($_GET['created_by'] ?? ''));
$classFilter      = trim((string) ($_GET['class'] ?? ''));
$dateFrom         = trim((string) ($_GET['date_from'] ?? ''));
$dateTo           = trim((string) ($_GET['date_to'] ?? ''));
$repeatOnly       = !empty($_GET['repeat_only']) && $_GET['repeat_only'] !== '0' && $_GET['repeat_only'] !== 'false';
$query            = trim((string) ($_GET['q'] ?? ''));
$mineOnly         = !empty($_GET['mine']) && $_GET['mine'] !== '0' && $_GET['mine'] !== 'false';
$limit            = min(500, max(1, (int) ($_GET['limit'] ?? 100)));

$hasWorkflow = odis_has_columns($pdo, 'order_records', ['duplicate_reason', 'cancellation_decision', 'cancellation_requested_by_name', 'cancellation_requested_at', 'cancellation_decision_notes', 'cancellation_reviewed_by_name', 'cancellation_reviewed_at']);
$extSelect = $hasWorkflow
    ? 'r.duplicate_reason AS duplicateReason, r.cancellation_requested_by_name AS cancellationRequestedBy, r.cancellation_requested_at AS cancellationRequestedAt, r.cancellation_decision AS cancellationDecision, r.cancellation_decision_notes AS cancellationDecisionNotes, r.cancellation_reviewed_by_name AS cancellationReviewedBy, r.cancellation_reviewed_at AS cancellationReviewedAt,'
    : '';

$sql = "SELECT r.id, r.school_id AS schoolId, r.academic_year_id AS academicYearId,
               r.student_id AS studentId, r.student_class AS studentClass, r.category,
               r.description, r.recorded_at AS dateTime, r.created_by_id AS createdById,
               r.created_by_name AS createdBy, r.is_duplicate_confirmed AS isDuplicateConfirmed,
               {$extSelect}
               r.status, r.cancel_reason AS cancelReason, r.cancelled_by_name AS cancelledBy, r.cancelled_at AS cancelledAt,
               s.student_no AS studentNo, s.first_name AS firstName, s.last_name AS lastName
        FROM order_records r
        LEFT JOIN students s ON s.id = r.student_id AND s.school_id = r.school_id
        WHERE r.school_id = :school_id";

$params = ['school_id' => $user['schoolId']];

if ($status !== '') {
    $sql .= ' AND r.status = :status';
    $params['status'] = $status;
} elseif (!$includeCancelled) {
    $sql .= " AND r.status != 'cancelled'";
}

if ($academicYearId !== '' && $academicYearId !== 'all') {
    $sql .= ' AND r.academic_year_id = :academic_year_id';
    $params['academic_year_id'] = $academicYearId;
}

if ($studentId !== '') {
    $sql .= ' AND r.student_id = :student_id';
    $params['student_id'] = $studentId;
}

if ($category !== '' && $category !== 'all') {
    $sql .= ' AND r.category = :category';
    $params['category'] = $category;
}

if ($mineOnly) {
    $sql .= ' AND r.created_by_id = :mine_user_id';
    $params['mine_user_id'] = $user['id'];
} elseif ($createdBy !== '' && $createdBy !== 'all') {
    $sql .= ' AND r.created_by_name = :created_by';
    $params['created_by'] = $createdBy;
}

if ($classFilter !== '' && $classFilter !== 'all') {
    $sql .= ' AND COALESCE(s.class_name, r.student_class) = :class_filter';
    $params['class_filter'] = $classFilter;
}

if ($dateFrom !== '' && strtotime($dateFrom) !== false) {
    $sql .= ' AND r.recorded_at >= :date_from';
    $params['date_from'] = date('Y-m-d 00:00:00', strtotime($dateFrom));
}

if ($dateTo !== '' && strtotime($dateTo) !== false) {
    $sql .= ' AND r.recorded_at <= :date_to';
    $params['date_to'] = date('Y-m-d 23:59:59', strtotime($dateTo));
}

if ($repeatOnly) {
    $sql .= ' AND r.is_duplicate_confirmed = 1';
}

if ($query !== '') {
    $sql .= " AND (s.student_no LIKE :q1 OR s.first_name LIKE :q2 OR s.last_name LIKE :q3 OR CONCAT(s.first_name, ' ', s.last_name) LIKE :q4 OR r.description LIKE :q5)";
    $likeQ = '%' . $query . '%';
    $params['q1'] = $likeQ;
    $params['q2'] = $likeQ;
    $params['q3'] = $likeQ;
    $params['q4'] = $likeQ;
    $params['q5'] = $likeQ;
}

$sql .= ' ORDER BY r.recorded_at DESC LIMIT ' . $limit;

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$records = $stmt->fetchAll();

json_response(['records' => $records]);
