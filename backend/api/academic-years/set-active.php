<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/helpers.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin']);

$input  = request_json();
$yearId = trim((string) ($input['yearId'] ?? $input['academicYearId'] ?? $input['id'] ?? ''));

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

if ((int) $target['active'] !== 1) {
    json_response(['error' => 'Arşivlenmiş bir eğitim-öğretim yılı aktif olarak seçilemez.'], 422);
}

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $reset = $pdo->prepare('UPDATE academic_years SET is_current = 0, updated_at = CURRENT_TIMESTAMP WHERE school_id = :school_id AND is_current = 1');
    $reset->execute(['school_id' => $user['schoolId']]);

    $activate = $pdo->prepare('UPDATE academic_years SET is_current = 1, updated_at = CURRENT_TIMESTAMP WHERE id = :id AND school_id = :school_id');
    $activate->execute(['id' => $yearId, 'school_id' => $user['schoolId']]);

    write_audit(
        $pdo,
        $user,
        'SWITCH_ACADEMIC_YEAR',
        'academic_year',
        $yearId,
        "Aktif eğitim-öğretim yılı değiştirildi: {$target['code']}"
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Academic year set-active error: ' . $e->getMessage());
    json_response(['error' => 'Aktif eğitim yılı güncellenirken hata oluştu.'], 500);
}

$target['is_current'] = 1;
$target['updated_at'] = date('Y-m-d H:i:s');

json_response([
    'success'      => true,
    'academicYear' => odis_format_academic_year_row($target),
]);
