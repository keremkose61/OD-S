/* ========================================
   ODİS — Hardened Application Orchestrator
   Phase 1: Authentication Hardening
   - Strictly relies on PHP 8 + MySQL backend session (/auth/me.php).
   - Automatic demo seeding is disabled outside explicit test environments.
   - Locks application safely if backend authentication is unavailable.
   - Existing IndexedDB records are never automatically deleted or modified.
   - Protected IndexedDB-backed screens remain locked until Phase 2 Data API migration.
   ======================================== */

window.ODIS_RUNTIME_STATUS = {
  authBackendReady: true,
  apiClientLoaded: typeof window !== 'undefined' && Boolean(window.ApiClient),
  dataApiIntegrated: false, // Partial REST migration complete; protected until missing endpoints & live MySQL tests are verified
  productionReady: false,
  pendingIndexedDbModules: [], // All browser IndexedDB runtime reads/writes stripped from domain modules
  pendingBackendEndpoints: [
    'backend/api/staff/* (index, create, update, toggle-status, import)',
    'backend/api/academic-years/* (create, set-active, archive)',
    'backend/api/settings/thresholds.php',
    'backend/api/records/* (update, request-cancel, review-cancel)',
    'backend/api/observations/* (update, cancel)',
    'backend/api/admin-actions/* (update, cancel)',
  ],
};

function renderBackendLockedScreen(sessionResult) {
  const app = document.getElementById('app');
  if (!app) return;

  const esc = (typeof UI !== 'undefined' && UI.escapeHtml) ? UI.escapeHtml : (s => String(s || ''));
  const errorMessage = esc(
    (sessionResult && sessionResult.error) ||
    'Kimlik doğrulama sunucusuna (PHP Backend) ulaşılamıyor. Ağ bağlantınızı veya sunucu durumunu kontrol edin.'
  );
  const statusCode = esc((sessionResult && sessionResult.status) || 'network_error');

  app.innerHTML = `
    <div class="login-layout">
      <div class="login-card" style="text-align:center;padding:var(--space-2xl);max-width:560px">
        <div style="font-size:48px;margin-bottom:var(--space-md)">🔒</div>
        <div style="display:inline-block;padding:4px 10px;border-radius:var(--radius-full);background:rgba(239,68,68,0.12);color:#ef4444;font-size:12px;font-weight:700;margin-bottom:var(--space-sm)">
          SERVİS KİLİTLİ (${statusCode.toUpperCase()})
        </div>
        <h1 style="font-size:var(--font-xl);margin-bottom:var(--space-sm);color:var(--text-primary)">
          Kimlik Doğrulama Sunucusuna Ulaşılamıyor
        </h1>
        <p style="color:var(--text-secondary);margin-bottom:var(--space-md);line-height:1.6">
          ${errorMessage}
        </p>
        <div style="background:var(--bg-tertiary);border:1px solid var(--border-color);border-radius:var(--radius-md);padding:var(--space-md);font-size:13px;color:var(--text-secondary);text-align:left;margin-bottom:var(--space-lg);line-height:1.5">
          <strong>Güvenlik Politikası:</strong> Sunucu oturumu doğrulanmadan uygulama açılamaz. Çevrimdışı giriş, demo hesapları ve yerel önbellekten sahte oturum başlatma devre dışı bırakılmıştır.
        </div>
        <button type="button" class="btn btn-primary btn-lg btn-block" onclick="location.reload()">
          Bağlantıyı Yeniden Kontrol Et
        </button>
      </div>
    </div>
  `;
}

