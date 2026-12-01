/* ========================================
   ODİS — Order Records, Observations & Support Cases (Backend REST API Integration)
   All operations run strictly through PHP REST API endpoints via ApiClient.
   Zero IndexedDB reads/writes or fallback.
   ======================================== */

function mapStudentFields(row) {
  if (!row) return null;
  if (row.student) return row.student;
  if (!row.firstName && !row.lastName && !row.studentNo) return null;
  return {
    id: row.studentId,
    schoolId: row.schoolId,
    studentNo: row.studentNo || '',
    firstName: row.firstName || '',
    lastName: row.lastName || '',
    class: row.studentClass || '',
  };
}

function normalizeOrderRecord(r) {
  if (!r || typeof r !== 'object') return r;
  const normalized = { ...r };

  const hasCancelReqData =
    r.status === 'cancellation_requested' ||
    Boolean(r.cancellationRequestedBy) ||
    Boolean(r.cancellationRequestedAt) ||
    Boolean(r.cancelReason);

  if (!normalized.cancellationRequest && hasCancelReqData) {
    normalized.cancellationRequest = {
      reason: r.cancelReason || '',
      requestedBy: r.cancellationRequestedBy || r.createdBy || '',
      requestedAt: r.cancellationRequestedAt || '',
    };
  }

  const hasApprovalData =
    Boolean(r.cancellationDecision) ||
    Boolean(r.cancellationDecisionNotes) ||
    Boolean(r.cancellationReviewedBy) ||
    Boolean(r.cancelledBy) ||
    r.status === 'cancelled';

  if (!normalized.cancellationApproval && hasApprovalData) {
    normalized.cancellationApproval = {
      decision: r.cancellationDecision || (r.status === 'cancelled' ? 'approved' : ''),
      notes: r.cancellationDecisionNotes || r.cancelReason || '',
      approvedBy: r.cancellationReviewedBy || r.cancelledBy || '',
      approvedAt: r.cancellationReviewedAt || r.cancelledAt || '',
    };
  }

  return normalized;
}

/* ============================================================
   1. DÜZEN MODÜLÜ (Okul Kuralı & Kılık-Kıyafet Kayıtları)
   ============================================================ */

/**
 * Preview check for same-day duplicate order records via backend API.
 * Authoritative enforcement also occurs on POST /backend/api/records/create.php (HTTP 409).
 */
async function checkSameDayDuplicate(studentId, category) {
  if (!studentId || !category) return null;
  const res = await ApiClient.get('records/index.php', {
    student_id: studentId,
    category,
    status: 'active',
    limit: 50,
  });
  const records = Array.isArray(res?.records) ? res.records.map(normalizeOrderRecord) : [];
  return records.find(r => typeof UI !== 'undefined' && UI.isToday ? UI.isToday(r.dateTime) : false) || null;
}

/**
 * Check multiple categories for same-day duplicates via backend API.
 */
async function checkMultiDuplicates(studentId, categories = []) {
  const uniqueCategories = [...new Set((Array.isArray(categories) ? categories : []).map(c => String(c || '').trim()).filter(Boolean))];
  if (!studentId || uniqueCategories.length === 0) return [];
  const res = await ApiClient.get('records/index.php', {
    student_id: studentId,
    status: 'active',
    limit: 100,
  });
  const records = Array.isArray(res?.records) ? res.records.map(normalizeOrderRecord) : [];
  const duplicates = [];

  for (const cat of uniqueCategories) {
    const existing = records.find(r =>
      r.category === cat &&
      (typeof UI !== 'undefined' && UI.isToday ? UI.isToday(r.dateTime) : false)
    );
    if (existing) {
      duplicates.push({ category: cat, record: existing });
    }
  }
  return duplicates;
}

/**
 * Create a new order record via POST /backend/api/records/create.php.
 * Server enforces school isolation, category validation, and duplicate detection (409).
 */
async function createOrderRecord(data) {
  const payload = {
    studentId: data.studentId,
    category: data.category,
    description: data.description || '',
    dateTime: data.dateTime || '',
    academicYearId: data.academicYearId || '',
    isDuplicateConfirmed: Boolean(data.isDuplicateConfirmed),
    duplicateReason: data.duplicateReason || '',
  };
  const res = await ApiClient.post('records/create.php', payload);
  return normalizeOrderRecord(res.record);
}

/**
 * Create multiple category records sequentially via backend API (deduplicated).
 */
