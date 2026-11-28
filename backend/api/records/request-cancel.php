<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['teacher', 'admin']);

odis_require_order_cancel_workflow($pdo);

$input    = request_json();
$recordId = trim((string) ($input['recordId'] ?? $input['id'] ?? ''));
$reason   = trim((string) ($input['reason'] ?? ''));

if ($recordId === '') {
    json_response(['error' => 'Geçersiz kayıt kimliği.'], 422);
}

if ($reason === '' || mb_strlen($reason) > 2000) {
    json_response(['error' => 'İptal talep gerekçesi zorunludur (en fazla 2000 karakter).'], 422);
}

$check = $pdo->prepare(
    'SELECT id, school_id, student_id, category, status FROM order_records WHERE id = :id AND school_id = :school_id LIMIT 1'
);
$check->execute(['id' => $recordId, 'school_id' => $user['schoolId']]);
$record = $check->fetch();

if (!$record) {
    json_response(['error' => 'Kayıt bulunamadı veya bu okul kapsamında değil.'], 404);
}

if ($record['status'] === 'cancelled') {
    json_response(['error' => 'Bu kayıt zaten iptal edilmiş.'], 409);
}

if ($record['status'] === 'cancellation_requested') {
    json_response(['error' => 'Bu kayıt için zaten bekleyen bir iptal talebi bulunuyor.'], 409);
}

$requestedAt = date('Y-m-d H:i:s');

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $upd = $pdo->prepare(
        "UPDATE order_records
         SET status = 'cancellation_requested',
             cancel_reason = :reason,
             cancellation_requested_by_id = :req_uid,
             cancellation_requested_by_name = :req_uname,
             cancellation_requested_at = :req_at,
             cancellation_decision = 'pending',
             cancellation_decision_notes = NULL,
             cancellation_reviewed_by_id = NULL,
             cancellation_reviewed_by_name = NULL,
             cancellation_reviewed_at = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = :id AND school_id = :school_id"
    );
    $upd->execute([
        'reason'    => $reason,
        'req_uid'   => $user['id'],
        'req_uname' => $user['displayName'],
        'req_at'    => $requestedAt,
        'id'        => $recordId,
        'school_id' => $user['schoolId'],
    ]);

    write_audit(
        $pdo,
        $user,
        'REQUEST_CANCEL_ORDER_RECORD',
        'order_record',
        $recordId,
        "Hatalı kayıt iptal talebi oluşturuldu (Gerekçe: {$reason})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Order record request-cancel error: ' . $e->getMessage());
    json_response(['error' => 'İptal talebi kaydedilirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success'  => true,
    'recordId' => $recordId,
    'status'   => 'cancellation_requested',
    'decision' => 'pending',
    'message'  => 'Hatalı kayıt iptal talebiniz idare onayına iletildi.',
]);
