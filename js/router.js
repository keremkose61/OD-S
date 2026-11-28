/* ========================================
   ODİS — Hardened Router Module
   SPA client-side routing with strict server-verified auth guard
   and UI-level RBAC protection.

   SECURITY NOTE:
   Client-side route and role checks provide UI-layer defense only.
   Authoritative authentication, RBAC (require_role), school_id
   multi-tenant isolation, and counseling privacy are enforced
   on the PHP 8 + MySQL backend API endpoints.
   ======================================== */

const ROUTES = {
  LOGIN: 'login',
  TEACHER_HOME: 'teacher-home',
  STUDENT_SEARCH: 'student-search',
  STUDENT_CARD: 'student-card',
  QR_SCANNER: 'qr-scanner',
  NEW_RECORD: 'new-record',
  NEW_OBSERVATION: 'new-observation',
  COUNSELOR_DASHBOARD: 'counselor-dashboard',
  ADMIN_DASHBOARD: 'admin-dashboard',
  STUDENT_DETAIL: 'student-detail',
};

let currentRoute = null;
let routeParams = {};
let routerLocked = false;
let lockReason = null;
let lockMessage = null;
let routerInitialized = false;

function getDefaultRouteForUser(user) {
  if (!user || !user.role) return ROUTES.LOGIN;
  if (user.role === 'admin') return ROUTES.ADMIN_DASHBOARD;
  if (user.role === 'counselor') return ROUTES.COUNSELOR_DASHBOARD;
  return ROUTES.TEACHER_HOME;
}

function renderFallbackLockScreen(title, message) {
  const app = typeof document !== 'undefined' ? document.getElementById('app') : null;
  if (!app) return;
  app.innerHTML = `
    <div class="login-layout">
      <div class="login-card" style="text-align:center;padding:var(--space-2xl);max-width:540px">
        <div style="font-size:44px;margin-bottom:var(--space-md)">🔒</div>
        <h1 style="font-size:var(--font-xl);margin-bottom:var(--space-sm);color:var(--text-primary)">${title}</h1>
        <p style="color:var(--text-secondary);margin-bottom:var(--space-lg);line-height:1.6">${message}</p>
        <button type="button" class="btn btn-primary btn-lg" onclick="location.reload()">Tekrar Dene</button>
      </div>
    </div>
  `;
}

/**
 * Lock all router navigation when backend authentication is unreachable.
 */
function lock(reason = 'backend_unavailable', message = 'Kimlik doğrulama sunucusuna ulaşılamıyor.') {
  routerLocked = true;
  lockReason = reason;
  lockMessage = message;
  currentRoute = null;

  if (typeof window !== 'undefined' && typeof window.renderBackendLockedScreen === 'function') {
    window.renderBackendLockedScreen({ status: reason, error: message });
  } else {
    renderFallbackLockScreen('Sistem Güvenlik Kilidi', message);
  }
}

function unlock() {
  routerLocked = false;
  lockReason = null;
  lockMessage = null;
}

function isLocked() {
  return routerLocked;
}

/**
 * Navigate to a route with mandatory authentication and UI RBAC checks.
 */
