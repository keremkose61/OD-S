<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/helpers.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin']);

$input    = request_json();
$yearId   = trim((string) ($input['yearId'] ?? $input['academicYearId'] ?? $input['id'] ?? ''));
$archived = !array_key_exists('archived', $input) || (bool) $input['archived'];

if ($yearId === '') {
    json_response(['error' => 'Geçerli bir eğitim-öğretim yılı kimliği zorunludur.'], 422);
}

$check = $pdo->prepare(
    'SELECT id, school_id, code, label, start_date, end_date, is_current, active, created_at
     FROM academic_years
     WHERE id = :id AND school_id = :school_id
     LIMIT 1'
);
$check->execute(['id' => $yearId, 'school_id' => $user['schoolId']]);
$target = $check->fetch();

if (!$target) {
    json_response(['error' => 'Eğitim-öğretim yılı bulunamadı veya bu okul kapsamında değil.'], 404);
}

if ($archived && (int) $target['is_current'] === 1) {
    json_response(['error' => 'Aktif olarak işaretli eğitim-öğretim yılı arşivlenemez; önce başka bir yılı aktif yapın.'], 422);
}

$newActive = $archived ? 0 : 1;

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $stmt = $pdo->prepare(
        'UPDATE academic_years SET active = :active, updated_at = CURRENT_TIMESTAMP WHERE id = :id AND school_id = :school_id'
    );
    $stmt->execute([
        'active'    => $newActive,
        'id'        => $yearId,
        'school_id' => $user['schoolId'],
    ]);

    write_audit(
        $pdo,
        $user,
        $archived ? 'ARCHIVE_ACADEMIC_YEAR' : 'RESTORE_ACADEMIC_YEAR',
        'academic_year',
        $yearId,
        $archived
            ? "Eğitim-öğretim yılı arşivlendi: {$target['code']}"
            : "Eğitim-öğretim yılı arşivden çıkarıldı: {$target['code']}"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Academic year archive error: ' . $e->getMessage());
    json_response(['error' => 'Eğitim-öğretim yılı arşivleme sırasında hata oluştu.'], 500);
}

$target['active'] = $newActive;
$target['updated_at'] = date('Y-m-d H:i:s');

json_response([
    'success'      => true,
    'archived'     => $archived,
    'academicYear' => odis_format_academic_year_row($target),
]);
