const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';

// =========================================================================
// 1. PATCH Settings.html -> Add "Notices & Push Alerts" Publisher Card
//    Uses existing getSettingsInitData, saveNotice (sends FCM push!), deleteNotice
// =========================================================================
const stPath = path.join(ERP_DIR, 'Settings.html');
if (!fs.existsSync(stPath)) throw new Error('Settings.html not found: ' + stPath);

const stBak = stPath.replace(/\.html$/i, '.bak-notices-v1.html');
if (!fs.existsSync(stBak)) fs.copyFileSync(stPath, stBak);

let stHtml = fs.readFileSync(stPath, 'utf8');
stHtml = stHtml.replace(/\n*<!-- EJJ_ADMIN_NOTICES_START -->[\s\S]*?<!-- EJJ_ADMIN_NOTICES_END -->\n*/g, '\n');

const noticesBlock = `
<!-- EJJ_ADMIN_NOTICES_START -->
<style id="ejj-admin-notices-css">
  #ejj-notice-panel {
    background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;
    padding: 18px 20px; margin-bottom: 18px;
    box-shadow: 0 2px 8px rgba(15, 23, 42, .04);
    font-family: Segoe UI, Noto Sans Bengali, Arial, sans-serif;
  }
  #ejj-notice-panel h3 { margin: 0 0 4px; font-size: 16px; font-weight: 800; color: #0f172a; }
  .ejj-nt-sub { margin: 0 0 14px; font-size: 12px; color: #64748b; }
  .ejj-nt-grid { display: grid; gap: 10px; }
  .ejj-nt-inp {
    width: 100%; box-sizing: border-box; padding: 9px 12px;
    border: 1px solid #cbd5e1; border-radius: 10px; font-size: 13px;
    outline: none; background: #f8fafc;
  }
  .ejj-nt-inp:focus { border-color: #4f46e5; background: #ffffff; }
  .ejj-nt-btn {
    background: #065f46; color: #ffffff; border: none; border-radius: 10px;
    padding: 10px 18px; font-size: 13px; font-weight: 700; cursor: pointer;
  }
  .ejj-nt-btn:hover { background: #047857; }
  .ejj-nt-btn:disabled { opacity: .6; cursor: not-allowed; }
  .ejj-nt-item {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
    padding: 11px 13px; border: 1px solid #e2e8f0; border-radius: 12px;
    background: #f8fafc; margin-top: 8px;
  }
  .ejj-nt-del {
    background: #fee2e2; color: #b91c1c; border: none; border-radius: 8px;
    padding: 5px 10px; font-size: 11px; font-weight: 700; cursor: pointer; shrink: 0;
  }
</style>
<script id="ejj-admin-notices-v1">
(function () {
  function ntEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderNoticeList(notices) {
    var listEl = document.getElementById('ejj-notice-list');
    if (!listEl) return;
    var arr = Array.isArray(notices) ? notices : [];
    if (!arr.length) {
      listEl.innerHTML = '<div style="font-size:12px;color:#94a3b8;padding:12px 0;">No notices published yet.</div>';
      return;
    }
    listEl.innerHTML = arr.map(function (n) {
      var id = n.notice_id || n.noticeId || n.id || '';
      return '<div class="ejj-nt-item">' +
        '<div style="min-width:0;flex:1;">' +
          '<div style="font-size:13px;font-weight:800;color:#0f172a;">' + ntEsc(n.title || 'Untitled Notice') + '</div>' +
          '<div style="font-size:12px;color:#475569;margin-top:3px;white-space:pre-wrap;">' + ntEsc(n.message || '') + '</div>' +
          '<div style="font-size:10.5px;color:#94a3b8;margin-top:4px;">Date: ' + ntEsc(n.date || '') + '</div>' +
        '</div>' +
        '<button type="button" class="ejj-nt-del" onclick="ejjDeleteAdminNotice(\'' + ntEsc(id) + '\')">Delete</button>' +
      '</div>';
    }).join('');
  }

  window.ejjLoadAdminNotices = function () {
    if (!window.google || !window.google.script || !window.google.script.run) return;
    window.google.script.run
      .withSuccessHandler(function (res) {
        renderNoticeList((res && res.notices) || []);
      })
      .withFailureHandler(function () {})
      .getSettingsInitData();
  };

  window.ejjSaveAdminNotice = function () {
    var tEl = document.getElementById('ejj-nt-title');
    var mEl = document.getElementById('ejj-nt-message');
    var btn = document.getElementById('ejj-nt-send-btn');
    var stEl = document.getElementById('ejj-nt-status');
    var title = (tEl && tEl.value || '').trim();
    var message = (mEl && mEl.value || '').trim();
    if (!title) return alert('Please enter a Notice Title.');
    if (!message) return alert('Please enter a Notice Message.');

    if (btn) { btn.disabled = true; btn.textContent = 'Sending Notice & Push...'; }
    if (stEl) stEl.textContent = '';

    window.google.script.run
      .withSuccessHandler(function (res) {
        if (btn) { btn.disabled = false; btn.textContent = 'Send Notice & Push Alert'; }
        if (tEl) tEl.value = '';
        if (mEl) mEl.value = '';
        var sentCount = (res && res.push && typeof res.push.sent === 'number') ? res.push.sent : 0;
        var skipped = (res && res.push && res.push.skipped) ? (' (' + res.push.skipped + ')') : '';
        if (stEl) {
          stEl.style.color = '#065f46';
          stEl.textContent = 'Notice published! Push sent to ' + sentCount + ' device(s).' + skipped;
        }
        window.ejjLoadAdminNotices();
      })
      .withFailureHandler(function (err) {
        if (btn) { btn.disabled = false; btn.textContent = 'Send Notice & Push Alert'; }
        if (stEl) {
          stEl.style.color = '#b91c1c';
          stEl.textContent = 'Failed: ' + (err && err.message ? err.message : err);
        }
      })
      .saveNotice({ title: title, message: message });
  };

  window.ejjDeleteAdminNotice = function (noticeId) {
    if (!noticeId || !confirm('Delete this notice?')) return;
    window.google.script.run
      .withSuccessHandler(function () { window.ejjLoadAdminNotices(); })
      .withFailureHandler(function (err) { alert('Delete failed: ' + (err && err.message ? err.message : err)); })
      .deleteNotice(noticeId);
  };

  function mountNoticePanel() {
    var root = document.getElementById('tab-settings');
    if (!root || document.getElementById('ejj-notice-panel')) return;

    var panel = document.createElement('div');
    panel.id = 'ejj-notice-panel';
    panel.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
        '<div><h3>📢 Publish Notice &amp; Send Push Notification</h3>' +
        '<p class="ejj-nt-sub">Post a notice here — all students will see it in Routine &amp; Notices and receive a real phone push alert.</p></div>' +
        '<button type="button" onclick="ejjLoadAdminNotices()" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:12px;font-weight:700;cursor:pointer;">Refresh</button>' +
      '</div>' +
      '<div class="ejj-nt-grid">' +
        '<input id="ejj-nt-title" type="text" class="ejj-nt-inp" placeholder="Notice Title (e.g., Tomorrow Class Suspended / Model Test Alert)" />' +
        '<textarea id="ejj-nt-message" rows="3" class="ejj-nt-inp" placeholder="Write the full notice message here..."></textarea>' +
        '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
          '<button id="ejj-nt-send-btn" type="button" class="ejj-nt-btn" onclick="ejjSaveAdminNotice()">Send Notice &amp; Push Alert</button>' +
          '<span id="ejj-nt-status" style="font-size:12px;font-weight:700;"></span>' +
        '</div>' +
      '</div>' +
      '<div id="ejj-notice-list" style="margin-top:14px;border-top:1px solid #e2e8f0;padding-top:10px;">' +
        '<div style="font-size:12px;color:#94a3b8;">Loading notices...</div>' +
      '</div>';

    root.insertBefore(panel, root.firstChild);
    window.ejjLoadAdminNotices();
  }

  document.addEventListener('DOMContentLoaded', mountNoticePanel);
  setTimeout(mountNoticePanel, 400);
  setInterval(function () {
    var root = document.getElementById('tab-settings');
    if (root && !document.getElementById('ejj-notice-panel')) mountNoticePanel();
  }, 1500);
})();
</script>
<!-- EJJ_ADMIN_NOTICES_END -->
`;

stHtml = stHtml.trimEnd() + '\n' + noticesBlock;
fs.writeFileSync(stPath, stHtml, 'utf8');
console.log('PATCHED OK: Settings.html (Notices & Push Alerts Publisher)');

// =========================================================================
// 2. PATCH StudentPortal.html -> Fix push tap routing: 'notices' -> 'routine'
// =========================================================================
const spPath = path.join(ERP_DIR, 'StudentPortal.html');
if (fs.existsSync(spPath)) {
  let spHtml = fs.readFileSync(spPath, 'utf8');
  const before = spHtml;
  spHtml = spHtml.replace(
    "else if (tab === 'notices' && typeof switchSpTab === 'function') switchSpTab('notices');",
    "else if (tab === 'notices' && typeof switchSpTab === 'function') switchSpTab('routine');"
  );
  if (spHtml !== before) {
    fs.writeFileSync(spPath, spHtml, 'utf8');
    console.log('PATCHED OK: StudentPortal.html (Notice push tap opens Routine & Notices tab)');
  }
}