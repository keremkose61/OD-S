<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin', 'counselor']);

odis_require_columns($pdo, 'observations', ['status', 'cancel_reason', 'cancelled_by_id', 'cancelled_at'], 'Gözlem İptali');

$input         = request_json();
$observationId = trim((string) ($input['id'] ?? $input['observationId'] ?? ''));
$reason        = trim((string) ($input['reason'] ?? ''));

if ($observationId === '') {
    json_response(['error' => 'Geçersiz gözlem kimliği.'], 422);
}

if ($reason === '' || mb_strlen($reason) > 2000) {
    json_response(['error' => 'Gözlem iptal gerekçesi zorunludur (en fazla 2000 karakter).'], 422);
}

$check = $pdo->prepare('SELECT id, school_id, status FROM observations WHERE id = :id AND school_id = :school_id LIMIT 1');
$check->execute(['id' => $observationId, 'school_id' => $user['schoolId']]);
$existing = $check->fetch();

if (!$existing) {
    json_response(['error' => 'Gözlem kaydı bulunamadı veya bu okul kapsamında değil.'], 404);
}

if (($existing['status'] ?? 'active') === 'cancelled') {
    json_response(['error' => 'Bu gözlem kaydı zaten iptal edilmiş.'], 409);
}

$cancelledAt = date('Y-m-d H:i:s');

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $upd = $pdo->prepare(
        "UPDATE observations
         SET status = 'cancelled',
             cancel_reason = :reason,
             cancelled_by_id = :uid,
             cancelled_at = :cancelled_at,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = :id AND school_id = :school_id"
    );
    $upd->execute([
        'reason'       => $reason,
        'uid'          => $user['id'],
        'cancelled_at' => $cancelledAt,
        'id'           => $observationId,
        'school_id'    => $user['schoolId'],
    ]);

    write_audit(
        $pdo,
        $user,
        'CANCEL_OBSERVATION',
        'observation',
        $observationId,
        "Gözlem kaydı iptal edildi (Gerekçe: {$reason})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Observation cancel error: ' . $e->getMessage());
    json_response(['error' => 'Gözlem iptal edilirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success'       => true,
    'observationId' => $observationId,
    'status'        => 'cancelled',
    'message'       => 'Gözlem kaydı iptal edildi.',
]);
