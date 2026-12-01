<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin']);

$input    = request_json();
$actionId = trim((string) ($input['id'] ?? $input['actionId'] ?? ''));

if ($actionId === '') {
    json_response(['error' => 'Geçersiz idari işlem kimliği.'], 422);
}

$hasStatus    = odis_column_exists($pdo, 'admin_actions', 'status');
$hasUpdatedAt = odis_column_exists($pdo, 'admin_actions', 'updated_at');

$selectCols = $hasStatus
    ? 'id, school_id, academic_year_id, student_id, action_type, description, action_date, created_by_name, status'
    : 'id, school_id, academic_year_id, student_id, action_type, description, action_date, created_by_name';

$check = $pdo->prepare("SELECT {$selectCols} FROM admin_actions WHERE id = :id AND school_id = :school_id LIMIT 1");
$check->execute(['id' => $actionId, 'school_id' => $user['schoolId']]);
$existing = $check->fetch();

if (!$existing) {
    json_response(['error' => 'İdari işlem kaydı bulunamadı veya bu okul kapsamında değil.'], 404);
}

if ($hasStatus && ($existing['status'] ?? 'active') === 'cancelled') {
    json_response(['error' => 'İptal edilmiş idari işlem güncellenemez.'], 409);
}

$actionType  = trim((string) ($input['actionType'] ?? $existing['action_type']));
$description = array_key_exists('description', $input) ? trim((string) $input['description']) : (string) ($existing['description'] ?? '');

if ($actionType === '' || mb_strlen($actionType) > 80) {
    json_response(['error' => 'Geçerli bir idari işlem türü zorunludur (en fazla 80 karakter).'], 422);
}

$actionDate = (string) $existing['action_date'];
if (array_key_exists('date', $input) && trim((string) $input['date']) !== '') {
    $ts = strtotime(trim((string) $input['date']));
    if ($ts === false) {
        json_response(['error' => 'Geçersiz idari işlem tarihi formatı.'], 422);
    }
    $actionDate = date('Y-m-d H:i:s', $ts);
}

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $updatedClause = $hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';
    $upd = $pdo->prepare(
        "UPDATE admin_actions
         SET action_type = :action_type,
             description = :description,
             action_date = :action_date{$updatedClause}
         WHERE id = :id AND school_id = :school_id"
    );
    $upd->execute([
        'action_type' => $actionType,
        'description' => $description,
        'action_date' => $actionDate,
        'id'          => $actionId,
        'school_id'   => $user['schoolId'],
    ]);

    write_audit(
        $pdo,
        $user,
        'UPDATE_ADMIN_ACTION',
        'admin_action',
        $actionId,
        "İdari işlem güncellendi (Tür: {$actionType})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Admin action update error: ' . $e->getMessage());
    json_response(['error' => 'İdari işlem güncellenirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success' => true,
    'action'  => [
        'id'             => $actionId,
        'schoolId'       => $user['schoolId'],
        'academicYearId' => $existing['academic_year_id'],
        'studentId'      => $existing['student_id'],
        'actionType'     => $actionType,
        'description'    => $description,
        'date'           => $actionDate,
        'createdBy'      => $existing['created_by_name'],
        'status'         => $hasStatus ? ($existing['status'] ?? 'active') : 'active',
    ],
]);
