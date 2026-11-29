<?php
declare(strict_types=1);

$file = __DIR__ . '/../../backups/odis_test_phase41_backup.sql';
$raw = file_get_contents($file);

// Strip BOM if present (FF FE)
if (substr($raw, 0, 2) === "\xFF\xFE") {
    $raw = substr($raw, 2);
}

$utf8 = mb_convert_encoding($raw, 'UTF-8', 'UTF-16LE');

echo "UTF-8 length: " . strlen($utf8) . " bytes\n";
echo "First 100 chars:\n" . substr($utf8, 0, 100) . "\n";

$pdo = new PDO("mysql:host=127.0.0.1;port=3306;dbname=odis_drill;charset=utf8mb4", 'root', '', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);

// Execute in odis_drill
$pdo->exec($utf8);
echo "SUCCESSFULLY EXECUTED IN odis_drill!\n";

$tables = $pdo->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
echo "Tables in odis_drill: " . count($tables) . "\n";
print_r($tables);
