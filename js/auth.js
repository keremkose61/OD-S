/* ========================================
   ODİS — Authentication & RBAC Module (Hardened)
   Single source of truth: PHP 8 + MySQL session-based authentication.
   Offline fallback, DEMO_USERS, and localStorage session caching
   have been permanently removed for security.
   ======================================== */

const LEGACY_AUTH_STORAGE_KEY = 'odis_auth';
const LEGACY_SCHOOL_STORAGE_KEY = 'odis_active_school_id';
const BACKEND_BASE = './backend/api';

let _currentUser = null;
let _csrfToken = null;
let _sessionState = 'unauthenticated'; // 'authenticated' | 'unauthenticated' | 'network_error' | 'server_error'
let _backendAvailable = false;
let _lastAuthError = null;

/**
 * Purge any legacy or injected client-side auth/school storage keys.
 * Client storage is NEVER trusted as proof of authentication or school scope.
 */
function clearLegacyClientStorage() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
      localStorage.removeItem(LEGACY_SCHOOL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

// Immediately purge any stale/injected client-side session artifacts on load
clearLegacyClientStorage();

/**
 * Validate shape of a user object returned by the PHP backend.
 */
function isValidServerUser(user) {
  return Boolean(
    user &&
    typeof user === 'object' &&
    user.id !== undefined &&
    user.id !== null &&
    typeof user.username === 'string' &&
    user.username.length > 0 &&
    typeof user.role === 'string' &&
    ['teacher', 'counselor', 'admin'].includes(user.role) &&
    typeof user.schoolId === 'string' &&
    user.schoolId.length > 0
  );
}

/**
 * Reset in-memory session state and clean legacy storage.
 */
function resetClientSession(state = 'unauthenticated') {
  _currentUser = null;
  _csrfToken = null;
  _sessionState = state;
  clearLegacyClientStorage();
}

/**
 * Fetch a fresh CSRF token from PHP backend, returning status metadata.
 */
async function fetchCsrfTokenDetailed() {
  if (typeof fetch !== 'function') {
    return { token: null, isNetworkError: true, error: 'İstek motoru (fetch) bu ortamda kullanılamıyor.' };
  }

  try {
    const res = await fetch(`${BACKEND_BASE}/auth/csrf.php`, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });

    if (!res.ok) {
      let msg = 'Güvenlik belirteci (CSRF) sunucudan alınamadı.';
      try {
        const errData = await res.json();
        if (errData && errData.error) msg = errData.error;
      } catch {}
      return { token: null, isNetworkError: false, isServerError: res.status >= 500, status: res.status, error: msg };
    }

    const data = await res.json();
    if (!data || typeof data.csrfToken !== 'string' || data.csrfToken.length === 0) {
      return { token: null, isNetworkError: false, isServerError: true, error: 'Geçersiz güvenlik belirteci yanıtı.' };
    }

    _csrfToken = data.csrfToken;
    _backendAvailable = true;
    return { token: _csrfToken, isNetworkError: false, error: null };
  } catch {
    _backendAvailable = false;
    return {
      token: null,
      isNetworkError: true,
      error: 'Kimlik doğrulama sunucusuna ulaşılamıyor. Ağ bağlantınızı kontrol edin.',
    };
  }
}

/**
 * Fetch and cache CSRF token from PHP backend.
 */
async function fetchCsrfToken() {
  const result = await fetchCsrfTokenDetailed();
  return result.token;
}

async function getCsrfToken() {
  if (_csrfToken) return _csrfToken;
  return fetchCsrfToken();
}

/**
 * Perform JSON POST to PHP backend API with mandatory CSRF token.
 */
async function apiPost(endpoint, body) {
  const csrfToken = await getCsrfToken();
  if (!csrfToken) {
    throw new Error('CSRF_TOKEN_MISSING');
  }

  return fetch(`${BACKEND_BASE}/${endpoint}`, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(body),
  });
}

