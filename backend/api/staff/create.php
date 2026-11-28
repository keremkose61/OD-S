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

odis_require_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day'], 'Personel Oluşturma');

$input     = request_json();
$fullName  = trim((string) ($input['fullName'] ?? $input['name'] ?? ''));
$branch    = trim((string) ($input['branch'] ?? 'Genel')) ?: 'Genel';
$role      = trim((string) ($input['role'] ?? 'teacher'));
$roleLabel = trim((string) ($input['roleLabel'] ?? ''));
$phone     = trim((string) ($input['phone'] ?? ''));
$email     = trim((string) ($input['email'] ?? ''));
$dutyDay   = trim((string) ($input['dutyDay'] ?? ''));
$statusIn  = trim((string) ($input['status'] ?? 'active'));
$linkedUid = $input['userId'] ?? null;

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

$active = ($statusIn === 'passive' || $statusIn === '0') ? 0 : 1;
$finalRoleLabel = $roleLabel !== '' ? mb_substr($roleLabel, 0, 100) : odis_role_default_label($role);

$userIdVal = null;
if ($linkedUid !== null && $linkedUid !== '') {
    $uidStmt = $pdo->prepare('SELECT id FROM users WHERE id = :id AND school_id = :school_id LIMIT 1');
    $uidStmt->execute(['id' => (int) $linkedUid, 'school_id' => $user['schoolId']]);
    $foundUid = $uidStmt->fetchColumn();
    if (!$foundUid) {
        json_response(['error' => 'Bağlanmak istenen kullanıcı hesabı bu okula ait değil.'], 422);
    }
    $userIdVal = (int) $foundUid;
}

$id = 'stf_' . bin2hex(random_bytes(16));
$now = date('Y-m-d H:i:s');

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $stmt = $pdo->prepare(
        'INSERT INTO staff (id, school_id, user_id, name, branch, role, role_label, phone, email, duty_day, active)
         VALUES (:id, :school_id, :user_id, :name, :branch, :role, :role_label, :phone, :email, :duty_day, :active)'
    );
    $stmt->execute([
        'id'         => $id,
        'school_id'  => $user['schoolId'],
        'user_id'    => $userIdVal,
        'name'       => $fullName,
        'branch'     => $branch,
        'role'       => $role,
        'role_label' => $finalRoleLabel,
        'phone'      => $phone !== '' ? $phone : null,
        'email'      => $email !== '' ? $email : null,
        'duty_day'   => $dutyDay !== '' ? $dutyDay : null,
        'active'     => $active,
    ]);

    write_audit(
        $pdo,
        $user,
        'CREATE_STAFF',
        'staff',
        $id,
        "Personel eklendi: {$fullName} ({$finalRoleLabel})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Staff create error: ' . $e->getMessage());
    json_response(['error' => 'Personel kaydı oluşturulurken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success' => true,
    'staff'   => odis_format_staff_row([
        'id'         => $id,
        'school_id'  => $user['schoolId'],
        'user_id'    => $userIdVal,
        'name'       => $fullName,
        'branch'     => $branch,
        'role'       => $role,
        'role_label' => $finalRoleLabel,
        'phone'      => $phone,
        'email'      => $email,
        'duty_day'   => $dutyDay,
        'active'     => $active,
        'created_at' => $now,
        'updated_at' => $now,
    ], true),
], 201);
