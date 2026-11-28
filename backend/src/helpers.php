<?php
declare(strict_types=1);

/**
 * Shared domain validation, formatting, and normalization helpers
 * for ODİS PHP REST API endpoints.
 */

function odis_validate_ymd(string $dateStr): bool
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateStr)) {
        return false;
    }
    $dt = DateTimeImmutable::createFromFormat('!Y-m-d', $dateStr);
    return $dt !== false && $dt->format('Y-m-d') === $dateStr;
}

function odis_role_default_label(string $role): string
{
    return match ($role) {
        'admin'     => 'İdareci / Müdür Yrd.',
        'counselor' => 'Rehberlik Servisi',
        default     => 'Öğretmen',
    };
}

function odis_derive_staff_role(array $row): string
{
    $explicit = strtolower(trim((string) ($row['role'] ?? '')));
    if (in_array($explicit, ['teacher', 'counselor', 'admin'], true)) {
        return $explicit;
    }
    $label = mb_strtolower((string) ($row['role_label'] ?? $row['roleLabel'] ?? ''), 'UTF-8');
    if (str_contains($label, 'rehber') || str_contains($label, 'psikolog') || str_contains($label, 'danışman')) {
        return 'counselor';
    }
    if (str_contains($label, 'müdür') || str_contains($label, 'idare')) {
        return 'admin';
    }
    return 'teacher';
}

function odis_format_staff_row(array $row, bool $extended = false): array
{
    $role = odis_derive_staff_role($row);
    $active = ((int) ($row['active'] ?? 1)) === 1;
    $name = (string) ($row['name'] ?? '');

    return [
        'id'        => (string) $row['id'],
        'schoolId'  => (string) ($row['schoolId'] ?? $row['school_id'] ?? ''),
        'userId'    => isset($row['userId']) ? (int) $row['userId'] : (isset($row['user_id']) && $row['user_id'] !== null ? (int) $row['user_id'] : null),
        'fullName'  => $name,
        'name'      => $name,
        'branch'    => (string) ($row['branch'] ?? 'Genel'),
        'role'      => $role,
        'roleLabel' => (string) ($row['roleLabel'] ?? $row['role_label'] ?? odis_role_default_label($role)),
        'phone'     => $extended ? ($row['phone'] ?? '') : '',
        'email'     => $extended ? ($row['email'] ?? '') : '',
        'dutyDay'   => $extended ? ($row['dutyDay'] ?? $row['duty_day'] ?? '') : '',
        'status'    => $active ? 'active' : 'passive',
        'active'    => $active ? 1 : 0,
        'createdAt' => $row['createdAt'] ?? $row['created_at'] ?? null,
        'updatedAt' => $row['updatedAt'] ?? $row['updated_at'] ?? null,
    ];
}

function odis_format_academic_year_row(array $row): array
{
    $code = (string) ($row['code'] ?? '');
    $label = (string) ($row['label'] ?? "{$code} Eğitim-Öğretim Yılı");
    $isCurrent = ((int) ($row['isCurrent'] ?? $row['is_current'] ?? 0)) === 1;
    $active = ((int) ($row['active'] ?? 1)) === 1;

    return [
        'id'        => (string) $row['id'],
        'schoolId'  => (string) ($row['schoolId'] ?? $row['school_id'] ?? ''),
        'code'      => $code,
        'label'     => $label,
        'name'      => $label,
        'startDate' => $row['startDate'] ?? $row['start_date'] ?? null,
        'endDate'   => $row['endDate'] ?? $row['end_date'] ?? null,
        'isCurrent' => $isCurrent,
        'active'    => $active,
        'createdAt' => $row['createdAt'] ?? $row['created_at'] ?? null,
        'updatedAt' => $row['updatedAt'] ?? $row['updated_at'] ?? null,
    ];
}

function odis_default_thresholds(): array
{
    return [
        'greenMaxDays30'      => 2,
        'orangeMinDays30'     => 3,
        'orangeMaxDays30'     => 5,
        'orangeSameCatDays'   => 14,
        'orangeSameCatCount'  => 3,
        'redMinDays30'        => 6,
        'redSameCatDays'      => 30,
        'redSameCatCount'     => 5,
        'postAdminWindowDays' => 30,
    ];
}

function odis_format_thresholds_row(?array $row): array
{
    $defaults = odis_default_thresholds();
    if (!$row) {
        return $defaults;
    }

    return [
        'greenMaxDays30'      => (int) ($row['green_max_days_30'] ?? $defaults['greenMaxDays30']),
        'orangeMinDays30'     => (int) ($row['orange_min_days_30'] ?? $defaults['orangeMinDays30']),
        'orangeMaxDays30'     => (int) ($row['orange_max_days_30'] ?? $defaults['orangeMaxDays30']),
        'orangeSameCatDays'   => (int) ($row['orange_same_cat_days'] ?? $defaults['orangeSameCatDays']),
        'orangeSameCatCount'  => (int) ($row['orange_same_cat_count'] ?? $defaults['orangeSameCatCount']),
        'redMinDays30'        => (int) ($row['red_min_days_30'] ?? $defaults['redMinDays30']),
        'redSameCatDays'      => (int) ($row['red_same_cat_days'] ?? $defaults['redSameCatDays']),
        'redSameCatCount'     => (int) ($row['red_same_cat_count'] ?? $defaults['redSameCatCount']),
        'postAdminWindowDays' => (int) ($row['post_admin_window_days'] ?? $defaults['postAdminWindowDays']),
    ];
}