/**
 * Login user strictly via PHP backend API.
 * Never falls back to demo users, offline mode, or client storage.
 *
 * @param {string} username
 * @param {string} password
 * @returns {Promise<object>}
 */
async function login(username, password) {
  clearLegacyClientStorage();

  const cleanUsername = typeof username === 'string' ? username.trim() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!cleanUsername || !cleanPassword) {
    return { error: 'Lütfen kullanıcı adı ve şifre girin.' };
  }

  // Always verify CSRF token availability before sending login credentials
  const csrfResult = await fetchCsrfTokenDetailed();
  if (!csrfResult.token) {
    if (csrfResult.isNetworkError) {
      _sessionState = 'network_error';
      _backendAvailable = false;
    } else if (csrfResult.isServerError) {
      _sessionState = 'server_error';
      _backendAvailable = false;
    }
    return {
      error: csrfResult.error || 'Güvenlik belirteci (CSRF) alınamadığı için giriş isteği gönderilmedi.',
      isCsrfError: true,
      isNetworkError: Boolean(csrfResult.isNetworkError),
      isServerError: Boolean(csrfResult.isServerError),
    };
  }

  try {
    const res = await fetch(`${BACKEND_BASE}/auth/login.php`, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfResult.token,
      },
      body: JSON.stringify({ username: cleanUsername, password: cleanPassword }),
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (res.ok && data && isValidServerUser(data.user)) {
      _currentUser = data.user;
      _csrfToken = (typeof data.csrfToken === 'string' && data.csrfToken.length > 0) ? data.csrfToken : csrfResult.token;
      _sessionState = 'authenticated';
      _backendAvailable = true;
      _lastAuthError = null;
      return _currentUser;
    }

    // Any unsuccessful login clears any existing client session state
    resetClientSession(res.status >= 500 ? 'server_error' : 'unauthenticated');

    if (res.status >= 500) {
      _backendAvailable = false;
      const serverMsg = (data && data.error) ? data.error : 'Kimlik doğrulama servisi geçici olarak kullanılamıyor.';
      _lastAuthError = serverMsg;
      return { error: serverMsg, isServerError: true };
    }

    _backendAvailable = true;
    if (res.status === 419) {
      return {
        error: (data && data.error) ? data.error : 'Güvenlik belirteci (CSRF) doğrulanamadı. Lütfen tekrar deneyin.',
        isCsrfError: true,
      };
    }

    return {
      error: (data && data.error) ? data.error : 'Kullanıcı adı veya parola hatalı.',
    };
  } catch {
    resetClientSession('network_error');
    _backendAvailable = false;
    _lastAuthError = 'Sunucuya ulaşılamıyor. Ağ bağlantınızı ve PHP sunucu durumunu kontrol edin.';
    return {
      error: _lastAuthError,
      isNetworkError: true,
    };
  }
}

/**
 * Initialize and verify active server-side session ONLY via PHP /auth/me.php.
 * Distinguishes between valid unauthenticated state and backend network/server failures.
 *
 * @returns {Promise<{status: string, user: object|null, backendAvailable: boolean, error: string|null}>}
 */