function renderProtectedModuleLockScreen(user, route) {
  const app = document.getElementById('app');
  if (!app) return;

  const esc = (typeof UI !== 'undefined' && UI.escapeHtml) ? UI.escapeHtml : (s => String(s || ''));
  const roleLabels = {
    admin: 'İdareci / Yönetici',
    counselor: 'Rehberlik Servisi',
    teacher: 'Öğretmen',
  };
  const roleLabel = roleLabels[user?.role] || user?.role || 'Personel';

  app.innerHTML = `
    <div class="login-layout">
      <div class="login-card" style="padding:var(--space-2xl);max-width:660px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:var(--space-md);margin-bottom:var(--space-lg);flex-wrap:wrap">
          <div style="display:inline-flex;align-items:center;gap:8px;padding:4px 12px;border-radius:var(--radius-full);background:rgba(34,197,94,0.12);color:#16a34a;font-size:12px;font-weight:700">
            ✓ PHP + MySQL Oturumu Doğrulandı
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="locked-screen-logout-btn">
            Çıkış Yap
          </button>
        </div>

        <div style="background:var(--bg-tertiary);border:1px solid var(--border-color);border-radius:var(--radius-md);padding:var(--space-md);margin-bottom:var(--space-lg)">
          <div style="font-size:12px;color:var(--text-muted);text-transform:uppercase;font-weight:700;margin-bottom:6px">
            Sunucu Tarafında Doğrulanmış Oturum
          </div>
          <div style="font-size:16px;font-weight:700;color:var(--text-primary)">${esc(user?.displayName || user?.username)}</div>
          <div style="font-size:13px;color:var(--text-secondary);margin-top:4px">
            <strong>Rol:</strong> ${esc(roleLabel)} &nbsp;•&nbsp;
            <strong>Okul:</strong> ${esc(user?.schoolName || user?.schoolId)} &nbsp;•&nbsp;
            <strong>Hedef Ekran:</strong> <code>${esc(route)}</code>
          </div>
        </div>

        <div style="border:1px solid #f59e0b;background:rgba(245,158,11,0.08);border-radius:var(--radius-md);padding:var(--space-lg);margin-bottom:var(--space-lg)">
          <h2 style="font-size:17px;color:#b45309;margin-bottom:var(--space-xs);display:flex;align-items:center;gap:8px">
            🔒 Korumalı Modüller Geçici Olarak Kilitli (Üretime Hazır Değil)
          </h2>
          <p style="font-size:13px;color:var(--text-secondary);line-height:1.6;margin-bottom:var(--space-sm)">
            Aşama 1 kimlik doğrulama sertleştirmesi ve Aşama 2 istemci REST API geçişi uygulanmıştır; ancak eksik sunucu uç noktaları, canlı MySQL veritabanı şeması ve uçtan uca entegrasyon testleri tamamlanmadan sistem üretime açılmaz.
          </p>
          <p style="font-size:13px;color:var(--text-secondary);line-height:1.6;margin:0">
            Mevcut yerel IndexedDB kayıtları güvenlik amacıyla otomatik olarak silinmemiş ve korunmuştur. Eksik backend uç noktaları tamamlanıp canlı doğrulama geçilene kadar bu ekran kilitli kalır.
          </p>
        </div>

        <div style="font-size:12px;color:var(--text-muted);line-height:1.5">
          <strong>Bekleyen Sunucu Gereksinimleri:</strong>
          <code>staff/*</code>, <code>academic-years/write</code>, <code>settings/thresholds.php</code>, iptal/güncelleme uç noktaları ve canlı MySQL entegrasyonu
        </div>
      </div>
    </div>
  `;

  document.getElementById('locked-screen-logout-btn')?.addEventListener('click', async () => {
    await Auth.logout();
    Router.navigate(Router.ROUTES.LOGIN);
    if (typeof UI !== 'undefined' && UI.showToast) {
      UI.showToast('Oturum güvenli şekilde kapatıldı.', 'info');
    }
  });
}

window.renderBackendLockedScreen = renderBackendLockedScreen;
window.renderProtectedModuleLockScreen = renderProtectedModuleLockScreen;

