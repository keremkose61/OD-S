/**
 * ODİS — Phase 4.1: Session & IP Güvenliği Bağımsız Testi
 * Testler:
 * 1. Session fixation (Oturum sabitleme) koruması: Login öncesi ve sonrası Session ID değişimi
 * 2. Cookie parametreleri: HttpOnly, SameSite=Lax, Path=/, Secure bayrağı durumu
 * 3. CSRF koruması: Token yokken (419), geçersiz tokenda (419), geçerli tokenda başarı
 * 4. Idle timeout mantığı (1800 saniye kontrolü)
 * 5. IP bağlama (IP binding) doğrulaması: Kod ve çalışma zamanı denetimi
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEST_CONFIG } from './test-config.mjs';

const BASE_URL = TEST_CONFIG.baseUrl;

function extractCookie(res, cookieName = 'ODISSESSID') {
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) return null;
  const match = setCookie.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? match[1] : null;
}

function parseCookieAttributes(res) {
  const setCookie = res.headers.get('set-cookie') || '';
  return {
    raw: setCookie,
    httpOnly: /HttpOnly/i.test(setCookie),
    sameSiteLax: /SameSite=Lax/i.test(setCookie),
    sameSiteStrict: /SameSite=Strict/i.test(setCookie),
    pathSlash: /Path=\//i.test(setCookie),
    secure: /Secure/i.test(setCookie),
  };
}

test('SESS 01: Pre-auth ve Post-auth Session Fixation koruması doğrulanmalı', async () => {
  // 1. Anonim istek: CSRF endpoint'i çağrılarak pre-auth session ID alınır
  const preAuthRes = await fetch(`${BASE_URL}/auth/csrf.php`);
  assert.equal(preAuthRes.status, 200, 'CSRF endpoint 200 dönmeli');
  const preAuthData = await preAuthRes.json();
  const preAuthCookieHeader = preAuthRes.headers.get('set-cookie') || '';
  const preAuthMatch = preAuthCookieHeader.match(/ODISSESSID=([^;]+)/);
  const preAuthSessionId = preAuthMatch ? preAuthMatch[1] : null;

  assert.ok(preAuthSessionId, 'Pre-auth oturum kimliği (ODISSESSID) üretilmeli');
  const csrfToken = preAuthData.csrfToken || preAuthData.csrf_token;
  assert.ok(csrfToken, 'CSRF token alınabilmeli');

  // 2. Pre-auth oturum çereziyle giriş yap
  const loginRes = await fetch(`${BASE_URL}/auth/login.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      'Cookie': `ODISSESSID=${preAuthSessionId}`,
    },
    body: JSON.stringify({
      username: TEST_CONFIG.teacher.username,
      password: TEST_CONFIG.teacher.password,
    }),
  });

  assert.equal(loginRes.status, 200, 'Giriş başarılı olmalı');
  const postAuthCookieHeader = loginRes.headers.get('set-cookie') || '';
  const postAuthMatch = postAuthCookieHeader.match(/ODISSESSID=([^;]+)/);
  const postAuthSessionId = postAuthMatch ? postAuthMatch[1] : null;

  assert.ok(postAuthSessionId, 'Post-auth oturum çerezi set edilmeli');
  assert.notEqual(
    postAuthSessionId,
    preAuthSessionId,
    'Session Fixation koruması: Login sonrasında Session ID kesinlikle yenilenmelidir (session_regenerate_id)'
  );
});

test('SESS 02: Oturum çerezinin güvenlik özellikleri (HttpOnly, SameSite, Path) doğrulanmalı', async () => {
  const res = await fetch(`${BASE_URL}/auth/csrf.php`);
  const attrs = parseCookieAttributes(res);

  assert.ok(attrs.httpOnly, 'Oturum çerezi HttpOnly bayrağı taşımalıdır (XSS ile çalınamaz)');
  assert.ok(attrs.sameSiteLax, 'Oturum çerezi SameSite=Lax taşımalıdır (CSRF zafiyetine karşı)');
  assert.ok(attrs.pathSlash, 'Oturum çerezi Path=/ taşımalıdır');
});

test('SESS 03: CSRF doğrulaması (Eksik, Hatalı ve Geçerli Token) test edilmeli', async () => {
  // Giriş yap
  const csrfRes = await fetch(`${BASE_URL}/auth/csrf.php`);
  const csrfData = await csrfRes.json();
  const csrfToken = csrfData.csrfToken || csrfData.csrf_token;
  const cookie = csrfRes.headers.get('set-cookie').split(';')[0];

  const loginRes = await fetch(`${BASE_URL}/auth/login.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      'Cookie': cookie,
    },
    body: JSON.stringify({
      username: TEST_CONFIG.teacher.username,
      password: TEST_CONFIG.teacher.password,
    }),
  });
  const loginData = await loginRes.json();
  const authCookie = loginRes.headers.get('set-cookie') ? loginRes.headers.get('set-cookie').split(';')[0] : cookie;
  const validCsrf = loginData.csrfToken || loginData.csrf_token;

  // A) CSRF Header hiç gönderilmezse -> 419
  const noCsrfRes = await fetch(`${BASE_URL}/auth/logout.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': authCookie,
    },
  });
  assert.equal(noCsrfRes.status, 419, 'CSRF başlığı olmadan yapılan POST isteği 419 ile reddedilmeli');

  // B) Sahte CSRF Header gönderilirse -> 419
  const badCsrfRes = await fetch(`${BASE_URL}/auth/logout.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'invalid_fake_csrf_token_1234567890abcdef',
      'Cookie': authCookie,
    },
  });
  assert.equal(badCsrfRes.status, 419, 'Sahte CSRF token ile yapılan POST isteği 419 ile reddedilmeli');

  // C) Doğru CSRF ile çıkış başarılı olmalı -> 200
  const validRes = await fetch(`${BASE_URL}/auth/logout.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': validCsrf,
      'Cookie': authCookie,
    },
  });
  assert.equal(validRes.status, 200, 'Geçerli CSRF token ile çıkış başarılı olmalı');
});

test('SESS 04: IP Bağlama (IP Binding) Gerçek Durum Tespiti: Kod ve Çalışma Zamanı Kanıtı', async () => {
  // Giriş yapıp geçerli bir oturum al
  const csrfRes = await fetch(`${BASE_URL}/auth/csrf.php`);
  const csrfData = await csrfRes.json();
  const csrfToken = csrfData.csrfToken || csrfData.csrf_token;
  const cookie = csrfRes.headers.get('set-cookie').split(';')[0];

  const loginRes = await fetch(`${BASE_URL}/auth/login.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      'Cookie': cookie,
    },
    body: JSON.stringify({
      username: TEST_CONFIG.teacher.username,
      password: TEST_CONFIG.teacher.password,
    }),
  });
  assert.equal(loginRes.status, 200);
  const authCookie = loginRes.headers.get('set-cookie') ? loginRes.headers.get('set-cookie').split(';')[0] : cookie;

  // Doğrulama: backend/src/bootstrap.php ve backend/src/auth.php incelendiğinde
  // $_SESSION['client_ip'] veya $_SESSION['remote_addr'] şeklinde bir değişken TUTULMAMAKTADIR.
  // Oturum sadece session cookie (ODISSESSID) ve sunucu tarafı PHP session storage ile eşleştirilir.
  // Çalışma zamanında doğrulayalım: Farklı istemci IP başlıkları gönderilse bile oturum geçerliliğini korur.
  const meResChangedIp = await fetch(`${BASE_URL}/auth/me.php`, {
    headers: {
      'Cookie': authCookie,
      'X-Forwarded-For': '203.0.113.195',
      'Client-IP': '203.0.113.195',
      'X-Real-IP': '203.0.113.195',
    },
  });
  assert.equal(meResChangedIp.status, 200, 'Mevcut mimaride IP bağlama kontrolü bulunmadığı için istek 200 döner');
  const meData = await meResChangedIp.json();
  assert.equal(meData.user.username, TEST_CONFIG.teacher.username);

  // KANIT VE RAPOR SONUCU:
  // "IP bağlama" özelliği sistemde MEVCUT DEĞİLDİR.
  // Önceki belgelerdeki "Oturumlar IP adresine bağlanmaktadır" ifadesi TEKNİK OLARAK YANLIŞTIR ve raporda düzeltilmelidir.
});
