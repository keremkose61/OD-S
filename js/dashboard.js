/* ========================================
   ODİS v3 — Dashboard Module (PHP REST API)
   Executive metrics served strictly by backend API endpoints.
   Zero IndexedDB fallback.
   ======================================== */

/**
 * Load dashboard stats for current authenticated school and optional academic year.
 * Admin and Counselor use GET /backend/api/reports/index.php; Teachers only fetch permitted summaries.
 */
async function loadDashboardStats(_ignoredSchoolId, academicYearId = '') {
  let targetYearId = academicYearId;
  if (!targetYearId && typeof window !== 'undefined' && window.AcademicYears) {
    try {
      targetYearId = await window.AcademicYears.getActiveYearId();
    } catch {
      targetYearId = '';
    }
  }

  const canAccessReports = typeof Auth !== 'undefined' && typeof Auth.hasRole === 'function'
    ? (Auth.hasRole('admin') || Auth.hasRole('counselor'))
    : false;

  if (canAccessReports) {
    const query = {};
    if (targetYearId && targetYearId !== 'all') {
      query.academic_year_id = targetYearId;
    }

    const report = await ApiClient.get('reports/index.php', query);
    const summary = report?.summary || {};

    return {
      todayOrderCount: Number(summary.todayOrderCount ?? 0),
      repeatOrderCount: Number(summary.repeatOrderStudentCount ?? 0),
      activeSupportCount: Number(summary.activeSupportCases ?? 0),
      totalObservations: Number(summary.totalObservations ?? 0),
      totalStudents: Number(summary.totalStudents ?? 0),
      totalOrderRecords: Number(summary.totalOrderRecords ?? 0),
      categories: Array.isArray(report?.categories) ? report.categories : [],
      classes: Array.isArray(report?.classes) ? report.classes : [],
      cases: Array.isArray(report?.cases) ? report.cases : [],
      trend: Array.isArray(report?.trend) ? report.trend : [],
      academicYearId: summary.academicYearId ?? (targetYearId || null),
    };
  }

  const [todayOrderCount, repeatOrderCount, allObservations] = await Promise.all([
    Records.getTodayCount(),
    Records.getRepeatCount(),
    Observations.getAll({ academicYearId: targetYearId }),
  ]);

  return {
    todayOrderCount,
    repeatOrderCount,
    activeSupportCount: null,
    totalObservations: allObservations.length,
    totalStudents: null,
    totalOrderRecords: null,
    categories: [],
    classes: [],
    cases: [],
    trend: [],
    academicYearId: targetYearId || null,
  };
}

/**
 * Get filtered records for the dashboard table via backend API.
 */
async function getFilteredRecords(filters = {}) {
  const safeFilters = { ...(filters || {}) };
  delete safeFilters.schoolId;
  delete safeFilters.school_id;
  return Records.getRecentWithStudents(50, safeFilters);
}

/**
 * Get active guidance and support list with student data via backend API.
 */
async function getActiveSupportList() {
  return SupportCases.getActiveWithStudents();
}

// Public API
window.Dashboard = {
  loadStats: loadDashboardStats,
  getFilteredRecords,
  getActiveSupportList,
  getAttentionList: getActiveSupportList,
};