/* ============================================================
   APP INITIALIZATION
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  const app = document.getElementById('app');
  if (app) {
    app.innerHTML = `
      <div class="login-layout">
        <div class="login-card" style="text-align:center;padding:var(--space-2xl)">
          <div style="font-size:32px;margin-bottom:var(--space-sm)">🔐</div>
          <p style="color:var(--text-secondary);margin:0">Sunucu oturumu doğrulanıyor...</p>
        </div>
      </div>
    `;
  }

  try {
    // 1. Initialize toast notification container
    UI.initToasts();

    // 2. Open IndexedDB non-destructively (never auto-deletes or mutates existing user data)
    if (typeof Database !== 'undefined' && typeof Database.open === 'function') {
      await Database.open().catch((dbErr) => {
        console.warn('[ODİS] IndexedDB açılamadı:', dbErr);
      });
    }

    // 3. Seed demo data ONLY when explicitly configured for isolated test environments
    if (typeof window !== 'undefined' && window.__ODIS_TEST_CONFIG__?.enableAutoSeed === true && typeof SeedData !== 'undefined') {
      await SeedData.seed({ allowTestSeed: true });
    }

    // 4. Strictly verify server-side session BEFORE opening any screen
    const sessionResult = await Auth.initSession();

    if (!sessionResult || !sessionResult.backendAvailable) {
      Router.lock(sessionResult?.status || 'network_error', sessionResult?.error);
      console.error('[ODİS Auth] Backend erişilemiyor — uygulama güvenli şekilde kilitlendi.');
      return;
    }

    // 5. Backend is reachable; unlock router and route strictly by server session state
    Router.unlock();
    Router.init();

    // 6. Connectivity detection
    setupConnectivityDetection();

    // 7. Service worker registration & update management
    registerServiceWorker();

    // 8. PWA install prompt & lifecycle handlers
    setupPwaInstall();

    console.log('[ODİS] Güvenli kimlik doğrulama başlatıldı.');
  } catch (error) {
    console.error('[ODİS] Başlatma hatası:', error);
    Router.lock('startup_error', 'Uygulama güvenlik doğrulaması sırasında beklenmeyen bir hata oluştu.');
  }
});

/* ============================================================
   CONNECTIVITY DETECTION
   ============================================================ */

function setupConnectivityDetection() {
  const offlineBanner = document.getElementById('offline-banner');
  const onlineBanner = document.getElementById('online-banner');

  function updateStatus() {
    if (!navigator.onLine) {
      offlineBanner?.classList.add('visible');
      onlineBanner?.classList.remove('visible');
    } else {
      offlineBanner?.classList.remove('visible');
    }
  }

  window.addEventListener('online', () => {
    offlineBanner?.classList.remove('visible');
    onlineBanner?.classList.add('visible');
    setTimeout(() => onlineBanner?.classList.remove('visible'), 3000);
  });

  window.addEventListener('offline', () => {
    offlineBanner?.classList.add('visible');
    onlineBanner?.classList.remove('visible');
  });

  updateStatus();
}

/* ============================================================
   SERVICE WORKER REGISTRATION & UPDATES
   ============================================================ */

let swRegistration = null;

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => {
        swRegistration = reg;
        console.log('[ODİS PWA] Service Worker aktif:', reg.scope);

        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          showUpdateBanner(reg);
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              newWorker.postMessage({ type: 'SKIP_WAITING' });
              showUpdateBanner(reg);
            }
          });
        });
      })
      .catch((err) => {
        console.warn('[ODİS PWA] Service Worker kaydedilemedi:', err);
      });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
  });
}

function showUpdateBanner(reg) {
  const updateBanner = document.getElementById('sw-update-banner');
  const updateBtn = document.getElementById('sw-update-btn');
  if (!updateBanner) return;

  updateBanner.style.display = 'flex';
  updateBtn?.addEventListener('click', () => {
    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  });
}

/* ============================================================
   PWA INSTALLATION (A2HS - Add to Home Screen)
   ============================================================ */

let deferredInstallPrompt = null;

