/* ========================================
   ODİS — Students Module (Backend REST API Integration)
   All student reads, searches, filtering, and mutations go strictly
   through PHP REST endpoints (/backend/api/students/*).
   Zero IndexedDB reads/writes or fallback.
   ======================================== */

let _recentStudentsBySchool = {};

function stripClientSchoolId(payload) {
  if (!payload || typeof payload !== 'object') return {};
  const { schoolId, school_id, ...safePayload } = payload;
  return safePayload;
}

/**
 * Get all active students for the authenticated user's school (server-scoped).
 */
async function getAllStudents(_ignoredSchoolId, academicYearId = '') {
  const query = {};
  if (academicYearId && academicYearId !== 'all') {
    query.academic_year_id = academicYearId;
  }
  const res = await ApiClient.get('students/index.php', query);
  return Array.isArray(res?.students) ? res.students : [];
}

/**
 * Get a student by ID from backend API.
 * Returns null if 404 (not found or cross-school); rethrows all other API/network errors.
 */
async function getStudentById(id) {
  if (!id) return null;
  try {
    const res = await ApiClient.get('students/show.php', { id }, { silent: true });
    return res?.student || null;
  } catch (err) {
    if (err && err.status === 404) {
      return null;
    }
    throw err;
  }
}

/**
 * Get a student by exact student number via backend search endpoint.
 */
async function getStudentByNo(studentNo, _ignoredSchoolId, academicYearId = '') {
  const cleanNo = String(studentNo || '').trim();
  if (!cleanNo) return null;
  const students = await searchStudents(cleanNo, '', _ignoredSchoolId, academicYearId);
  return students.find(s => String(s.studentNo) === cleanNo) || null;
}

/**
 * Search and filter students strictly via backend API.
 */
async function searchStudents(query = '', classFilter = '', _ignoredSchoolId, academicYearId = '') {
  const params = {};
  if (query && String(query).trim() !== '') params.q = String(query).trim();
  if (classFilter && classFilter !== 'all') params.class = classFilter;
  if (academicYearId && academicYearId !== 'all') params.academic_year_id = academicYearId;

  const res = await ApiClient.get('students/index.php', params);
  return Array.isArray(res?.students) ? res.students : [];
}

/**
 * Get unique sorted class names from backend student list.
 */
async function getClasses(_ignoredSchoolId, academicYearId = '') {
  const students = await getAllStudents(null, academicYearId);
  const classes = [...new Set(students.map(s => s.class).filter(Boolean))];
  return classes.sort();
}

/**
 * Create a new student via POST /backend/api/students/create.php.
 * Never sends client-supplied school_id as trusted scope.
 */
async function createStudent(data) {
  const safeData = stripClientSchoolId(data);
  const payload = {
    studentNo: String(safeData.studentNo || '').trim(),
    firstName: String(safeData.firstName || '').trim(),
    lastName: String(safeData.lastName || '').trim(),
    class: String(safeData.class || safeData.className || '').trim().toUpperCase(),
    academicYearId: safeData.academicYearId ? String(safeData.academicYearId).trim() : '',
    gender: safeData.gender || '',
    birthDate: safeData.birthDate || '',
    avatarColor: safeData.avatarColor || (typeof SeedData !== 'undefined' ? SeedData.getAvatarColor(`${safeData.firstName} ${safeData.lastName}`) : '#2563eb'),
  };

  const res = await ApiClient.post('students/create.php', payload);
  return res.student;
}

/**
 * Update student info via POST /backend/api/students/update.php.
 * school_id is immutable on the backend and stripped from client payload.
 */
async function updateStudent(id, updates) {
  const safeUpdates = stripClientSchoolId(updates);
  const payload = {
    id,
    ...safeUpdates,
  };
  if (payload.class) {
    payload.class = String(payload.class).trim().toUpperCase();
  }
  const res = await ApiClient.post('students/update.php', payload);
  return res.student;
}

/**
 * Soft-delete (deactivate) a student via POST /backend/api/students/delete.php.
 */
async function deleteStudent(id) {
  return ApiClient.post('students/delete.php', { id });
}

/**
 * Batch import validated students via POST /backend/api/students/import.php.
 */
async function importStudents(students, academicYearId = '') {
  const cleanStudents = (Array.isArray(students) ? students : []).map(stripClientSchoolId);
  return ApiClient.post('students/import.php', {
    students: cleanStudents,
    academicYearId,
  });
}

