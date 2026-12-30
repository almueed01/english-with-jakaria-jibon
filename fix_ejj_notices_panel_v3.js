const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const idxPath = path.join(ERP_DIR, 'Index.html');
const stPath = path.join(ERP_DIR, 'Settings.html');

if (!fs.existsSync(idxPath)) throw new Error('Index.html not found: ' + idxPath);
if (!fs.existsSync(stPath)) throw new Error('Settings.html not found: ' + stPath);

// 1. Clean old nested #tab-notices block out of Settings.html
let stHtml = fs.readFileSync(stPath, 'utf8');
stHtml = stHtml.replace(/\n*<!-- EJJ_ADMIN_NOTICES_START -->[\s\S]*?<!-- EJJ_ADMIN_NOTICES_END -->\n*/g, '\n');
fs.writeFileSync(stPath, stHtml, 'utf8');
console.log('CLEANED OK: Removed nested notices block from Settings.html');

// 2. Clean any previous notices block from Index.html
let idxHtml = fs.readFileSync(idxPath, 'utf8');
idxHtml = idxHtml.replace(/\n*<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_START -->[\s\S]*?<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_END -->\n*/g, '\n');
idxHtml = idxHtml.replace(/\n*<!-- EJJ_ADMIN_NOTICES_SCRIPT_START -->[\s\S]*?<!-- EJJ_ADMIN_NOTICES_SCRIPT_END -->\n*/g, '\n');

// 3. Ensure sidebar menu item exists right after onlineexams
if (!idxHtml.includes("id: 'notices'")) {
  idxHtml = idxHtml.replace(
    /(\{\s*id:\s*'onlineexams'[^}]*\},)/,
    "$1\n      { id: 'notices', label: 'Notices & Push', subtitle: 'Publish Notice & Send Phone Push Alerts', icon: 'bell', loaders: ['ejjLoadAdminNotices'] },"
  );
}

// 4. Insert top-level sibling panel RIGHT AFTER <div data-tab="onlineexams"...></div> inside <main>
const panelHtml = `
<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_START -->
<div id="tab-notices" data-tab="notices" class="admin-tab-panel hidden space-y-5">
  <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:20px 22px;box-shadow:0 2px 10px rgba(15,23,42,.04);font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
      <div>
        <h3 style="margin:0 0 4px;font-size:17px;font-weight:800;color:#0f172a;">&#128226; Publish Notice &amp; Send Push Notification</h3>
        <p style="margin:0;font-size:12.5px;color:#64748b;">Post a notice here &mdash; all students will see it in Routine &amp; Notices and receive a real phone push alert.</p>
      </div>
      <button type="button" onclick="ejjLoadAdminNotices()" style="padding:7px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:12px;font-weight:700;cursor:pointer;">Refresh</button>
    </div>
    <div style="display:grid;gap:11px;">
      <input id="ejj-nt-title" type="text" placeholder="Notice Title (e.g., Tomorrow Class Suspended / Model Test Alert)" style="width:100%;box-sizing:border-box;padding:10px 13px;border:1px solid #cbd5e1;border-radius:10px;font-size:13px;outline:none;background:#f8fafc;" />
      <textarea id="ejj-nt-message" rows="4" placeholder="Write the full notice message here..." style="width:100%;box-sizing:border-box;padding:10px 13px;border:1px solid #cbd5e1;border-radius:10px;font-size:13px;outline:none;background:#f8fafc;"></textarea>
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <button id="ejj-nt-send-btn" type="button" onclick="ejjSaveAdminNotice()" style="background:#065f46;color:#ffffff;border:none;border-radius:10px;padding:10px 20px;font-size:13px;font-weight:700;cursor:pointer;">Send Notice &amp; Push Alert</button>
        <span id="ejj-nt-status" style="font-size:12.5px;font-weight:700;"></span>
      </div>
    </div>
    <div style="margin-top:18px;border-top:1px solid #e2e8f0;padding-top:14px;">
      <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:#475569;margin-bottom:8px;">Published Notices</div>
      <div id="ejj-notice-list">
        <div style="font-size:12px;color:#94a3b8;">Loading notices...</div>
      </div>
    </div>
  </div>
</div>
<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_END -->`;

const examPanelRe = /(<div[^>]*data-tab="onlineexams"[^>]*>[\s\S]*?<\/div>)/;
if (!examPanelRe.test(idxHtml)) {
  throw new Error('Could not find <div data-tab="onlineexams"> in Index.html');
}
idxHtml = idxHtml.replace(examPanelRe, '$1\n        ' + panelHtml);

// 5. Append clean controller script right before </body>
const scriptHtml = `
<!-- EJJ_ADMIN_NOTICES_SCRIPT_START -->
<script>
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
      return '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px 14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;margin-top:9px;">' +
        '<div style="min-width:0;flex:1;">' +
          '<div style="font-size:13.5px;font-weight:800;color:#0f172a;">' + ntEsc(n.title || 'Untitled Notice') + '</div>' +
          '<div style="font-size:12.5px;color:#475569;margin-top:4px;white-space:pre-wrap;">' + ntEsc(n.message || '') + '</div>' +
          '<div style="font-size:11px;color:#94a3b8;margin-top:5px;">Date: ' + ntEsc(n.date || '') + '</div>' +
        '</div>' +
        '<button type="button" onclick="ejjDeleteAdminNotice(\'' + ntEsc(id) + '\')" style="background:#fee2e2;color:#b91c1c;border:none;border-radius:8px;padding:6px 11px;font-size:11.5px;font-weight:700;cursor:pointer;flex-shrink:0;">Delete</button>' +
      '</div>';
    }).join('');
  }

  window.ejjLoadAdminNotices = function () {
    if (!window.google || !window.google.script || !window.google.script.run) return;
    window.google.script.run
      .withSuccessHandler(function (res) {
        renderNoticeList((res && res.notices) || []);
      })
      .withFailureHandler(function (err) {
        var listEl = document.getElementById('ejj-notice-list');
        if (listEl) listEl.innerHTML = '<div style="font-size:12px;color:#b91c1c;">Failed to load notices: ' + ntEsc(err && err.message ? err.message : err) + '</div>';
      })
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
})();
</script>
<!-- EJJ_ADMIN_NOTICES_SCRIPT_END -->
`;

idxHtml = idxHtml.replace('</body>', scriptHtml + '\n</body>');
fs.writeFileSync(idxPath, idxHtml, 'utf8');
console.log('PATCHED OK: Index.html (Top-level Notices & Push panel directly inside <main>!)');