function setupPwaInstall() {
  const installBanner = document.getElementById('pwa-install-banner');
  const installBtn = document.getElementById('pwa-install-btn');
  const dismissBtn = document.getElementById('pwa-dismiss-btn');

  const isStandalone = (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
                       window.navigator.standalone === true ||
                       (document.referrer || '').includes('android-app://');

  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;

    const dismissed = sessionStorage.getItem('odis_pwa_dismissed');
    if (!dismissed && !isStandalone && installBanner) {
      setTimeout(() => {
        installBanner.style.display = 'flex';
      }, 1500);
    }
  });

  installBtn?.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        UI.showToast('ODİS başarıyla cihazınıza yüklendi!', 'success');
      }
      deferredInstallPrompt = null;
      if (installBanner) installBanner.style.display = 'none';
    } else if (isIos) {
      showIosInstallInstructions();
    } else {
      UI.showToast('Tarayıcınızın menüsünden (⋮) "Uygulamayı Yükle" veya "Ana Ekrana Ekle" seçeneğini kullanabilirsiniz.', 'info', 5000);
    }
  });

  dismissBtn?.addEventListener('click', () => {
    if (installBanner) installBanner.style.display = 'none';
    sessionStorage.setItem('odis_pwa_dismissed', 'true');
  });

  window.addEventListener('appinstalled', () => {
    console.log('[ODİS PWA] Uygulama başarıyla kuruldu.');
    if (installBanner) installBanner.style.display = 'none';
    deferredInstallPrompt = null;
    UI.showToast('ODİS artık cihazınızda kurulu! Uygulama listenizden açabilirsiniz.', 'success', 5000);
  });

  window.ODIS_PWA = {
    isStandalone: () => isStandalone,
    canInstall: () => !!deferredInstallPrompt || (isIos && !isStandalone),
    promptInstall: async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        if (installBanner) installBanner.style.display = 'none';
        return choice.outcome === 'accepted';
      }
      if (isIos && !isStandalone) {
        showIosInstallInstructions();
        return false;
      }
      UI.showToast('Uygulama zaten yüklü veya tarayıcınız otomatik kurulumu desteklemiyor.', 'info');
      return false;
    }
  };
}

function showIosInstallInstructions() {
  const bodyHtml = `
    <div style="padding:var(--space-sm) 0;line-height:1.6">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:var(--space-md)">
        <img src="./icons/apple-touch-icon.png" alt="ODİS" style="width:52px;height:52px;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.2)">
        <div>
          <div style="font-weight:700;font-size:16px;color:var(--text-primary)">ODİS'i iPhone / iPad'e Kurun</div>
          <div style="font-size:13px;color:var(--text-secondary)">Safari üzerinden tam ekran ve çevrimdışı kullanım</div>
        </div>
      </div>
      <ol style="padding-left:20px;font-size:14px;color:var(--text-primary);display:flex;flex-direction:column;gap:10px">
        <li>Safari tarayıcısının alt kısmındaki <strong>Paylaş</strong> simgesine (<span style="font-size:16px">📤</span>) dokunun.</li>
        <li>Açılan menüde aşağı kaydırarak <strong>"Ana Ekrana Ekle"</strong> (Add to Home Screen) seçeneğini seçin.</li>
        <li>Sağ üst köşedeki <strong>"Ekle"</strong> butonuna dokunun.</li>
      </ol>
      <div style="margin-top:var(--space-md);background:var(--bg-tertiary);padding:10px 14px;border-radius:var(--radius-sm);font-size:12px;color:var(--text-secondary)">
        💡 Bu işlem sonrasında ODİS, telefonunuzda yerel bir mobil uygulama gibi tam ekran çalışır.
      </div>
    </div>
  `;
  UI.showModal('iOS Kurulum Rehberi', bodyHtml, `<button type="button" class="btn btn-primary" onclick="UI.closeModal()">Anladım</button>`);
}
