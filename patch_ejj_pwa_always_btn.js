const fs = require('fs');
const path = require('path');

const WEB_IDX = 'F:\\english-with-jakaria-jibon-web\\index.html';
if (!fs.existsSync(WEB_IDX)) {
  throw new Error('File not found: ' + WEB_IDX);
}

const bakPath = WEB_IDX.replace(/\.html$/i, '.bak-pwa-always.html');
if (!fs.existsSync(bakPath)) {
  fs.copyFileSync(WEB_IDX, bakPath);
  console.log('Backup created:', bakPath);
}

let idx = fs.readFileSync(WEB_IDX, 'utf8');
idx = idx.replace(/\n*<!-- EJJ_PWA_INSTALL_START -->[\s\S]*?<!-- EJJ_PWA_INSTALL_END -->\n*/g, '\n');

const pwaAlwaysBlock = `
<!-- EJJ_PWA_INSTALL_START -->
<style id="ejj-pwa-modal-css">
  #ejj-pwa-help-bg {
    position: fixed; inset: 0; z-index: 99999;
    background: rgba(15, 23, 42, .62); backdrop-filter: blur(3px);
    display: none; align-items: center; justify-content: center; padding: 16px;
    font-family: Segoe UI, Arial, sans-serif;
  }
  #ejj-pwa-help-bg.show { display: flex; }
  .ejj-pwa-card {
    background: #ffffff; color: #0f172a; border-radius: 18px;
    width: 100%; max-width: 380px; padding: 20px;
    box-shadow: 0 20px 50px rgba(15, 23, 42, .3);
  }
  .ejj-pwa-card h3 { margin: 0 0 6px; font-size: 17px; font-weight: 800; color: #064e3b; }
  .ejj-pwa-card p { margin: 0 0 12px; font-size: 13px; color: #475569; line-height: 1.5; }
  .ejj-pwa-step {
    background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px;
    padding: 10px 12px; font-size: 12.5px; color: #1e293b; margin-bottom: 8px; line-height: 1.45;
  }
  .ejj-pwa-actions { display: flex; gap: 8px; margin-top: 14px; }
  .ejj-pwa-actions a, .ejj-pwa-actions button {
    flex: 1; text-align: center; padding: 10px 12px; border-radius: 10px;
    font-size: 12.5px; font-weight: 700; text-decoration: none; border: none; cursor: pointer;
  }
  .ejj-pwa-apk { background: #065f46; color: #ffffff; }
  .ejj-pwa-close { background: #f1f5f9; color: #334155; }
</style>
<div id="ejj-pwa-help-bg" role="dialog" aria-modal="true" onclick="if(event.target===this)this.classList.remove('show')">
  <div class="ejj-pwa-card">
    <h3>Install English with Jakaria Jibon</h3>
    <p>Follow these quick steps to add the app directly to your home screen:</p>
    <div class="ejj-pwa-step"><b>Android (Chrome):</b> Tap the top-right <b>&#8942;</b> menu &rarr; <b>Install app</b> (or <b>Add to Home screen</b>).</div>
    <div class="ejj-pwa-step"><b>iPhone (Safari):</b> Tap <b>Share (&uarr;)</b> at the bottom &rarr; <b>Add to Home Screen</b>.</div>
    <div class="ejj-pwa-actions">
      <a id="ejj-pwa-apk-fallback" class="ejj-pwa-apk" href="#">Download .APK</a>
      <button type="button" class="ejj-pwa-close" onclick="document.getElementById('ejj-pwa-help-bg').classList.remove('show')">Close</button>
    </div>
  </div>
</div>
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

  function ensureInstallButton() {
    var apkBtn = findApkButton();
    if (!apkBtn || document.getElementById('ejj-direct-install-btn')) return;

    var apkHref = apkBtn.getAttribute('href') || '#';
    var fbLink = document.getElementById('ejj-pwa-apk-fallback');
    if (fbLink && apkHref && apkHref !== '#') fbLink.setAttribute('href', apkHref);

    var installBtn = document.createElement('button');
    installBtn.id = 'ejj-direct-install-btn';
    installBtn.type = 'button';
    installBtn.className = apkBtn.className;
    installBtn.style.cursor = 'pointer';
    installBtn.style.border = 'none';
    installBtn.textContent = 'Install App (Direct)';
    installBtn.onclick = function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () {
          deferredPrompt = null;
        });
      } else {
        document.getElementById('ejj-pwa-help-bg').classList.add('show');
      }
    };

    apkBtn.parentNode.insertBefore(installBtn, apkBtn);
    apkBtn.textContent = 'Download .APK';
    apkBtn.style.background = 'rgba(255,255,255,0.14)';
    apkBtn.style.color = '#ffffff';
    apkBtn.style.border = '1px solid rgba(255,255,255,0.35)';
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    ensureInstallButton();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureInstallButton);
  } else {
    ensureInstallButton();
  }
})();
</script>
<!-- EJJ_PWA_INSTALL_END -->
`;

idx = idx.replace('</body>', pwaAlwaysBlock + '\n</body>');
fs.writeFileSync(WEB_IDX, idx, 'utf8');
console.log('PATCHED OK: index.html (Always-visible Install App button + fallback guide modal)');