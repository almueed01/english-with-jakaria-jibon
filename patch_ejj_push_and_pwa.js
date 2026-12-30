const fs = require('fs');
const path = require('path');

const APP_DIR = 'F:\\english-with-jakaria-jibon-app';
const ERP_DIR = path.join(APP_DIR, 'erp-source');
const WEB_DIR = 'F:\\english-with-jakaria-jibon-web';

// =========================================================================
// 1. PATCH StudentPortal.html -> Capacitor Push Notification Registration
//    + Foreground Notification Toast + Tap-to-Open Notices / Exams Tab
// =========================================================================
const spPath = path.join(ERP_DIR, 'StudentPortal.html');
if (!fs.existsSync(spPath)) throw new Error('StudentPortal.html not found: ' + spPath);
const spBak = spPath.replace(/\.html$/i, '.bak-push-v1.html');
if (!fs.existsSync(spBak)) fs.copyFileSync(spPath, spBak);

let spHtml = fs.readFileSync(spPath, 'utf8');
spHtml = spHtml.replace(/\n*<!-- EJJ_PUSH_CLIENT_START -->[\s\S]*?<!-- EJJ_PUSH_CLIENT_END -->\n*/g, '\n');

const pushClientBlock = `
<!-- EJJ_PUSH_CLIENT_START -->
<style id="ejj-push-toast-css">
  #ejj-push-toast {
    position: fixed; top: 14px; left: 50%; transform: translateX(-50%);
    z-index: 99999; width: min(92vw, 420px);
    background: #064e3b; color: #ffffff; border: 1px solid #10b981;
    border-radius: 14px; padding: 12px 14px;
    box-shadow: 0 12px 30px rgba(6, 78, 59, .35);
    display: none; align-items: flex-start; gap: 10px;
    font-family: Segoe UI, Noto Sans Bengali, Arial, sans-serif;
  }
  #ejj-push-toast.show { display: flex; }
  #ejj-push-toast-title { font-size: 13px; font-weight: 800; line-height: 1.3; }
  #ejj-push-toast-body { font-size: 12px; color: #d1fae5; margin-top: 2px; line-height: 1.35; }
  #ejj-push-toast-close {
    margin-left: auto; background: transparent; border: none; color: #a7f3d0;
    font-size: 16px; cursor: pointer; padding: 0 4px; line-height: 1;
  }
</style>
<div id="ejj-push-toast" role="alert">
  <div style="font-size:18px;line-height:1;">🔔</div>
  <div style="flex:1;min-width:0;cursor:pointer;" onclick="ejjHandlePushToastClick()">
    <div id="ejj-push-toast-title"></div>
    <div id="ejj-push-toast-body"></div>
  </div>
  <button id="ejj-push-toast-close" type="button" onclick="document.getElementById('ejj-push-toast').classList.remove('show')">&times;</button>
</div>
<script id="ejj-push-client-v1">
(function () {
  var lastToastTab = 'notices';
  var pushInitialized = false;
  var savedToken = '';

  function openTargetTab(tab) {
    try {
      if (tab === 'exams' && typeof switchSpTab === 'function') switchSpTab('exams');
      else if (tab === 'notices' && typeof switchSpTab === 'function') switchSpTab('notices');
      else if (typeof switchSpTab === 'function') switchSpTab('overview');
    } catch (e) {}
  }

  window.ejjHandlePushToastClick = function () {
    document.getElementById('ejj-push-toast').classList.remove('show');
    openTargetTab(lastToastTab);
  };

  function showPushToast(title, body, tab) {
    lastToastTab = tab || 'notices';
    var box = document.getElementById('ejj-push-toast');
    if (!box) return;
    document.getElementById('ejj-push-toast-title').textContent = title || 'New Update';
    document.getElementById('ejj-push-toast-body').textContent = body || '';
    box.classList.add('show');
    setTimeout(function () { box.classList.remove('show'); }, 6500);
  }

  function sendTokenToBackend(token) {
    if (!token) return;
    savedToken = token;
    var p = (typeof spData !== 'undefined' && spData && spData.profile) ? spData.profile : null;
    if (!p || !window.google || !window.google.script || !window.google.script.run) return;
    try {
      window.google.script.run
        .withSuccessHandler(function () {})
        .withFailureHandler(function () {})
        .registerDeviceToken({
          token: token,
          className: p.className || '',
          platform: 'android'
        });
    } catch (e) {}
  }

  function initCapacitorPush() {
    if (pushInitialized) return;
    var cap = window.Capacitor;
    var Push = cap && cap.Plugins && cap.Plugins.PushNotifications;
    if (!Push) return;
    pushInitialized = true;

    try {
      Push.addListener('registration', function (tok) {
        if (tok && tok.value) sendTokenToBackend(tok.value);
      });
      Push.addListener('registrationError', function (err) {
        console.warn('Push registration error:', err);
      });
      Push.addListener('pushNotificationReceived', function (notif) {
        var data = (notif && notif.data) || {};
        showPushToast(notif.title || data.title || 'New Notification', notif.body || data.body || '', data.tab || 'notices');
        if (typeof refreshStudentPortal === 'function') refreshStudentPortal();
      });
      Push.addListener('pushNotificationActionPerformed', function (action) {
        var data = (action && action.notification && action.notification.data) || {};
        setTimeout(function () { openTargetTab(data.tab || 'notices'); }, 400);
      });
      Push.requestPermissions().then(function (perm) {
        if (perm && perm.receive === 'granted') {
          Push.register();
        }
      }).catch(function () {});
    } catch (e) {}
  }

  // Re-send token once student profile finishes loading
  var syncTimer = setInterval(function () {
    if (typeof spData !== 'undefined' && spData && spData.profile) {
      initCapacitorPush();
      if (savedToken) {
        sendTokenToBackend(savedToken);
        clearInterval(syncTimer);
      }
    }
  }, 2500);
})();
</script>
<!-- EJJ_PUSH_CLIENT_END -->
`;

