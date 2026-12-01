<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/helpers.php';

require_method('POST');
require_csrf();

$user = require_user($pdo);
require_role($user, ['admin']);

$input     = request_json();
$code      = trim((string) ($input['code'] ?? ''));
$label     = trim((string) ($input['label'] ?? $input['name'] ?? ''));
$startDate = trim((string) ($input['startDate'] ?? ''));
$endDate   = trim((string) ($input['endDate'] ?? ''));
$isCurrent = !empty($input['isCurrent']);

if ($code === '' || !preg_match('/^\d{4}-\d{4}$/', $code)) {
    json_response(['error' => 'Eğitim-öğretim yılı kodu YYYY-YYYY biçiminde zorunludur (örn. 2026-2027).'], 422);
}

$finalLabel = $label !== '' ? mb_substr($label, 0, 80) : "{$code} Eğitim-Öğretim Yılı";

if ($startDate !== '' && !odis_validate_ymd($startDate)) {
    json_response(['error' => 'Geçersiz başlangıç tarihi formatı (YYYY-AA-GG).'], 422);
}
if ($endDate !== '' && !odis_validate_ymd($endDate)) {
    json_response(['error' => 'Geçersiz bitiş tarihi formatı (YYYY-AA-GG).'], 422);
}
if ($startDate !== '' && $endDate !== '' && $startDate > $endDate) {
    json_response(['error' => 'Başlangıç tarihi bitiş tarihinden sonra olamaz.'], 422);
}

$dupStmt = $pdo->prepare('SELECT id FROM academic_years WHERE school_id = :school_id AND code = :code LIMIT 1');
$dupStmt->execute([
    'school_id' => $user['schoolId'],
    'code'      => $code,
]);
if ($dupStmt->fetch()) {
    json_response(['error' => "Bu okulda {$code} eğitim-öğretim yılı zaten tanımlı."], 409);
}

$id  = 'ay_' . bin2hex(random_bytes(16));
$now = date('Y-m-d H:i:s');

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    if ($isCurrent) {
        $resetStmt = $pdo->prepare('UPDATE academic_years SET is_current = 0 WHERE school_id = :school_id AND is_current = 1');
        $resetStmt->execute(['school_id' => $user['schoolId']]);
    }

    $insertStmt = $pdo->prepare(
        'INSERT INTO academic_years (id, school_id, code, label, start_date, end_date, is_current, active)
         VALUES (:id, :school_id, :code, :label, :start_date, :end_date, :is_current, 1)'
    );
    $insertStmt->execute([
        'id'         => $id,
        'school_id'  => $user['schoolId'],
        'code'       => $code,
        'label'      => $finalLabel,
        'start_date' => $startDate !== '' ? $startDate : null,
        'end_date'   => $endDate !== '' ? $endDate : null,
        'is_current' => $isCurrent ? 1 : 0,
    ]);

    write_audit(
        $pdo,
        $user,
        'CREATE_ACADEMIC_YEAR',
        'academic_year',
        $id,
        "Yeni eğitim-öğretim yılı oluşturuldu: {$code}" . ($isCurrent ? ' (Aktif Dönem)' : '')
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Academic year create error: ' . $e->getMessage());
    json_response(['error' => 'Akademik yıl oluşturulurken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success'      => true,
    'academicYear' => odis_format_academic_year_row([
        'id'         => $id,
        'school_id'  => $user['schoolId'],
        'code'       => $code,
        'label'      => $finalLabel,
        'start_date' => $startDate !== '' ? $startDate : null,
        'end_date'   => $endDate !== '' ? $endDate : null,
        'is_current' => $isCurrent ? 1 : 0,
        'active'     => 1,
        'created_at' => $now,
        'updated_at' => $now,
    ]),
], 201);
