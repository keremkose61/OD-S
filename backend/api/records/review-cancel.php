<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin']);

odis_require_order_cancel_workflow($pdo);

$input    = request_json();
$recordId = trim((string) ($input['recordId'] ?? $input['id'] ?? ''));
$notes    = trim((string) ($input['notes'] ?? $input['decisionNotes'] ?? ''));

$decision = null;
if (isset($input['decision'])) {
    $rawDec = strtolower(trim((string) $input['decision']));
    if (in_array($rawDec, ['approved', 'rejected'], true)) {
        $decision = $rawDec;
    }
} elseif (array_key_exists('approved', $input) && is_bool($input['approved'])) {
    $decision = $input['approved'] ? 'approved' : 'rejected';
}

if ($recordId === '' || $decision === null) {
    json_response(['error' => 'Geçerli kayıt kimliği ve onay/ret kararı (approved veya rejected) zorunludur.'], 422);
}

if (mb_strlen($notes) > 2000) {
    json_response(['error' => 'Karar açıklaması en fazla 2000 karakter olabilir.'], 422);
}

$check = $pdo->prepare(
    'SELECT id, school_id, student_id, category, status, cancel_reason
     FROM order_records
     WHERE id = :id AND school_id = :school_id
     LIMIT 1'
);
$check->execute(['id' => $recordId, 'school_id' => $user['schoolId']]);
$record = $check->fetch();

if (!$record) {
    json_response(['error' => 'Kayıt bulunamadı veya bu okul kapsamında değil.'], 404);
}

if ($record['status'] !== 'cancellation_requested') {
    json_response(['error' => 'Bu kayıt onay bekleyen bir iptal talebine sahip değil.'], 409);
}

$approved   = ($decision === 'approved');
$newStatus  = $approved ? 'cancelled' : 'active';
$reviewedAt = date('Y-m-d H:i:s');

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    if ($approved) {
        $upd = $pdo->prepare(
            "UPDATE order_records
             SET status = 'cancelled',
                 cancelled_by_id = :rev_uid,
                 cancelled_by_name = :rev_uname,
                 cancelled_at = :rev_at,
                 cancellation_decision = 'approved',
                 cancellation_decision_notes = :notes,
                 cancellation_reviewed_by_id = :rev_uid2,
                 cancellation_reviewed_by_name = :rev_uname2,
                 cancellation_reviewed_at = :rev_at2,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND school_id = :school_id"
        );
        $upd->execute([
            'rev_uid'    => $user['id'],
            'rev_uname'  => $user['displayName'],
            'rev_at'     => $reviewedAt,
            'notes'      => $notes !== '' ? $notes : ($record['cancel_reason'] ?? 'İdare tarafından iptal onaylandı.'),
            'rev_uid2'   => $user['id'],
            'rev_uname2' => $user['displayName'],
            'rev_at2'    => $reviewedAt,
            'id'         => $recordId,
            'school_id'  => $user['schoolId'],
        ]);
    } else {
        $upd = $pdo->prepare(
            "UPDATE order_records
             SET status = 'active',
                 cancellation_decision = 'rejected',
                 cancellation_decision_notes = :notes,
                 cancellation_reviewed_by_id = :rev_uid,
                 cancellation_reviewed_by_name = :rev_uname,
                 cancellation_reviewed_at = :rev_at,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND school_id = :school_id"
        );
        $upd->execute([
            'notes'     => $notes !== '' ? $notes : 'İptal talebi idare tarafından reddedildi.',
            'rev_uid'   => $user['id'],
            'rev_uname' => $user['displayName'],
            'rev_at'    => $reviewedAt,
            'id'        => $recordId,
            'school_id' => $user['schoolId'],
        ]);
    }

    write_audit(
        $pdo,
        $user,
        $approved ? 'APPROVE_CANCEL_ORDER_RECORD' : 'REJECT_CANCEL_ORDER_RECORD',
        'order_record',
        $recordId,
        $approved
            ? 'İptal talebi onaylandı ve kayıt pasifleştirildi.'
            : 'İptal talebi reddedildi; kayıt aktif kaldı.'
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Order record review-cancel error: ' . $e->getMessage());
    json_response(['error' => 'İptal inceleme kararı kaydedilirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success'  => true,
    'recordId' => $recordId,
    'status'   => $newStatus,
    'decision' => $decision,
    'message'  => $approved ? 'İptal talebi onaylandı.' : 'İptal talebi reddedildi.',
]);