/**
 * Get student details, records, observations, support cases, and admin actions from backend.
 */
async function getStudentWithStats(studentId, academicYearId = null) {
  let detail;
  try {
    detail = await ApiClient.get('students/show.php', { id: studentId }, { silent: true });
  } catch (err) {
    if (err && err.status === 404) return null;
    throw err;
  }

  const student = detail?.student;
  if (!student) return null;

  const schoolId = student.schoolId || (typeof Auth !== 'undefined' ? Auth.getCurrentSchoolId() : null);
  let targetYearId = academicYearId;
  if (!targetYearId && typeof window !== 'undefined' && window.AcademicYears) {
    try {
      targetYearId = await window.AcademicYears.getActiveYearId();
    } catch {
      targetYearId = student.academicYearId;
    }
  }

  const rawRecords = Array.isArray(detail.records) ? detail.records : [];
  const normalizeRec = (window.Records && typeof window.Records.normalizeRecord === 'function')
    ? window.Records.normalizeRecord
    : (r) => r;
  const scopedRecords = rawRecords.map(normalizeRec);
  const scopedObservations = Array.isArray(detail.observations) ? detail.observations : [];
  const scopedActions = (Array.isArray(detail.actions) ? detail.actions : []).filter(a => a && a.status !== 'cancelled');
  const rawCases = Array.isArray(detail.cases) ? detail.cases : [];

  const isCounselor = typeof Auth !== 'undefined' && typeof Auth.canViewPrivateCounselingNotes === 'function' && Auth.canViewPrivateCounselingNotes();
  const scopedSupportCases = rawCases.map(item => {
    if (isCounselor) return item;
    const { privateSessionNotes, privateNotes, ...safeCase } = item;
    return safeCase;
  });

  let filteredRecords = scopedRecords;
  let pastRecords = [];
  if (targetYearId && targetYearId !== 'all') {
    filteredRecords = scopedRecords.filter(r => r.academicYearId === targetYearId);
    pastRecords = scopedRecords.filter(r => r.academicYearId !== targetYearId);
  }

  const validFiltered = filteredRecords.filter(r => r.status !== 'cancelled');
  const activeSupportCases = scopedSupportCases.filter(sc => sc.status !== 'closed' && sc.status !== 'resolved' && sc.status !== 'unconfirmed');
  const last30Days = validFiltered.filter(r => typeof UI !== 'undefined' && UI.isWithinDays ? UI.isWithinDays(r.dateTime, 30) : false).length;
  const lastRecordDate = filteredRecords.length > 0 ? filteredRecords[0].dateTime : null;

  const categoryDist = {};
  if (typeof SeedData !== 'undefined' && Array.isArray(SeedData.CATEGORIES)) {
    SeedData.CATEGORIES.forEach(c => { categoryDist[c] = 0; });
  }
  validFiltered.forEach(r => {
    if (categoryDist[r.category] === undefined) categoryDist[r.category] = 0;
    categoryDist[r.category]++;
  });

  const status = (typeof StatusEngine !== 'undefined' && StatusEngine.calculateStatus)
    ? StatusEngine.calculateStatus(validFiltered, scopedActions, { schoolId })
    : { level: 'green', label: 'Normal Takip', icon: '🟢', reasons: [] };

  return {
    ...student,
    records: filteredRecords,
    allRecords: scopedRecords,
    pastRecords,
    activeYearId: targetYearId,
    status,
    observations: scopedObservations,
    supportCases: scopedSupportCases,
    actions: scopedActions,
    stats: {
      totalRecords: validFiltered.length,
      rawRecordsCount: filteredRecords.length,
      allTimeRecords: scopedRecords.filter(r => r.status !== 'cancelled').length,
      pastRecordsCount: pastRecords.filter(r => r.status !== 'cancelled').length,
      totalObservations: scopedObservations.length,
      activeSupportCount: activeSupportCases.length,
      last30Days,
      lastRecordDate,
      categoryDist,
    },
  };
}

/**
 * Get students with active order record counts computed strictly from backend data.
 */
