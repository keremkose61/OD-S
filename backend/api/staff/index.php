<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';
require_once __DIR__ . '/../../src/helpers.php';

require_method('GET');
$user = require_user($pdo);
require_role($user, ['admin']);

$query  = trim((string) ($_GET['q'] ?? ''));
$role   = trim((string) ($_GET['role'] ?? ''));
$status = trim((string) ($_GET['status'] ?? 'all'));
$limit  = min(200, max(1, (int) ($_GET['limit'] ?? 100)));

$extended = odis_has_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day']);

$selectCols = $extended
    ? 'id, school_id, user_id, name, branch, role, role_label, phone, email, duty_day, active, created_at, updated_at'
    : 'id, school_id, user_id, name, branch, role_label, active, created_at, updated_at';

$sql = "SELECT {$selectCols} FROM staff WHERE school_id = :school_id";
$params = ['school_id' => $user['schoolId']];

if ($status === 'active') {
    $sql .= ' AND active = 1';
} elseif ($status === 'passive') {
    $sql .= ' AND active = 0';
}

if ($extended && in_array($role, ['teacher', 'counselor', 'admin'], true)) {
    $sql .= ' AND role = :role';
    $params['role'] = $role;
}

if ($query !== '') {
    $sql .= ' AND (name LIKE :q1 OR branch LIKE :q2 OR role_label LIKE :q3)';
    $likeQ = '%' . $query . '%';
    $params['q1'] = $likeQ;
    $params['q2'] = $likeQ;
    $params['q3'] = $likeQ;
}

$sql .= ' ORDER BY active DESC, name ASC LIMIT ' . $limit;

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

$staff = array_map(
    static fn(array $r): array => odis_format_staff_row($r, $extended),
    $rows
);

if (!$extended && in_array($role, ['teacher', 'counselor', 'admin'], true)) {
    $staff = array_values(array_filter(
        $staff,
        static fn(array $item): bool => $item['role'] === $role
    ));
}

json_response([
    'staff'          => $staff,
    'schemaExtended' => $extended,
]);
