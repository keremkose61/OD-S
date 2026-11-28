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

odis_require_columns($pdo, 'staff', ['role', 'phone', 'email', 'duty_day'], 'Toplu Personel Aktarımı');

$input = request_json();
$rows  = $input['staff'] ?? $input['rows'] ?? [];

if (!is_array($rows) || empty($rows)) {
    json_response(['error' => 'İçe aktarılacak geçerli personel listesi bulunamadı.'], 422);
}

$existingStmt = $pdo->prepare('SELECT name FROM staff WHERE school_id = :school_id');
$existingStmt->execute(['school_id' => $user['schoolId']]);
$existingNames = [];
foreach ($existingStmt->fetchAll(PDO::FETCH_COLUMN) as $existingName) {
    $existingNames[mb_strtolower(trim((string) $existingName), 'UTF-8')] = true;
}

$validRows = [];
$errors    = [];
$seenNames = [];

foreach ($rows as $idx => $row) {
    $lineNum   = $idx + 1;
    $fullName  = trim((string) ($row['fullName'] ?? $row['name'] ?? $row['adSoyad'] ?? ''));
    $branch    = trim((string) ($row['branch'] ?? $row['brans'] ?? 'Genel')) ?: 'Genel';
    $rawRole   = mb_strtolower(trim((string) ($row['role'] ?? $row['rol'] ?? 'teacher')), 'UTF-8');
    $phone     = trim((string) ($row['phone'] ?? $row['telefon'] ?? ''));
    $email     = trim((string) ($row['email'] ?? ''));
    $dutyDay   = trim((string) ($row['dutyDay'] ?? $row['nobetGunu'] ?? ''));
    $rawStatus = mb_strtolower(trim((string) ($row['status'] ?? $row['durum'] ?? 'active')), 'UTF-8');

    if ($fullName === '' || mb_strlen($fullName) > 190) {
        $errors[] = "Satır {$lineNum}: Personel ad soyad bilgisi eksik veya geçersiz.";
        continue;
    }

    $lowerName = mb_strtolower($fullName, 'UTF-8');
    if (isset($seenNames[$lowerName])) {
        $errors[] = "Satır {$lineNum}: Dosya içinde mükerrer personel ({$fullName}).";
        continue;
    }
    $seenNames[$lowerName] = true;

    if (isset($existingNames[$lowerName])) {
        $errors[] = "Satır {$lineNum}: {$fullName} bu okulda zaten kayıtlı.";
        continue;
    }

    $role = 'teacher';
    if ($rawRole === 'admin' || str_contains($rawRole, 'müdür') || str_contains($rawRole, 'idare')) {
        $role = 'admin';
    } elseif ($rawRole === 'counselor' || str_contains($rawRole, 'rehber') || str_contains($rawRole, 'danışman') || str_contains($rawRole, 'psikolog')) {
        $role = 'counselor';
    }

    if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors[] = "Satır {$lineNum}: Geçersiz e-posta adresi ({$email}).";
        continue;
    }

    $active = str_contains($rawStatus, 'pasif') || $rawStatus === 'passive' || $rawStatus === '0' ? 0 : 1;

    $validRows[] = [
        'id'         => 'stf_' . bin2hex(random_bytes(16)),
        'school_id'  => $user['schoolId'],
        'name'       => $fullName,
        'branch'     => mb_substr($branch, 0, 100),
        'role'       => $role,
        'role_label' => odis_role_default_label($role),
        'phone'      => $phone !== '' ? mb_substr($phone, 0, 32) : null,
        'email'      => $email !== '' ? mb_substr($email, 0, 190) : null,
        'duty_day'   => $dutyDay !== '' ? mb_substr($dutyDay, 0, 40) : null,
        'active'     => $active,
    ];
}

$importedCount = 0;
if (!empty($validRows)) {
    $manageTx = !$pdo->inTransaction();
    if ($manageTx) {
        $pdo->beginTransaction();
    }
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO staff (id, school_id, name, branch, role, role_label, phone, email, duty_day, active)
             VALUES (:id, :school_id, :name, :branch, :role, :role_label, :phone, :email, :duty_day, :active)'
        );
        foreach ($validRows as $r) {
            $stmt->execute($r);
            $importedCount++;
        }

        write_audit(
            $pdo,
            $user,
            'IMPORT_STAFF',
            'staff',
            null,
            "Toplu personel aktarımı: {$importedCount} personel eklendi."
        );

        if ($manageTx) {
            $pdo->commit();
        }
    } catch (Throwable $e) {
        if ($manageTx && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('Staff import error: ' . $e->getMessage());
        json_response(['error' => 'Toplu personel aktarımı sırasında veritabanı hatası oluştu.'], 500);
    }
}

json_response([
    'success'       => true,
    'importedCount' => $importedCount,
    'errorCount'    => count($errors),
    'errors'        => $errors,
]);
