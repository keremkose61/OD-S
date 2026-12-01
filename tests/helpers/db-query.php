<?php
declare(strict_types=1);

require_once __DIR__ . '/../../backend/src/Database.php';
$config = require __DIR__ . '/../../backend/config/config.test.php';

$action = $argv[1] ?? '';
$arg = $argv[2] ?? '';

try {
    $pdo = Database::connection($config);

    if ($action === 'count_secret_audit') {
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM audit_logs WHERE details LIKE :query');
        $stmt->execute([':query' => '%' . $arg . '%']);
        echo json_encode(['count' => (int)$stmt->fetchColumn()]);
    } elseif ($action === 'get_student_school') {
        $stmt = $pdo->prepare('SELECT school_id FROM students WHERE id = :id');
        $stmt->execute([':id' => $arg]);
        echo json_encode(['schoolId' => $stmt->fetchColumn()]);
    } elseif ($action === 'list_tables') {
        $stmt = $pdo->query('SHOW TABLES');
        echo json_encode(['tables' => $stmt->fetchAll(PDO::FETCH_COLUMN)]);
    } elseif ($action === 'table_columns') {
        $stmt = $pdo->prepare('DESCRIBE `' . str_replace('`', '', $arg) . '`');
        $stmt->execute();
        echo json_encode(['columns' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    } else {
        echo json_encode(['error' => 'Unknown action']);
    }
} catch (Throwable $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
