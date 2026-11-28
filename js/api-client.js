/* ========================================
   ODİS — Centralized Backend API Client (Phase 2)
   Handles all HTTP communication with the PHP 8 + MySQL 8 REST API.

   Security & Resilience Guarantees:
   - Always sends PHP session cookies via credentials: 'same-origin'.
   - Enforces X-CSRF-Token on all state-changing HTTP methods (POST, PUT, PATCH, DELETE).
   - Validates JSON responses strictly.
   - Zero fallback to IndexedDB on network or server errors.
   - Handles 401 (session expiry), 403, 404, 419 (CSRF), 422, 429, and 5xx deterministically.
   ======================================== */

(function (globalScope) {
  'use strict';

  const DEFAULT_BASE_URL = './backend/api';
  const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

  class ApiError extends Error {
    constructor(message, { status = 0, code = 'API_ERROR', data = null, isNetworkError = false } = {}) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.data = data;
      this.isNetworkError = isNetworkError;
    }
  }

  function showUserNotification(message, type = 'error') {
    if (typeof UI !== 'undefined' && typeof UI.showToast === 'function') {
      UI.showToast(message, type);
    }
  }

  function buildUrl(endpoint, query = null) {
    const cleanEndpoint = String(endpoint || '').replace(/^\/+/, '');
    const base = `${DEFAULT_BASE_URL}/${cleanEndpoint}`;
    if (!query || typeof query !== 'object') return base;

    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params.append(key, String(value));
      }
    });

    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }

  function extractErrorMessage(data, fallback) {
    if (data && typeof data === 'object') {
      if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
      if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
    }
    return fallback;
  }

  function handleUnauthorized() {
    if (typeof Auth !== 'undefined') {
      if (typeof Auth.invalidateLocalSession === 'function') {
        Auth.invalidateLocalSession('unauthenticated');
      } else if (typeof Auth.logout === 'function') {
        Auth.logout();
      }
    }
    showUserNotification('Oturumunuz sona erdi veya yetkisiz erişim tespit edildi. Lütfen tekrar giriş yapın.', 'warning');
    if (typeof Router !== 'undefined' && typeof Router.navigate === 'function' && Router.ROUTES) {
      Router.navigate(Router.ROUTES.LOGIN);
    }
  }

  /**
   * Execute an HTTP request against the PHP backend API.
   */
  async function request(endpoint, options = {}) {
    if (typeof fetch !== 'function') {
      throw new ApiError('İstek motoru (fetch) bu ortamda kullanılamıyor.', {
        status: 0,
        code: 'NETWORK_ERROR',
        isNetworkError: true,
      });
    }

    const method = String(options.method || 'GET').toUpperCase();
    const url = buildUrl(endpoint, options.query || null);
    const headers = {
      Accept: 'application/json',
      ...(options.headers || {}),
    };

    const fetchOptions = {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
    };

    if (STATE_CHANGING_METHODS.has(method)) {
      if (typeof Auth === 'undefined' || typeof Auth.getCsrfToken !== 'function') {
        throw new ApiError('Güvenlik modülü (Auth) hazır olmadığı için yazma isteği engellendi.', {
          status: 419,
          code: 'CSRF_UNAVAILABLE',
        });
      }

      const csrfToken = await Auth.getCsrfToken();
      if (!csrfToken) {
        const errMsg = 'Güvenlik belirteci (CSRF) alınamadığı için istek gönderilmedi.';
        showUserNotification(errMsg, 'error');
        throw new ApiError(errMsg, { status: 419, code: 'CSRF_TOKEN_MISSING' });
      }
      headers['X-CSRF-Token'] = csrfToken;

      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        fetchOptions.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      }
    }

    let response;
    try {
      response = await fetch(url, fetchOptions);
    } catch {
      const msg = 'Sunucuya ulaşılamıyor. Ağ bağlantınızı ve PHP sunucusunu kontrol edin (IndexedDB fallback kapalıdır).';
      if (!options.silent) showUserNotification(msg, 'error');
      throw new ApiError(msg, {
        status: 0,
        code: 'NETWORK_ERROR',
        isNetworkError: true,
      });
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      const msg = response.status >= 500
        ? `Sunucu geçici bir hata döndürdü (HTTP ${response.status}).`
        : `Sunucudan geçerli JSON yanıtı alınamadı (HTTP ${response.status}).`;
      if (!options.silent) showUserNotification(msg, 'error');
      throw new ApiError(msg, {
        status: response.status,
        code: response.status >= 500 ? 'SERVER_ERROR' : 'INVALID_JSON',
      });
    }

    if (response.ok) {
      return data;
    }

    const status = response.status;

    if (status === 401) {
      handleUnauthorized();
      throw new ApiError(extractErrorMessage(data, 'Oturum açmanız gerekiyor.'), {
        status: 401,
        code: 'UNAUTHORIZED',
        data,
      });
    }

    if (status === 419) {
      if (typeof Auth !== 'undefined' && typeof Auth.invalidateCsrfToken === 'function') {
        Auth.invalidateCsrfToken();
      }
      const msg = extractErrorMessage(data, 'Güvenlik belirteci (CSRF) geçersiz veya süresi dolmuş. Lütfen tekrar deneyin.');
      if (!options.silent) showUserNotification(msg, 'error');
      throw new ApiError(msg, { status: 419, code: 'CSRF_INVALID', data });
    }

    if (status === 403) {
      const msg = extractErrorMessage(data, 'Bu işlem için yetkiniz bulunmuyor.');
      if (!options.silent) showUserNotification(msg, 'error');
      throw new ApiError(msg, { status: 403, code: 'FORBIDDEN', data });
    }

    if (status === 404) {
      const msg = extractErrorMessage(data, 'İstenen kayıt bulunamadı.');
      if (!options.silent) showUserNotification(msg, 'warning');
      throw new ApiError(msg, { status: 404, code: 'NOT_FOUND', data });
    }

    if (status === 409) {
      // Conflicts (e.g., duplicate studentNo or duplicate same-day record warning) return data to caller
      const msg = extractErrorMessage(data, 'Çakışan veya mükerrer kayıt tespit edildi.');
      throw new ApiError(msg, { status: 409, code: 'CONFLICT', data });
    }

    if (status === 422) {
      const msg = extractErrorMessage(data, 'Gönderilen veriler doğrulamadan geçemedi.');
      if (!options.silent) showUserNotification(msg, 'warning');
      throw new ApiError(msg, { status: 422, code: 'VALIDATION_ERROR', data });
    }

    if (status === 429) {
      const msg = extractErrorMessage(data, 'Çok fazla istek gönderildi. Lütfen daha sonra tekrar deneyin.');
      if (!options.silent) showUserNotification(msg, 'warning');
      throw new ApiError(msg, { status: 429, code: 'RATE_LIMITED', data });
    }

    if (status === 501) {
      const code = (data && typeof data.code === 'string' && data.code.trim()) ? data.code.trim() : 'NOT_IMPLEMENTED';
      const msg = extractErrorMessage(data, 'Bu işlem veya veritabanı şeması sunucuda henüz etkin değil.');
      if (!options.silent) showUserNotification(msg, 'warning');
      throw new ApiError(msg, { status: 501, code, data });
    }

    if (status >= 500) {
      const msg = extractErrorMessage(data, `Sunucu hatası oluştu (HTTP ${status}).`);
      if (!options.silent) showUserNotification(msg, 'error');
      throw new ApiError(msg, { status, code: 'SERVER_ERROR', data });
    }

    const fallbackMsg = extractErrorMessage(data, `Beklenmeyen API hatası (HTTP ${status}).`);
    if (!options.silent) showUserNotification(fallbackMsg, 'error');
    throw new ApiError(fallbackMsg, { status, code: 'HTTP_ERROR', data });
  }

  function get(endpoint, query = null, options = {}) {
    return request(endpoint, { ...options, method: 'GET', query });
  }

  function post(endpoint, body = {}, options = {}) {
    return request(endpoint, { ...options, method: 'POST', body });
  }

  function put(endpoint, body = {}, options = {}) {
    return request(endpoint, { ...options, method: 'PUT', body });
  }

  function patch(endpoint, body = {}, options = {}) {
    return request(endpoint, { ...options, method: 'PATCH', body });
  }

  function del(endpoint, body = undefined, options = {}) {
    return request(endpoint, { ...options, method: 'DELETE', body });
  }

  function notImplemented(moduleName, operationName, missingDetail) {
    const msg = `${moduleName}.${operationName} işlemi henüz desteklenmiyor: ${missingDetail}`;
    throw new ApiError(msg, { status: 501, code: 'NOT_IMPLEMENTED' });
  }

  const ApiClientExports = {
    ApiError,
    request,
    get,
    post,
    put,
    patch,
    delete: del,
    notImplemented,
    buildUrl,
  };

  if (typeof globalScope !== 'undefined') {
    globalScope.ApiClient = ApiClientExports;
  }
})(typeof window !== 'undefined' ? window : globalThis);
