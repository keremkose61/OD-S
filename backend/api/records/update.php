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
$recordId = trim((string) ($input['id'] ?? $input['recordId'] ?? ''));

if ($recordId === '') {
    json_response(['error' => 'Geçersiz kayıt kimliği.'], 422);
}

$check = $pdo->prepare(
    'SELECT id, school_id, academic_year_id, student_id, student_class, category, description,
            recorded_at, created_by_name, is_duplicate_confirmed, status
     FROM order_records
     WHERE id = :id AND school_id = :school_id
     LIMIT 1'
);
$check->execute(['id' => $recordId, 'school_id' => $user['schoolId']]);
$existing = $check->fetch();

if (!$existing) {
    json_response(['error' => 'Kayıt bulunamadı veya bu okul kapsamında değil.'], 404);
}

if (($existing['status'] ?? 'active') === 'cancelled') {
    json_response(['error' => 'İptal edilmiş düzen kaydı güncellenemez.'], 409);
}

$allowedCategories = ['kilik-kiyafet', 'sac', 'sakal', 'arma', 'makyaj', 'aksesuar', 'gec-gelme', 'diger'];
$category = trim((string) ($input['category'] ?? $existing['category']));
if (!in_array($category, $allowedCategories, true)) {
    json_response(['error' => 'Geçersiz disiplin/düzen kategorisi.'], 422);
}

$description = array_key_exists('description', $input)
    ? trim((string) $input['description'])
    : (string) ($existing['description'] ?? '');

$recordedAt = (string) $existing['recorded_at'];
if (array_key_exists('dateTime', $input) && trim((string) $input['dateTime']) !== '') {
    $ts = strtotime(trim((string) $input['dateTime']));
    if ($ts === false) {
        json_response(['error' => 'Geçersiz tarih/saat formatı.'], 422);
    }
    $recordedAt = date('Y-m-d H:i:s', $ts);
}

$hasDuplicateReason = odis_column_exists($pdo, 'order_records', 'duplicate_reason');
$duplicateReason = array_key_exists('duplicateReason', $input) ? trim((string) $input['duplicateReason']) : null;
if ($duplicateReason !== null && !$hasDuplicateReason) {
    odis_require_columns($pdo, 'order_records', ['duplicate_reason'], 'Tekrar Gerekçesi Güncelleme');
}

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    if ($hasDuplicateReason && $duplicateReason !== null) {
        $stmt = $pdo->prepare(
            'UPDATE order_records
             SET category = :category,
                 description = :description,
                 recorded_at = :recorded_at,
                 duplicate_reason = :dup_reason,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND school_id = :school_id'
        );
        $stmt->execute([
            'category'    => $category,
            'description' => $description,
            'recorded_at' => $recordedAt,
            'dup_reason'  => $duplicateReason !== '' ? $duplicateReason : null,
            'id'          => $recordId,
            'school_id'   => $user['schoolId'],
        ]);
    } else {
        $stmt = $pdo->prepare(
            'UPDATE order_records
             SET category = :category,
                 description = :description,
                 recorded_at = :recorded_at,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND school_id = :school_id'
        );
        $stmt->execute([
            'category'    => $category,
            'description' => $description,
            'recorded_at' => $recordedAt,
            'id'          => $recordId,
            'school_id'   => $user['schoolId'],
        ]);
    }

    write_audit(
        $pdo,
        $user,
        'UPDATE_ORDER_RECORD',
        'order_record',
        $recordId,
        "Düzen kaydı güncellendi (Kategori: {$category})"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Order record update error: ' . $e->getMessage());
    json_response(['error' => 'Kayıt güncellenirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success' => true,
    'record'  => [
        'id'                   => $recordId,
        'schoolId'             => $user['schoolId'],
        'academicYearId'       => $existing['academic_year_id'],
        'studentId'            => $existing['student_id'],
        'studentClass'         => $existing['student_class'],
        'category'             => $category,
        'description'          => $description,
        'dateTime'             => $recordedAt,
        'createdBy'            => $existing['created_by_name'],
        'isDuplicateConfirmed' => ((int) $existing['is_duplicate_confirmed']) === 1,
        'status'               => $existing['status'],
    ],
]);