async function createBatchOrderRecords(data) {
  const rawCats = Array.isArray(data.categories) ? data.categories : [data.category];
  const categories = [...new Set(rawCats.map(c => String(c || '').trim()).filter(Boolean))];
  const results = [];

  for (const cat of categories) {
    const rec = await createOrderRecord({
      ...data,
      category: cat,
      duplicateReason: (data.categoryReasons && data.categoryReasons[cat]) || data.duplicateReason || '',
    });
    results.push(rec);
  }
  return results;
}

/**
 * Direct admin cancellation (soft-delete) via POST /backend/api/records/cancel.php.
 */
async function cancelOrderRecord(recordId, reason = '') {
  return ApiClient.post('records/cancel.php', { recordId, reason });
}

/**
 * Submit a teacher/admin cancellation request via POST /backend/api/records/request-cancel.php.
 */
async function requestRecordCancellation(recordId, reason = '') {
  return ApiClient.post('records/request-cancel.php', {
    recordId: String(recordId || '').trim(),
    reason: String(reason || '').trim(),
  });
}

/**
 * Admin cancellation review workflow via POST /backend/api/records/review-cancel.php.
 */
async function reviewRecordCancellation(recordId, decisionOrApproved, notes = '') {
  let decision = decisionOrApproved;
  if (typeof decisionOrApproved === 'boolean') {
    decision = decisionOrApproved ? 'approved' : 'rejected';
  }
  return ApiClient.post('records/review-cancel.php', {
    recordId: String(recordId || '').trim(),
    decision: String(decision || '').trim(),
    notes: String(notes || '').trim(),
  });
}

/**
 * Update an order record via POST /backend/api/records/update.php.
 */
async function updateOrderRecord(recordId, updates = {}) {
  const safeUpdates = { ...(updates || {}) };
  delete safeUpdates.schoolId;
  delete safeUpdates.school_id;
  const payload = {
    recordId: String(recordId || '').trim(),
    ...safeUpdates,
  };
  const res = await ApiClient.post('records/update.php', payload);
  return res.record;
}

/**
 * List pending cancellation requests via GET /backend/api/records/index.php?status=cancellation_requested.
 */
async function getPendingCancellationRequests() {
  return getAllOrderRecords({ status: 'cancellation_requested', limit: 200 });
}

/**
 * Get records created by the currently authenticated user.
 */
async function getMyOrderRecords(_ignoredUserName, _ignoredSchoolId, limit = 20) {
  const res = await ApiClient.get('records/index.php', {
    mine: 1,
    limit,
  });
  return Array.isArray(res?.records) ? res.records.map(normalizeOrderRecord) : [];
}

/**
 * Query order records with server-side multi-criteria filtering.
 */
async function getAllOrderRecords(filters = {}) {
  const query = {
    limit: filters.limit || 500,
  };

  if (filters.includeCancelled) query.include_cancelled = 1;
  if (filters.status) query.status = filters.status;
  if (filters.academicYearId && filters.academicYearId !== 'all') query.academic_year_id = filters.academicYearId;
  if (filters.studentId) query.student_id = filters.studentId;
  if (filters.category && filters.category !== 'all') query.category = filters.category;
  if (filters.createdBy && filters.createdBy !== 'all') query.created_by = filters.createdBy;
  if (filters.class && filters.class !== 'all') query.class = filters.class;
  if (filters.dateFrom) query.date_from = filters.dateFrom;
  if (filters.dateTo) query.date_to = filters.dateTo;
  if (filters.repeatCondition === 'repeat_only') query.repeat_only = 1;
  if (filters.query) query.q = filters.query;

  const res = await ApiClient.get('records/index.php', query);
  return Array.isArray(res?.records) ? res.records.map(normalizeOrderRecord) : [];
}

async function getStudentOrderRecords(studentId) {
  if (!studentId) return [];
  const res = await ApiClient.get('records/index.php', {
    student_id: studentId,
    include_cancelled: 1,
    limit: 200,
  });
  return Array.isArray(res?.records) ? res.records.map(normalizeOrderRecord) : [];
}

async function getTodayOrderCount(_ignoredSchoolId, academicYearId = '') {
  const records = await getAllOrderRecords({ academicYearId, status: 'active' });
  return records.filter(r => typeof UI !== 'undefined' && UI.isToday ? UI.isToday(r.dateTime) : false).length;
}

async function getRepeatOrderStudentCount(_ignoredSchoolId, academicYearId = '') {
  const records = await getAllOrderRecords({ academicYearId, status: 'active' });
  const countMap = {};
  records.forEach(r => {
    countMap[r.studentId] = (countMap[r.studentId] || 0) + 1;
  });
  return Object.values(countMap).filter(c => c > 1).length;
}

