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

odis_require_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day'], 'Personel Güncelleme');

$input   = request_json();
$staffId = trim((string) ($input['id'] ?? $input['staffId'] ?? ''));

if ($staffId === '') {
    json_response(['error' => 'Geçersiz personel kimliği.'], 422);
}

$check = $pdo->prepare(
    'SELECT id, school_id, user_id, name, branch, role, role_label, phone, email, duty_day, active, created_at
     FROM staff
     WHERE id = :id AND school_id = :school_id
     LIMIT 1'
);
$check->execute(['id' => $staffId, 'school_id' => $user['schoolId']]);
$existing = $check->fetch();

if (!$existing) {
    json_response(['error' => 'Personel bulunamadı veya bu okul kapsamında değil.'], 404);
}

$fullName  = trim((string) ($input['fullName'] ?? $input['name'] ?? $existing['name']));
$branch    = trim((string) ($input['branch'] ?? $existing['branch'] ?? 'Genel')) ?: 'Genel';
$role      = trim((string) ($input['role'] ?? $existing['role'] ?? 'teacher'));
$roleLabel = array_key_exists('roleLabel', $input)
    ? trim((string) $input['roleLabel'])
    : (string) ($existing['role_label'] ?? '');
$phone     = array_key_exists('phone', $input) ? trim((string) $input['phone']) : (string) ($existing['phone'] ?? '');
$email     = array_key_exists('email', $input) ? trim((string) $input['email']) : (string) ($existing['email'] ?? '');
$dutyDay   = array_key_exists('dutyDay', $input) ? trim((string) $input['dutyDay']) : (string) ($existing['duty_day'] ?? '');

$active = (int) $existing['active'];
if (isset($input['status'])) {
    if (!in_array($input['status'], ['active', 'passive'], true)) {
        json_response(['error' => 'Geçersiz personel durumu.'], 422);
    }
    $active = $input['status'] === 'active' ? 1 : 0;
}

if ($fullName === '' || mb_strlen($fullName) > 190) {
    json_response(['error' => 'Personel ad soyad alanı zorunludur ve en fazla 190 karakter olabilir.'], 422);
}
if (!in_array($role, ['teacher', 'counselor', 'admin'], true)) {
    json_response(['error' => 'Geçersiz kurumsal rol.'], 422);
}
if (mb_strlen($branch) > 100 || mb_strlen($phone) > 32 || mb_strlen($email) > 190 || mb_strlen($dutyDay) > 40) {
    json_response(['error' => 'Personel alan uzunlukları veritabanı sınırlarını aşıyor.'], 422);
}
if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    json_response(['error' => 'Geçersiz e-posta adresi formatı.'], 422);
}

$finalRoleLabel = $roleLabel !== '' ? mb_substr($roleLabel, 0, 100) : odis_role_default_label($role);
$now = date('Y-m-d H:i:s');

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $stmt = $pdo->prepare(
        'UPDATE staff
         SET name = :name,
             branch = :branch,
             role = :role,
             role_label = :role_label,
             phone = :phone,
             email = :email,
             duty_day = :duty_day,
             active = :active,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = :id AND school_id = :school_id'
    );
    $stmt->execute([
        'name'       => $fullName,
        'branch'     => $branch,
        'role'       => $role,
        'role_label' => $finalRoleLabel,
        'phone'      => $phone !== '' ? $phone : null,
        'email'      => $email !== '' ? $email : null,
        'duty_day'   => $dutyDay !== '' ? $dutyDay : null,
        'active'     => $active,
        'id'         => $staffId,
        'school_id'  => $user['schoolId'],
    ]);

    write_audit(
        $pdo,
        $user,
        'UPDATE_STAFF',
        'staff',
        $staffId,
        "Personel bilgileri güncellendi: {$fullName}"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Staff update error: ' . $e->getMessage());
    json_response(['error' => 'Personel güncellenirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success' => true,
    'staff'   => odis_format_staff_row([
        'id'         => $staffId,
        'school_id'  => $user['schoolId'],
        'user_id'    => $existing['user_id'],
        'name'       => $fullName,
        'branch'     => $branch,
        'role'       => $role,
        'role_label' => $finalRoleLabel,
        'phone'      => $phone,
        'email'      => $email,
        'duty_day'   => $dutyDay,
        'active'     => $active,
        'created_at' => $existing['created_at'],
        'updated_at' => $now,
    ], true),
]);
