const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const idxPath = path.join(ERP_DIR, 'Index.html');
const spPath = path.join(ERP_DIR, 'StudentPortal.html');

if (!fs.existsSync(idxPath)) throw new Error('Index.html not found: ' + idxPath);
if (!fs.existsSync(spPath)) throw new Error('StudentPortal.html not found: ' + spPath);

// =========================================================================
// 1. UPGRADE Index.html -> Notices & Push v2
//    - FIXES Send Notice button + stuck "Loading notices..." syntax error
//    - Adds FULL Targeting: All Students / Specific Class / Specific Student
//    - Searchable Student picker (by Name, Admission No., or Class)
//    - Auto-loads notices when switching to Notices & Push tab
//    - Event-delegated action buttons (Push Again / Copy / Edit / Delete)
// =========================================================================
let idxHtml = fs.readFileSync(idxPath, 'utf8');
idxHtml = idxHtml.replace(/\n*<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_START -->[\s\S]*?<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_END -->\n*/g, '\n');
idxHtml = idxHtml.replace(/\n*<!-- EJJ_ADMIN_NOTICES_SCRIPT_START -->[\s\S]*?<!-- EJJ_ADMIN_NOTICES_SCRIPT_END -->\n*/g, '\n');

const proPanelHtml = String.raw`
<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_START -->
<div id="tab-notices" data-tab="notices" class="admin-tab-panel hidden space-y-5">
  <style>
    .ejj-np-card{background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:20px 22px;box-shadow:0 2px 10px rgba(15,23,42,.04);font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;}
    .ejj-np-inp{width:100%;box-sizing:border-box;padding:9px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:13px;outline:none;background:#f8fafc;color:#0f172a;}
    .ejj-np-inp:focus{border-color:#4f46e5;background:#fff;box-shadow:0 0 0 3px rgba(79,70,229,.1);}
    .ejj-np-lbl{display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.35px;color:#475569;margin-bottom:4px;}
    .ejj-np-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;}
    .ejj-np-btn{border:none;border-radius:10px;padding:9px 16px;font-size:12.5px;font-weight:700;cursor:pointer;transition:opacity .15s;}
    .ejj-np-btn:disabled{opacity:.6;cursor:not-allowed;}
    .ejj-np-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800;}
    .ejj-np-item{border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;padding:14px 16px;margin-top:10px;}
    .ejj-np-item.urgent{border-left:4px solid #dc2626;background:#fef2f2;}
    .ejj-np-item.important{border-left:4px solid #d97706;background:#fffbeb;}
    .ejj-np-item.pinned{box-shadow:0 0 0 1px #6366f1;}
    .ejj-np-act{padding:5px 10px;border-radius:8px;font-size:11px;font-weight:700;border:none;cursor:pointer;background:#f1f5f9;color:#334155;}
    .ejj-np-act:hover{background:#e2e8f0;}
    .ejj-target-box{background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px 14px;}
  </style>

  <!-- Composer Card -->
  <div class="ejj-np-card">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
      <div>
        <h3 id="ejj-np-form-heading" style="margin:0 0 3px;font-size:17px;font-weight:800;color:#0f172a;">&#128226; Publish Notice &amp; Send Push Notification</h3>
        <p style="margin:0;font-size:12.5px;color:#64748b;">Target All Students, a Specific Class, or a Specific Student. Attach PDF/Image, add links, pin urgent alerts, and push straight to phones.</p>
      </div>
      <div style="display:flex;gap:8px;">
        <button id="ejj-np-cancel-edit" type="button" onclick="ejjResetNoticeForm()" style="display:none;padding:7px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:12px;font-weight:700;cursor:pointer;">Cancel Edit</button>
        <button type="button" onclick="ejjLoadAdminNotices()" style="padding:7px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;font-size:12px;font-weight:700;cursor:pointer;">Refresh</button>
      </div>
    </div>

    <input id="ejj-nt-edit-id" type="hidden" value="" />
    <input id="ejj-nt-existing-att-url" type="hidden" value="" />
    <input id="ejj-nt-existing-att-name" type="hidden" value="" />
    <input id="ejj-nt-existing-att-type" type="hidden" value="" />

    <div style="display:grid;gap:12px;">
      <div class="ejj-np-grid2">
        <div style="grid-column:span 2 / span 2;min-width:220px;">
          <label class="ejj-np-lbl">Notice Title *</label>
          <input id="ejj-nt-title" type="text" class="ejj-np-inp" placeholder="e.g., Tomorrow Class Suspended / Model Test 03 Schedule" />
        </div>
        <div>
          <label class="ejj-np-lbl">Category</label>
          <select id="ejj-nt-category" class="ejj-np-inp">
            <option value="General">General</option>
            <option value="Exam">Exam</option>
            <option value="Holiday">Holiday</option>
            <option value="Fee">Fee / Payment</option>
            <option value="Routine">Class Routine</option>
            <option value="Event">Event</option>
            <option value="Urgent">Urgent</option>
          </select>
        </div>
        <div>
          <label class="ejj-np-lbl">Priority</label>
          <select id="ejj-nt-priority" class="ejj-np-inp">
            <option value="Normal">Normal</option>
            <option value="Important">Important</option>
            <option value="Urgent">Urgent (Red Highlight)</option>
          </select>
        </div>
      </div>

      <div>
        <label class="ejj-np-lbl">Notice Message *</label>
        <textarea id="ejj-nt-message" rows="4" class="ejj-np-inp" placeholder="Write the full notice message here (Bangla or English)..."></textarea>
      </div>

      <!-- Upgraded Target Audience Box (All / Specific Class / Specific Student) -->
      <div class="ejj-target-box">
        <div class="ejj-np-grid2" style="align-items:end;">
          <div>
            <label class="ejj-np-lbl">Target Audience *</label>
            <select id="ejj-nt-target-type" class="ejj-np-inp" onchange="ejjToggleTargetMode()">
              <option value="all">All Students (All Classes)</option>
              <option value="class">Specific Class</option>
              <option value="student">Specific Student (Personal)</option>
            </select>
          </div>
          <div id="ejj-nt-class-wrap" style="display:none;">
            <label class="ejj-np-lbl">Select Class *</label>
            <select id="ejj-nt-class" class="ejj-np-inp">
              <option value="">-- Choose a Class --</option>
            </select>
          </div>
          <div id="ejj-nt-student-search-wrap" style="display:none;">
            <label class="ejj-np-lbl">Search Student (Name / ID / Class)</label>
            <input id="ejj-nt-student-search" type="search" oninput="ejjFilterStudentOptions()" class="ejj-np-inp" placeholder="Type name, ID, or class..." />
          </div>
          <div id="ejj-nt-student-wrap" style="display:none;">
            <label class="ejj-np-lbl">Select Student *</label>
            <select id="ejj-nt-student" class="ejj-np-inp">
              <option value="">-- Choose a Student --</option>
            </select>
          </div>
        </div>
      </div>

      <div class="ejj-np-grid2">
        <div>
          <label class="ejj-np-lbl">Expiry Date (Optional)</label>
          <input id="ejj-nt-expiry" type="date" class="ejj-np-inp" />
        </div>
        <div>
          <label class="ejj-np-lbl">External Link URL (Optional)</label>
          <input id="ejj-nt-link-url" type="url" class="ejj-np-inp" placeholder="https://meet.google.com/... or YouTube/Form" />
        </div>
        <div>
          <label class="ejj-np-lbl">Link Button Label (Optional)</label>
          <input id="ejj-nt-link-label" type="text" class="ejj-np-inp" placeholder="e.g., Join Live Class / Open Form" />
        </div>
      </div>

      <div style="background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:12px;padding:12px 14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <label class="ejj-np-lbl" style="margin:0;">Attach PDF or Image (Optional)</label>
            <div style="font-size:11px;color:#64748b;">Tip: Keep PDFs under 1–2 MB and images compressed to save free storage.</div>
          </div>
          <input id="ejj-nt-file" type="file" accept=".pdf,image/*" onchange="ejjPreviewNoticeFile()" style="font-size:12px;" />
        </div>
        <div id="ejj-nt-file-preview" style="margin-top:8px;font-size:12px;color:#334155;"></div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:4px;">
        <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;font-size:12.5px;font-weight:700;color:#1e293b;">
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
            <input id="ejj-nt-pinned" type="checkbox" style="width:16px;height:16px;accent-color:#4f46e5;" /> Pin to Top
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
            <input id="ejj-nt-send-push" type="checkbox" checked style="width:16px;height:16px;accent-color:#065f46;" /> Send Phone Push Alert
          </label>
        </div>
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <span id="ejj-nt-status" style="font-size:12.5px;font-weight:700;"></span>
          <button id="ejj-nt-send-btn" type="button" onclick="ejjSaveAdminNotice()" class="ejj-np-btn" style="background:#065f46;color:#ffffff;">Send Notice &amp; Push Alert</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Published Notices List Card -->
  <div class="ejj-np-card">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
      <div style="font-size:14px;font-weight:800;color:#0f172a;">Published Notices (<span id="ejj-nt-count">0</span>)</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <input id="ejj-nt-search" type="search" oninput="ejjRenderFilteredNotices()" placeholder="Search notices..." class="ejj-np-inp" style="width:200px;padding:6px 10px;font-size:12px;" />
        <select id="ejj-nt-filter-cat" onchange="ejjRenderFilteredNotices()" class="ejj-np-inp" style="width:140px;padding:6px 10px;font-size:12px;">
          <option value="All">All Categories</option>
          <option value="General">General</option>
          <option value="Exam">Exam</option>
          <option value="Holiday">Holiday</option>
          <option value="Fee">Fee</option>
          <option value="Routine">Routine</option>
          <option value="Event">Event</option>
          <option value="Urgent">Urgent</option>
        </select>
      </div>
    </div>
    <div id="ejj-notice-list">
      <div style="font-size:12px;color:#94a3b8;padding:12px 0;">Loading notices...</div>
    </div>
  </div>
</div>
<!-- EJJ_ADMIN_NOTICES_TOPLEVEL_END -->`;