async function getRecentOrderRecordsWithStudents(limit = 10, filters = {}) {
  const records = await getAllOrderRecords({ ...filters, limit });
  return records.slice(0, limit).map(r => ({
    ...r,
    student: mapStudentFields(r),
  }));
}

async function getRecordsByClass(_ignoredSchoolId, academicYearId = '') {
  const records = await getAllOrderRecords({ academicYearId, status: 'active' });
  const byClass = {};
  records.forEach(r => {
    if (r.studentClass) {
      byClass[r.studentClass] = (byClass[r.studentClass] || 0) + 1;
    }
  });
  return byClass;
}

async function getRecordsByCategory(_ignoredSchoolId, academicYearId = '') {
  const records = await getAllOrderRecords({ academicYearId, status: 'active' });
  const byCategory = {};
  if (typeof SeedData !== 'undefined' && Array.isArray(SeedData.CATEGORIES)) {
    SeedData.CATEGORIES.forEach(c => { byCategory[c] = 0; });
  }
  records.forEach(r => {
    if (byCategory[r.category] === undefined) byCategory[r.category] = 0;
    byCategory[r.category]++;
  });
  return byCategory;
}

window.Records = {
  normalizeRecord: normalizeOrderRecord,
  create: createOrderRecord,
  createBatch: createBatchOrderRecords,
  update: updateOrderRecord,
  cancel: cancelOrderRecord,
  checkSameDayDuplicate,
  checkMultiDuplicates,
  requestCancellation: requestRecordCancellation,
  reviewCancellation: reviewRecordCancellation,
  getPendingCancellations: getPendingCancellationRequests,
  getMyRecords: getMyOrderRecords,
  getAll: getAllOrderRecords,
  getByStudent: getStudentOrderRecords,
  getTodayCount: getTodayOrderCount,
  getRepeatCount: getRepeatOrderStudentCount,
  getRecentWithStudents: getRecentOrderRecordsWithStudents,
  getByClass: getRecordsByClass,
  getByCategory: getRecordsByCategory,
};

/* ============================================================
   2. GÖZLEM MODÜLÜ (Bağlamlı Davranış Bildirimleri)
   ============================================================ */

async function createObservation(data) {
  const payload = {
    studentId: data.studentId,
    description: data.description || '',
    source: data.source || 'Öğretmen Gözlemi',
    category: data.category || '',
    location: data.location || '',
    verificationStatus: data.verificationStatus || 'reported',
    dateTime: data.dateTime || '',
    needsCounseling: Boolean(data.needsCounseling),
  };
  const res = await ApiClient.post('observations/create.php', payload);
  return res.observation;
}

async function getObservationById(observationId) {
  if (!observationId) return null;
  const res = await ApiClient.get('observations/show.php', { id: observationId });
  const obs = res?.observation || null;
  if (!obs) return null;
  const isCounselor = typeof Auth !== 'undefined' && typeof Auth.canViewPrivateCounselingNotes === 'function' && Auth.canViewPrivateCounselingNotes();
  if (isCounselor) return obs;
  const { counselorNote, ...safeObs } = obs;
  return safeObs;
}

async function getAllObservations(filters = {}) {
  const query = {
    limit: filters.limit || 200,
  };
  if (filters.academicYearId && filters.academicYearId !== 'all') query.academic_year_id = filters.academicYearId;
  if (filters.studentId) query.student_id = filters.studentId;
  if (filters.verificationStatus) query.verification_status = filters.verificationStatus;

  const res = await ApiClient.get('observations/index.php', query);
  const observations = Array.isArray(res?.observations) ? res.observations : [];

  const isCounselor = typeof Auth !== 'undefined' && typeof Auth.canViewPrivateCounselingNotes === 'function' && Auth.canViewPrivateCounselingNotes();
  return observations.map(o => {
    if (isCounselor) return o;
    const { counselorNote, ...safeObs } = o;
    return safeObs;
  });
}

async function getRecentObservationsWithStudents(limit = 10) {
  const observations = await getAllObservations({ limit });
  return observations.slice(0, limit).map(o => ({
    ...o,
    student: mapStudentFields(o),
  }));
}

