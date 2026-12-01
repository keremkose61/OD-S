<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';
require_once __DIR__ . '/../../src/helpers.php';

require_method('GET');
$user = require_user($pdo);
require_role($user, ['admin']);

$staffId = trim((string) ($_GET['id'] ?? ''));
if ($staffId === '') {
    json_response(['error' => 'Geçersiz personel kimliği.'], 422);
}

$extended = odis_has_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day']);
$selectCols = $extended
    ? 'id, school_id, user_id, name, branch, role, role_label, phone, email, duty_day, active, created_at, updated_at'
    : 'id, school_id, user_id, name, branch, role_label, active, created_at, updated_at';

$stmt = $pdo->prepare("SELECT {$selectCols} FROM staff WHERE id = :id AND school_id = :school_id LIMIT 1");
$stmt->execute([
    'id'        => $staffId,
    'school_id' => $user['schoolId'],
]);
$row = $stmt->fetch();

if (!$row) {
    json_response(['error' => 'Personel bulunamadı veya bu okul kapsamında değil.'], 404);
}

json_response([
    'staff'          => odis_format_staff_row($row, $extended),
    'schemaExtended' => $extended,
]);
