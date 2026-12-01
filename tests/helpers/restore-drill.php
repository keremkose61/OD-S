<?php
declare(strict_types=1);

/**
 * ODİS — Phase 4.2: Bağımsız Geri Yükleme ve Veri Bütünlüğü Karşılaştırma Aracı
 * Hedef Veritabanı: odis_drill (STRICTLY ISOLATED)
 * Kaynak Veritabanı: odis_test
 * Canlı veritabanına (odis) KESİNLİKLE DOKUNMAZ.
 */

$host = '127.0.0.1';
$port = 3306;
$user = 'root';
$pass = '';

$action = $argv[1] ?? 'status';

try {
    $pdoRoot = new PDO("mysql:host={$host};port={$port};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    if ($action === 'create_drill_db') {
        $pdoRoot->exec("CREATE DATABASE IF NOT EXISTS `odis_drill` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;");
        echo json_encode(['success' => true, 'message' => 'odis_drill database created successfully']);
        exit;
    }

    if ($action === 'compare_databases') {
        $pdoTest = new PDO("mysql:host={$host};port={$port};dbname=odis_test;charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdoDrill = new PDO("mysql:host={$host};port={$port};dbname=odis_drill;charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        $tablesTest = $pdoTest->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
        $tablesDrill = $pdoDrill->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);

        sort($tablesTest);
        sort($tablesDrill);

        $tablesMatch = ($tablesTest === $tablesDrill);

        $tableComparisons = [];
        $allCountsMatch = true;
        $allChecksumsMatch = true;

        foreach ($tablesTest as $table) {
            $countTest = (int) $pdoTest->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn();
            $countDrill = (int) $pdoDrill->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn();

            // CHECKSUM TABLE if supported or row count comparison
            $chkTest = $pdoTest->query("CHECKSUM TABLE `{$table}`")->fetch();
            $chkDrill = $pdoDrill->query("CHECKSUM TABLE `{$table}`")->fetch();

            $match = ($countTest === $countDrill);
            if (!$match) $allCountsMatch = false;

            $chkMatch = ($chkTest['Checksum'] === $chkDrill['Checksum']);
            if (!$chkMatch) $allChecksumsMatch = false;

            $tableComparisons[$table] = [
                'count_test' => $countTest,
                'count_drill' => $countDrill,
                'counts_match' => $match,
                'checksum_test' => $chkTest['Checksum'] ?? null,
                'checksum_drill' => $chkDrill['Checksum'] ?? null,
                'checksum_match' => $chkMatch,
            ];
        }

        echo json_encode([
            'success' => true,
            'tables_match' => $tablesMatch,
            'total_tables_test' => count($tablesTest),
            'total_tables_drill' => count($tablesDrill),
            'all_counts_match' => $allCountsMatch,
            'all_checksums_match' => $allChecksumsMatch,
            'tables' => $tableComparisons,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'drop_drill_db') {
        $pdoRoot->exec("DROP DATABASE IF EXISTS `odis_drill`;");
        echo json_encode(['success' => true, 'message' => 'odis_drill database dropped successfully']);
        exit;
    }

    echo json_encode(['error' => 'Unknown action']);
} catch (Throwable $e) {
    echo json_encode(['error' => $e->getMessage()]);
    exit(1);
}
