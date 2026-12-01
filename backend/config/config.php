<?php
declare(strict_types=1);

// SECURITY: Never reveal internal path, file names or configuration details in error responses.
$env = strtolower(trim((string) (getenv('ODIS_ENV') ?: ($_SERVER['ODIS_ENV'] ?? ''))));
$targetConfigFile = match ($env) {
    'demo'  => __DIR__ . '/config.demo.php',
    'test'  => __DIR__ . '/config.test.php',
    default => __DIR__ . '/config.local.php',
};

if (!is_file($targetConfigFile)) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    echo json_encode(['error' => 'Servis geçici olarak kullanılamıyor.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$config = require $targetConfigFile;
if (!is_array($config) || empty($config['database']['name']) || !isset($config['database']['username'])) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    echo json_encode(['error' => 'Servis geçici olarak kullanılamıyor.'], JSON_UNESCAPED_UNICODE);
    exit;
}

// Fail-safe tripwire: Demo or test mode must never accidentally connect to live `odis`.
if ($env === 'demo' && $config['database']['name'] !== 'odis_demo') {
    error_log('[ODIS security tripwire] Demo mode attempted non-demo database connection.');
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Güvenlik politikası gereği demo ortamı doğrulanamadı.'], JSON_UNESCAPED_UNICODE);
    exit;
}
if ($env === 'test' && $config['database']['name'] !== 'odis_test') {
    error_log('[ODIS security tripwire] Test mode attempted non-test database connection.');
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Güvenlik politikası gereği test ortamı doğrulanamadı.'], JSON_UNESCAPED_UNICODE);
    exit;
}

return $config;