const examPanelRe = /(<div[^>]*data-tab="onlineexams"[^>]*>[\s\S]*?<\/div>)/;
if (!examPanelRe.test(idxHtml)) throw new Error('Could not find <div data-tab="onlineexams"> in Index.html');
idxHtml = idxHtml.replace(examPanelRe, '$1\n        ' + proPanelHtml);

const proScriptHtml = String.raw`
<!-- EJJ_ADMIN_NOTICES_SCRIPT_START -->
<script>
(function () {
  var ejjNoticesCache = [];
  var ejjStudentsCache = [];

  function ntEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function parseNoticeMeta(raw) {
    var s = String(raw || '');
    var meta = {
      category: 'General',
      priority: 'Normal',
      targetType: 'all',
      targetClass: 'All',
      targetAdmissionNo: '',
      targetStudentName: '',
      pinned: false,
      expiryDate: '',
      linkUrl: '',
      linkLabel: '',
      attachmentUrl: '',
      attachmentName: '',
      attachmentType: ''
    };
    var body = s;
    var m = s.match(/^<!--EJJ_META:([\s\S]*?)-->\n?([\s\S]*)$/);
    if (m) {
      try { meta = Object.assign(meta, JSON.parse(m[1])); } catch (e) {}
      body = m[2] || '';
    }
    if (!meta.targetType) {
      if (meta.targetAdmissionNo) meta.targetType = 'student';
      else if (meta.targetClass && String(meta.targetClass).toLowerCase() !== 'all' && String(meta.targetClass).toLowerCase() !== 'all classes') meta.targetType = 'class';
      else meta.targetType = 'all';
    }
    return { meta: meta, body: body };
  }

  function catColor(cat) {
    if (cat === 'Urgent') return 'background:#fee2e2;color:#b91c1c;';
    if (cat === 'Exam') return 'background:#e0e7ff;color:#3730a3;';
    if (cat === 'Holiday') return 'background:#fef3c7;color:#92400e;';
    if (cat === 'Fee') return 'background:#dcfce7;color:#166534;';
    if (cat === 'Routine') return 'background:#e0f2fe;color:#075985;';
    if (cat === 'Event') return 'background:#fae8ff;color:#86198f;';
    return 'background:#f1f5f9;color:#334155;';
  }

  function targetBadgeHtml(m) {
    if (m.targetType === 'student' || m.targetAdmissionNo) {
      var label = m.targetStudentName ? (m.targetStudentName + ' (' + m.targetAdmissionNo + ')') : m.targetAdmissionNo;
      return '<span class="ejj-np-chip" style="background:#f3e8ff;color:#6b21a8;">Student: ' + ntEsc(label) + '</span>';
    }
    if (m.targetType === 'class' || (m.targetClass && String(m.targetClass).toLowerCase() !== 'all' && String(m.targetClass).toLowerCase() !== 'all classes')) {
      return '<span class="ejj-np-chip" style="background:#e0e7ff;color:#3730a3;">Class: ' + ntEsc(m.targetClass) + '</span>';
    }
    return '<span class="ejj-np-chip" style="background:#f1f5f9;color:#475569;">All Students</span>';
  }

  window.ejjToggleTargetMode = function () {
    var tt = (document.getElementById('ejj-nt-target-type') && document.getElementById('ejj-nt-target-type').value) || 'all';
    var cw = document.getElementById('ejj-nt-class-wrap');
    var ssw = document.getElementById('ejj-nt-student-search-wrap');
    var sw = document.getElementById('ejj-nt-student-wrap');
    if (cw) cw.style.display = (tt === 'class') ? 'block' : 'none';
    if (ssw) ssw.style.display = (tt === 'student') ? 'block' : 'none';
    if (sw) sw.style.display = (tt === 'student') ? 'block' : 'none';
  };

  window.ejjFilterStudentOptions = function (preserveVal) {
    var sel = document.getElementById('ejj-nt-student');
    if (!sel) return;
    var q = (document.getElementById('ejj-nt-student-search') && document.getElementById('ejj-nt-student-search').value || '').toLowerCase().trim();
    var targetVal = preserveVal !== undefined ? String(preserveVal) : (sel.value || '');
    var list = ejjStudentsCache.filter(function (s) {
      if (!q) return true;
      return String(s.name || '').toLowerCase().indexOf(q) > -1 ||
        String(s.admissionNo || '').toLowerCase().indexOf(q) > -1 ||
        String(s.className || '').toLowerCase().indexOf(q) > -1;
    });
    var html = '<option value="">-- Choose a Student (' + list.length + ') --</option>' +
      list.map(function (s) {
        var lbl = (s.name || 'Student') + ' — ' + s.admissionNo + (s.className ? ' (' + s.className + ')' : '');
        return '<option value="' + ntEsc(s.admissionNo) + '" data-name="' + ntEsc(s.name || '') + '">' + ntEsc(lbl) + '</option>';
      }).join('');
    sel.innerHTML = html;
    if (targetVal) sel.value = targetVal;
  };

  window.ejjPreviewNoticeFile = function () {
    var inp = document.getElementById('ejj-nt-file');
    var prev = document.getElementById('ejj-nt-file-preview');
    if (!prev) return;
    var f = inp && inp.files && inp.files[0];
    if (!f) { prev.innerHTML = ''; return; }
    var mb = (f.size / (1024 * 1024)).toFixed(2);
    if (f.type && f.type.indexOf('image/') === 0) {
      var r = new FileReader();
      r.onload = function (ev) {
        prev.innerHTML = '<div style="display:flex;align-items:center;gap:10px;"><img src="' + ev.target.result + '" style="height:56px;width:auto;border-radius:8px;border:1px solid #cbd5e1;" /><span><b>' + ntEsc(f.name) + '</b> (' + mb + ' MB)</span></div>';
      };
      r.readAsDataURL(f);
    } else {
      prev.innerHTML = '<span>&#128196; <b>' + ntEsc(f.name) + '</b> (' + mb + ' MB) — Ready to upload</span>';
    }
  };

  window.ejjResetNoticeForm = function () {
    ['ejj-nt-edit-id','ejj-nt-existing-att-url','ejj-nt-existing-att-name','ejj-nt-existing-att-type','ejj-nt-title','ejj-nt-message','ejj-nt-expiry','ejj-nt-link-url','ejj-nt-link-label','ejj-nt-student-search'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.value = '';
    });
    var fEl = document.getElementById('ejj-nt-file'); if (fEl) fEl.value = '';
    var pEl = document.getElementById('ejj-nt-file-preview'); if (pEl) pEl.innerHTML = '';
    var cEl = document.getElementById('ejj-nt-category'); if (cEl) cEl.value = 'General';
    var prEl = document.getElementById('ejj-nt-priority'); if (prEl) prEl.value = 'Normal';
    var ttEl = document.getElementById('ejj-nt-target-type'); if (ttEl) ttEl.value = 'all';
    var clEl = document.getElementById('ejj-nt-class'); if (clEl) clEl.value = '';
    window.ejjFilterStudentOptions('');
    window.ejjToggleTargetMode();
    var pinEl = document.getElementById('ejj-nt-pinned'); if (pinEl) pinEl.checked = false;
    var pushEl = document.getElementById('ejj-nt-send-push'); if (pushEl) pushEl.checked = true;
    var h = document.getElementById('ejj-np-form-heading'); if (h) h.innerHTML = '&#128226; Publish Notice &amp; Send Push Notification';
    var btn = document.getElementById('ejj-nt-send-btn'); if (btn) btn.textContent = 'Send Notice & Push Alert';
    var ce = document.getElementById('ejj-np-cancel-edit'); if (ce) ce.style.display = 'none';
  };

  window.ejjEditAdminNotice = function (noticeId) {
    var n = ejjNoticesCache.find(function (x) { return String(x.notice_id || x.noticeId || x.id) === String(noticeId); });
    if (!n) return;
    var p = parseNoticeMeta(n.message);
    document.getElementById('ejj-nt-edit-id').value = n.notice_id || n.noticeId || n.id || '';
    document.getElementById('ejj-nt-existing-att-url').value = p.meta.attachmentUrl || '';
    document.getElementById('ejj-nt-existing-att-name').value = p.meta.attachmentName || '';
    document.getElementById('ejj-nt-existing-att-type').value = p.meta.attachmentType || '';
    document.getElementById('ejj-nt-title').value = n.title || '';
    document.getElementById('ejj-nt-message').value = p.body || '';
    document.getElementById('ejj-nt-category').value = p.meta.category || 'General';
    document.getElementById('ejj-nt-priority').value = p.meta.priority || 'Normal';
    var tt = p.meta.targetType || 'all';
    document.getElementById('ejj-nt-target-type').value = tt;
    window.ejjToggleTargetMode();
    if (tt === 'class') {
      document.getElementById('ejj-nt-class').value = p.meta.targetClass || '';
    } else if (tt === 'student') {
      document.getElementById('ejj-nt-student-search').value = '';
      window.ejjFilterStudentOptions(p.meta.targetAdmissionNo || '');
    }
    document.getElementById('ejj-nt-expiry').value = p.meta.expiryDate || '';
    document.getElementById('ejj-nt-link-url').value = p.meta.linkUrl || '';
    document.getElementById('ejj-nt-link-label').value = p.meta.linkLabel || '';
    document.getElementById('ejj-nt-pinned').checked = Boolean(p.meta.pinned);
    document.getElementById('ejj-nt-send-push').checked = false;
    var prev = document.getElementById('ejj-nt-file-preview');
    if (prev) prev.innerHTML = p.meta.attachmentUrl ? ('Existing attachment: <a href="' + ntEsc(p.meta.attachmentUrl) + '" target="_blank" style="color:#4338ca;font-weight:700;">' + ntEsc(p.meta.attachmentName || 'View file') + '</a> (upload new file to replace)') : '';
    document.getElementById('ejj-np-form-heading').textContent = 'Edit Notice';
    document.getElementById('ejj-nt-send-btn').textContent = 'Update Notice';
    document.getElementById('ejj-np-cancel-edit').style.display = 'inline-block';
    document.getElementById('tab-notices').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  window.ejjCopyNoticeText = function (noticeId) {
    var n = ejjNoticesCache.find(function (x) { return String(x.notice_id || x.noticeId || x.id) === String(noticeId); });
    if (!n) return;
    var p = parseNoticeMeta(n.message);
    var txt = '*' + (n.title || 'Notice') + '*\n' +
      (p.body ? p.body + '\n' : '') +
      (p.meta.linkUrl ? 'Link: ' + p.meta.linkUrl + '\n' : '') +
      (p.meta.attachmentUrl ? 'File: ' + p.meta.attachmentUrl + '\n' : '') +
      '— English with Jakaria Jibon';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { alert('Notice copied! Paste into WhatsApp or Facebook.'); });
    } else {
      prompt('Copy notice text:', txt);
    }
  };

  window.ejjResendNoticePush = function (noticeId) {
    if (!confirm('Send a reminder phone push notification for this notice?')) return;
    window.google.script.run
      .withSuccessHandler(function (res) {
        var c = (res && res.push && typeof res.push.sent === 'number') ? res.push.sent : 0;
        var sk = (res && res.push && res.push.skipped) ? (' (' + res.push.skipped + ')') : '';
        alert('Reminder push sent to ' + c + ' device(s)!' + sk);
      })
      .withFailureHandler(function (err) { alert('Push failed: ' + (err && err.message ? err.message : err)); })
      .resendNoticePush({ noticeId: noticeId });
  };

  window.ejjRenderFilteredNotices = function () {
    var listEl = document.getElementById('ejj-notice-list');
    var countEl = document.getElementById('ejj-nt-count');
    if (!listEl) return;
    var q = (document.getElementById('ejj-nt-search') && document.getElementById('ejj-nt-search').value || '').toLowerCase().trim();
    var fc = (document.getElementById('ejj-nt-filter-cat') && document.getElementById('ejj-nt-filter-cat').value) || 'All';

    var parsed = ejjNoticesCache.map(function (n) {
      return { n: n, p: parseNoticeMeta(n.message) };
    }).filter(function (item) {
      var mQ = !q ||
        String(item.n.title || '').toLowerCase().indexOf(q) > -1 ||
        item.p.body.toLowerCase().indexOf(q) > -1 ||
        String(item.p.meta.targetStudentName || '').toLowerCase().indexOf(q) > -1 ||
        String(item.p.meta.targetAdmissionNo || '').toLowerCase().indexOf(q) > -1;
      var mC = fc === 'All' || item.p.meta.category === fc;
      return mQ && mC;
    }).sort(function (a, b) {
      if (a.p.meta.pinned && !b.p.meta.pinned) return -1;
      if (!a.p.meta.pinned && b.p.meta.pinned) return 1;
      return 0;
    });

    if (countEl) countEl.textContent = String(parsed.length);
    if (!parsed.length) {
      listEl.innerHTML = '<div style="font-size:12px;color:#94a3b8;padding:12px 0;">No notices found yet.</div>';
      return;
    }

    listEl.innerHTML = parsed.map(function (it) {
      var n = it.n, m = it.p.meta, body = it.p.body;
      var id = n.notice_id || n.noticeId || n.id || '';
      var cls = 'ejj-np-item' + (m.priority === 'Urgent' ? ' urgent' : (m.priority === 'Important' ? ' important' : '')) + (m.pinned ? ' pinned' : '');
      var attHtml = '';
      if (m.attachmentUrl) {
        if (m.attachmentType === 'image' || /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(m.attachmentUrl)) {
          attHtml = '<div style="margin-top:8px;"><a href="' + ntEsc(m.attachmentUrl) + '" target="_blank"><img src="' + ntEsc(m.attachmentUrl) + '" style="max-height:160px;max-width:100%;border-radius:10px;border:1px solid #cbd5e1;" /></a></div>';
        } else {
          attHtml = '<div style="margin-top:8px;"><a href="' + ntEsc(m.attachmentUrl) + '" target="_blank" style="display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:8px;background:#eef2ff;color:#3730a3;font-size:12px;font-weight:700;text-decoration:none;">&#128196; ' + ntEsc(m.attachmentName || 'View PDF Attachment') + '</a></div>';
        }
      }
      var linkHtml = m.linkUrl ? ('<div style="margin-top:7px;"><a href="' + ntEsc(m.linkUrl) + '" target="_blank" rel="noopener" style="display:inline-block;padding:6px 12px;border-radius:8px;background:#065f46;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">' + ntEsc(m.linkLabel || 'Open Link') + ' &nearr;</a></div>') : '';
      return '<div class="' + cls + '">' +
        '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
          '<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;">' +
            (m.pinned ? '<span class="ejj-np-chip" style="background:#312e81;color:#fff;">&#128204; Pinned</span>' : '') +
            '<span class="ejj-np-chip" style="' + catColor(m.category) + '">' + ntEsc(m.category) + '</span>' +
            targetBadgeHtml(m) +
            (m.priority !== 'Normal' ? '<span class="ejj-np-chip" style="background:' + (m.priority === 'Urgent' ? '#dc2626' : '#d97706') + ';color:#fff;">' + ntEsc(m.priority) + '</span>' : '') +
            (m.expiryDate ? '<span class="ejj-np-chip" style="background:#f8fafc;color:#64748b;border:1px solid #cbd5e1;">Exp: ' + ntEsc(m.expiryDate) + '</span>' : '') +
          '</div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
            '<button type="button" class="ejj-np-act" data-act="push" data-id="' + ntEsc(id) + '">Push Again</button>' +
            '<button type="button" class="ejj-np-act" data-act="copy" data-id="' + ntEsc(id) + '">Copy</button>' +
            '<button type="button" class="ejj-np-act" data-act="edit" data-id="' + ntEsc(id) + '">Edit</button>' +
            '<button type="button" class="ejj-np-act" style="background:#fee2e2;color:#b91c1c;" data-act="delete" data-id="' + ntEsc(id) + '">Delete</button>' +
          '</div>' +
        '</div>' +
        '<div style="font-size:14px;font-weight:800;color:#0f172a;margin-top:8px;">' + ntEsc(n.title || 'Untitled Notice') + '</div>' +
        (body ? '<div style="font-size:12.5px;color:#334155;margin-top:4px;white-space:pre-wrap;line-height:1.5;">' + ntEsc(body) + '</div>' : '') +
        attHtml + linkHtml +
        '<div style="font-size:11px;color:#94a3b8;margin-top:7px;">Published: ' + ntEsc(n.date || '') + '</div>' +
      '</div>';
    }).join('');
  };

  window.ejjLoadAdminNotices = function () {
    if (!window.google || !window.google.script || !window.google.script.run) {
      var l = document.getElementById('ejj-notice-list');
      if (l) l.innerHTML = '<div style="font-size:12px;color:#b91c1c;">Backend bridge not ready yet. Please refresh the page.</div>';
      return;
    }
    window.google.script.run
      .withSuccessHandler(function (res) {
        ejjNoticesCache = (res && res.notices) || [];
        ejjStudentsCache = (res && Array.isArray(res.students)) ? res.students : [];
        var clSel = document.getElementById('ejj-nt-class');
        if (clSel && res && Array.isArray(res.classes)) {
          var prevVal = clSel.value || '';
          clSel.innerHTML = '<option value="">-- Choose a Class --</option>' +
            res.classes.map(function (c) { return '<option value="' + ntEsc(c) + '">' + ntEsc(c) + '</option>'; }).join('');
          if (prevVal) clSel.value = prevVal;
        }
        window.ejjFilterStudentOptions();
        window.ejjRenderFilteredNotices();
      })
      .withFailureHandler(function (err) {
        var listEl = document.getElementById('ejj-notice-list');
        if (listEl) listEl.innerHTML = '<div style="font-size:12px;color:#b91c1c;">Failed to load notices: ' + ntEsc(err && err.message ? err.message : err) + '</div>';
      })
      .getSettingsInitData();
  };

  window.ejjSaveAdminNotice = function () {
    var titleEl = document.getElementById('ejj-nt-title');
    var msgEl = document.getElementById('ejj-nt-message');
    var fileEl = document.getElementById('ejj-nt-file');
    var title = (titleEl && titleEl.value || '').trim();
    var body = (msgEl && msgEl.value || '').trim();
    if (!title) return alert('Please enter a Notice Title.');
    if (!body && !(fileEl && fileEl.files && fileEl.files[0])) return alert('Please enter a Notice Message or attach a file.');

    var targetType = (document.getElementById('ejj-nt-target-type') && document.getElementById('ejj-nt-target-type').value) || 'all';
    var targetClass = 'All';
    var targetAdmissionNo = '';
    var targetStudentName = '';

    if (targetType === 'class') {
      targetClass = (document.getElementById('ejj-nt-class') && document.getElementById('ejj-nt-class').value || '').trim();
      if (!targetClass) return alert('Please select a target Class.');
    } else if (targetType === 'student') {
      var stSel = document.getElementById('ejj-nt-student');
      targetAdmissionNo = (stSel && stSel.value || '').trim();
      if (!targetAdmissionNo) return alert('Please select a target Student.');
      var opt = stSel.options[stSel.selectedIndex];
      targetStudentName = (opt && opt.getAttribute('data-name')) || '';
    }

    var btn = document.getElementById('ejj-nt-send-btn');
    var stEl = document.getElementById('ejj-nt-status');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    stEl.textContent = '';

    var payload = {
      noticeId: document.getElementById('ejj-nt-edit-id').value || '',
      title: title,
      plainMessage: body,
      message: body,
      category: document.getElementById('ejj-nt-category').value || 'General',
      priority: document.getElementById('ejj-nt-priority').value || 'Normal',
      targetType: targetType,
      targetClass: targetClass,
      targetAdmissionNo: targetAdmissionNo,
      targetStudentName: targetStudentName,
      expiryDate: document.getElementById('ejj-nt-expiry').value || '',
      linkUrl: (document.getElementById('ejj-nt-link-url').value || '').trim(),
      linkLabel: (document.getElementById('ejj-nt-link-label').value || '').trim(),
      pinned: document.getElementById('ejj-nt-pinned').checked,
      sendPush: document.getElementById('ejj-nt-send-push').checked,
      attachmentUrl: document.getElementById('ejj-nt-existing-att-url').value || '',
      attachmentName: document.getElementById('ejj-nt-existing-att-name').value || '',
      attachmentType: document.getElementById('ejj-nt-existing-att-type').value || ''
    };

    function sendNow() {
      window.google.script.run
        .withSuccessHandler(function (res) {
          btn.disabled = false;
          window.ejjResetNoticeForm();
          var sentCount = (res && res.push && typeof res.push.sent === 'number') ? res.push.sent : 0;
          var skipped = (res && res.push && res.push.skipped) ? (' • ' + res.push.skipped) : '';
          stEl.style.color = '#065f46';
          stEl.textContent = payload.sendPush ? ('Saved! Push sent to ' + sentCount + ' device(s).' + skipped) : 'Notice saved (no push sent).';
          window.ejjLoadAdminNotices();
        })
        .withFailureHandler(function (err) {
          btn.disabled = false;
          btn.textContent = payload.noticeId ? 'Update Notice' : 'Send Notice & Push Alert';
          stEl.style.color = '#b91c1c';
          stEl.textContent = 'Failed: ' + (err && err.message ? err.message : err);
        })
        .saveNotice(payload);
    }

    var file = fileEl && fileEl.files && fileEl.files[0];
    if (file) {
      var reader = new FileReader();
      reader.onload = function (ev) {
        payload.fileName = file.name;
        payload.fileMimeType = file.type || 'application/octet-stream';
        payload.fileBase64 = String(ev.target.result || '').split(',')[1] || '';
        sendNow();
      };
      reader.readAsDataURL(file);
    } else {
      sendNow();
    }
  };

  window.ejjDeleteAdminNotice = function (noticeId) {
    if (!noticeId || !confirm('Delete this notice?')) return;
    window.google.script.run
      .withSuccessHandler(function () { window.ejjLoadAdminNotices(); })
      .withFailureHandler(function (err) { alert('Delete failed: ' + (err && err.message ? err.message : err)); })
      .deleteNotice(noticeId);
  };

  // Safe event delegation for notice action buttons (zero quote-escaping risk)
  document.addEventListener('click', function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest('#ejj-notice-list button[data-act]') : null;
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    var id = btn.getAttribute('data-id') || '';
    if (act === 'push') window.ejjResendNoticePush(id);
    else if (act === 'copy') window.ejjCopyNoticeText(id);
    else if (act === 'edit') window.ejjEditAdminNotice(id);
    else if (act === 'delete') window.ejjDeleteAdminNotice(id);
  });

  // Auto-load notices when switching to Notices & Push tab
  if (typeof window.switchAdminTab === 'function' && !window.switchAdminTab._ejjNoticesWrapped) {
    var origSwitch = window.switchAdminTab;
    window.switchAdminTab = function (tabId) {
      var res = origSwitch.apply(this, arguments);
      if (tabId === 'notices') window.ejjLoadAdminNotices();
      return res;
    };
    window.switchAdminTab._ejjNoticesWrapped = true;
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-tab="notices"], [onclick*="notices"]') : null;
    if (t && t.id !== 'tab-notices') {
      setTimeout(function () { if (typeof window.ejjLoadAdminNotices === 'function') window.ejjLoadAdminNotices(); }, 80);
    }
  });
})();
</script>
<!-- EJJ_ADMIN_NOTICES_SCRIPT_END -->
`;

