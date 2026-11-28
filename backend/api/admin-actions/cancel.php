<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin']);

odis_require_columns($pdo, 'admin_actions', ['status', 'cancelled_by_id', 'cancelled_at', 'cancel_reason'], 'İdari İşlem İptali');

$input    = request_json();
$actionId = trim((string) ($input['id'] ?? $input['actionId'] ?? ''));
$reason   = trim((string) ($input['reason'] ?? ''));

if ($actionId === '') {
    json_response(['error' => 'Geçersiz idari işlem kimliği.'], 422);
}

if ($reason === '' || mb_strlen($reason) > 2000) {
    json_response(['error' => 'İdari işlem iptal gerekçesi zorunludur (en fazla 2000 karakter).'], 422);
}

$check = $pdo->prepare('SELECT id, school_id, action_type, status FROM admin_actions WHERE id = :id AND school_id = :school_id LIMIT 1');
$check->execute(['id' => $actionId, 'school_id' => $user['schoolId']]);
$existing = $check->fetch();

if (!$existing) {
    json_response(['error' => 'İdari işlem kaydı bulunamadı veya bu okul kapsamında değil.'], 404);
}

if (($existing['status'] ?? 'active') === 'cancelled') {
    json_response(['error' => 'Bu idari işlem zaten iptal edilmiş.'], 409);
}

$cancelledAt = date('Y-m-d H:i:s');
$hasUpdatedAt = odis_column_exists($pdo, 'admin_actions', 'updated_at');
$updatedClause = $hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $upd = $pdo->prepare(
        "UPDATE admin_actions
         SET status = 'cancelled',
             cancel_reason = :reason,
             cancelled_by_id = :uid,
             cancelled_at = :cancelled_at{$updatedClause}
         WHERE id = :id AND school_id = :school_id"
    );
    $upd->execute([
        'reason'       => $reason,
        'uid'          => $user['id'],
        'cancelled_at' => $cancelledAt,
        'id'           => $actionId,
        'school_id'    => $user['schoolId'],
    ]);

    write_audit(
        $pdo,
        $user,
        'CANCEL_ADMIN_ACTION',
        'admin_action',
        $actionId,
        "İdari işlem iptal edildi (Tür: {$existing['action_type']}, Gerekçe: {$reason})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Admin action cancel error: ' . $e->getMessage());
    json_response(['error' => 'İdari işlem iptal edilirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success'  => true,
    'actionId' => $actionId,
    'status'   => 'cancelled',
    'message'  => 'İdari işlem kaydı iptal edildi.',
]);
