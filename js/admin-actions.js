/* ========================================
   ODİS — Admin Actions Module (PHP REST API)
   Administrative action operations backed strictly by PHP endpoints.
   Zero IndexedDB fallback; school_id derived solely from server session.
   ======================================== */

/**
 * Create a new admin action via POST /backend/api/admin-actions/create.php.
 */
async function createAction(data) {
  const safeData = { ...(data || {}) };
  delete safeData.schoolId;
  delete safeData.school_id;

  const payload = {
    studentId: String(safeData.studentId || '').trim(),
    actionType: String(safeData.actionType || '').trim(),
    description: safeData.description ? String(safeData.description).trim() : '',
    date: safeData.date || new Date().toISOString(),
  };

  const res = await ApiClient.post('admin-actions/create.php', payload);
  return res.action;
}

/**
 * Get all admin actions via GET /backend/api/admin-actions/index.php.
 */
async function getAllActions(arg1 = {}, arg2 = {}) {
  let filters = {};
  if (arg1 && typeof arg1 === 'object') {
    filters = arg1;
  } else if (arg2 && typeof arg2 === 'object') {
    filters = arg2;
  }

  const query = {
    limit: filters.limit ? Math.min(200, Math.max(1, Number(filters.limit))) : 200,
  };
  if (filters.academicYearId && filters.academicYearId !== 'all') {
    query.academic_year_id = filters.academicYearId;
  }
  if (filters.studentId) {
    query.student_id = filters.studentId;
  }

  const res = await ApiClient.get('admin-actions/index.php', query);
  return Array.isArray(res?.actions) ? res.actions : [];
}

/**
 * Get actions for a specific student via GET /backend/api/admin-actions/index.php.
 */
async function getStudentActions(studentId) {
  if (!studentId) return [];
  const res = await ApiClient.get('admin-actions/index.php', {
    student_id: studentId,
    limit: 200,
  });
  return Array.isArray(res?.actions) ? res.actions : [];
}

/**
 * Get pending action count (actions in the last 7 days).
 */
async function getPendingCount() {
  const all = await getAllActions({ limit: 200 });
  return all.filter(a => UI.isWithinDays(a.date, 7)).length;
}

/**
 * Update an existing admin action via POST /backend/api/admin-actions/update.php.
 */
async function updateAction(actionId, updates = {}) {
  const safeUpdates = { ...(updates || {}) };
  delete safeUpdates.schoolId;
  delete safeUpdates.school_id;
  const payload = {
    actionId: String(actionId || '').trim(),
    ...safeUpdates,
  };
  const res = await ApiClient.post('admin-actions/update.php', payload);
  return res.action;
}

/**
 * Cancel an admin action (soft-delete) via POST /backend/api/admin-actions/cancel.php.
 */
async function cancelAction(actionId, reason = '') {
  return ApiClient.post('admin-actions/cancel.php', {
    actionId: String(actionId || '').trim(),
    reason: String(reason || '').trim(),
  });
}

// Public API
window.AdminActions = {
  create: createAction,
  getAll: getAllActions,
  getStudentActions,
  getPendingCount,
  update: updateAction,
  cancel: cancelAction,
};
