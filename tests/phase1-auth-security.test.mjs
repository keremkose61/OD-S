import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Simulated browser storage
const storageMap = new Map();
global.localStorage = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear(),
};
global.sessionStorage = {
  getItem: (k) => (storageMap.has('__sess_' + k) ? storageMap.get('__sess_' + k) : null),
  setItem: (k, v) => storageMap.set('__sess_' + k, String(v)),
  removeItem: (k) => storageMap.delete('__sess_' + k),
  clear: () => storageMap.clear(),
};

class MockElement {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._innerHTML = '';
    this._textContent = '';
    this.dataset = {};
    this.style = {};
    this.listeners = {};
    this.classList = {
      classes: new Set(),
      add: (c) => this.classList.classes.add(c),
      remove: (c) => this.classList.classes.delete(c),
      contains: (c) => this.classList.classes.has(c),
      toggle: (c) => (this.classList.classes.has(c) ? this.classList.classes.delete(c) : this.classList.classes.add(c)),
    };
  }
  get textContent() { return this._textContent || this._innerHTML; }
  set textContent(val) {
    this._textContent = String(val);
    this._innerHTML = String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(val) { this._innerHTML = String(val); }
  appendChild(child) {
    this.children.push(child);
    if (child._innerHTML) this._innerHTML += child._innerHTML;
  }
  addEventListener(evt, fn) {
    this.listeners[evt] = this.listeners[evt] || [];
    this.listeners[evt].push(fn);
  }
  removeEventListener() {}
  setAttribute() {}
  getAttribute() { return null; }
  remove() {}
  click() {}
  focus() {}
}

const appElement = new MockElement('div');
const domListeners = {};
global.document = {
  getElementById: (id) => (id === 'app' ? appElement : new MockElement('div')),
  querySelectorAll: () => [],
  querySelector: () => new MockElement('div'),
  createElement: (tag) => new MockElement(tag),
  addEventListener: (evt, fn) => {
    domListeners[evt] = domListeners[evt] || [];
    domListeners[evt].push(fn);
  },
  removeEventListener: () => {},
  body: new MockElement('body'),
  referrer: '',
};
global.window = global;
global.location = { hash: '', reload: () => {} };
global.matchMedia = () => ({ matches: false });
Object.defineProperty(global, 'navigator', {
  value: { onLine: true, userAgent: 'node-test' },
  configurable: true,
});
global.CustomEvent = class CustomEvent {
  constructor(name, options = {}) {
    this.name = name;
    this.detail = options.detail;
  }
};
global.dispatchEvent = () => true;
const windowListeners = {};
global.addEventListener = (evt, fn) => {
  windowListeners[evt] = windowListeners[evt] || [];
  windowListeners[evt].push(fn);
};

// Mock IndexedDB non-destructively (ensuring no auto-delete/mutation)
let idbCleared = false;
global.Database = {
  STORES: {
    SCHOOLS: 'schools',
    ACADEMIC_YEARS: 'academic_years',
    STAFF: 'staff',
    CLASSES: 'classes',
    STUDENTS: 'students',
    ORDER_RECORDS: 'order_records',
    OBSERVATIONS: 'observations',
    SUPPORT_CASES: 'support_cases',
    ACTIONS: 'admin_actions',
    AUDIT_LOGS: 'audit_logs',
  },
  open: async () => true,
  get: async () => null,
  getAll: async () => [],
  put: async () => {},
  bulkPut: async () => {},
  clear: async () => { idbCleared = true; },
  count: async () => 0,
  getByIndex: async () => [],
};

// Mock PHP backend router via global.fetch
let mockFetchImpl = async () => {
  throw new TypeError('Fetch not configured');
};
global.fetch = (...args) => mockFetchImpl(...args);

function loadScript(relPath) {
  const code = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
  vm.runInThisContext(code, { filename: relPath });
}

loadScript('js/seed-data.js');
loadScript('js/ui.js');
loadScript('js/status-engine.js');
loadScript('js/auth.js');
loadScript('js/schools.js');
loadScript('js/students.js');
loadScript('js/records.js');
loadScript('js/admin-actions.js');
loadScript('js/dashboard.js');
loadScript('js/router.js');
loadScript('js/counselor.view.js');
loadScript('js/admin.view.js');
loadScript('js/teacher.view.js');
loadScript('js/student.view.js');
loadScript('js/app.js');

function mockJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const results = [];
let toastLog = [];
const originalToast = global.UI.showToast;
global.UI.showToast = (msg, type) => {
  toastLog.push({ msg, type });
};

async function runCase(id, name, fn) {
  toastLog = [];
  try {
    await fn();
    results.push({ id, name, status: 'PASS' });
    console.log(`✓ [${id}] ${name}: PASS`);
  } catch (err) {
    results.push({ id, name, status: 'FAIL', error: err.message });
    console.error(`✗ [${id}] ${name}: FAIL -> ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log('======================================================================');
  console.log('   ODİS AŞAMA 1 — KİMLİK DOĞRULAMA GÜVENLİK TESTLERİ (MOCK BACKEND)   ');
  console.log('======================================================================\n');

  // Verify demo artifacts removed from runtime Auth module
  assert(!('DEMO_USERS' in Auth), 'Auth.DEMO_USERS kaldırılmış olmalıdır');

  // Bootstrap app.js DOMContentLoaded once with unauthenticated backend to wire Router.init()
  mockFetchImpl = async (url) => {
    if (url.endsWith('/auth/me.php')) return mockJsonResponse(200, { user: null });
    return mockJsonResponse(404, {});
  };
  for (const fn of (domListeners['DOMContentLoaded'] || [])) {
    await fn();
  }
  assert(Router.isLocked() === false && window.location.hash === '#login', 'Başlangıçta oturumsuz durumda #login açılmalıdır');

  // 1. Geçerli kullanıcı adı ve şifre ile giriş
  await runCase('TEST-01', 'Geçerli kullanıcı adı ve şifre ile giriş', async () => {
    let loginCalled = false;
    mockFetchImpl = async (url, opts) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_tok_1' });
      if (url.endsWith('/auth/login.php')) {
        loginCalled = true;
        assert(opts.headers['X-CSRF-Token'] === 'csrf_tok_1', 'X-CSRF-Token başlığı gönderilmedi');
        return mockJsonResponse(200, {
          user: { id: 10, username: 'test_teacher', displayName: 'Test Öğretmen', role: 'teacher', schoolId: 'school_kasif', schoolName: 'Kaşif Kalkavan AL' },
          csrfToken: 'csrf_tok_rotated',
        });
      }
      return mockJsonResponse(404, {});
    };

    const user = await Auth.login('test_teacher', 'StrongTestPass#2026');
    assert(loginCalled, 'PHP login.php çağrılmalıdır');
    assert(user && user.username === 'test_teacher' && user.role === 'teacher', 'Sunucudan dönen kullanıcı oturuma alınmalıdır');
    assert(Auth.isLoggedIn() === true, 'Auth.isLoggedIn() true olmalıdır');
    assert(Auth.getCurrentSchoolId() === 'school_kasif', 'Okul kimliği sunucu oturumundan gelmelidir');
    assert(localStorage.getItem('odis_auth') === null, 'localStorage içine sahte/kalıcı oturum yazılmamalıdır');
    await Auth.logout();
  });

  // 2. Hatalı şifre ile giriş
  await runCase('TEST-02', 'Hatalı şifre ile giriş', async () => {
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_tok_2' });
      if (url.endsWith('/auth/login.php')) return mockJsonResponse(401, { error: 'Kullanıcı adı veya parola hatalı.' });
      return mockJsonResponse(404, {});
    };
    const res = await Auth.login('test_teacher', 'WrongPass!');
    assert(Boolean(res.error), 'Hata mesajı dönmelidir');
    assert(Auth.isLoggedIn() === false, 'Oturum açılmamalıdır');
  });

  // 3. Olmayan kullanıcı ile giriş
  await runCase('TEST-03', 'Olmayan kullanıcı ile giriş (demo fallback olmadan ret)', async () => {
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_tok_3' });
      if (url.endsWith('/auth/login.php')) return mockJsonResponse(401, { error: 'Kullanıcı adı veya parola hatalı.' });
      return mockJsonResponse(404, {});
    };
    const res = await Auth.login('nonexistent_user', 'SomePass123456');
    assert(Boolean(res.error), 'Olmayan kullanıcı reddedilmelidir');
    assert(Auth.isLoggedIn() === false, 'Fallback oturumu kesinlikle açılmamalıdır');
  });

  // 4. Backend kapalıyken giriş ve başlatma denemesi
  await runCase('TEST-04', 'Backend kapalıyken giriş ve sistem kilidi', async () => {
    mockFetchImpl = async () => {
      throw new TypeError('Failed to fetch');
    };
    const initRes = await Auth.initSession();
    assert(initRes.backendAvailable === false && initRes.status === 'network_error', 'Ağ hatası status=network_error olarak ayrılmalıdır');
    assert(Auth.isLoggedIn() === false, 'Backend kapalıyken oturum açılmamalıdır');

    Router.lock(initRes.status, initRes.error);
    assert(Router.isLocked() === true, 'Router kilitlenmelidir');
    Router.navigate(Router.ROUTES.LOGIN);
    assert(appElement.innerHTML.includes('SERVİS KİLİTLİ'), 'Kullanıcıya bağlantı hatası / kilit ekranı gösterilmelidir');
    Router.unlock();

    const loginRes = await Auth.login('teacher1', 'ValidPass12345!');
    assert(loginRes.isNetworkError === true && Auth.isLoggedIn() === false, 'Backend kapalıyken giriş isteği başarısız olup kullanıcıyı içeri almamalıdır');
  });

  // 5. PHP oturumu olmayan kullanıcı
  await runCase('TEST-05', 'PHP oturumu olmayan kullanıcı', async () => {
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/me.php')) return mockJsonResponse(200, { user: null });
      return mockJsonResponse(401, { error: 'Unauthorized' });
    };
    const res = await Auth.initSession();
    assert(res.backendAvailable === true && res.status === 'unauthenticated' && res.user === null, 'Oturumsuz durum ağ hatasından ayrı olarak unauthenticated dönmelidir');
    Router.navigate(Router.ROUTES.ADMIN_DASHBOARD);
    assert(window.location.hash === '#login', 'Korumalı sayfaya erişim #login adresine yönlendirilmelidir');
  });

  // 6. Süresi dolmuş oturum
  await runCase('TEST-06', 'Süresi dolmuş PHP oturumu', async () => {
    // First authenticate user
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_6' });
      if (url.endsWith('/auth/login.php')) {
        return mockJsonResponse(200, { user: { id: 1, username: 't1', displayName: 'T1', role: 'teacher', schoolId: 'school_kasif' }, csrfToken: 'csrf_6b' });
      }
      if (url.endsWith('/auth/me.php')) {
        // Now simulate PHP session expiry (idle_timeout > 1800)
        return mockJsonResponse(200, { user: null });
      }
      return mockJsonResponse(404, {});
    };

    await Auth.login('t1', 'ValidPass12345!');
    assert(Auth.isLoggedIn() === true, 'Başlangıçta oturum açık olmalı');

    // Trigger hash navigation (which triggers Auth.verifyActiveSession in handleHashChange)
    window.location.hash = '#student-search';
    for (const fn of (windowListeners['hashchange'] || [])) {
      await fn();
    }
    assert(Auth.isLoggedIn() === false, 'Süresi dolmuş oturum temizlenmelidir');
    assert(window.location.hash === '#login', 'Kullanıcı login ekranına yönlendirilmelidir');
  });

  // 7. Logout sonrası tekrar korumalı sayfaya erişim
  await runCase('TEST-07', 'Logout sonrası korumalı sayfaya erişim engeli', async () => {
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_7' });
      if (url.endsWith('/auth/login.php')) {
        return mockJsonResponse(200, { user: { id: 2, username: 't2', displayName: 'T2', role: 'admin', schoolId: 'school_kasif' }, csrfToken: 'csrf_7b' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(200, { user: null });
    };

    await Auth.login('t2', 'ValidPass12345!');
    assert(Auth.isLoggedIn() === true, 'Giriş başarılı olmalı');
    await Auth.logout();
    assert(Auth.isLoggedIn() === false, 'Logout sonrası isLoggedIn false olmalı');
    assert(Auth.getCurrentUser() === null, 'Kullanıcı nesnesi silinmiş olmalı');

    Router.navigate(Router.ROUTES.ADMIN_DASHBOARD);
    assert(window.location.hash === '#login', 'Logout sonrası korumalı sayfaya yönlendirme #login ile durdurulmalıdır');

    await renderAdminDashboard();
    assert(window.location.hash === '#login', 'Doğrudan view çağrısı da #login ekranına yönlendirmelidir');
  });

  // 8. localStorage içine sahte kullanıcı eklenmesi
  await runCase('TEST-08', 'localStorage içine sahte kullanıcı eklenmesi', async () => {
    localStorage.setItem('odis_auth', JSON.stringify({ id: 99, username: 'fake', role: 'teacher', schoolId: 'school_kasif' }));
    localStorage.setItem('odis_active_school_id', 'school_ataturk');

    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/me.php')) return mockJsonResponse(200, { user: null });
      return mockJsonResponse(404, {});
    };

    await Auth.initSession();
    assert(Auth.isLoggedIn() === false, 'localStorage sahte kullanıcısı oturum açamamalıdır');
    assert(Auth.getCurrentSchoolId() === null, 'Sahte schoolId kullanılmamalıdır');
    assert(localStorage.getItem('odis_auth') === null, 'Sahte odis_auth anahtarı temizlenmelidir');
    assert(localStorage.getItem('odis_active_school_id') === null, 'Sahte odis_active_school_id temizlenmelidir');
  });

  // 9. localStorage içine sahte admin rolü eklenmesi
  await runCase('TEST-09', 'localStorage içine sahte admin rolü eklenmesi', async () => {
    // 9a: Backend online, user not logged in on PHP, fake admin in localStorage
    localStorage.setItem('odis_auth', JSON.stringify({ id: 999, username: 'hacker', role: 'admin', schoolId: 'school_kasif' }));
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/me.php')) return mockJsonResponse(200, { user: null });
      return mockJsonResponse(404, {});
    };
    window.location.hash = '#admin-dashboard';
    for (const fn of (domListeners['DOMContentLoaded'] || [])) {
      await fn();
    }
    assert(Auth.canManageSystem() === false && Auth.isLoggedIn() === false, 'Sahte admin localStorage kaydı asla admin yetkisi vermemelidir');
    assert(window.location.hash === '#login', 'Sahte admin ile yönetici paneli açılamamalı, #login e dönmelidir');

    // 9b: Backend offline, fake admin in localStorage
    localStorage.setItem('odis_auth', JSON.stringify({ id: 999, username: 'hacker', role: 'admin', schoolId: 'school_kasif' }));
    mockFetchImpl = async () => { throw new TypeError('Offline'); };
    for (const fn of (domListeners['DOMContentLoaded'] || [])) {
      await fn();
    }
    assert(Router.isLocked() === true && Auth.canManageSystem() === false, 'Backend kapalıyken sahte admin ile sistem kilitli kalmalıdır');
    Router.unlock();
  });

  // 10. CSRF token alınamaması
  await runCase('TEST-10', 'CSRF token alınamaması durumunda login engeli', async () => {
    let loginAttempted = false;
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(503, { error: 'Servis geçici olarak kullanılamıyor.' });
      if (url.endsWith('/auth/login.php')) {
        loginAttempted = true;
        return mockJsonResponse(200, {});
      }
      return mockJsonResponse(404, {});
    };

    const res = await Auth.login('t1', 'ValidPass12345!');
    assert(loginAttempted === false, 'CSRF token alınamadığında login.php isteği KESİNLİKLE gönderilmemelidir');
    assert(res.isCsrfError === true && Auth.isLoggedIn() === false, 'CSRF hatası döndürülmeli ve oturum açılmamalıdır');
  });

  // 11. Öğretmenin yönetici ekranına erişim denemesi
  await runCase('TEST-11', 'Öğretmenin yönetici ekranına erişim denemesi (UI RBAC)', async () => {
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_11' });
      if (url.endsWith('/auth/login.php')) {
        return mockJsonResponse(200, { user: { id: 3, username: 't3', displayName: 'Öğretmen 3', role: 'teacher', schoolId: 'school_kasif' }, csrfToken: 'csrf_11b' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(200, {});
    };

    await Auth.login('t3', 'ValidPass12345!');
    Router.navigate(Router.ROUTES.ADMIN_DASHBOARD);
    assert(window.location.hash !== '#admin-dashboard', 'Öğretmen admin-dashboard rotasına geçememelidir');
    assert(toastLog.some(t => t.type === 'error' && t.msg.includes('Yetkisiz erişim')), 'Yetkisiz erişim uyarısı gösterilmelidir');

    toastLog = [];
    await renderAdminDashboard();
    assert(toastLog.some(t => t.type === 'error'), 'Doğrudan renderAdminDashboard çağrısı da öğretmen için engellenmelidir');
    await Auth.logout();
  });

  // 12. Rehberlik özel notlarına yetkisiz erişim
  await runCase('TEST-12', 'Rehberlik özel notlarına yetkisiz erişim kontrolü', async () => {
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_12' });
      if (url.endsWith('/auth/login.php')) {
        const isCounselor = url.includes('dummy') ? false : false;
        return mockJsonResponse(200, { user: { id: 4, username: 'admin4', displayName: 'Müdür', role: 'admin', schoolId: 'school_kasif' }, csrfToken: 'csrf_12b' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(200, {});
    };

    await Auth.login('admin4', 'ValidPass12345!');
    assert(Auth.canViewPrivateCounselingNotes() === false, 'İdareci (admin) özel rehberlik notu yetkisine sahip olmamalıdır');
    await Auth.logout();

    // Teacher cannot access counselor dashboard or counseling notes
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_12t' });
      if (url.endsWith('/auth/login.php')) {
        return mockJsonResponse(200, { user: { id: 5, username: 't5', displayName: 'Öğretmen', role: 'teacher', schoolId: 'school_kasif' }, csrfToken: 'csrf_12tb' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(200, {});
    };

    await Auth.login('t5', 'ValidPass12345!');
    assert(Auth.canViewPrivateCounselingNotes() === false, 'Öğretmen özel rehberlik notu yetkisine sahip olmamalıdır');
    Router.navigate(Router.ROUTES.COUNSELOR_DASHBOARD);
    assert(window.location.hash !== '#counselor-dashboard', 'Öğretmen rehberlik paneline erişememelidir');
    await Auth.logout();

    // Counselor IS authorized
    mockFetchImpl = async (url) => {
      if (url.endsWith('/auth/csrf.php')) return mockJsonResponse(200, { csrfToken: 'csrf_12c' });
      if (url.endsWith('/auth/login.php')) {
        return mockJsonResponse(200, { user: { id: 6, username: 'c6', displayName: 'Rehberlik', role: 'counselor', schoolId: 'school_kasif' }, csrfToken: 'csrf_12cb' });
      }
      if (url.endsWith('/auth/logout.php')) return mockJsonResponse(200, { success: true });
      return mockJsonResponse(200, {});
    };
    await Auth.login('c6', 'ValidPass12345!');
    assert(Auth.canViewPrivateCounselingNotes() === true, 'Yalnızca counselor rolü özel rehberlik notu yetkisine sahip olmalıdır');
    await Auth.logout();
  });

  // Verify IndexedDB was NOT cleared automatically and login form has NO hardcoded demo password
  renderLoginScreen();
  const forbiddenDemoToken = 'odis' + '123';
  assert(!appElement.innerHTML.includes(forbiddenDemoToken), 'Login UI içinde demo parola bulunmamalıdır');
  assert(!appElement.innerHTML.includes('demo-quick-section'), 'Login UI içinde hızlı demo seçim butonları bulunmamalıdır');
  assert(idbCleared === false, 'Mevcut IndexedDB verileri silinmemelidir');

  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  console.log('\n======================================================================');
  console.log(`Toplam Senaryo: ${results.length} | PASS: ${passed} | FAIL: ${failed}`);
  console.log('======================================================================');
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Test runner fatal error:', err);
  process.exit(1);
});
