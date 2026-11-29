<?php
declare(strict_types=1);

$file = __DIR__ . '/../../backups/odis_test_phase41_backup.sql';
$raw = file_get_contents($file);
if (substr($raw, 0, 2) === "\xFF\xFE") {
    $raw = substr($raw, 2);
}
$utf8 = mb_convert_encoding($raw, 'UTF-8', 'UTF-16LE');

// Match table inserts
preg_match_all("/INSERT INTO `([^`]+)` VALUES \((.+?)\);/s", $utf8, $matches, PREG_SET_ORDER);

$dumpCounts = [];
foreach ($matches as $m) {
    $table = $m[1];
    // Count value tuples
    $valString = $m[2];
    $count = preg_match_all("/\),\(|\)\s*$/", $valString) + 1;
    $dumpCounts[$table] = ($dumpCounts[$table] ?? 0) + $count;
}

$pdoDrill = new PDO("mysql:host=127.0.0.1;port=3306;dbname=odis_drill;charset=utf8mb4", 'root', '', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);

$drillCounts = [];
$matchWithDump = true;
foreach (['academic_years', 'admin_actions', 'audit_logs', 'classes', 'counseling_session_notes', 'login_attempts', 'observations', 'order_records', 'school_thresholds', 'schools', 'staff', 'students', 'support_cases', 'users'] as $tbl) {
    $c = (int) $pdoDrill->query("SELECT COUNT(*) FROM `{$tbl}`")->fetchColumn();
    $drillCounts[$tbl] = $c;
    $expectedInDump = $dumpCounts[$tbl] ?? 0;
    if ($c !== $expectedInDump) {
        $matchWithDump = false;
    }
}

echo json_encode([
    'dump_matches_drill_perfectly' => $matchWithDump,
    'drill_counts' => $drillCounts,
    'dump_counts' => $dumpCounts,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
