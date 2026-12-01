<?php
declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';

require_method('GET');
$user = require_user($pdo);
// Raporlara İdare ve Rehberlik erişebilir
require_role($user, ['admin', 'counselor']);

$schoolId = $user['schoolId'];
$academicYearId = trim((string) ($_GET['academic_year_id'] ?? ''));
$hasYearFilter = ($academicYearId !== '' && $academicYearId !== 'all');

// 1. Kategori bazında disiplin/düzen istatistikleri
$catSql = "SELECT category, COUNT(*) AS count
           FROM order_records
           WHERE school_id = :school_id AND status = 'active'";
$catParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $catSql .= ' AND academic_year_id = :ay_id';
    $catParams['ay_id'] = $academicYearId;
}
$catSql .= ' GROUP BY category ORDER BY count DESC';

$catStmt = $pdo->prepare($catSql);
$catStmt->execute($catParams);
$categoryCounts = $catStmt->fetchAll();

// 2. Sınıf bazında kayıt dağılımı
$classSql = "SELECT student_class AS className, COUNT(*) AS count
             FROM order_records
             WHERE school_id = :school_id AND status = 'active'";
$classParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $classSql .= ' AND academic_year_id = :ay_id';
    $classParams['ay_id'] = $academicYearId;
}
$classSql .= ' GROUP BY student_class ORDER BY count DESC LIMIT 10';

$classStmt = $pdo->prepare($classSql);
$classStmt->execute($classParams);
$classCounts = $classStmt->fetchAll();

// 3. Destek süreçleri durum dağılımı (Akademik yıl kapsamlı)
$caseSql = 'SELECT status, COUNT(*) AS count
            FROM support_cases
            WHERE school_id = :school_id';
$caseParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $caseSql .= ' AND academic_year_id = :ay_id';
    $caseParams['ay_id'] = $academicYearId;
}
$caseSql .= ' GROUP BY status';

$caseStmt = $pdo->prepare($caseSql);
$caseStmt->execute($caseParams);
$caseCounts = $caseStmt->fetchAll();

// 4. Son 30 günlük kayıt trendi (gün bazlı, akademik yıl kapsamlı)
$trendSql = "SELECT DATE(recorded_at) AS date, COUNT(*) AS count
             FROM order_records
             WHERE school_id = :school_id
               AND status = 'active'
               AND recorded_at >= (NOW() - INTERVAL 30 DAY)";
$trendParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $trendSql .= ' AND academic_year_id = :ay_id';
    $trendParams['ay_id'] = $academicYearId;
}
$trendSql .= ' GROUP BY DATE(recorded_at) ORDER BY date ASC';

$trendStmt = $pdo->prepare($trendSql);
$trendStmt->execute($trendParams);
$dailyTrend = $trendStmt->fetchAll();

// 5. Genel Özet Sayaçları (Akademik yıl izolasyonu uygulanmış)
$totStudentsSql = 'SELECT COUNT(*) FROM students WHERE school_id = :school_id AND active = 1';
$totStudentsParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $totStudentsSql .= ' AND academic_year_id = :ay_id';
    $totStudentsParams['ay_id'] = $academicYearId;
}
$totStudentsStmt = $pdo->prepare($totStudentsSql);
$totStudentsStmt->execute($totStudentsParams);
$totStudents = (int) $totStudentsStmt->fetchColumn();

$totRecordsSql = "SELECT COUNT(*) FROM order_records WHERE school_id = :school_id AND status = 'active'";
$totRecordsParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $totRecordsSql .= ' AND academic_year_id = :ay_id';
    $totRecordsParams['ay_id'] = $academicYearId;
}
$totRecordsStmt = $pdo->prepare($totRecordsSql);
$totRecordsStmt->execute($totRecordsParams);
$totRecords = (int) $totRecordsStmt->fetchColumn();

$todayRecordsSql = "SELECT COUNT(*) FROM order_records WHERE school_id = :school_id AND status = 'active' AND DATE(recorded_at) = CURDATE()";
$todayRecordsParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $todayRecordsSql .= ' AND academic_year_id = :ay_id';
    $todayRecordsParams['ay_id'] = $academicYearId;
}
$todayRecordsStmt = $pdo->prepare($todayRecordsSql);
$todayRecordsStmt->execute($todayRecordsParams);
$todayOrderCount = (int) $todayRecordsStmt->fetchColumn();

$repeatStudentsSql = "SELECT COUNT(*) FROM (
    SELECT student_id FROM order_records
    WHERE school_id = :school_id AND status = 'active'";
$repeatStudentsParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $repeatStudentsSql .= ' AND academic_year_id = :ay_id';
    $repeatStudentsParams['ay_id'] = $academicYearId;
}
$repeatStudentsSql .= ' GROUP BY student_id HAVING COUNT(*) > 1) AS repeated';
$repeatStudentsStmt = $pdo->prepare($repeatStudentsSql);
$repeatStudentsStmt->execute($repeatStudentsParams);
$repeatOrderStudentCount = (int) $repeatStudentsStmt->fetchColumn();

$totCasesSql = "SELECT COUNT(*) FROM support_cases WHERE school_id = :school_id AND status != 'closed'";
$totCasesParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $totCasesSql .= ' AND academic_year_id = :ay_id';
    $totCasesParams['ay_id'] = $academicYearId;
}
$totCasesStmt = $pdo->prepare($totCasesSql);
$totCasesStmt->execute($totCasesParams);
$totCases = (int) $totCasesStmt->fetchColumn();

$totObsSql = 'SELECT COUNT(*) FROM observations WHERE school_id = :school_id';
$totObsParams = ['school_id' => $schoolId];
if ($hasYearFilter) {
    $totObsSql .= ' AND academic_year_id = :ay_id';
    $totObsParams['ay_id'] = $academicYearId;
}
$totObsStmt = $pdo->prepare($totObsSql);
$totObsStmt->execute($totObsParams);
$totObs = (int) $totObsStmt->fetchColumn();

json_response([
    'summary' => [
        'totalStudents'           => $totStudents,
        'totalOrderRecords'       => $totRecords,
        'todayOrderCount'         => $todayOrderCount,
        'repeatOrderStudentCount' => $repeatOrderStudentCount,
        'activeSupportCases'      => $totCases,
        'totalObservations'       => $totObs,
        'academicYearId'          => $hasYearFilter ? $academicYearId : null,
    ],
    'categories' => $categoryCounts,
    'classes'    => $classCounts,
    'cases'      => $caseCounts,
    'trend'      => $dailyTrend,
]);
