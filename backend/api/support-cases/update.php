<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';
require_once __DIR__ . '/../../src/helpers.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['counselor', 'admin']);

$input       = request_json();
$caseId      = trim((string) ($input['caseId'] ?? $input['id'] ?? ''));
$newStatus   = trim((string) ($input['status'] ?? ''));
$adminResult = trim((string) ($input['adminResultNote'] ?? ''));
$privateNote = trim((string) ($input['privateNote'] ?? $input['privateSessionNote'] ?? ''));
$followUpDate = trim((string) ($input['followUpDate'] ?? ''));
$recommendation = trim((string) ($input['counselorRecommendation'] ?? $input['recommendation'] ?? ''));

if ($caseId === '') {
    json_response(['error' => 'Geçersiz vaka kimliği.'], 422);
}

$isCounselor = can_view_counseling_notes($user);
if ($privateNote !== '' && !$isCounselor) {
    json_response(['error' => 'Özel klinik görüşme notu yalnızca rehber öğretmen tarafından eklenebilir.'], 403);
}

if ($followUpDate !== '' && !odis_validate_ymd($followUpDate)) {
    json_response(['error' => 'Geçersiz takip tarihi formatı (YYYY-AA-GG).'], 422);
}

// Okul yalıtımı kontrolü
$check = $pdo->prepare(
    'SELECT id, school_id, student_id, title, status FROM support_cases WHERE id = :id AND school_id = :school_id LIMIT 1'
);
$check->execute(['id' => $caseId, 'school_id' => $user['schoolId']]);
$case = $check->fetch();

if (!$case) {
    json_response(['error' => 'Destek vakası bulunamadı veya bu okul kapsamında değil.'], 404);
}

$allowedStatuses = ['open', 'in_progress', 'resolved', 'closed'];
$statusToSet = in_array($newStatus, $allowedStatuses, true) ? $newStatus : $case['status'];
$closedAt = ($statusToSet === 'closed' || $statusToSet === 'resolved') ? date('Y-m-d H:i:s') : null;
$hasExtended = odis_has_columns($pdo, 'support_cases', ['admin_result_note', 'follow_up_date', 'archived_at', 'counselor_recommendation']);

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    if ($hasExtended) {
        $setParts = ['status = :status', 'closed_at = :closed_at'];
        $updParams = [
            'status'    => $statusToSet,
            'closed_at' => $closedAt,
            'id'        => $caseId,
            'school_id' => $user['schoolId'],
        ];
        if (array_key_exists('adminResultNote', $input)) {
            $setParts[] = 'admin_result_note = :admin_note';
            $updParams['admin_note'] = $adminResult !== '' ? $adminResult : null;
        }
        if (array_key_exists('followUpDate', $input)) {
            $setParts[] = 'follow_up_date = :follow_up';
            $updParams['follow_up'] = $followUpDate !== '' ? $followUpDate : null;
        }
        if ($isCounselor && (array_key_exists('counselorRecommendation', $input) || array_key_exists('recommendation', $input))) {
            $setParts[] = 'counselor_recommendation = :rec';
            $updParams['rec'] = $recommendation !== '' ? $recommendation : null;
        }
        if ($statusToSet === 'closed') {
            $setParts[] = 'archived_at = COALESCE(archived_at, :archived_at)';
            $updParams['archived_at'] = date('Y-m-d H:i:s');
        }
        $update = $pdo->prepare(
            'UPDATE support_cases SET ' . implode(', ', $setParts) . ' WHERE id = :id AND school_id = :school_id'
        );
        $update->execute($updParams);
    } else {
        $update = $pdo->prepare(
            'UPDATE support_cases
             SET status = :status, closed_at = :closed_at
             WHERE id = :id AND school_id = :school_id'
        );
        $update->execute([
            'status'    => $statusToSet,
            'closed_at' => $closedAt,
            'id'        => $caseId,
            'school_id' => $user['schoolId'],
        ]);
    }

    // REHBERLİK GİZLİLİĞİ: Yalnızca rehberlik personeli özel klinik görüşme notu ekleyebilir
    if ($isCounselor && $privateNote !== '') {
        $noteInsert = $pdo->prepare(
            'INSERT INTO counseling_session_notes (case_id, school_id, author_id, note, session_date, is_private)
             VALUES (:case_id, :school_id, :author_id, :note, :session_date, 1)'
        );
        $noteInsert->execute([
            'case_id'      => $caseId,
            'school_id'    => $user['schoolId'],
            'author_id'    => $user['id'],
            'note'         => $privateNote,
            'session_date' => !empty($followUpDate) ? $followUpDate : date('Y-m-d'),
        ]);
    }

    // AUDIT GÜVENLİĞİ (KVKK): Özel klinik not içeriği KESİNLİKLE denetim kütüğüne yazılmaz!
    $auditSummary = "Destek süreci güncellendi: {$statusToSet}.";
    if ($adminResult !== '') {
        $auditSummary .= " İdari Sonuç: {$adminResult}";
    }

    write_audit(
        $pdo,
        $user,
        'UPDATE_SUPPORT_STATUS',
        'support_case',
        $caseId,
        $auditSummary
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Support case update error: ' . $e->getMessage());
    json_response(['error' => 'Destek süreci güncellenirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success' => true,
    'caseId'  => $caseId,
    'status'  => $statusToSet,
    'message' => 'Destek süreci başarıyla güncellendi.',
]);
