const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const idxPath = path.join(ERP_DIR, 'Index.html');
if (!fs.existsSync(idxPath)) throw new Error('Index.html not found: ' + idxPath);

let html = fs.readFileSync(idxPath, 'utf8');

// 1. Upgrade ejjLoadAdminNotices() to fallback to getStudentsInitData() if res.students is missing/empty
const oldLoadRe = /window\.ejjLoadAdminNotices\s*=\s*function\s*\(\)\s*\{[\s\S]*?\.getSettingsInitData\(\);\s*\};/;
if (!oldLoadRe.test(html)) {
  throw new Error('Could not find ejjLoadAdminNotices() in Index.html.');
}

const newLoadFn = String.raw`window.ejjLoadAdminNotices = function () {
    if (!window.google || !window.google.script || !window.google.script.run) {
      var l = document.getElementById('ejj-notice-list');
      if (l) l.innerHTML = '<div style="font-size:12px;color:#b91c1c;">Backend bridge not ready yet. Please refresh the page.</div>';
      return;
    }

    function applyStudentsList(rawList) {
      ejjStudentsCache = (rawList || [])
        .filter(function (s) { return String(s.status || 'Active').toLowerCase() !== 'inactive'; })
        .map(function (s) {
          return {
            admissionNo: String(s.admissionNo || s.admission_no || s.studentId || s.id || '').trim(),
            name: String(s.name || s.studentName || s.fullName || s.student_name || '').trim(),
            className: String(s.className || s.class || '').trim()
          };
        })
        .filter(function (s) { return Boolean(s.admissionNo); });
      window.ejjFilterStudentOptions();
    }

    window.google.script.run
      .withSuccessHandler(function (res) {
        ejjNoticesCache = (res && res.notices) || [];
        var clSel = document.getElementById('ejj-nt-class');
        if (clSel && res && Array.isArray(res.classes)) {
          var prevVal = clSel.value || '';
          clSel.innerHTML = '<option value="">-- Choose a Class --</option>' +
            res.classes.map(function (c) { return '<option value="' + ntEsc(c) + '">' + ntEsc(c) + '</option>'; }).join('');
          if (prevVal) clSel.value = prevVal;
        }
        if (res && Array.isArray(res.students) && res.students.length > 0) {
          applyStudentsList(res.students);
        } else {
          // Automatic fallback if deployed Edge Function is older than v8
          window.google.script.run
            .withSuccessHandler(function (stuRes) {
              var arr = (stuRes && Array.isArray(stuRes.students)) ? stuRes.students : [];
              applyStudentsList(arr);
              if (clSel && stuRes && Array.isArray(stuRes.classes) && clSel.options.length <= 1) {
                clSel.innerHTML = '<option value="">-- Choose a Class --</option>' +
                  stuRes.classes.map(function (c) { return '<option value="' + ntEsc(c) + '">' + ntEsc(c) + '</option>'; }).join('');
              }
            })
            .withFailureHandler(function () {
              ejjStudentsCache = [];
              window.ejjFilterStudentOptions();
            })
            .getStudentsInitData();
        }
        window.ejjRenderFilteredNotices();
      })
      .withFailureHandler(function (err) {
        var listEl = document.getElementById('ejj-notice-list');
        if (listEl) listEl.innerHTML = '<div style="font-size:12px;color:#b91c1c;">Failed to load notices: ' + ntEsc(err && err.message ? err.message : err) + '</div>';
      })
      .getSettingsInitData();
  };`;

html = html.replace(oldLoadRe, newLoadFn);

// 2. Replace silent alert() validations in ejjSaveAdminNotice() with visible red inline status
html = html.replace(
  /if \(!title\) return alert\('Please enter a Notice Title\.'\);/,
  "if (!title) { var se1 = document.getElementById('ejj-nt-status'); if (se1) { se1.style.color = '#b91c1c'; se1.textContent = 'Please enter a Notice Title.'; } if (titleEl) titleEl.focus(); return; }"
);
html = html.replace(
  /if \(!body && !\(fileEl && fileEl\.files && fileEl\.files\[0\]\)\) return alert\('Please enter a Notice Message or attach a file\.'\);/,
  "if (!body && !(fileEl && fileEl.files && fileEl.files[0])) { var se2 = document.getElementById('ejj-nt-status'); if (se2) { se2.style.color = '#b91c1c'; se2.textContent = 'Please enter a Notice Message or attach a file.'; } if (msgEl) msgEl.focus(); return; }"
);
html = html.replace(
  /if \(!targetClass\) return alert\('Please select a target Class\.'\);/,
  "if (!targetClass) { var se3 = document.getElementById('ejj-nt-status'); if (se3) { se3.style.color = '#b91c1c'; se3.textContent = 'Please select a target Class.'; } var ce3 = document.getElementById('ejj-nt-class'); if (ce3) ce3.focus(); return; }"
);
html = html.replace(
  /if \(!targetAdmissionNo\) return alert\('Please select a target Student\.'\);/,
  "if (!targetAdmissionNo) { var se4 = document.getElementById('ejj-nt-status'); if (se4) { se4.style.color = '#b91c1c'; se4.textContent = 'Please select a target Student first.'; } if (stSel) stSel.focus(); return; }"
);

fs.writeFileSync(idxPath, html, 'utf8');
console.log('FIXED OK: Index.html (Auto student-list fallback + inline red validation status)');