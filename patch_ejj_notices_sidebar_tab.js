const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';

// =========================================================================
// 1. PATCH Index.html -> Add "Notices & Push" button right below "Exam"
//    in ADMIN_MENU (with bell icon & permission fallback to settings/ALL)
// =========================================================================
const idxPath = path.join(ERP_DIR, 'Index.html');
if (!fs.existsSync(idxPath)) throw new Error('Index.html not found: ' + idxPath);

const idxBak = idxPath.replace(/\.html$/i, '.bak-notices-tab.html');
if (!fs.existsSync(idxBak)) fs.copyFileSync(idxPath, idxBak);

let idxHtml = fs.readFileSync(idxPath, 'utf8');

if (!idxHtml.includes("id: 'notices'")) {
  const examLineRe = /(\{\s*id:\s*'onlineexams'[^}]*\},)/;
  if (examLineRe.test(idxHtml)) {
    idxHtml = idxHtml.replace(
      examLineRe,
      "$1\n      { id: 'notices', label: 'Notices & Push', subtitle: 'Publish Notice & Send Phone Push Alerts', icon: 'bell', loaders: ['ejjLoadAdminNotices'] },"
    );
    console.log('PATCHED OK: Index.html (Added Notices & Push below Exam)');
  } else {
    console.warn('WARN: Could not match onlineexams entry in Index.html; check manually.');
  }
}

// Ensure operators who have 'settings' permission also see 'notices' in sidebar
if (idxHtml.includes("allowed.indexOf('ALL') > -1")) {
  idxHtml = idxHtml.replace(
    "return allowed.indexOf(item.id) > -1;",
    "return allowed.indexOf(item.id) > -1 || (item.id === 'notices' && allowed.indexOf('settings') > -1);"
  );
}

fs.writeFileSync(idxPath, idxHtml, 'utf8');

// =========================================================================
// 2. PATCH Settings.html -> Move Notice Publisher into its own dedicated
//    <div id="tab-notices" class="admin-tab-panel hidden"> panel!
// =========================================================================
const stPath = path.join(ERP_DIR, 'Settings.html');
if (!fs.existsSync(stPath)) throw new Error('Settings.html not found: ' + stPath);

let stHtml = fs.readFileSync(stPath, 'utf8');
stHtml = stHtml.replace(/\n*<!-- EJJ_ADMIN_NOTICES_START -->[\s\S]*?<!-- EJJ_ADMIN_NOTICES_END -->\n*/g, '\n');

const dedicatedNoticesBlock = `
<!-- EJJ_ADMIN_NOTICES_START -->
<style id="ejj-admin-notices-css">
  #ejj-notice-panel {
    background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;
    padding: 20px 22px; margin-bottom: 18px;
    box-shadow: 0 2px 10px rgba(15, 23, 42, .04);
    font-family: Segoe UI, Noto Sans Bengali, Arial, sans-serif;
  }
  #ejj-notice-panel h3 { margin: 0 0 4px; font-size: 16px; font-weight: 800; color: #0f172a; }
  .ejj-nt-sub { margin: 0 0 14px; font-size: 12.5px; color: #64748b; }
  .ejj-nt-grid { display: grid; gap: 11px; }
  .ejj-nt-inp {
    width: 100%; box-sizing: border-box; padding: 10px 13px;
    border: 1px solid #cbd5e1; border-radius: 10px; font-size: 13px;
    outline: none; background: #f8fafc;
  }
  .ejj-nt-inp:focus { border-color: #4f46e5; background: #ffffff; box-shadow: 0 0 0 3px rgba(79,70,229,.12); }
  .ejj-nt-btn {
    background: #065f46; color: #ffffff; border: none; border-radius: 10px;
    padding: 10px 20px; font-size: 13px; font-weight: 700; cursor: pointer;
  }
  .ejj-nt-btn:hover { background: #047857; }
  .ejj-nt-btn:disabled { opacity: .6; cursor: not-allowed; }
  .ejj-nt-item {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
    padding: 12px 14px; border: 1px solid #e2e8f0; border-radius: 12px;
    background: #f8fafc; margin-top: 9px;
  }
  .ejj-nt-del {
    background: #fee2e2; color: #b91c1c; border: none; border-radius: 8px;
    padding: 6px 11px; font-size: 11.5px; font-weight: 700; cursor: pointer; flex-shrink: 0;
  }
  .ejj-nt-del:hover { background: #fecaca; }
</style>
<div id="tab-notices" class="admin-tab-panel hidden space-y-5">
  <div id="ejj-notice-panel">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div>
        <h3>📢 Publish Notice &amp; Send Push Notification</h3>
        <p class="ejj-nt-sub">Post a notice here — all students will see it in Routine &amp; Notices and receive a real phone push alert.</p>
      </div>
      <button type="button" onclick="ejjLoadAdminNotices()" style="padding:7px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:12px;font-weight:700;cursor:pointer;">Refresh</button>
    </div>
    <div class="ejj-nt-grid">
      <input id="ejj-nt-title" type="text" class="ejj-nt-inp" placeholder="Notice Title (e.g., Tomorrow Class Suspended / Model Test Alert)" />
      <textarea id="ejj-nt-message" rows="4" class="ejj-nt-inp" placeholder="Write the full notice message here..."></textarea>
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <button id="ejj-nt-send-btn" type="button" class="ejj-nt-btn" onclick="ejjSaveAdminNotice()">Send Notice &amp; Push Alert</button>
        <span id="ejj-nt-status" style="font-size:12.5px;font-weight:700;"></span>
      </div>
    </div>
    <div style="margin-top:18px;border-top:1px solid #e2e8f0;padding-top:14px;">
      <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:#475569;margin-bottom:6px;">Published Notices</div>
      <div id="ejj-notice-list">
        <div style="font-size:12px;color:#94a3b8;">Loading notices...</div>
      </div>
    </div>
  </div>
</div>
<script id="ejj-admin-notices-v2">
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
          '<div style="font-size:13.5px;font-weight:800;color:#0f172a;">' + ntEsc(n.title || 'Untitled Notice') + '</div>' +
          '<div style="font-size:12.5px;color:#475569;margin-top:4px;white-space:pre-wrap;">' + ntEsc(n.message || '') + '</div>' +
          '<div style="font-size:11px;color:#94a3b8;margin-top:5px;">Date: ' + ntEsc(n.date || '') + '</div>' +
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

  // Ensure #tab-notices sits directly inside the main panels container beside #tab-settings
  function placeTabNotices() {
    var ntTab = document.getElementById('tab-notices');
    var stTab = document.getElementById('tab-settings');
    if (ntTab && stTab && stTab.parentNode && ntTab.parentNode !== stTab.parentNode) {
      stTab.parentNode.insertBefore(ntTab, stTab);
    }
  }

  document.addEventListener('DOMContentLoaded', placeTabNotices);
  setTimeout(placeTabNotices, 300);
})();
</script>
<!-- EJJ_ADMIN_NOTICES_END -->
`;

stHtml = stHtml.trimEnd() + '\n' + dedicatedNoticesBlock;
fs.writeFileSync(stPath, stHtml, 'utf8');
console.log('PATCHED OK: Settings.html (Moved Notice Publisher into dedicated #tab-notices panel)');