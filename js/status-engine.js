/* ========================================
   ODİS — Renk ve Tekrar Analiz Motoru (Status Engine)
   PDF Bölüm 3 & 4 Şartnamesi:
   - 🟢 YEŞİL: Normal Takip
   - 🟠 TURUNCU: Tekrarlayan Durum
   - 🔴 KIRMIZI: Yoğun Tekrar
   - İdari İşlem Sonrası Tekrar Kontrolü
   - Dinamik ve Özelleştirilebilir Eşikler
   ======================================== */

(function (window) {
  'use strict';

  // Varsayılan Eşik Değerleri (PDF Sayfa 4)
  const DEFAULT_THRESHOLDS = {
    greenMaxDays30: 2,         // Son 30 günde maks 2 kayıt
    orangeMinDays30: 3,        // Son 30 günde 3-5 kayıt
    orangeMaxDays30: 5,
    orangeSameCatDays: 14,     // Aynı kategorinin son 14 günde
    orangeSameCatCount: 3,     // 3 kez tekrarlanması
    redMinDays30: 6,           // Son 30 günde 6+ kayıt
    redSameCatDays: 30,        // Aynı kategorinin son 30 günde
    redSameCatCount: 5,        // 5+ tekrarı
    postAdminWindowDays: 30,   // İdari işlem sonrası izleme penceresi (gün)
  };

  let _serverThresholdsBySchool = {};

  /**
   * Okul eşik ayarlarını döndürür (yalnızca bellek içi sunucu önbelleği veya sistem varsayılanı; localStorage okunmaz)
   */
  function getThresholds(schoolId) {
    const activeSchoolId = (window.Auth && window.Auth.getCurrentSchoolId && window.Auth.getCurrentSchoolId()) || schoolId || '';
    if (activeSchoolId && _serverThresholdsBySchool[activeSchoolId]) {
      return { ...DEFAULT_THRESHOLDS, ..._serverThresholdsBySchool[activeSchoolId] };
    }
    return { ...DEFAULT_THRESHOLDS };
  }

  /**
   * Sunucudan okul eşik ayarlarını çeker ve bellek içi önbelleğe alır
   */
  async function loadThresholds() {
    if (!window.ApiClient) return { ...DEFAULT_THRESHOLDS };
    const res = await window.ApiClient.get('settings/thresholds.php');
    const merged = { ...DEFAULT_THRESHOLDS, ...(res?.thresholds || {}) };
    const schoolId = (window.Auth && window.Auth.getCurrentSchoolId && window.Auth.getCurrentSchoolId()) || '';
    if (schoolId && res?.persisted) {
      _serverThresholdsBySchool[schoolId] = merged;
    } else if (schoolId) {
      delete _serverThresholdsBySchool[schoolId];
    }
    return merged;
  }

  /**
   * Okula ait eşik ayarlarını POST /backend/api/settings/thresholds.php ile kaydeder
   */
  async function saveThresholds(schoolIdOrThresholds, maybeThresholds) {
    const newThresholds = (maybeThresholds && typeof maybeThresholds === 'object')
      ? maybeThresholds
      : (schoolIdOrThresholds && typeof schoolIdOrThresholds === 'object' ? schoolIdOrThresholds : {});
    const merged = { ...DEFAULT_THRESHOLDS, ...newThresholds };
    const res = await window.ApiClient.post('settings/thresholds.php', merged);
    const saved = { ...DEFAULT_THRESHOLDS, ...(res?.thresholds || merged) };
    const activeSchoolId = (window.Auth && window.Auth.getCurrentSchoolId && window.Auth.getCurrentSchoolId()) || '';
    if (activeSchoolId) {
      _serverThresholdsBySchool[activeSchoolId] = saved;
    }
    return saved;
  }

  /**
   * Eşik ayarlarını POST /backend/api/settings/thresholds-reset.php ile sıfırlar
   */
  async function resetThresholds() {
    const res = await window.ApiClient.post('settings/thresholds-reset.php', {});
    const activeSchoolId = (window.Auth && window.Auth.getCurrentSchoolId && window.Auth.getCurrentSchoolId()) || '';
    if (activeSchoolId) {
      delete _serverThresholdsBySchool[activeSchoolId];
    }
    return { ...DEFAULT_THRESHOLDS, ...(res?.thresholds || {}) };
  }

  /**
   * Verilen kayıtlar ve idari işlemler üzerinden öğrencinin durumunu hesaplar.
   * Yalnızca aktif eğitim yılının geçerli (iptal edilmemiş) kayıtlarını dikkate alır.
   * 
   * @param {Array} records - Öğrencinin aktif dönemdeki düzen kayıtları
   * @param {Array} adminActions - Öğrenciye ait idari işlemler
   * @param {Object} options - Özel eşikler veya referans tarihi
   * @returns {Object} Durum nesnesi (level, label, icon, reasons, isPostAdminRepeat vb.)
   */
  function calculateStatus(records = [], adminActions = [], options = {}) {
    const now = options.referenceDate ? new Date(options.referenceDate) : new Date();
    const thresholds = options.thresholds || getThresholds(options.schoolId);

    // Yalnızca geçerli (iptal edilmemiş) kayıtları dahil et
    const validRecords = (Array.isArray(records) ? records : []).filter(r => r && r.status !== 'cancelled');

    const parseDateValue = (raw) => {
      if (!raw) return null;
      if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
      const str = String(raw).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split('-').map(Number);
        const dt = new Date(y, m - 1, d, 0, 0, 0);
        return Number.isNaN(dt.getTime()) ? null : dt;
      }
      const dt = new Date(str);
      return Number.isNaN(dt.getTime()) ? null : dt;
    };

    // Tarih filtreleri
    const msInDay = 86400000;
    const redSameCatDays = Number(thresholds.redSameCatDays) > 0 ? Number(thresholds.redSameCatDays) : 30;
    const orangeSameCatDays = Number(thresholds.orangeSameCatDays) > 0 ? Number(thresholds.orangeSameCatDays) : 14;
    const postAdminWindowDays = Number(thresholds.postAdminWindowDays) > 0 ? Number(thresholds.postAdminWindowDays) : 30;

    const recordsWithAge = validRecords
      .map(r => {
        const rDate = parseDateValue(r.dateTime || r.recordedAt || r.createdAt);
        if (!rDate) return null;
        const daysAgo = Math.max(0, (now.getTime() - rDate.getTime()) / msInDay);
        return { ...r, _date: rDate, _daysAgo: daysAgo };
      })
      .filter(Boolean);

    // Son 30 gün, kırmızı kategori penceresi ve turuncu kategori penceresi kayıtları
    const records30d = recordsWithAge.filter(r => r._daysAgo <= 30);
    const recordsRedCat = recordsWithAge.filter(r => r._daysAgo <= redSameCatDays);
    const records14d = recordsWithAge.filter(r => r._daysAgo <= orangeSameCatDays);

    // Kategori dağılımları
    const catCountRedWindow = {};
    recordsRedCat.forEach(r => {
      catCountRedWindow[r.category] = (catCountRedWindow[r.category] || 0) + 1;
    });

    const catCount14d = {};
    records14d.forEach(r => {
      catCount14d[r.category] = (catCount14d[r.category] || 0) + 1;
    });

    // İdari değerlendirme noktası (Checkpoint) kontrolü (iptal edilmiş işlemler hariç)
    let isPostAdminRepeat = false;
    let postAdminDetails = null;
    const activeAdminActions = (Array.isArray(adminActions) ? adminActions : [])
      .filter(a => a && a.status !== 'cancelled' && parseDateValue(a.date));

    if (activeAdminActions.length > 0) {
      // En son geçerli idari işlemin tarihini bul
      const sortedActions = [...activeAdminActions].sort((a, b) => parseDateValue(b.date) - parseDateValue(a.date));
      const latestAction = sortedActions[0];
      const latestActionDate = parseDateValue(latestAction.date);

      // İdari işlemden sonra ve izleme penceresi içinde kaydedilen yeni düzen kayıtlarını bul
      const postActionRecords = recordsWithAge.filter(r => {
        const diffDaysAfterAction = (r._date.getTime() - latestActionDate.getTime()) / msInDay;
        return diffDaysAfterAction > 0 && diffDaysAfterAction <= postAdminWindowDays;
      });

      if (postActionRecords.length > 0) {
        isPostAdminRepeat = true;
        const postCats = [...new Set(postActionRecords.map(r => {
          return (window.SeedData && window.SeedData.CATEGORY_LABELS[r.category]) || r.category;
        }))];
        postAdminDetails = `Son idari işlemden (${latestActionDate.toLocaleDateString('tr-TR')}) sonra ${postActionRecords.length} yeni kayıt girildi (${postCats.join(', ')}).`;
      }
    }

    const reasons = [];

    // 1. KIRMIZI KONTROLÜ (Yoğun Tekrar)
    let isRed = false;

    // Kural A: Son 30 günde X+ kayıt
    if (records30d.length >= thresholds.redMinDays30) {
      isRed = true;
      reasons.push(`Son 30 günde toplam ${records30d.length} düzen kaydı (Eşik: ${thresholds.redMinDays30}+).`);
    }

    // Kural B: Aynı kategorinin kırmızı pencere içinde Y+ tekrarı
    Object.entries(catCountRedWindow).forEach(([cat, count]) => {
      if (count >= thresholds.redSameCatCount) {
        isRed = true;
        const catLabel = (window.SeedData && window.SeedData.CATEGORY_LABELS[cat]) || cat;
        reasons.push(`Son ${redSameCatDays} günde "${catLabel}" kategorisinde ${count} tekrar (Eşik: ${thresholds.redSameCatCount}+).`);
      }
    });

    if (isRed) {
      if (isPostAdminRepeat && postAdminDetails) {
        reasons.push(`⚡ ${postAdminDetails}`);
      }
      return {
        level: 'red',
        label: 'Yoğun Tekrar',
        icon: '🔴',
        dotClass: 'status-dot-red',
        pillClass: 'status-pill-red',
        reasons,
        isPostAdminRepeat,
        postAdminDetails,
        counts: {
          last30Days: records30d.length,
          last14Days: records14d.length,
          byCategory30d: catCountRedWindow,
          byCategory14d: catCount14d,
        },
      };
    }

    // 2. TURUNCU KONTROLÜ (Tekrarlayan Durum)
    let isOrange = false;

    // Kural A: Son 30 günde toplam aralık
    if (records30d.length >= thresholds.orangeMinDays30 && records30d.length <= thresholds.orangeMaxDays30) {
      isOrange = true;
      reasons.push(`Son 30 günde toplam ${records30d.length} kayıt (Eşik: ${thresholds.orangeMinDays30}–${thresholds.orangeMaxDays30}).`);
    }

    // Kural B: Aynı kategorinin turuncu pencere içinde N kez tekrarlanması
    Object.entries(catCount14d).forEach(([cat, count]) => {
      if (count >= thresholds.orangeSameCatCount) {
        isOrange = true;
        const catLabel = (window.SeedData && window.SeedData.CATEGORY_LABELS[cat]) || cat;
        reasons.push(`Son ${orangeSameCatDays} günde "${catLabel}" kategorisinde ${count} tekrar (Eşik: ${thresholds.orangeSameCatCount}).`);
      }
    });

    if (isOrange) {
      if (isPostAdminRepeat && postAdminDetails) {
        reasons.push(`⚡ ${postAdminDetails}`);
      }
      return {
        level: 'orange',
        label: 'Tekrarlayan Durum',
        icon: '🟠',
        dotClass: 'status-dot-orange',
        pillClass: 'status-pill-orange',
        reasons,
        isPostAdminRepeat,
        postAdminDetails,
        counts: {
          last30Days: records30d.length,
          last14Days: records14d.length,
          byCategory30d: catCountRedWindow,
          byCategory14d: catCount14d,
        },
      };
    }

    // 3. YEŞİL KONTROLÜ (Normal Takip)
    // Son 30 günde düşük kayıt sayısı ve kısa süreli yoğun tekrar olmaması
    if (records30d.length > 0) {
      reasons.push(`Son 30 günde ${records30d.length} kayıt (Normal takip aralığında).`);
    } else {
      reasons.push(`Aktif dönemde son 30 gün içinde düzen kaydı bulunmuyor.`);
    }

    if (isPostAdminRepeat && postAdminDetails) {
      reasons.push(`⚡ ${postAdminDetails}`);
    }

    return {
      level: 'green',
      label: 'Normal Takip',
      icon: '🟢',
      dotClass: 'status-dot-green',
      pillClass: 'status-pill-green',
      reasons,
      isPostAdminRepeat,
      postAdminDetails,
      counts: {
        last30Days: records30d.length,
        last14Days: records14d.length,
        byCategory30d: catCountRedWindow,
        byCategory14d: catCount14d,
      },
    };
  }

  /**
   * HTML Durum Rozeti (Pill) Üretir
   */
  function renderStatusPill(statusObj, compact = false) {
    if (!statusObj) return '';
    const esc = (v) => (window.UI && window.UI.escapeHtml ? window.UI.escapeHtml(v) : String(v ?? ''));
    const safeReasons = (statusObj.reasons || []).join(' • ');
    const encodedReasons = (statusObj.reasons || []).map(r => encodeURIComponent(String(r)).replace(/'/g, '%27')).join('||');
    const postAdminTag = statusObj.isPostAdminRepeat
      ? `<span class="post-admin-badge" title="${esc(statusObj.postAdminDetails || '')}">⚡ İşlem Sonrası Tekrar</span>`
      : '';

    if (compact) {
      return `
        <span class="status-pill ${esc(statusObj.pillClass)}" title="${esc(safeReasons)}" onclick="window.StatusEngine && window.StatusEngine.showStatusModal && window.StatusEngine.showStatusModal('${esc(statusObj.level)}', '${encodedReasons}', ${Boolean(statusObj.isPostAdminRepeat)})">
          <span class="status-dot ${esc(statusObj.dotClass)}"></span>
          <span>${esc(statusObj.label)}</span>
        </span>
        ${postAdminTag}
      `;
    }

    return `
      <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
        <span class="status-pill ${esc(statusObj.pillClass)}" title="${esc(safeReasons)}" onclick="window.StatusEngine && window.StatusEngine.showStatusModal && window.StatusEngine.showStatusModal('${esc(statusObj.level)}', '${encodedReasons}', ${Boolean(statusObj.isPostAdminRepeat)})">
          <span class="status-dot ${esc(statusObj.dotClass)}"></span>
          <span>${esc(statusObj.icon)} ${esc(statusObj.label)}</span>
        </span>
        ${postAdminTag}
      </div>
    `;
  }

  /**
   * Durum Detay Modalı Gösterir
   */
  function showStatusModal(level, reasonsJoined, isPostAdmin) {
    const rawReasons = reasonsJoined ? reasonsJoined.split('||').map(r => decodeURIComponent(r)) : [];
    const activeThresholds = getThresholds();
    const colors = {
      green: {
        name: 'Normal Takip (Yeşil)',
        icon: '🟢',
        desc: `Son 30 günde 0–${activeThresholds.greenMaxDays30} kayıt ve kısa süreli yoğun tekrar bulunmaması.`,
      },
      orange: {
        name: 'Tekrarlayan Durum (Turuncu)',
        icon: '🟠',
        desc: `Son 30 günde ${activeThresholds.orangeMinDays30}–${activeThresholds.orangeMaxDays30} kayıt veya son ${activeThresholds.orangeSameCatDays} günde aynı kuralın ${activeThresholds.orangeSameCatCount}+ kez tekrarlanması.`,
      },
      red: {
        name: 'Yoğun Tekrar (Kırmızı)',
        icon: '🔴',
        desc: `Son 30 günde ${activeThresholds.redMinDays30}+ kayıt veya son ${activeThresholds.redSameCatDays} günde aynı kategorinin ${activeThresholds.redSameCatCount}+ tekrarı.`,
      },
    };
    const c = colors[level] || colors.green;

    const bodyHtml = `
      <div style="padding:var(--space-xs) 0">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:var(--space-md)">
          <span style="font-size:28px">${c.icon}</span>
          <div>
            <h4 style="font-size:1.1rem;font-weight:700;margin:0">${c.name}</h4>
            <p style="font-size:var(--font-xs);color:var(--text-secondary);margin:2px 0 0 0">${c.desc}</p>
          </div>
        </div>

        <div style="background:var(--bg-tertiary);border-radius:var(--radius-md);padding:var(--space-md);margin-bottom:var(--space-md)">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:6px">
            Tetkik ve Tetiklenme Nedenleri:
          </div>
          <ul style="margin:0;padding-left:18px;font-size:var(--font-sm);color:var(--text-primary);line-height:1.6">
            ${rawReasons.map(r => `<li>${window.UI ? window.UI.escapeHtml(r) : r}</li>`).join('')}
          </ul>
        </div>

        <div style="background:#eff6ff;border-left:4px solid #2563eb;padding:10px 14px;border-radius:0 var(--radius-md) var(--radius-md) 0;font-size:var(--font-xs);color:#1e40af">
          <strong>Önemli İlke (ODİS v1):</strong> Renk, öğrenciyi etiketlemez. Kırmızı renk otomatik disiplin veya sevk anlamına gelmez; yalnızca idareye karar desteği sağlar.
        </div>
      </div>
    `;

    if (window.UI && window.UI.showModal) {
      window.UI.showModal('ODİS Tekrar Analizi ve Durum İncelemesi', bodyHtml);
    }
  }

  // Public API
  window.StatusEngine = {
    DEFAULT_THRESHOLDS,
    getThresholds,
    loadThresholds,
    saveThresholds,
    resetThresholds,
    calculateStatus,
    renderStatusPill,
    showStatusModal,
  };

})(typeof window !== 'undefined' ? window : globalThis);
