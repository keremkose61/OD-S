<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';
require_once __DIR__ . '/../../src/helpers.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin']);

$input   = request_json();
$staffId = trim((string) ($input['id'] ?? $input['staffId'] ?? ''));
if ($staffId === '') {
    json_response(['error' => 'Geçersiz personel kimliği.'], 422);
}

$extended = odis_has_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day']);
$selectCols = $extended
    ? 'id, school_id, user_id, name, branch, role, role_label, phone, email, duty_day, active, created_at'
    : 'id, school_id, user_id, name, branch, role_label, active, created_at';

$check = $pdo->prepare("SELECT {$selectCols} FROM staff WHERE id = :id AND school_id = :school_id LIMIT 1");
$check->execute(['id' => $staffId, 'school_id' => $user['schoolId']]);
$existing = $check->fetch();

if (!$existing) {
    json_response(['error' => 'Personel bulunamadı veya bu okul kapsamında değil.'], 404);
}

$newActive = ((int) $existing['active'] === 1) ? 0 : 1;
if (array_key_exists('status', $input)) {
    if (!in_array($input['status'], ['active', 'passive'], true)) {
        json_response(['error' => 'Geçersiz durum değeri (active veya passive olmalıdır).'], 422);
    }
    $newActive = ($input['status'] === 'active') ? 1 : 0;
}

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $stmt = $pdo->prepare(
        'UPDATE staff SET active = :active, updated_at = CURRENT_TIMESTAMP WHERE id = :id AND school_id = :school_id'
    );
    $stmt->execute([
        'active'    => $newActive,
        'id'        => $staffId,
        'school_id' => $user['schoolId'],
    ]);

    $statusText = $newActive === 1 ? 'active' : 'passive';
    write_audit(
        $pdo,
        $user,
        'UPDATE_STAFF_STATUS',
        'staff',
        $staffId,
        "Personel durumu değiştirildi: {$existing['name']} ({$statusText})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Staff status update error: ' . $e->getMessage());
    json_response(['error' => 'Personel durumu güncellenirken hata oluştu.'], 500);
}

$existing['active'] = $newActive;
$existing['updated_at'] = date('Y-m-d H:i:s');

json_response([
    'success' => true,
    'id'      => $staffId,
    'status'  => $newActive === 1 ? 'active' : 'passive',
    'staff'   => odis_format_staff_row($existing, $extended),
]);