spHtml = spHtml.trimEnd() + '\n' + pushClientBlock;
fs.writeFileSync(spPath, spHtml, 'utf8');
console.log('PATCHED OK: StudentPortal.html (FCM Push Client + Foreground Toast)');

// =========================================================================
// 2. PATCH AndroidManifest.xml -> Add POST_NOTIFICATIONS permission
// =========================================================================
const manifestPath = path.join(APP_DIR, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('android.permission.POST_NOTIFICATIONS')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />'
    );
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('PATCHED OK: AndroidManifest.xml (Added POST_NOTIFICATIONS permission)');
  } else {
    console.log('OK: AndroidManifest.xml already has POST_NOTIFICATIONS');
  }
}

// =========================================================================
// 3. CREATE PWA manifest.json + sw.js & PATCH Web Homepage index.html
//    for TRUE 1-TAP "Install App" button (+ secondary .APK download)
// =========================================================================
if (fs.existsSync(WEB_DIR)) {
  const manifestJson = {
    name: 'English with Jakaria Jibon',
    short_name: 'Jakaria Jibon',
    description: 'Official Student & Admin Portal for English with Jakaria Jibon Coaching Center.',
    start_url: './portal.html',
    scope: './',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#064e3b',
    theme_color: '#065f46',
    icons: [
      { src: './logo.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: './logo.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
    ]
  };
  fs.writeFileSync(path.join(WEB_DIR, 'manifest.json'), JSON.stringify(manifestJson, null, 2) + '\n', 'utf8');

  const swCode = `self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () { /* Pass-through network fetch so live updates always load */ });
`;
  fs.writeFileSync(path.join(WEB_DIR, 'sw.js'), swCode, 'utf8');
  console.log('CREATED OK: manifest.json & sw.js in', WEB_DIR);

  const webIdxPath = path.join(WEB_DIR, 'index.html');
  if (fs.existsSync(webIdxPath)) {
    const webBak = webIdxPath.replace(/\.html$/i, '.bak-pwa-v1.html');
    if (!fs.existsSync(webBak)) fs.copyFileSync(webIdxPath, webBak);
    let idx = fs.readFileSync(webIdxPath, 'utf8');

    if (!idx.includes('rel="manifest"')) {
      idx = idx.replace('</head>', '  <link rel="manifest" href="./manifest.json" />\n  <meta name="theme-color" content="#065f46" />\n</head>');
    }

    idx = idx.replace(/\n*<!-- EJJ_PWA_INSTALL_START -->[\s\S]*?<!-- EJJ_PWA_INSTALL_END -->\n*/g, '\n');

    const pwaScript = `
<!-- EJJ_PWA_INSTALL_START -->
<script>
(function () {
  var deferredPrompt = null;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  function findApkButton() {
    var els = document.querySelectorAll('a, button');
    for (var i = 0; i < els.length; i++) {
      var t = (els[i].textContent || '').toLowerCase();
      if (t.indexOf('download android app') !== -1 || t.indexOf('.apk') !== -1) {
        return els[i];
      }
    }
    return null;
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var apkBtn = findApkButton();
    if (!apkBtn || document.getElementById('ejj-direct-install-btn')) return;

    var installBtn = document.createElement('button');
    installBtn.id = 'ejj-direct-install-btn';
    installBtn.type = 'button';
    installBtn.className = apkBtn.className;
    installBtn.style.cursor = 'pointer';
    installBtn.style.border = 'none';
    installBtn.textContent = 'Install App (Direct)';
    installBtn.onclick = function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        installBtn.textContent = 'App Installed ✓';
        installBtn.disabled = true;
      });
    };

    apkBtn.parentNode.insertBefore(installBtn, apkBtn);
    apkBtn.textContent = 'Download .APK';
    apkBtn.style.background = 'rgba(255,255,255,0.14)';
    apkBtn.style.color = '#ffffff';
    apkBtn.style.border = '1px solid rgba(255,255,255,0.35)';
  });
})();
</script>
<!-- EJJ_PWA_INSTALL_END -->
`;
    idx = idx.replace('</body>', pwaScript + '\n</body>');
    fs.writeFileSync(webIdxPath, idx, 'utf8');
    console.log('PATCHED OK: index.html (1-Tap Direct Install App + .APK fallback)');
  }
}