function navigate(route, params = {}) {
  // Stop QR scanner if navigating away
  if (currentRoute === ROUTES.QR_SCANNER && route !== ROUTES.QR_SCANNER && typeof window !== 'undefined' && window.QrScanner) {
    window.QrScanner.stop();
  }

  // 1. Hard lock when backend is unavailable
  if (routerLocked) {
    lock(lockReason, lockMessage);
    return;
  }

  const isAuth = typeof Auth !== 'undefined' && Auth.isLoggedIn();

  // 2. Strict Authentication Guard (Blocks all protected routes unless verified by PHP session)
  if (route !== ROUTES.LOGIN && !isAuth) {
    if (typeof UI !== 'undefined' && UI.showToast) {
      UI.showToast('Korumalı ekranlara erişim için sunucu oturumu gereklidir.', 'warning');
    }
    route = ROUTES.LOGIN;
    params = {};
  }

  // 3. Do not leave authenticated user on login screen unexpectedly
  if (route === ROUTES.LOGIN && isAuth) {
    route = getDefaultRouteForUser(Auth.getCurrentUser());
    params = {};
  }

  // 4. UI-level Role Guards (RBAC) - PHP API enforces authoritative RBAC
  if (isAuth && route !== ROUTES.LOGIN) {
    const user = Auth.getCurrentUser();
    if (route === ROUTES.ADMIN_DASHBOARD && user?.role !== 'admin') {
      if (typeof UI !== 'undefined' && UI.showToast) {
        UI.showToast('Yetkisiz erişim engellendi: Yönetici paneline yalnızca idareciler erişebilir.', 'error');
      }
      route = getDefaultRouteForUser(user);
      params = {};
    } else if (route === ROUTES.COUNSELOR_DASHBOARD && user?.role !== 'counselor' && user?.role !== 'admin') {
      if (typeof UI !== 'undefined' && UI.showToast) {
        UI.showToast('Yetkisiz erişim engellendi: Rehberlik paneline yalnızca yetkili personel erişebilir.', 'error');
      }
      route = ROUTES.TEACHER_HOME;
      params = {};
    }
  }

  currentRoute = route;
  routeParams = params;

  // Update URL hash safely
  if (typeof window !== 'undefined' && window.location) {
    const hashParts = [route];
    if (params.id) hashParts.push(params.id);
    window.location.hash = '#' + hashParts.join('/');
  }

  // Hide all screens
  if (typeof document !== 'undefined' && document.querySelectorAll) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  }

  // Render and show target screen
  renderScreen(route, params);
}

/**
 * Get current route parameters.
 */
function getParams() {
  return routeParams;
}

/**
 * Parse hash, verify active PHP session on navigation, and route safely.
 */
async function handleHashChange(skipServerVerify = false) {
  if (routerLocked) {
    lock(lockReason, lockMessage);
    return;
  }

  const hash = (typeof window !== 'undefined' && window.location && window.location.hash)
    ? window.location.hash.replace('#', '')
    : '';
  const parts = hash.split('/');
  const route = parts[0] || '';
  const id = parts[1] || '';

  const isAuth = typeof Auth !== 'undefined' && Auth.isLoggedIn();

  // Verify live PHP session when navigating between protected hashes
  if (!skipServerVerify && isAuth && route !== ROUTES.LOGIN && typeof Auth.verifyActiveSession === 'function') {
    const sessionCheck = await Auth.verifyActiveSession();
    if (!sessionCheck.backendAvailable) {
      lock(sessionCheck.status, sessionCheck.error);
      return;
    }
    if (sessionCheck.status !== 'authenticated') {
      if (typeof UI !== 'undefined' && UI.showToast) {
        UI.showToast('Oturumunuz sona erdi veya sunucu tarafından sonlandırıldı.', 'warning');
      }
      navigate(ROUTES.LOGIN);
      return;
    }
  }

  if (!route) {
    if (typeof Auth !== 'undefined' && Auth.isLoggedIn()) {
      navigate(getDefaultRouteForUser(Auth.getCurrentUser()));
    } else {
      navigate(ROUTES.LOGIN);
    }
    return;
  }

  // Auth guard
  if (route !== ROUTES.LOGIN && (typeof Auth === 'undefined' || !Auth.isLoggedIn())) {
    navigate(ROUTES.LOGIN);
    return;
  }

  navigate(route, { id });
}

/**
 * Render a screen based on route after enforcing auth & data integration gate.
 */