async function getStudentsWithRecordCounts(_ignoredSchoolId, academicYearId = '') {
  let targetYearId = academicYearId;
  if (!targetYearId && typeof window !== 'undefined' && window.AcademicYears) {
    try {
      targetYearId = await window.AcademicYears.getActiveYearId();
    } catch {
      targetYearId = '';
    }
  }

  const recQuery = { limit: 500 };
  if (targetYearId && targetYearId !== 'all') {
    recQuery.academic_year_id = targetYearId;
  }

  const isAdmin = typeof Auth !== 'undefined' && typeof Auth.canManageSystem === 'function' && Auth.canManageSystem();
  const actionQuery = {};
  if (targetYearId && targetYearId !== 'all') {
    actionQuery.academic_year_id = targetYearId;
  }

  const [students, recRes, actionRes] = await Promise.all([
    getAllStudents(null, targetYearId),
    ApiClient.get('records/index.php', recQuery),
    isAdmin ? ApiClient.get('admin-actions/index.php', actionQuery) : Promise.resolve({ actions: [] }),
  ]);

  const schoolRecords = Array.isArray(recRes?.records) ? recRes.records : [];
  const schoolActions = Array.isArray(actionRes?.actions) ? actionRes.actions : [];

  const recordMap = {};
  schoolRecords.forEach(r => {
    if (!recordMap[r.studentId]) recordMap[r.studentId] = [];
    recordMap[r.studentId].push(r);
  });

  const actionMap = {};
  schoolActions.forEach(a => {
    if (!actionMap[a.studentId]) actionMap[a.studentId] = [];
    actionMap[a.studentId].push(a);
  });

  const schoolId = typeof Auth !== 'undefined' ? Auth.getCurrentSchoolId() : null;

  return students.map(s => {
    const sRecords = recordMap[s.id] || [];
    const sActions = actionMap[s.id] || [];
    const validRecords = sRecords.filter(r => r.status !== 'cancelled');
    const status = (typeof StatusEngine !== 'undefined' && StatusEngine.calculateStatus)
      ? StatusEngine.calculateStatus(validRecords, sActions, { schoolId })
      : { level: 'green', label: 'Normal Takip', icon: '🟢', reasons: [] };

    return {
      ...s,
      recordCount: validRecords.length,
      rawRecordCount: sRecords.length,
      status,
    };
  });
}

/**
 * Get students currently in an active support case process via backend API.
 */
async function getActiveSupportStudents() {
  if (typeof window === 'undefined' || !window.SupportCases) return [];
  const [cases, students] = await Promise.all([
    window.SupportCases.getAll({}),
    getAllStudents(),
  ]);

  const activeCases = cases.filter(c => c.status !== 'closed' && c.status !== 'resolved' && c.status !== 'unconfirmed');
  const studentMap = {};
  students.forEach(s => { studentMap[s.id] = s; });

  const activeIds = [...new Set(activeCases.map(c => c.studentId))];
  return activeIds.map(id => studentMap[id]).filter(Boolean);
}

/**
 * In-memory recently viewed student shortcuts scoped strictly to authenticated schoolId.
 */
function getRecentlyViewed() {
  const schoolId = typeof Auth !== 'undefined' ? Auth.getCurrentSchoolId() : null;
  if (!schoolId) return [];
  return _recentStudentsBySchool[schoolId] || [];
}

function addToRecentlyViewed(student) {
  const schoolId = typeof Auth !== 'undefined' ? Auth.getCurrentSchoolId() : null;
  if (!schoolId || !student || !student.id || student.schoolId !== schoolId) return;

  const current = _recentStudentsBySchool[schoolId] || [];
  const filtered = current.filter(s => s.id !== student.id);
  filtered.unshift({
    id: student.id,
    schoolId: student.schoolId,
    studentNo: student.studentNo,
    firstName: student.firstName,
    lastName: student.lastName,
    class: student.class,
    avatarColor: student.avatarColor,
  });
  _recentStudentsBySchool[schoolId] = filtered.slice(0, 8);
}

function clearRecentlyViewed() {
  _recentStudentsBySchool = {};
}

window.Students = {
  getAll: getAllStudents,
  getById: getStudentById,
  getByNo: getStudentByNo,
  create: createStudent,
  update: updateStudent,
  delete: deleteStudent,
  deactivate: deleteStudent,
  importBatch: importStudents,
  search: searchStudents,
  getClasses,
  getWithStats: getStudentWithStats,
  getWithCounts: getStudentsWithRecordCounts,
  getActiveSupport: getActiveSupportStudents,
  getRecentlyViewed,
  addToRecentlyViewed,
  clearRecentlyViewed,
};
