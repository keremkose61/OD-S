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

odis_require_table($pdo, 'school_thresholds', 'Okul Eşik Ayarları Sıfırlama');

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $stmt = $pdo->prepare('DELETE FROM school_thresholds WHERE school_id = :school_id');
    $stmt->execute(['school_id' => $user['schoolId']]);

    write_audit(
        $pdo,
        $user,
        'RESET_THRESHOLDS',
        'settings',
        $user['schoolId'],
        'Okula özel tekrar analiz eşikleri sistem varsayılanlarına sıfırlandı.'
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Threshold reset error: ' . $e->getMessage());
    json_response(['error' => 'Eşik değerleri sıfırlanırken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success'     => true,
    'thresholds'  => odis_default_thresholds(),
    'isDefault'   => true,
    'persisted'   => false,
    'schemaReady' => true,
]);