function renderScreen(route, params) {
  if (routerLocked) {
    lock(lockReason, lockMessage);
    return;
  }

  if (route !== ROUTES.LOGIN && (typeof Auth === 'undefined' || !Auth.isLoggedIn())) {
    renderLoginScreen();
    return;
  }

  // Gate un-migrated IndexedDB domain views so un-migrated local data is never presented as production MySQL data
  const runtimeStatus = (typeof window !== 'undefined' && window.ODIS_RUNTIME_STATUS) ? window.ODIS_RUNTIME_STATUS : null;
  if (route !== ROUTES.LOGIN && runtimeStatus && runtimeStatus.dataApiIntegrated === false) {
    const user = Auth.getCurrentUser();
    if (typeof window !== 'undefined' && typeof window.renderProtectedModuleLockScreen === 'function') {
      window.renderProtectedModuleLockScreen(user, route);
    } else {
      renderFallbackLockScreen(
        'Backend Veri Entegrasyonu Tamamlanmadı',
        'Kimlik doğrulama aktif ancak öğrenci ve kayıt modülleri henüz sunucu API ile entegre olmadığı için korumalı ekranlar geçici olarak kilitlenmiştir.'
      );
    }
    return;
  }

  switch (route) {
    case ROUTES.LOGIN:
      renderLoginScreen();
      break;
    case ROUTES.TEACHER_HOME:
      renderTeacherHome();
      break;
    case ROUTES.STUDENT_SEARCH:
      renderStudentSearch();
      break;
    case ROUTES.STUDENT_CARD:
      renderStudentCard(params.id, params.year);
      break;
    case ROUTES.QR_SCANNER:
      renderQrScanner();
      break;
    case ROUTES.NEW_RECORD:
      renderNewRecord(params.id);
      break;
    case ROUTES.NEW_OBSERVATION:
      renderNewObservation(params.id);
      break;
    case ROUTES.COUNSELOR_DASHBOARD:
      renderCounselorDashboard();
      break;
    case ROUTES.ADMIN_DASHBOARD:
      renderAdminDashboard();
      break;
    case ROUTES.STUDENT_DETAIL:
      renderStudentDetail(params.id, params.year);
      break;
    default:
      if (typeof Auth !== 'undefined' && Auth.isLoggedIn()) {
        navigate(getDefaultRouteForUser(Auth.getCurrentUser()));
      } else {
        navigate(ROUTES.LOGIN);
      }
  }
}

/**
 * Shared guard for view functions when called directly or via router.
 * Enforces: backend lock, authenticated session, UI RBAC, and API-integration gate.
 */
function enforceViewAccess(route, requiredRoles = null) {
  if (routerLocked) {
    lock(lockReason, lockMessage);
    return false;
  }

  if (typeof Auth === 'undefined' || !Auth.isLoggedIn()) {
    navigate(ROUTES.LOGIN);
    return false;
  }

  const user = Auth.getCurrentUser();
  if (Array.isArray(requiredRoles) && requiredRoles.length > 0 && !requiredRoles.includes(user?.role)) {
    if (typeof UI !== 'undefined' && UI.showToast) {
      UI.showToast('Yetkisiz erişim engellendi: Bu ekran için yetkiniz bulunmuyor.', 'error');
    }
    navigate(getDefaultRouteForUser(user));
    return false;
  }

  const runtimeStatus = (typeof window !== 'undefined' && window.ODIS_RUNTIME_STATUS) ? window.ODIS_RUNTIME_STATUS : null;
  if (route !== ROUTES.LOGIN && runtimeStatus && runtimeStatus.dataApiIntegrated === false) {
    if (typeof window !== 'undefined' && typeof window.renderProtectedModuleLockScreen === 'function') {
      window.renderProtectedModuleLockScreen(user, route);
    } else {
      renderFallbackLockScreen(
        'Backend Veri Entegrasyonu Tamamlanmadı',
        'Kimlik doğrulama aktif ancak öğrenci ve kayıt modülleri henüz sunucu API ile entegre olmadığı için korumalı ekranlar geçici olarak kilitlenmiştir.'
      );
    }
    return false;
  }

  return true;
}

/**
 * Initialize router. Must ONLY be called after Auth.initSession() succeeds and backend is reachable.
 */
function initRouter() {
  if (!routerInitialized && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    routerInitialized = true;
    window.addEventListener('hashchange', () => handleHashChange(false));
  }
  handleHashChange(true);
}

const RouterExports = {
  navigate,
  getParams,
  init: initRouter,
  lock,
  unlock,
  isLocked,
  enforceViewAccess,
  getDefaultRouteForUser,
  ROUTES,
};

if (typeof window !== 'undefined') {
  window.Router = RouterExports;
}

if (typeof global !== 'undefined') {
  global.Router = RouterExports;
}
