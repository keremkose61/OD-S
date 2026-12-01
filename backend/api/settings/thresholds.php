<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/schema.php';
require_once __DIR__ . '/../../src/helpers.php';

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    json_response(['error' => 'Desteklenmeyen istek yöntemi.'], 405);
}

if ($method === 'GET') {
    $user = require_user($pdo);
    $defaults = odis_default_thresholds();

    if (!odis_table_exists($pdo, 'school_thresholds')) {
        json_response([
            'thresholds'  => $defaults,
            'isDefault'   => true,
            'persisted'   => false,
            'schemaReady' => false,
        ]);
    }

    $stmt = $pdo->prepare('SELECT * FROM school_thresholds WHERE school_id = :school_id LIMIT 1');
    $stmt->execute(['school_id' => $user['schoolId']]);
    $row = $stmt->fetch();

    json_response([
        'thresholds'  => odis_format_thresholds_row($row ?: null),
        'isDefault'   => !$row,
        'persisted'   => (bool) $row,
        'schemaReady' => true,
        'updatedAt'   => $row['updated_at'] ?? null,
    ]);
}

// POST: Yalnızca yönetici CSRF korumalı biçimde eşik değerlerini kalıcı günceller
require_csrf();
$user = require_user($pdo);
require_role($user, ['admin']);

odis_require_table($pdo, 'school_thresholds', 'Okul Eşik Ayarları');

$input    = request_json();
$defaults = odis_default_thresholds();
$raw      = isset($input['thresholds']) && is_array($input['thresholds']) ? $input['thresholds'] : $input;

$vals = [];
foreach ($defaults as $field => $defVal) {
    if (!array_key_exists($field, $raw)) {
        $vals[$field] = $defVal;
        continue;
    }
    if (!is_numeric($raw[$field])) {
        json_response(['error' => "Geçersiz sayısal eşik değeri: {$field}."], 422);
    }
    $vals[$field] = (int) $raw[$field];
}

if ($vals['greenMaxDays30'] < 0 || $vals['greenMaxDays30'] > 50) {
    json_response(['error' => 'Yeşil seviye maksimum kayıt sınırı 0 ile 50 arasında olmalıdır.'], 422);
}
if ($vals['orangeMinDays30'] <= $vals['greenMaxDays30'] || $vals['orangeMaxDays30'] < $vals['orangeMinDays30']) {
    json_response(['error' => 'Turuncu eşik aralığı yeşil üst sınırından büyük olmalıdır.'], 422);
}
if ($vals['redMinDays30'] <= $vals['orangeMaxDays30'] || $vals['redMinDays30'] > 200) {
    json_response(['error' => 'Kırmızı eşik alt sınırı turuncu üst sınırından büyük (en fazla 200) olmalıdır.'], 422);
}
if ($vals['orangeSameCatDays'] < 1 || $vals['redSameCatDays'] < $vals['orangeSameCatDays'] || $vals['redSameCatDays'] > 365) {
    json_response(['error' => 'Kategori pencere gün sayıları tutarlı ve 1-365 gün aralığında olmalıdır.'], 422);
}
if ($vals['orangeSameCatCount'] < 1 || $vals['redSameCatCount'] <= $vals['orangeSameCatCount'] || $vals['redSameCatCount'] > 100) {
    json_response(['error' => 'Kırmızı aynı kategori tekrar sayısı turuncudan büyük olmalıdır.'], 422);
}
if ($vals['postAdminWindowDays'] < 1 || $vals['postAdminWindowDays'] > 365) {
    json_response(['error' => 'İdari işlem sonrası izleme penceresi 1-365 gün arasında olmalıdır.'], 422);
}

$manageTx = !$pdo->inTransaction();
if ($manageTx) {
    $pdo->beginTransaction();
}

try {
    $existStmt = $pdo->prepare('SELECT id FROM school_thresholds WHERE school_id = :school_id LIMIT 1');
    $existStmt->execute(['school_id' => $user['schoolId']]);
    $existingId = $existStmt->fetchColumn();

    if ($existingId) {
        $upd = $pdo->prepare(
            'UPDATE school_thresholds
             SET green_max_days_30 = :g30,
                 orange_min_days_30 = :omin30,
                 orange_max_days_30 = :omax30,
                 orange_same_cat_days = :ocat_d,
                 orange_same_cat_count = :ocat_c,
                 red_min_days_30 = :rmin30,
                 red_same_cat_days = :rcat_d,
                 red_same_cat_count = :rcat_c,
                 post_admin_window_days = :post_w,
                 updated_by_id = :uid,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND school_id = :school_id'
        );
        $upd->execute([
            'g30'       => $vals['greenMaxDays30'],
            'omin30'    => $vals['orangeMinDays30'],
            'omax30'    => $vals['orangeMaxDays30'],
            'ocat_d'    => $vals['orangeSameCatDays'],
            'ocat_c'    => $vals['orangeSameCatCount'],
            'rmin30'    => $vals['redMinDays30'],
            'rcat_d'    => $vals['redSameCatDays'],
            'rcat_c'    => $vals['redSameCatCount'],
            'post_w'    => $vals['postAdminWindowDays'],
            'uid'       => $user['id'],
            'id'        => $existingId,
            'school_id' => $user['schoolId'],
        ]);
    } else {
        $newId = 'thr_' . bin2hex(random_bytes(16));
        $ins = $pdo->prepare(
            'INSERT INTO school_thresholds (
                id, school_id, green_max_days_30, orange_min_days_30, orange_max_days_30,
                orange_same_cat_days, orange_same_cat_count, red_min_days_30,
                red_same_cat_days, red_same_cat_count, post_admin_window_days, updated_by_id
             ) VALUES (
                :id, :school_id, :g30, :omin30, :omax30, :ocat_d, :ocat_c, :rmin30, :rcat_d, :rcat_c, :post_w, :uid
             )'
        );
        $ins->execute([
            'id'        => $newId,
            'school_id' => $user['schoolId'],
            'g30'       => $vals['greenMaxDays30'],
            'omin30'    => $vals['orangeMinDays30'],
            'omax30'    => $vals['orangeMaxDays30'],
            'ocat_d'    => $vals['orangeSameCatDays'],
            'ocat_c'    => $vals['orangeSameCatCount'],
            'rmin30'    => $vals['redMinDays30'],
            'rcat_d'    => $vals['redSameCatDays'],
            'rcat_c'    => $vals['redSameCatCount'],
            'post_w'    => $vals['postAdminWindowDays'],
            'uid'       => $user['id'],
        ]);
    }

    write_audit(
        $pdo,
        $user,
        'UPDATE_THRESHOLDS',
        'settings',
        $user['schoolId'],
        "Tekrar analiz eşik ayarları güncellendi (Yeşil<= {$vals['greenMaxDays30']}, Turuncu {$vals['orangeMinDays30']}-{$vals['orangeMaxDays30']}, Kırmızı>={$vals['redMinDays30']})."
    );

    if ($manageTx) {
        $pdo->commit();
    }
} catch (Throwable $e) {
    if ($manageTx && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Threshold save error: ' . $e->getMessage());
    json_response(['error' => 'Eşik değerleri kaydedilirken veritabanı hatası oluştu.'], 500);
}

json_response([
    'success'     => true,
    'thresholds'  => $vals,
    'isDefault'   => false,
    'persisted'   => true,
    'schemaReady' => true,
]);