async function initSession() {
  clearLegacyClientStorage();

  if (typeof fetch !== 'function') {
    resetClientSession('network_error');
    _backendAvailable = false;
    _lastAuthError = 'İstek motoru (fetch) bu ortamda kullanılamıyor.';
    return { status: _sessionState, user: null, backendAvailable: false, error: _lastAuthError };
  }

  try {
    const res = await fetch(`${BACKEND_BASE}/auth/me.php`, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (res.status >= 500) {
      resetClientSession('server_error');
      _backendAvailable = false;
      _lastAuthError = (data && data.error) ? data.error : 'Backend veya veritabanı servisi geçici olarak kullanılamıyor (HTTP ' + res.status + ').';
      return { status: _sessionState, user: null, backendAvailable: false, error: _lastAuthError };
    }

    if (res.status === 401 || res.status === 403) {
      resetClientSession('unauthenticated');
      _backendAvailable = true;
      _lastAuthError = null;
      return { status: _sessionState, user: null, backendAvailable: true, error: null };
    }

    if (!res.ok || !data || typeof data !== 'object') {
      resetClientSession('server_error');
      _backendAvailable = false;
      _lastAuthError = 'Kimlik doğrulama sunucusundan geçersiz yanıt alındı (HTTP ' + res.status + ').';
      return { status: _sessionState, user: null, backendAvailable: false, error: _lastAuthError };
    }

    _backendAvailable = true;

    if (isValidServerUser(data.user)) {
      _currentUser = data.user;
      _csrfToken = (typeof data.csrfToken === 'string' && data.csrfToken.length > 0) ? data.csrfToken : _csrfToken;
      _sessionState = 'authenticated';
      _lastAuthError = null;
      return { status: _sessionState, user: _currentUser, backendAvailable: true, error: null };
    }

    // Server reached cleanly, but user is not authenticated
    resetClientSession('unauthenticated');
    _lastAuthError = null;
    return { status: _sessionState, user: null, backendAvailable: true, error: null };
  } catch {
    // Network unreachable / backend stopped: NEVER restore localStorage or let user in
    resetClientSession('network_error');
    _backendAvailable = false;
    _lastAuthError = 'Kimlik doğrulama sunucusuna (PHP Backend) bağlanılamıyor. Ağ bağlantısını ve sunucuyu kontrol edin.';
    return { status: _sessionState, user: null, backendAvailable: false, error: _lastAuthError };
  }
}

/**
 * Verify current session is still active on the PHP backend.
 */
async function verifyActiveSession() {
  return initSession();
}

/**
 * Logout from both PHP backend and client in-memory state.
 * Client session state is guaranteed to be cleared under all conditions.
 */
async function logout() {
  const tokenForLogout = _csrfToken;
  resetClientSession('unauthenticated');

  if (typeof fetch !== 'function') {
    return;
  }

  try {
    let csrf = tokenForLogout;
    if (!csrf) {
      csrf = await fetchCsrfToken();
    }
    if (!csrf) {
      return;
    }

    await fetch(`${BACKEND_BASE}/auth/logout.php`, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrf,
      },
      body: JSON.stringify({}),
    });
  } catch {
    // Client session has already been cleared
  } finally {
    resetClientSession('unauthenticated');
  }
}

function getCurrentUser() {
  return _currentUser;
}

function isLoggedIn() {
  return isValidServerUser(_currentUser) && _sessionState === 'authenticated';
}

function hasRole(role) {
  return isLoggedIn() && _currentUser.role === role;
}

function canViewPrivateCounselingNotes() {
  return isLoggedIn() && _currentUser.role === 'counselor';
}

function canManageSystem() {
  return isLoggedIn() && _currentUser.role === 'admin';
}

function getDisplayName() {
  return isLoggedIn() ? _currentUser.displayName : 'Misafir Kullanıcı';
}

function getCurrentSchoolId() {
  return isLoggedIn() ? _currentUser.schoolId : null;
}

function getSessionStatus() {
  return _sessionState;
}

function isBackendAvailable() {
  return _backendAvailable;
}

function getLastAuthError() {
  return _lastAuthError;
}

function invalidateCsrfToken() {
  _csrfToken = null;
}

function invalidateLocalSession(state = 'unauthenticated') {
  resetClientSession(state);
}

const AuthExports = {
  initSession,
  verifyActiveSession,
  login,
  logout,
  getCurrentUser,
  isLoggedIn,
  hasRole,
  canViewPrivateCounselingNotes,
  canManageSystem,
  getDisplayName,
  getCurrentSchoolId,
  getCsrfToken,
  fetchCsrfToken,
  invalidateCsrfToken,
  invalidateLocalSession,
  apiPost,
  getSessionStatus,
  isBackendAvailable,
  getLastAuthError,
};

if (typeof window !== 'undefined') {
  window.Auth = AuthExports;
}

if (typeof global !== 'undefined') {
  global.Auth = AuthExports;
}
