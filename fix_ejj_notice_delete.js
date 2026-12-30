const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const idxPath = path.join(ERP_DIR, 'Index.html');
if (!fs.existsSync(idxPath)) throw new Error('Index.html not found: ' + idxPath);

let html = fs.readFileSync(idxPath, 'utf8');

// Replace ejjDeleteAdminNotice & click delegation with bulletproof 2-click inline confirm (no blocked confirm() dialog)
const oldDelRe = /window\.ejjDeleteAdminNotice\s*=\s*function\s*\(noticeId\)\s*\{[\s\S]*?\};\s*(?=\/\/ Safe event delegation)/;
if (!oldDelRe.test(html)) {
  throw new Error('Could not find ejjDeleteAdminNotice block in Index.html. Make sure patch_ejj_notices_v2_student_target.js was run first.');
}

const newDelFn = String.raw`window.ejjDeleteAdminNotice = function (noticeId, btnEl) {
    var id = String(noticeId || '').trim();
    var stEl = document.getElementById('ejj-nt-status');
    if (!id) {
      if (stEl) { stEl.style.color = '#b91c1c'; stEl.textContent = 'Delete failed: Missing Notice ID.'; }
      return;
    }
    if (btnEl && btnEl.getAttribute('data-confirmed') !== '1') {
      btnEl.setAttribute('data-confirmed', '1');
      btnEl.textContent = 'Confirm?';
      btnEl.style.background = '#dc2626';
      btnEl.style.color = '#ffffff';
      setTimeout(function () {
        if (btnEl && btnEl.getAttribute('data-confirmed') === '1') {
          btnEl.setAttribute('data-confirmed', '0');
          btnEl.textContent = 'Delete';
          btnEl.style.background = '#fee2e2';
          btnEl.style.color = '#b91c1c';
        }
      }, 4500);
      return;
    }
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Deleting...'; }
    if (stEl) { stEl.style.color = '#475569'; stEl.textContent = 'Deleting notice...'; }

    if (!window.google || !window.google.script || !window.google.script.run) {
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Delete'; }
      if (stEl) { stEl.style.color = '#b91c1c'; stEl.textContent = 'Backend bridge not ready. Refresh page.'; }
      return;
    }

    window.google.script.run
      .withSuccessHandler(function () {
        ejjNoticesCache = ejjNoticesCache.filter(function (x) {
          return String(x.notice_id || x.noticeId || x.id || '') !== id;
        });
        window.ejjRenderFilteredNotices();
        if (stEl) { stEl.style.color = '#065f46'; stEl.textContent = 'Notice deleted successfully.'; }
        window.ejjLoadAdminNotices();
      })
      .withFailureHandler(function (err) {
        var msg = (err && err.message) ? err.message : String(err);
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.setAttribute('data-confirmed', '0');
          btnEl.textContent = 'Delete';
          btnEl.style.background = '#fee2e2';
          btnEl.style.color = '#b91c1c';
        }
        if (stEl) { stEl.style.color = '#b91c1c'; stEl.textContent = 'Delete failed: ' + msg; }
        alert('Delete failed: ' + msg);
      })
      .deleteNotice(id);
  };

  `;

html = html.replace(oldDelRe, newDelFn);

// Pass btn into ejjDeleteAdminNotice(id, btn)
html = html.replace(
  /else if \(act === 'delete'\) window\.ejjDeleteAdminNotice\(id\);/,
  "else if (act === 'delete') window.ejjDeleteAdminNotice(id, btn);"
);

// Also replace confirm() in ejjResendNoticePush with safe immediate visual feedback
html = html.replace(
  /if \(!confirm\('Send a reminder phone push notification for this notice\?'\)\) return;/,
  "var stP = document.getElementById('ejj-nt-status'); if (stP) { stP.style.color = '#475569'; stP.textContent = 'Sending reminder push...'; }"
);

fs.writeFileSync(idxPath, html, 'utf8');
console.log('FIXED OK: Index.html (2-click inline Delete + instant removal + error status)');