async function updateObservationStatus(observationId, statusOrUpdates, extra = {}) {
  const isCounselor = typeof Auth !== 'undefined' && typeof Auth.canViewPrivateCounselingNotes === 'function' && Auth.canViewPrivateCounselingNotes();
  const payload = {
    observationId: String(observationId || '').trim(),
  };

  if (statusOrUpdates && typeof statusOrUpdates === 'object') {
    const safeObj = { ...statusOrUpdates };
    delete safeObj.schoolId;
    delete safeObj.school_id;
    Object.assign(payload, safeObj);
  } else {
    if (statusOrUpdates) payload.verificationStatus = statusOrUpdates;
    if (extra && typeof extra === 'object') {
      const safeExtra = { ...extra };
      delete safeExtra.schoolId;
      delete safeExtra.school_id;
      Object.assign(payload, safeExtra);
    }
  }

  if (!isCounselor) {
    delete payload.counselorNote;
  }

  const res = await ApiClient.post('observations/update.php', payload);
  const updated = res?.observation || null;
  if (!updated) return null;
  if (isCounselor) return updated;
  const { counselorNote, ...safeObs } = updated;
  return safeObs;
}

async function cancelObservation(observationId, reason = '') {
  return ApiClient.post('observations/cancel.php', {
    observationId: String(observationId || '').trim(),
    reason: String(reason || '').trim(),
  });
}

window.Observations = {
  create: createObservation,
  getById: getObservationById,
  getAll: getAllObservations,
  getRecentWithStudents: getRecentObservationsWithStudents,
  updateStatus: updateObservationStatus,
  updateVerification: updateObservationStatus,
  cancel: cancelObservation,
};

/* ============================================================
   3. DESTEK / REHBERLİK MODÜLÜ (KVKK Çift Katmanlı Gizlilik)
   ============================================================ */

async function createSupportCase(data) {
  const payload = {
    studentId: data.studentId,
    title: data.title || 'Rehberlik Değerlendirme Süreci',
    description: data.description || data.notes || '',
    priority: data.priority || 'medium',
    referralSource: data.referralSource || 'İdare Sevk',
  };
  const res = await ApiClient.post('support-cases/create.php', payload);
  return res.case;
}

async function getAllSupportCases(filters = {}) {
  const query = {};
  if (typeof filters === 'object' && filters !== null) {
    if (filters.academicYearId && filters.academicYearId !== 'all') query.academic_year_id = filters.academicYearId;
    if (filters.studentId) query.student_id = filters.studentId;
    if (filters.status && filters.status !== 'all') query.status = filters.status;
  }

  const res = await ApiClient.get('support-cases/index.php', query);
  const cases = Array.isArray(res?.cases) ? res.cases : [];

  // Defense-in-depth client strip; authoritative filtering occurs on PHP backend
  const isCounselor = typeof Auth !== 'undefined' && typeof Auth.canViewPrivateCounselingNotes === 'function' && Auth.canViewPrivateCounselingNotes();
  return cases.map(c => {
    if (isCounselor) return c;
    const { privateSessionNotes, privateNotes, ...safeCase } = c;
    return safeCase;
  });
}

async function getActiveSupportCasesWithStudents() {
  const cases = await getAllSupportCases({});
  return cases
    .filter(c => c.status !== 'closed' && c.status !== 'resolved')
    .map(c => ({
      ...c,
      student: mapStudentFields(c),
    }));
}

async function updateSupportCaseStatus(id, newStatus, newNotes = '', options = {}) {
  const isCounselor = typeof Auth !== 'undefined' && typeof Auth.canViewPrivateCounselingNotes === 'function' && Auth.canViewPrivateCounselingNotes();
  const statusMap = {
    new: 'open',
    open: 'open',
    pending_evaluation: 'in_progress',
    interview_done: 'in_progress',
    followup: 'in_progress',
    follow_up: 'in_progress',
    parent_contact: 'in_progress',
    plan_created: 'in_progress',
    referred: 'in_progress',
    active: 'in_progress',
    unconfirmed: 'resolved',
    resolved: 'resolved',
    closed: 'closed',
  };
  const normalizedStatus = statusMap[newStatus] || newStatus;

  const rawPrivateNote = options.privateNotes || options.privateNote || (isCounselor ? newNotes : '');
  const payload = {
    caseId: id,
    status: normalizedStatus,
    adminResultNote: options.adminResultNote || (!isCounselor && newNotes ? newNotes : ''),
    privateNote: isCounselor ? (rawPrivateNote || '') : '',
    followUpDate: options.followUpDate || '',
    counselorRecommendation: isCounselor ? (options.recommendation || options.counselorRecommendation || '') : '',
  };

  return ApiClient.post('support-cases/update.php', payload);
}

async function archiveSupportCase(id, adminResultNote = '') {
  return updateSupportCaseStatus(id, 'closed', '', { adminResultNote });
}

window.SupportCases = {
  create: createSupportCase,
  getAll: getAllSupportCases,
  getActiveWithStudents: getActiveSupportCasesWithStudents,
  updateStatus: updateSupportCaseStatus,
  archive: archiveSupportCase,
};
