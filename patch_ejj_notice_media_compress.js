const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const idxPath = path.join(ERP_DIR, 'Index.html');
if (!fs.existsSync(idxPath)) throw new Error('Index.html not found: ' + idxPath);

let html = fs.readFileSync(idxPath, 'utf8');

const oldMarker = '<!-- EJJ_NOTICE_MEDIA_COMPRESS_START -->';
if (html.includes(oldMarker)) {
  html = html.replace(/\n*<!-- EJJ_NOTICE_MEDIA_COMPRESS_START -->[\s\S]*?<!-- EJJ_NOTICE_MEDIA_COMPRESS_END -->\n*/g, '\n');
}

// Verify Notices script exists
if (!html.includes('ejjSaveAdminNotice') || !html.includes('ejjPreviewNoticeFile')) {
  throw new Error('Notices & Push v2 not found in Index.html. Run patch_ejj_notices_v2_student_target.js first.');
}

// Update the helper tip text inside the file upload box
html = html.replace(
  /Tip: Keep PDFs under 1–2 MB and images compressed to save free storage\./,
  'Auto-rules: Images are automatically compressed to <= 100 KB (JPEG). PDFs are strictly limited to 2 MB max.'
);

const compressScript = String.raw`
<!-- EJJ_NOTICE_MEDIA_COMPRESS_START -->
<script id="ejj-notice-media-compress-v1">
(function () {
  var MAX_IMG_BYTES = 100 * 1024;      // 100 KB target for images
  var HARD_IMG_BYTES = 150 * 1024;     // 150 KB absolute ceiling after compression
  var MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB hard limit for PDFs

  window._ejjPreparedNoticeFile = null;

  function fmtSize(bytes) {
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function compressImageToTarget(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read image file.')); };
      reader.onload = function (ev) {
        var img = new Image();
        img.onerror = function () { reject(new Error('Invalid or corrupted image file.')); };
        img.onload = function () {
          var maxWidths = [1280, 1024, 860, 720, 600];
          var qualities = [0.80, 0.70, 0.60, 0.50, 0.42, 0.34, 0.26];
          var bestDataUrl = '';
          var bestBytes = Infinity;

          for (var wIdx = 0; wIdx < maxWidths.length; wIdx++) {
            var maxW = maxWidths[wIdx];
            var scale = img.width > maxW ? (maxW / img.width) : 1;
            var cw = Math.max(1, Math.round(img.width * scale));
            var ch = Math.max(1, Math.round(img.height * scale));
            var canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);

            for (var qIdx = 0; qIdx < qualities.length; qIdx++) {
              var dataUrl = canvas.toDataURL('image/jpeg', qualities[qIdx]);
              var b64 = dataUrl.split(',')[1] || '';
              var estBytes = Math.round((b64.length * 3) / 4);
              if (estBytes < bestBytes) {
                bestBytes = estBytes;
                bestDataUrl = dataUrl;
              }
              if (estBytes <= MAX_IMG_BYTES) {
                var cleanName = String(file.name || 'notice.jpg').replace(/\.[^.]+$/, '') + '.jpg';
                return resolve({
                  fileName: cleanName,
                  fileMimeType: 'image/jpeg',
                  fileBase64: b64,
                  dataUrl: dataUrl,
                  originalBytes: file.size,
                  finalBytes: estBytes
                });
              }
            }
          }

          if (bestDataUrl && bestBytes <= HARD_IMG_BYTES) {
            var cleanName2 = String(file.name || 'notice.jpg').replace(/\.[^.]+$/, '') + '.jpg';
            return resolve({
              fileName: cleanName2,
              fileMimeType: 'image/jpeg',
              fileBase64: bestDataUrl.split(',')[1] || '',
              dataUrl: bestDataUrl,
              originalBytes: file.size,
              finalBytes: bestBytes
            });
          }
          reject(new Error('Image could not be compressed under 150 KB. Please choose a simpler or smaller image.'));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function showStatus(msg, color) {
    var stEl = document.getElementById('ejj-nt-status');
    if (stEl) { stEl.style.color = color; stEl.textContent = msg; }
  }

  // Override preview handler with mandatory image compression + PDF 2 MB hard limit
  window.ejjPreviewNoticeFile = function () {
    var inp = document.getElementById('ejj-nt-file');
    var prev = document.getElementById('ejj-nt-file-preview');
    window._ejjPreparedNoticeFile = null;
    if (!prev) return;
    var f = inp && inp.files && inp.files[0];
    if (!f) { prev.innerHTML = ''; return; }

    var isImg = (f.type && f.type.indexOf('image/') === 0) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || '');
    var isPdf = (f.type === 'application/pdf') || /\.pdf$/i.test(f.name || '');

    if (isPdf) {
      if (f.size > MAX_PDF_BYTES) {
        inp.value = '';
        prev.innerHTML = '<div style="color:#b91c1c;font-weight:700;">&#9888; PDF too large (' + fmtSize(f.size) + '). Maximum allowed is 2.00 MB. Please compress it first (e.g. iLovePDF / Smallpdf) and retry.</div>';
        showStatus('PDF exceeds 2 MB limit.', '#b91c1c');
        return;
      }
      prev.innerHTML = '<div style="color:#065f46;font-weight:700;">&#128196; ' + (f.name || 'document.pdf').replace(/</g, '&lt;') + ' (' + fmtSize(f.size) + ') — Within 2 MB limit &#10003;</div>';
      showStatus('', '#065f46');
      return;
    }

    if (isImg) {
      prev.innerHTML = '<div style="color:#4338ca;font-weight:700;">Compressing image to <= 100 KB...</div>';
      compressImageToTarget(f)
        .then(function (res) {
          window._ejjPreparedNoticeFile = res;
          prev.innerHTML =
            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
              '<img src="' + res.dataUrl + '" style="height:56px;width:auto;border-radius:8px;border:1px solid #cbd5e1;" />' +
              '<div>' +
                '<div style="font-weight:700;color:#0f172a;">' + res.fileName.replace(/</g, '&lt;') + '</div>' +
                '<div style="font-size:11.5px;color:#065f46;font-weight:700;">' + fmtSize(res.originalBytes) + ' &rarr; ' + fmtSize(res.finalBytes) + ' &#10003; (Ready)</div>' +
              '</div>' +
            '</div>';
          showStatus('', '#065f46');
        })
        .catch(function (err) {
          inp.value = '';
          window._ejjPreparedNoticeFile = null;
          prev.innerHTML = '<div style="color:#b91c1c;font-weight:700;">&#9888; ' + String(err.message || err).replace(/</g, '&lt;') + '</div>';
          showStatus(String(err.message || err), '#b91c1c');
        });
      return;
    }

    inp.value = '';
    prev.innerHTML = '<div style="color:#b91c1c;font-weight:700;">&#9888; Only PDF or Image files are allowed.</div>';
    showStatus('Unsupported file type.', '#b91c1c');
  };

  // Clear cached compressed image when resetting form
  if (typeof window.ejjResetNoticeForm === 'function' && !window.ejjResetNoticeForm._ejjCompWrapped) {
    var origReset = window.ejjResetNoticeForm;
    window.ejjResetNoticeForm = function () {
      window._ejjPreparedNoticeFile = null;
      return origReset.apply(this, arguments);
    };
    window.ejjResetNoticeForm._ejjCompWrapped = true;
  }

  // Override save handler so compressed image / checked PDF is strictly enforced
  if (typeof window.ejjSaveAdminNotice === 'function' && !window.ejjSaveAdminNotice._ejjCompWrapped) {
    var origSave = window.ejjSaveAdminNotice;
    window.ejjSaveAdminNotice = function () {
      var fileEl = document.getElementById('ejj-nt-file');
      var f = fileEl && fileEl.files && fileEl.files[0];
      if (!f) return origSave.apply(this, arguments);

      var isPdf = (f.type === 'application/pdf') || /\.pdf$/i.test(f.name || '');
      if (isPdf && f.size > MAX_PDF_BYTES) {
        showStatus('PDF exceeds 2 MB hard limit (' + fmtSize(f.size) + ').', '#b91c1c');
        return;
      }

      var isImg = (f.type && f.type.indexOf('image/') === 0) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || '');
      if (isImg) {
        var btn = document.getElementById('ejj-nt-send-btn');
        var proceedWith = function (prep) {
          var titleEl = document.getElementById('ejj-nt-title');
          var msgEl = document.getElementById('ejj-nt-message');
          var title = (titleEl && titleEl.value || '').trim();
          var body = (msgEl && msgEl.value || '').trim();
          if (!title) { showStatus('Please enter a Notice Title.', '#b91c1c'); if (titleEl) titleEl.focus(); return; }

          var targetType = (document.getElementById('ejj-nt-target-type') && document.getElementById('ejj-nt-target-type').value) || 'all';
          var targetClass = 'All', targetAdmissionNo = '', targetStudentName = '';
          if (targetType === 'class') {
            targetClass = (document.getElementById('ejj-nt-class') && document.getElementById('ejj-nt-class').value || '').trim();
            if (!targetClass) { showStatus('Please select a target Class.', '#b91c1c'); return; }
          } else if (targetType === 'student') {
            var stSel = document.getElementById('ejj-nt-student');
            targetAdmissionNo = (stSel && stSel.value || '').trim();
            if (!targetAdmissionNo) { showStatus('Please select a target Student first.', '#b91c1c'); return; }
            var opt = stSel.options[stSel.selectedIndex];
            targetStudentName = (opt && opt.getAttribute('data-name')) || '';
          }

          if (btn) { btn.disabled = true; btn.textContent = 'Uploading & Sending...'; }
          showStatus('Uploading compressed image (' + fmtSize(prep.finalBytes) + ')...', '#475569');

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
            attachmentType: document.getElementById('ejj-nt-existing-att-type').value || '',
            fileName: prep.fileName,
            fileMimeType: prep.fileMimeType,
            fileBase64: prep.fileBase64
          };

          window.google.script.run
            .withSuccessHandler(function (res) {
              if (btn) btn.disabled = false;
              window._ejjPreparedNoticeFile = null;
              window.ejjResetNoticeForm();
              var sentCount = (res && res.push && typeof res.push.sent === 'number') ? res.push.sent : 0;
              var skipped = (res && res.push && res.push.skipped) ? (' • ' + res.push.skipped) : '';
              showStatus(payload.sendPush ? ('Saved! (' + fmtSize(prep.finalBytes) + ') Push sent to ' + sentCount + ' device(s).' + skipped) : ('Notice saved (' + fmtSize(prep.finalBytes) + ').'), '#065f46');
              window.ejjLoadAdminNotices();
            })
            .withFailureHandler(function (err) {
              if (btn) { btn.disabled = false; btn.textContent = payload.noticeId ? 'Update Notice' : 'Send Notice & Push Alert'; }
              showStatus('Failed: ' + (err && err.message ? err.message : err), '#b91c1c');
            })
            .saveNotice(payload);
        };

        if (window._ejjPreparedNoticeFile) {
          return proceedWith(window._ejjPreparedNoticeFile);
        }
        showStatus('Compressing image before upload...', '#4338ca');
        compressImageToTarget(f).then(proceedWith).catch(function (err) {
          showStatus(String(err.message || err), '#b91c1c');
        });
        return;
      }

      return origSave.apply(this, arguments);
    };
    window.ejjSaveAdminNotice._ejjCompWrapped = true;
  }
})();
</script>
<!-- EJJ_NOTICE_MEDIA_COMPRESS_END -->
`;

html = html.replace('</body>', compressScript + '\n</body>');
fs.writeFileSync(idxPath, html, 'utf8');
console.log('PATCHED OK: Index.html (Mandatory <=100KB Image Auto-Compress + 2MB PDF Hard Limit)');