idxHtml = idxHtml.replace('</body>', proScriptHtml + '\n</body>');
fs.writeFileSync(idxPath, idxHtml, 'utf8');
console.log('PATCHED OK: Index.html (Notices & Push v2 — Send button fixed + Student/Class/All targeting)');

// =========================================================================
// 2. UPGRADE StudentPortal.html -> Filter by Student / Class / All + Personal Badge
// =========================================================================
let spHtml = fs.readFileSync(spPath, 'utf8');
spHtml = spHtml.replace(/\n*<!-- EJJ_SP_NOTICES_PRO_START -->[\s\S]*?<!-- EJJ_SP_NOTICES_PRO_END -->\n*/g, '\n');

const spNoticesBlock = String.raw`
<!-- EJJ_SP_NOTICES_PRO_START -->
<script id="ejj-sp-notices-pro-v2">
(function () {
  function escS(s) {
    if (typeof spEsc === 'function') return spEsc(s);
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function parseMeta(raw) {
    var s = String(raw || '');
    var meta = {
      category: 'General',
      priority: 'Normal',
      targetType: 'all',
      targetClass: 'All',
      targetAdmissionNo: '',
      targetStudentName: '',
      pinned: false,
      expiryDate: '',
      linkUrl: '',
      linkLabel: '',
      attachmentUrl: '',
      attachmentName: '',
      attachmentType: ''
    };
    var body = s;
    var m = s.match(/^<!--EJJ_META:([\s\S]*?)-->\n?([\s\S]*)$/);
    if (m) {
      try { meta = Object.assign(meta, JSON.parse(m[1])); } catch (e) {}
      body = m[2] || '';
    }
    if (!meta.targetType) {
      if (meta.targetAdmissionNo) meta.targetType = 'student';
      else if (meta.targetClass && String(meta.targetClass).toLowerCase() !== 'all' && String(meta.targetClass).toLowerCase() !== 'all classes') meta.targetType = 'class';
      else meta.targetType = 'all';
    }
    return { meta: meta, body: body };
  }

  function catStyle(cat) {
    if (cat === 'Urgent') return 'background:#fee2e2;color:#b91c1c;';
    if (cat === 'Exam') return 'background:#e0e7ff;color:#3730a3;';
    if (cat === 'Holiday') return 'background:#fef3c7;color:#92400e;';
    if (cat === 'Fee') return 'background:#dcfce7;color:#166534;';
    if (cat === 'Routine') return 'background:#e0f2fe;color:#075985;';
    if (cat === 'Event') return 'background:#fae8ff;color:#86198f;';
    return 'background:#f1f5f9;color:#334155;';
  }

  window.renderSpRoutineNotices = function () {
    var rtEl = document.getElementById('sp-routine-list');
    var ntEl = document.getElementById('sp-notices-list');
    var data = (typeof spData !== 'undefined' && spData) ? spData : {};
    var routine = data.routine || [];
    var rawNotices = data.notices || [];
    var prof = data.profile || data.student || {};
    var myClass = String(prof.className || prof.class || '').trim().toLowerCase();
    var myAdm = String(prof.admissionNo || prof.admission_no || '').trim().toLowerCase();
    var todayIso = new Date().toISOString().slice(0, 10);

    if (rtEl) {
      rtEl.innerHTML = routine.length
        ? routine.map(function (r) {
            return '<div class="p-3 rounded-xl bg-slate-50 border border-slate-100"><div class="font-bold text-slate-800">' + escS(r.dayTime) + '</div><div class="text-slate-600 mt-0.5">' + escS(r.subjects) + '</div></div>';
          }).join('')
        : '<div class="text-slate-400">No routine published yet.</div>';
    }

    if (!ntEl) return;
    var items = rawNotices.map(function (n) {
      return { n: n, p: parseMeta(n.message || n.body) };
    }).filter(function (it) {
      var m = it.p.meta;
      var notExpired = !m.expiryDate || m.expiryDate >= todayIso;
      if (!notExpired) return false;
      if (m.targetType === 'student' || m.targetAdmissionNo) {
        return Boolean(myAdm) && String(m.targetAdmissionNo || '').trim().toLowerCase() === myAdm;
      }
      var tc = String(m.targetClass || 'All').trim().toLowerCase();
      return tc === 'all' || tc === 'all classes' || !myClass || tc === myClass;
    }).sort(function (a, b) {
      if (a.p.meta.pinned && !b.p.meta.pinned) return -1;
      if (!a.p.meta.pinned && b.p.meta.pinned) return 1;
      return 0;
    });

    if (!items.length) {
      ntEl.innerHTML = '<div class="text-slate-400">No notices available.</div>';
      return;
    }

    ntEl.innerHTML = items.map(function (it) {
      var n = it.n, m = it.p.meta, body = it.p.body;
      var isPersonal = m.targetType === 'student' || Boolean(m.targetAdmissionNo);
      var borderStyle = m.priority === 'Urgent'
        ? 'border:1px solid #fecaca;border-left:4px solid #dc2626;background:#fef2f2;'
        : (m.priority === 'Important'
          ? 'border:1px solid #fde68a;border-left:4px solid #d97706;background:#fffbeb;'
          : (isPersonal
            ? 'border:1px solid #d8b4fe;border-left:4px solid #7e22ce;background:#faf5ff;'
            : 'border:1px solid #e2e8f0;background:#f8fafc;'));

      var attHtml = '';
      if (m.attachmentUrl) {
        if (m.attachmentType === 'image' || /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(m.attachmentUrl)) {
          attHtml = '<div style="margin-top:8px;"><a href="' + escS(m.attachmentUrl) + '" target="_blank" rel="noopener"><img src="' + escS(m.attachmentUrl) + '" alt="Notice Image" style="max-width:100%;max-height:260px;border-radius:10px;border:1px solid #cbd5e1;" /></a></div>';
        } else {
          attHtml = '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">' +
            '<a href="' + escS(m.attachmentUrl) + '" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:8px;background:#e0e7ff;color:#3730a3;font-size:11.5px;font-weight:700;text-decoration:none;">&#128196; ' + escS(m.attachmentName || 'View PDF') + '</a>' +
            '<a href="' + escS(m.attachmentUrl) + '" download target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:8px;background:#dcfce7;color:#166534;font-size:11.5px;font-weight:700;text-decoration:none;">Download</a>' +
          '</div>';
        }
      }
      var linkHtml = m.linkUrl
        ? '<div style="margin-top:8px;"><a href="' + escS(m.linkUrl) + '" target="_blank" rel="noopener" style="display:inline-block;padding:6px 12px;border-radius:8px;background:#065f46;color:#fff;font-size:11.5px;font-weight:700;text-decoration:none;">' + escS(m.linkLabel || 'Open Link') + ' &nearr;</a></div>'
        : '';

      return '<div style="padding:12px 14px;border-radius:12px;margin-bottom:8px;' + borderStyle + '">' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:5px;">' +
          (m.pinned ? '<span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;background:#312e81;color:#fff;">&#128204; Pinned</span>' : '') +
          (isPersonal ? '<span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;background:#7e22ce;color:#fff;">Personal</span>' : '') +
          '<span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;' + catStyle(m.category) + '">' + escS(m.category) + '</span>' +
          (m.priority === 'Urgent' ? '<span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;background:#dc2626;color:#fff;">URGENT</span>' : '') +
          '<span style="font-size:10.5px;color:#64748b;margin-left:auto;">' + escS(n.date || '') + '</span>' +
        '</div>' +
        '<div style="font-size:13.5px;font-weight:800;color:#0f172a;">' + escS(n.title || 'Notice') + '</div>' +
        (body ? '<div style="font-size:12px;color:#334155;margin-top:3px;white-space:pre-wrap;line-height:1.5;">' + escS(body) + '</div>' : '') +
        attHtml + linkHtml +
      '</div>';
    }).join('');
  };
})();
</script>
<!-- EJJ_SP_NOTICES_PRO_END -->
`;

spHtml = spHtml.trimEnd() + '\n' + spNoticesBlock;
fs.writeFileSync(spPath, spHtml, 'utf8');
console.log('PATCHED OK: StudentPortal.html (Notices v2 — Student/Class/All filtering + Personal badge)');