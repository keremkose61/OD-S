<?php
declare(strict_types=1);

/**
 * Runtime schema capability detector (MySQL + SQLite compatible).
 * Prevents raw SQLSTATE missing-column/missing-table errors before
 * `draft_phase2_schema_extensions.sql` is executed on target databases.
 */

function odis_schema_assert_identifier(string $name): string
{
    if (!preg_match('/^[a-zA-Z0-9_]+$/', $name)) {
        throw new InvalidArgumentException('Invalid schema identifier.');
    }
    return $name;
}

function odis_db_driver(PDO $pdo): string
{
    return strtolower((string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME));
}

function odis_schema_reset_cache(): void
{
    odis_schema_cache_store(true);
}

/**
 * @return array{tables: array<string, bool>, columns: array<string, array<string, string>>}
 */
function &odis_schema_cache_store(bool $reset = false): array
{
    static $cache = [
        'tables'  => [],
        'columns' => [],
    ];
    if ($reset) {
        $cache = ['tables' => [], 'columns' => []];
    }
    return $cache;
}

function odis_table_exists(PDO $pdo, string $table): bool
{
    $table = odis_schema_assert_identifier($table);
    $cache = &odis_schema_cache_store();
    $key = spl_object_id($pdo) . ':' . $table;
    if (array_key_exists($key, $cache['tables'])) {
        return $cache['tables'][$key];
    }

    if (odis_db_driver($pdo) === 'sqlite') {
        $stmt = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = :tbl LIMIT 1");
        $stmt->execute(['tbl' => $table]);
        return $cache['tables'][$key] = (bool) $stmt->fetchColumn();
    }

    $stmt = $pdo->prepare(
        'SELECT 1
         FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tbl
         LIMIT 1'
    );
    $stmt->execute(['tbl' => $table]);
    return $cache['tables'][$key] = (bool) $stmt->fetchColumn();
}

/**
 * Returns associative column map [column_name => column_type] for a table.
 */
function odis_table_columns(PDO $pdo, string $table): array
{
    $table = odis_schema_assert_identifier($table);
    $cache = &odis_schema_cache_store();
    $key = spl_object_id($pdo) . ':' . $table;
    if (array_key_exists($key, $cache['columns'])) {
        return $cache['columns'][$key];
    }

    if (!odis_table_exists($pdo, $table)) {
        return $cache['columns'][$key] = [];
    }

    $cols = [];
    if (odis_db_driver($pdo) === 'sqlite') {
        $stmt = $pdo->query("PRAGMA table_info(\"{$table}\")");
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $cols[(string) $row['name']] = (string) ($row['type'] ?? 'TEXT');
        }
        return $cache['columns'][$key] = $cols;
    }

    $stmt = $pdo->prepare(
        'SELECT COLUMN_NAME, COLUMN_TYPE
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tbl'
    );
    $stmt->execute(['tbl' => $table]);
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $cols[(string) $row['COLUMN_NAME']] = (string) ($row['COLUMN_TYPE'] ?? '');
    }
    return $cache['columns'][$key] = $cols;
}

function odis_column_exists(PDO $pdo, string $table, string $column): bool
{
    $cols = odis_table_columns($pdo, $table);
    return array_key_exists($column, $cols);
}

function odis_has_columns(PDO $pdo, string $table, array $columns): bool
{
    $cols = odis_table_columns($pdo, $table);
    foreach ($columns as $col) {
        if (!array_key_exists($col, $cols)) {
            return false;
        }
    }
    return true;
}

function odis_require_table(PDO $pdo, string $table, string $featureLabel): void
{
    if (!odis_table_exists($pdo, $table)) {
        json_response([
            'error'   => "{$featureLabel} için gerekli '{$table}' tablosu henüz oluşturulmamış (şema geçişi bekleniyor).",
            'code'    => 'SCHEMA_MIGRATION_REQUIRED',
            'missing' => [$table],
        ], 501);
    }
}

function odis_require_columns(PDO $pdo, string $table, array $columns, string $featureLabel): void
{
    $cols = odis_table_columns($pdo, $table);
    $missing = [];
    foreach ($columns as $col) {
        if (!array_key_exists($col, $cols)) {
            $missing[] = "{$table}.{$col}";
        }
    }
    if (!empty($missing)) {
        json_response([
            'error'   => "{$featureLabel} için gerekli veritabanı kolonları henüz uygulanmamış (şema geçişi bekleniyor).",
            'code'    => 'SCHEMA_MIGRATION_REQUIRED',
            'missing' => $missing,
        ], 501);
    }
}

function odis_require_order_cancel_workflow(PDO $pdo): void
{
    $requiredCols = [
        'cancellation_requested_by_id',
        'cancellation_requested_by_name',
        'cancellation_requested_at',
        'cancellation_decision',
        'cancellation_decision_notes',
        'cancellation_reviewed_by_id',
        'cancellation_reviewed_by_name',
        'cancellation_reviewed_at',
        'cancelled_by_name',
    ];
    odis_require_columns($pdo, 'order_records', $requiredCols, 'İptal Talep ve Onay Akışı');

    if (odis_db_driver($pdo) !== 'sqlite') {
        $cols = odis_table_columns($pdo, 'order_records');
        $statusType = strtolower((string) ($cols['status'] ?? ''));
        if (!str_contains($statusType, 'cancellation_requested')) {
            json_response([
                'error'   => 'order_records.status ENUM tanımı cancellation_requested değerini henüz içermiyor (şema geçişi bekleniyor).',
                'code'    => 'SCHEMA_MIGRATION_REQUIRED',
                'missing' => ['order_records.status(cancellation_requested)'],
            ], 501);
        }
    }
}
