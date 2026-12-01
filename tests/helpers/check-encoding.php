<?php
declare(strict_types=1);

$file = __DIR__ . '/../../backups/odis_test_phase41_backup.sql';
$fp = fopen($file, 'rb');
$bytes = fread($fp, 32);
fclose($fp);

echo "First 32 bytes hex:\n" . bin2hex($bytes) . "\n";
echo "ASCII text with nulls removed:\n" . str_replace("\0", '', $bytes) . "\n";
