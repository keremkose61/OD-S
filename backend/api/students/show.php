<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('GET');
$user = require_user($pdo);

$studentId = trim((string) ($_GET['id'] ?? ''));
if ($studentId === '') {
    json_response(['error' => 'Geçersiz öğrenci kimliği.'], 400);
}

// Okul yalıtımı: Öğrenci sorgusu zorunlu olarak kullanıcının kendi okuluyla filtrelenir.
$stmt = $pdo->prepare(
    'SELECT id, school_id AS schoolId, academic_year_id AS academicYearId, student_no AS studentNo,
            first_name AS firstName, last_name AS lastName, class_name AS class,
            gender, birth_date AS birthDate, avatar_color AS avatarColor, active, created_at AS createdAt
     FROM students
     WHERE id = :id AND school_id = :school_id AND active = 1
     LIMIT 1'
);
$stmt->execute([
    'id'        => $studentId,
    'school_id' => $user['schoolId'],
]);
$student = $stmt->fetch();

if (!$student) {
    // Veri sızıntısını önlemek için başka bir okulun öğrencisi varsa dahi 404 dönülür.
    json_response(['error' => 'Öğrenci bulunamadı.'], 404);
}

// Düzen kayıtları
$recWorkflow = odis_has_columns($pdo, 'order_records', ['duplicate_reason', 'cancellation_decision', 'cancellation_requested_by_name', 'cancellation_requested_at', 'cancellation_decision_notes', 'cancellation_reviewed_by_name', 'cancellation_reviewed_at']);
$recExtSelect = $recWorkflow
    ? 'duplicate_reason AS duplicateReason, cancellation_requested_by_name AS cancellationRequestedBy, cancellation_requested_at AS cancellationRequestedAt, cancellation_decision AS cancellationDecision, cancellation_decision_notes AS cancellationDecisionNotes, cancellation_reviewed_by_name AS cancellationReviewedBy, cancellation_reviewed_at AS cancellationReviewedAt,'
    : '';

$recStmt = $pdo->prepare(
    "SELECT id, school_id AS schoolId, academic_year_id AS academicYearId, student_id AS studentId,
            student_class AS studentClass, category, description, recorded_at AS dateTime,
            created_by_id AS createdById, created_by_name AS createdBy,
            is_duplicate_confirmed AS isDuplicateConfirmed, {$recExtSelect}
            status, cancel_reason AS cancelReason, cancelled_by_name AS cancelledBy, cancelled_at AS cancelledAt
     FROM order_records
     WHERE student_id = :student_id AND school_id = :school_id
     ORDER BY recorded_at DESC"
);
$recStmt->execute(['student_id' => $studentId, 'school_id' => $user['schoolId']]);
$records = $recStmt->fetchAll();

// İdari işlemler
$actHasStatus = odis_column_exists($pdo, 'admin_actions', 'status');
$actExtSelect = $actHasStatus ? 'status, cancel_reason AS cancelReason, cancelled_at AS cancelledAt,' : '';
$actWhereStatus = $actHasStatus ? " AND status != 'cancelled'" : '';

$actStmt = $pdo->prepare(
    "SELECT id, school_id AS schoolId, academic_year_id AS academicYearId, student_id AS studentId,
            action_type AS actionType, description, {$actExtSelect} action_date AS date, created_by_name AS createdBy
     FROM admin_actions
     WHERE student_id = :student_id AND school_id = :school_id{$actWhereStatus}
     ORDER BY action_date DESC"
);
$actStmt->execute(['student_id' => $studentId, 'school_id' => $user['schoolId']]);
$actions = $actStmt->fetchAll();

// Gözlemler (Rehberlik notu yalnızca rehber öğretmene iletilir)
$isCounselor = can_view_counseling_notes($user);
$obsExtended = odis_has_columns($pdo, 'observations', ['category', 'location', 'status']);
$obsExtSelect = $obsExtended ? 'category, location, status,' : '';
$obsNoteSelect = $isCounselor ? 'counselor_note AS counselorNote,' : '';
$obsWhereStatus = $obsExtended ? " AND status != 'cancelled'" : '';

$obsStmt = $pdo->prepare(
    "SELECT id, school_id AS schoolId, academic_year_id AS academicYearId, student_id AS studentId,
            student_class AS studentClass, {$obsExtSelect} description, source, verification_status AS verificationStatus,
            {$obsNoteSelect}
            recorded_at AS dateTime, created_by_name AS createdBy
     FROM observations
     WHERE student_id = :student_id AND school_id = :school_id{$obsWhereStatus}
     ORDER BY recorded_at DESC"
);
$obsStmt->execute(['student_id' => $studentId, 'school_id' => $user['schoolId']]);
$observations = $obsStmt->fetchAll();

// Destek vakaları (PRIVACY: Yalnızca counselor ve admin erişebilir; özel görüşme notları sadece counselor içindir)
$cases = [];
if (in_array($user['role'], ['counselor', 'admin'], true)) {
    $caseExtended = odis_has_columns($pdo, 'support_cases', ['admin_result_note', 'follow_up_date', 'archived_at', 'counselor_recommendation']);
    $caseExtSelect = $caseExtended
        ? 'admin_result_note AS adminResultNote, follow_up_date AS followUpDate, counselor_recommendation AS counselorRecommendation, archived_at AS archivedAt,'
        : '';
    $caseStmt = $pdo->prepare(
        "SELECT id, school_id AS schoolId, academic_year_id AS academicYearId, student_id AS studentId,
                student_class AS studentClass, title, status, priority, description,
                referral_source AS referralSource, {$caseExtSelect} opened_at AS openedAt, closed_at AS closedAt
         FROM support_cases
         WHERE student_id = :student_id AND school_id = :school_id
         ORDER BY opened_at DESC"
    );
    $caseStmt->execute(['student_id' => $studentId, 'school_id' => $user['schoolId']]);
    $cases = $caseStmt->fetchAll();

    if ($isCounselor && !empty($cases)) {
        $caseIds = array_column($cases, 'id');
        $placeholders = implode(',', array_fill(0, count($caseIds), '?'));
        $notesStmt = $pdo->prepare(
            "SELECT case_id, id, note, session_date, created_at
             FROM counseling_session_notes
             WHERE school_id = ? AND case_id IN ($placeholders)
             ORDER BY session_date DESC"
        );
        $notesStmt->execute(array_merge([$user['schoolId']], $caseIds));
        $notesMap = [];
        foreach ($notesStmt->fetchAll() as $n) {
            $notesMap[$n['case_id']][] = $n;
        }
        foreach ($cases as &$c) {
            $c['privateSessionNotes'] = $notesMap[$c['id']] ?? [];
        }
        unset($c);
    }
}

json_response([
    'student'      => $student,
    'records'      => $records,
    'actions'      => $actions,
    'observations' => $observations,
    'cases'        => $cases,
]);
