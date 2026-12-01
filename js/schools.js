/* ========================================
   ODİS v2 — Schools, Staff, Audit & Importer Module
   - Multi-school (school_id scoping & isolation)
   - Staff Management (Roles, Branches, Status)
   - Audit Trail (Security & Compliance)
   - XLSX / CSV 7-Step Import Engine
   ======================================== */

(function () {
  'use strict';

  /* ============================================================
     1. SCHOOLS SERVICE (Sunucu Doğrulamalı Okul Kapsamı)
     ============================================================ */

  function getActiveSchoolId() {
    if (typeof Auth !== 'undefined' && Auth.isLoggedIn && Auth.isLoggedIn()) {
      return Auth.getCurrentSchoolId();
    }
    return null;
  }

  async function getActiveSchool() {
    const schoolId = getActiveSchoolId();
    if (!schoolId || typeof window === 'undefined' || !window.ApiClient) return null;

    const res = await window.ApiClient.get('schools/index.php');
    if (res && res.school) {
      return {
        ...res.school,
        code: res.school.code || '',
      };
    }
    return null;
  }

  async function setActiveSchool(schoolId) {
    const sessionSchoolId = getActiveSchoolId();
    if (!sessionSchoolId || String(schoolId || '') !== String(sessionSchoolId)) {
      if (typeof window !== 'undefined' && window.ApiClient && window.ApiClient.ApiError) {
        throw new window.ApiClient.ApiError(
          'Oturum okul kimliği istemciden değiştirilemez. Çoklu okul geçişi sunucu politikası ile kısıtlanmıştır.',
          { status: 403, code: 'SCHOOL_SWITCH_FORBIDDEN' }
        );
      }
      throw new Error('Oturum okul kimliği istemciden değiştirilemez.');
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('schoolChanged', { detail: { schoolId: sessionSchoolId } }));
    }
    return getActiveSchool();
  }

  async function getAllSchools() {
    const school = await getActiveSchool();
    return school ? [school] : [];
  }

  async function initSchoolsStore() {
    // Sunucu REST API geçişinde yerel IndexedDB okul seeding devre dışıdır.
    return getAllSchools();
  }

  window.Schools = {
    getActiveSchoolId,
    getActiveSchool,
    setActiveSchool,
    getAll: getAllSchools,
    init: initSchoolsStore,
  };

  /* ============================================================
     1b. ACADEMIC YEARS SERVICE (Eğitim-Öğretim Yılı Yönetimi)
     ============================================================ */

  let _selectedViewingYearBySchool = {};

  function normalizeAcademicYear(raw) {
    if (!raw) return null;
    const isCurrentNum = raw.isCurrent === true || raw.isCurrent === 1 || raw.isCurrent === '1' || raw.is_current === 1 || raw.is_current === '1';
    const isActiveNum = raw.active === undefined ? true : (raw.active === true || raw.active === 1 || raw.active === '1');
    const code = String(raw.code || '').trim();
    const label = String(raw.label || raw.name || (code ? `${code} Eğitim-Öğretim Yılı` : '')).trim();
    return {
      ...raw,
      id: raw.id,
      schoolId: raw.schoolId || raw.school_id || getActiveSchoolId(),
      code,
      label,
      name: label,
      isCurrent: Boolean(isCurrentNum),
      active: Boolean(isActiveNum),
      startDate: raw.startDate || raw.start_date || '',
      endDate: raw.endDate || raw.end_date || '',
    };
  }

  async function getAllAcademicYears(optionsOrSchoolId) {
    if (typeof window === 'undefined' || !window.ApiClient) return [];
    const includeArchived = Boolean(
      optionsOrSchoolId && typeof optionsOrSchoolId === 'object' && optionsOrSchoolId.includeArchived
    );
    const query = includeArchived ? { include_archived: 1 } : {};
    const res = await window.ApiClient.get('academic-years/index.php', query);
    const rows = Array.isArray(res?.academicYears) ? res.academicYears : [];
    return rows
      .map(normalizeAcademicYear)
      .filter(Boolean)
      .sort((a, b) => String(b.code || '').localeCompare(String(a.code || '')));
  }

  async function getActiveAcademicYear(_ignoredSchoolId) {
    const years = await getAllAcademicYears();
    if (!years || years.length === 0) return null;

    const schoolId = getActiveSchoolId() || '_default';
    const viewingId = _selectedViewingYearBySchool[schoolId];
    if (viewingId) {
      const match = years.find(y => y.id === viewingId);
      if (match) return match;
      delete _selectedViewingYearBySchool[schoolId];
    }

    const currentYear = years.find(y => y.isCurrent);
    return currentYear || years[0];
  }

  async function getActiveAcademicYearId(_ignoredSchoolId) {
    const year = await getActiveAcademicYear();
    return year ? year.id : null;
  }

  async function selectViewingAcademicYear(yearId) {
    const years = await getAllAcademicYears();
    const match = years.find(y => y.id === yearId);
    if (!match) {
      throw new window.ApiClient.ApiError('Seçilen eğitim-öğretim yılı aktif okulda bulunamadı.', {
        status: 404,
        code: 'ACADEMIC_YEAR_NOT_FOUND',
      });
    }
    const schoolId = getActiveSchoolId() || '_default';
    _selectedViewingYearBySchool[schoolId] = match.id;
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('academicYearChanged', { detail: { yearId: match.id, schoolId } }));
    }
    return match;
  }

  async function setActiveAcademicYear(yearId) {
    const cleanId = String(yearId || '').trim();
    const res = await window.ApiClient.post('academic-years/set-active.php', { yearId: cleanId });
    clearViewingYearCache();
    const schoolId = getActiveSchoolId();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('academicYearChanged', { detail: { yearId: cleanId, schoolId } }));
    }
    return normalizeAcademicYear(res?.academicYear);
  }

  async function createAcademicYear(data = {}) {
    const payload = {
      code: String(data.code || '').trim(),
      label: data.label ? String(data.label).trim() : (data.name ? String(data.name).trim() : ''),
      startDate: data.startDate ? String(data.startDate).trim() : '',
      endDate: data.endDate ? String(data.endDate).trim() : '',
      isCurrent: Boolean(data.isCurrent),
    };
    const res = await window.ApiClient.post('academic-years/create.php', payload);
    clearViewingYearCache();
    return normalizeAcademicYear(res?.academicYear);
  }

  async function archiveAcademicYear(yearId, archived = true) {
    const res = await window.ApiClient.post('academic-years/archive.php', {
      yearId: String(yearId || '').trim(),
      archived: Boolean(archived),
    });
    clearViewingYearCache();
    return {
      ...res,
      academicYear: normalizeAcademicYear(res?.academicYear),
    };
  }

  function clearViewingYearCache() {
    _selectedViewingYearBySchool = {};
  }

  window.AcademicYears = {
    getAll: getAllAcademicYears,
    getActiveYear: getActiveAcademicYear,
    getActiveYearId: getActiveAcademicYearId,
    selectViewingYear: selectViewingAcademicYear,
    setActiveYear: setActiveAcademicYear,
    create: createAcademicYear,
    archive: archiveAcademicYear,
    clearViewingYearCache,
  };

  /* ============================================================
     2. STAFF SERVICE (PHP REST API)
     ============================================================ */

  const ROLE_LABELS = {
    teacher: 'Öğretmen',
    admin: 'İdareci / Müdür Yrd.',
    counselor: 'Rehberlik Servisi',
  };

  async function getAllStaff(filters = {}) {
    const query = {};
    if (filters && typeof filters === 'object') {
      if (filters.query) query.q = filters.query;
      if (filters.role) query.role = filters.role;
      if (filters.status) query.status = filters.status;
      if (filters.limit) query.limit = filters.limit;
    }
    const res = await window.ApiClient.get('staff/index.php', query);
    return Array.isArray(res?.staff) ? res.staff : [];
  }

  async function getStaffById(id) {
    if (!id) return null;
    const res = await window.ApiClient.get('staff/show.php', { id: String(id).trim() });
    return res?.staff || null;
  }

  async function createStaff(data = {}) {
    const safeData = { ...(data || {}) };
    delete safeData.schoolId;
    delete safeData.school_id;
    const res = await window.ApiClient.post('staff/create.php', safeData);
    return res?.staff || null;
  }

  async function updateStaff(id, updates = {}) {
    const safeUpdates = { ...(updates || {}) };
    delete safeUpdates.schoolId;
    delete safeUpdates.school_id;
    const res = await window.ApiClient.post('staff/update.php', {
      id: String(id || '').trim(),
      ...safeUpdates,
    });
    return res?.staff || null;
  }

  async function toggleStaffStatus(id, status) {
    const payload = { id: String(id || '').trim() };
    if (status) payload.status = status;
    const res = await window.ApiClient.post('staff/status.php', payload);
    return res?.staff || res;
  }

  window.Staff = {
    getAll: getAllStaff,
    getById: getStaffById,
    create: createStaff,
    update: updateStaff,
    toggleStatus: toggleStaffStatus,
    ROLE_LABELS,
  };

  /* ============================================================
     3. AUDIT TRAIL SERVICE (Sunucu Salt-Okunur Denetim İzi)
     ============================================================ */

  async function logAudit() {
    window.ApiClient.notImplemented(
      'Audit',
      'log',
      'Denetim kayıtları istemciden yazılamaz; tüm audit kayıtları yalnızca PHP backend tarafından üretilir.'
    );
  }

  async function getAuditLogs(arg1 = 50, arg2) {
    const rawLimit = typeof arg1 === 'number' ? arg1 : (typeof arg2 === 'number' ? arg2 : 50);
    const limit = Math.min(100, Math.max(1, Number(rawLimit) || 50));
    const res = await window.ApiClient.get('audit/index.php', { limit });
    return Array.isArray(res?.auditLogs) ? res.auditLogs : [];
  }

  window.Audit = {
    log: logAudit,
    getAll: getAuditLogs,
  };

  /* ============================================================
     4. XLSX / CSV IMPORTER ENGINE (7 Adımlı Kontrollü Aktarım)
     ============================================================ */

  /**
   * Helper: Parse CSV/TSV text into array of object rows
   */
  function parseCSVText(text) {
    const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length < 2) return { headers: [], rows: [] };

    // Detect delimiter: semicolon, comma, or tab
    const firstLine = lines[0];
    let delimiter = ';';
    if (firstLine.includes(';') && (firstLine.split(';').length >= firstLine.split(',').length)) {
      delimiter = ';';
    } else if (firstLine.includes('\t')) {
      delimiter = '\t';
    } else if (firstLine.includes(',')) {
      delimiter = ',';
    }

    const headers = lines[0].split(delimiter).map(h => h.trim().replace(/^["']|["']$/g, ''));
    const rows = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const values = line.split(delimiter).map(v => v.trim().replace(/^["']|["']$/g, ''));
      const row = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] || '';
      });
      row._originalRowIndex = i + 1;
      rows.push(row);
    }

    return { headers, rows };
  }

  /**
   * Helper: Read a File object (XLSX via SheetJS if loaded, or CSV text)
   */
  async function parseUploadedFile(file) {
    return new Promise((resolve, reject) => {
      const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

      if (isExcel && window.XLSX) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = new Uint8Array(e.target.result);
            const workbook = window.XLSX.read(data, { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const sheet = workbook.Sheets[sheetName];
            const jsonData = window.XLSX.utils.sheet_to_json(sheet, { header: 1 });

            if (!jsonData || jsonData.length < 2) {
              resolve({ headers: [], rows: [] });
              return;
            }

            const headers = jsonData[0].map(h => String(h || '').trim());
            const rows = [];
            for (let i = 1; i < jsonData.length; i++) {
              const rowArr = jsonData[i];
              if (!rowArr || rowArr.length === 0 || rowArr.every(c => c === '' || c === undefined)) continue;
              const rowObj = {};
              headers.forEach((h, colIdx) => {
                rowObj[h] = rowArr[colIdx] !== undefined ? String(rowArr[colIdx]).trim() : '';
              });
              rowObj._originalRowIndex = i + 1;
              rows.push(rowObj);
            }
            resolve({ headers, rows, sheetName });
          } catch (err) {
            reject(new Error('Excel dosyası çözümlenemedi: ' + err.message));
          }
        };
        reader.onerror = () => reject(new Error('Dosya okunamadı.'));
        reader.readAsArrayBuffer(file);
      } else {
        // Read as text (CSV / TSV)
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const text = e.target.result;
            const parsed = parseCSVText(text);
            resolve(parsed);
          } catch (err) {
            reject(new Error('CSV dosyası çözümlenemedi: ' + err.message));
          }
        };
        reader.onerror = () => reject(new Error('Dosya okunamadı.'));
        reader.readAsText(file, 'UTF-8');
      }
    });
  }

  /**
   * Auto-detect column mappings for Students
   */
  function autoMapStudentColumns(headers) {
    const mapping = {
      studentNo: '',
      firstName: '',
      lastName: '',
      class: '',
      section: '',
    };

    const clean = s => s.toLowerCase().replace(/[^a-z0-9ğüşıöç]/g, '');

    headers.forEach(h => {
      const c = clean(h);
      if (!mapping.studentNo && (c.includes('numara') || c.includes('ogrencino') || c === 'no' || c === 'okulno')) {
        mapping.studentNo = h;
      } else if (!mapping.firstName && (c === 'ad' || c === 'adi' || c === 'isim' || c === 'ogrenciadi')) {
        mapping.firstName = h;
      } else if (!mapping.lastName && (c === 'soyad' || c === 'soyadi' || c === 'ogrencisoyadi')) {
        mapping.lastName = h;
      } else if (!mapping.class && (c === 'sinif' || c === 'sinifi' || c === 'seviye')) {
        mapping.class = h;
      } else if (!mapping.section && (c === 'sube' || c === 'subesi')) {
        mapping.section = h;
      }
    });

    return mapping;
  }

  /**
   * Auto-detect column mappings for Staff
   */
  function autoMapStaffColumns(headers) {
    const mapping = {
      fullName: '',
      branch: '',
      role: '',
      phone: '',
      status: '',
    };

    const clean = s => s.toLowerCase().replace(/[^a-z0-9ğüşıöç]/g, '');

    headers.forEach(h => {
      const c = clean(h);
      if (!mapping.fullName && (c.includes('adsoyad') || c.includes('isim') || c === 'personel')) {
        mapping.fullName = h;
      } else if (!mapping.branch && (c.includes('brans') || c.includes('alan') || c.includes('gorev'))) {
        mapping.branch = h;
      } else if (!mapping.role && (c.includes('rol') || c.includes('unvan') || c.includes('yetki'))) {
        mapping.role = h;
      } else if (!mapping.phone && (c.includes('telefon') || c.includes('gsm') || c.includes('cep'))) {
        mapping.phone = h;
      } else if (!mapping.status && (c.includes('durum') || c.includes('aktif'))) {
        mapping.status = h;
      }
    });

    return mapping;
  }

  /**
   * Step 3: Validate and categorize Student rows against backend API
   */
  async function validateStudentsImport(rows, mapping, _ignoredSchoolId) {
    const schoolId = getActiveSchoolId();
    const existingStudents = await window.Students.getAll();
    const existingNoMap = {};
    existingStudents.forEach(s => { existingNoMap[s.studentNo] = s; });

    const validNew = [];
    const validUpdates = [];
    const rejected = [];
    const seenNosInFile = new Set();

    rows.forEach(r => {
      const rawNo = (r[mapping.studentNo] || '').trim();
      const rawFirst = (r[mapping.firstName] || '').trim();
      const rawLast = (r[mapping.lastName] || '').trim();
      let rawClass = (r[mapping.class] || '').trim();
      const rawSection = mapping.section ? (r[mapping.section] || '').trim() : '';

      if (rawSection && !rawClass.includes('-')) {
        rawClass = `${rawClass}-${rawSection.toUpperCase()}`;
      }

      const errors = [];

      if (!rawNo) errors.push('Öğrenci numarası eksik.');
      if (!rawFirst) errors.push('Öğrenci adı eksik.');
      if (!rawLast) errors.push('Öğrenci soyadı eksik.');
      if (!rawClass) errors.push('Sınıf bilgisi eksik.');

      if (rawNo) {
        if (seenNosInFile.has(rawNo)) {
          errors.push(`Dosya içinde mükerrer öğrenci no (${rawNo}).`);
        } else {
          seenNosInFile.add(rawNo);
        }
      }

      const item = {
        _rowIndex: r._originalRowIndex,
        studentNo: rawNo,
        firstName: rawFirst,
        lastName: rawLast,
        class: rawClass.toUpperCase(),
        avatarColor: typeof SeedData !== 'undefined' ? SeedData.getAvatarColor(`${rawFirst} ${rawLast}`) : '#2563eb',
        errors,
      };

      if (errors.length > 0) {
        rejected.push(item);
      } else if (existingNoMap[rawNo]) {
        item.id = existingNoMap[rawNo].id;
        item.isUpdate = true;
        validUpdates.push(item);
      } else {
        item.isUpdate = false;
        validNew.push(item);
      }
    });

    return {
      totalRows: rows.length,
      validNew,
      validUpdates,
      rejected,
      schoolId,
    };
  }

  /**
   * Step 3 (Staff): Validate and categorize Staff rows against backend API
   */
  async function validateStaffImport(rows, mapping) {
    const schoolId = getActiveSchoolId();
    const existingStaff = await getAllStaff();
    const existingNameMap = {};
    existingStaff.forEach(s => {
      const key = String(s.fullName || s.name || '').trim().toLowerCase();
      if (key) existingNameMap[key] = s;
    });

    const validNew = [];
    const validUpdates = [];
    const rejected = [];
    const seenNames = new Set();

    rows.forEach(r => {
      const rawName = (r[mapping.fullName] || '').trim();
      const rawBranch = (r[mapping.branch] || '').trim() || 'Genel';
      let rawRole = (r[mapping.role] || '').trim().toLowerCase();
      const rawPhone = (r[mapping.phone] || '').trim();
      const rawEmail = mapping.email ? (r[mapping.email] || '').trim() : '';
      const rawDutyDay = mapping.dutyDay ? (r[mapping.dutyDay] || '').trim() : '';
      const rawStatus = (r[mapping.status] || 'aktif').trim().toLowerCase().includes('pasif') ? 'passive' : 'active';

      if (rawRole.includes('müdür') || rawRole.includes('idare') || rawRole.includes('yonetim')) rawRole = 'admin';
      else if (rawRole.includes('rehber') || rawRole.includes('danışman') || rawRole.includes('psikolog')) rawRole = 'counselor';
      else rawRole = 'teacher';

      const errors = [];
      if (!rawName) errors.push('Personel ad soyad eksik.');

      if (rawName) {
        const lower = rawName.toLowerCase();
        if (seenNames.has(lower)) {
          errors.push(`Dosya içinde aynı isimli mükerrer personel (${rawName}).`);
        } else {
          seenNames.add(lower);
        }
      }

      const item = {
        _rowIndex: r._originalRowIndex,
        fullName: rawName,
        branch: rawBranch,
        role: rawRole,
        phone: rawPhone,
        email: rawEmail,
        dutyDay: rawDutyDay,
        status: rawStatus,
        errors,
      };

      if (errors.length > 0) {
        rejected.push(item);
      } else if (existingNameMap[rawName.toLowerCase()]) {
        item.id = existingNameMap[rawName.toLowerCase()].id;
        item.isUpdate = true;
        validUpdates.push(item);
      } else {
        item.isUpdate = false;
        validNew.push(item);
      }
    });

    return {
      totalRows: rows.length,
      validNew,
      validUpdates,
      rejected,
      schoolId,
    };
  }

  /**
   * Step 6: Commit Student Import via PHP Backend API
   */
  async function commitStudentImport(validationResult, academicYearId = '') {
    const validNew = Array.isArray(validationResult?.validNew) ? validationResult.validNew : [];
    const validUpdates = Array.isArray(validationResult?.validUpdates) ? validationResult.validUpdates : [];
    const rejected = Array.isArray(validationResult?.rejected) ? validationResult.rejected : [];

    let targetYearId = academicYearId || validationResult?.academicYearId || '';
    if (!targetYearId && typeof window !== 'undefined' && window.AcademicYears) {
      try {
        targetYearId = await window.AcademicYears.getActiveYearId() || '';
      } catch {
        targetYearId = '';
      }
    }

    let insertedCount = 0;
    let updatedCount = 0;
    const serverErrors = [];

    if (validNew.length > 0) {
      const batchPayload = validNew.map(item => ({
        studentNo: item.studentNo,
        firstName: item.firstName,
        lastName: item.lastName,
        class: item.class,
      }));
      const importRes = await window.Students.importBatch(batchPayload, targetYearId);
      insertedCount = Number(importRes?.importedCount || 0);
      if (Array.isArray(importRes?.errors)) {
        serverErrors.push(...importRes.errors);
      }
    }

    for (const item of validUpdates) {
      await window.Students.update(item.id, {
        firstName: item.firstName,
        lastName: item.lastName,
        class: item.class,
      });
      updatedCount += 1;
    }

    return {
      success: true,
      insertedCount,
      updatedCount,
      rejectedCount: rejected.length + serverErrors.length,
      errors: serverErrors,
      totalProcessed: insertedCount + updatedCount,
    };
  }

  /**
   * Step 6 (Staff): Commit Staff Import via PHP Backend API
   */
  async function commitStaffImport(validationResult) {
    const validNew = Array.isArray(validationResult?.validNew) ? validationResult.validNew : [];
    const validUpdates = Array.isArray(validationResult?.validUpdates) ? validationResult.validUpdates : [];
    const rejected = Array.isArray(validationResult?.rejected) ? validationResult.rejected : [];

    let insertedCount = 0;
    let updatedCount = 0;
    const serverErrors = [];

    if (validNew.length > 0) {
      const importRes = await window.ApiClient.post('staff/import.php', {
        staff: validNew.map(item => ({
          fullName: item.fullName,
          branch: item.branch,
          role: item.role,
          phone: item.phone || '',
          email: item.email || '',
          dutyDay: item.dutyDay || '',
          status: item.status || 'active',
        })),
      });
      insertedCount = Number(importRes?.importedCount || 0);
      if (Array.isArray(importRes?.errors)) {
        serverErrors.push(...importRes.errors);
      }
    }

    for (const item of validUpdates) {
      await updateStaff(item.id, {
        fullName: item.fullName,
        branch: item.branch,
        role: item.role,
        phone: item.phone || '',
        email: item.email || '',
        dutyDay: item.dutyDay || '',
        status: item.status || 'active',
      });
      updatedCount += 1;
    }

    return {
      success: true,
      insertedCount,
      updatedCount,
      rejectedCount: rejected.length + serverErrors.length,
      errors: serverErrors,
      totalProcessed: insertedCount + updatedCount,
    };
  }

  /**
   * Helper: Download Sample CSV template
   */
  function downloadSampleTemplate(type = 'student') {
    let filename, content;
    if (type === 'student') {
      filename = 'ODIS_Ogrenci_Aktarim_Sablonu.csv';
      content = '\uFEFF' + [
        'Öğrenci No;Adı;Soyadı;Sınıf;Şube',
        '101;Ahmet;Yılmaz;9;A',
        '102;Zeynep;Kaya;9;B',
        '205;Mustafa;Demir;10;A',
        '310;Elif;Çelik;11;C',
        '415;Burak;Öztürk;12;B',
      ].join('\r\n');
    } else {
      filename = 'ODIS_Personel_Aktarim_Sablonu.csv';
      content = '\uFEFF' + [
        'Ad Soyad;Branş;Rol;Telefon;Durum',
        'Ayşe Kaya;Türk Dili ve Edebiyatı;Öğretmen;0532 111 22 33;Aktif',
        'Ali Vural;Matematik;İdareci;0542 222 33 44;Aktif',
        'Selin Danışman;Rehberlik;Rehberlik;0555 333 44 55;Aktif',
        'Mehmet Yılmaz;Beden Eğitimi;Öğretmen;0533 555 66 77;Aktif',
      ].join('\r\n');
    }

    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.Importer = {
    parseUploadedFile,
    autoMapStudentColumns,
    autoMapStaffColumns,
    validateStudentsImport,
    validateStaffImport,
    commitStudentImport,
    commitStaffImport,
    downloadSampleTemplate,
  };

})();
