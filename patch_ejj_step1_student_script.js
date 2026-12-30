const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const spPath = path.join(ERP_DIR, 'StudentPortal.html');
if (!fs.existsSync(spPath)) throw new Error('StudentPortal.html not found: ' + spPath);

let html = fs.readFileSync(spPath, 'utf8');
html = html.replace(/\n*<!-- EJJ_SP_SCRIPT_REVIEW_START -->[\s\S]*?<!-- EJJ_SP_SCRIPT_REVIEW_END -->\n*/g, '\n');

const scriptBlock = String.raw`
<!-- EJJ_SP_SCRIPT_REVIEW_START -->
<script id="ejj-sp-script-review-v1">
(function () {
  function escH(s) {
    if (typeof spEsc === 'function') return spEsc(s);
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function ensureModal() {
    var old = document.getElementById('ejj-sp-script-modal');
    if (old) return old;
    var wrap = document.createElement('div');
    wrap.id = 'ejj-sp-script-modal';
    wrap.style.cssText = 'display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.62);backdrop-filter:blur(2px);align-items:center;justify-content:center;padding:14px;';
    wrap.innerHTML =
      '<div style="background:#fff;border-radius:16px;width:100%;max-width:860px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(15,23,42,.35);font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;">' +
        '<div style="background:#065f46;color:#fff;padding:13px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
          '<div>' +
            '<div id="ejj-ssm-title" style="font-size:15px;font-weight:800;">Question &amp; Answer Script</div>' +
            '<div id="ejj-ssm-sub" style="font-size:11.5px;opacity:.9;"></div>' +
          '</div>' +
          '<button type="button" id="ejj-ssm-close" style="border:none;background:rgba(255,255,255,.18);color:#fff;width:32px;height:32px;border-radius:9px;font-size:18px;font-weight:700;cursor:pointer;">&times;</button>' +
        '</div>' +
        '<div id="ejj-ssm-body" style="padding:16px 18px;overflow-y:auto;flex:1;background:#f8fafc;"></div>' +
        '<div style="padding:11px 18px;background:#fff;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
          '<div id="ejj-ssm-footer-left" style="display:flex;gap:8px;flex-wrap:wrap;"></div>' +
          '<button type="button" id="ejj-ssm-close2" style="padding:7px 16px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer;">Close</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);
    function closeM() { wrap.style.display = 'none'; }
    document.getElementById('ejj-ssm-close').onclick = closeM;
    document.getElementById('ejj-ssm-close2').onclick = closeM;
    wrap.addEventListener('click', function (ev) { if (ev.target === wrap) closeM(); });
    return wrap;
  }

  function findAnswerForQuestion(submittedAnswers, qObj, idx) {
    if (!Array.isArray(submittedAnswers) || !submittedAnswers.length) return '';
    // Direct object match by question index / label / number
    var qNo = String((qObj && (qObj.number || qObj.qNo || qObj.id)) || (idx + 1));
    for (var i = 0; i < submittedAnswers.length; i++) {
      var a = submittedAnswers[i];
      if (a && typeof a === 'object') {
        var aNo = String(a.questionNo || a.qNo || a.number || a.index || a.id || '');
        if (aNo && (aNo === qNo || aNo === String(idx + 1))) {
          return String(a.answer != null ? a.answer : (a.studentAnswer != null ? a.studentAnswer : (a.text != null ? a.text : '')));
        }
      }
    }
    var byIdx = submittedAnswers[idx];
    if (byIdx != null) {
      if (typeof byIdx === 'object') {
        return String(byIdx.answer != null ? byIdx.answer : (byIdx.studentAnswer != null ? byIdx.studentAnswer : (byIdx.text != null ? byIdx.text : '')));
      }
      return String(byIdx);
    }
    return '';
  }

  function findGradeForQuestion(breakdown, idx, qObj) {
    if (!Array.isArray(breakdown) || !breakdown.length) return null;
    var qNo = String((qObj && (qObj.number || qObj.qNo || qObj.id)) || (idx + 1));
    for (var i = 0; i < breakdown.length; i++) {
      var g = breakdown[i];
      if (g && String(g.qNo || g.questionNo || g.number || (i + 1)) === qNo) return g;
    }
    return breakdown[idx] || null;
  }

  function renderRichQuestionText(q) {
    if (typeof q === 'string') return '<div style="font-size:13px;color:#0f172a;white-space:pre-wrap;line-height:1.55;">' + escH(q) + '</div>';
    var html = '';
    if (q.html) {
      html += '<div style="font-size:13px;color:#0f172a;line-height:1.55;" class="ejj-ocr-view">' + q.html + '</div>';
    } else {
      var txt = q.question || q.text || q.prompt || q.title || '';
      if (txt) html += '<div style="font-size:13px;color:#0f172a;white-space:pre-wrap;line-height:1.55;">' + escH(txt) + '</div>';
    }
    if (Array.isArray(q.options) && q.options.length) {
      html += '<ul style="margin:6px 0 0 18px;padding:0;font-size:12.5px;color:#334155;">' +
        q.options.map(function (op) { return '<li style="margin:2px 0;">' + escH(op) + '</li>'; }).join('') + '</ul>';
    }
    return html;
  }

  // Save original handler if present
  var origViewQ = typeof window.viewSpExamQuestions === 'function' ? window.viewSpExamQuestions : null;

  window.viewSpExamQuestions = function (idx) {
    var data = (typeof spData !== 'undefined' && spData) ? spData : {};
    var exams = data.exams || [];
    var ex = exams[idx];
    if (!ex) return origViewQ ? origViewQ(idx) : undefined;

    var isSubmitted = String(ex.sessionStatus || '').toLowerCase() === 'submitted';
    var subAns = Array.isArray(ex.submittedAnswers) ? ex.submittedAnswers : [];
    var gradeArr = Array.isArray(ex.autoGradeBreakdown) ? ex.autoGradeBreakdown : [];
    var hasPdf = Boolean(ex.pdfUrl || ex.pdfPreviewUrl);
    var questions = Array.isArray(ex.questions) ? ex.questions : [];

    // Fallback to original read-only view if NOT submitted
    if (!isSubmitted && subAns.length === 0 && origViewQ) {
      return origViewQ(idx);
    }

    var modal = ensureModal();
    document.getElementById('ejj-ssm-title').textContent = (ex.title || 'Exam') + ' — My Answer Script';
    document.getElementById('ejj-ssm-sub').textContent =
      (ex.subject || '') + (ex.durationMin ? ' • ' + ex.durationMin + ' mins' : '') + ' • Submitted';

    var bodyHtml = '';

    // Summary score banner
    var marksVal = (ex.marksObtained !== undefined && ex.marksObtained !== null) ? ex.marksObtained : null;
    var totalM = Number(ex.totalMarks || 0);
    if (marksVal !== null && (marksVal > 0 || gradeArr.length > 0)) {
      bodyHtml +=
        '<div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">' +
          '<div style="font-size:13px;font-weight:800;color:#065f46;">Submitted Answer Script (Questions + Your Answers)</div>' +
          '<span style="background:#065f46;color:#fff;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:800;">Marks: ' + escH(marksVal) + (totalM > 0 ? ' / ' + escH(totalM) : '') + '</span>' +
        '</div>';
    } else {
      bodyHtml +=
        '<div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:12px;padding:10px 14px;margin-bottom:14px;font-size:12.5px;font-weight:700;color:#3730a3;">' +
          'Submitted Answer Script — Below are the questions along with your submitted answers.' +
        '</div>';
    }

    // PDF Exam: show Question PDF + student's submitted text & uploaded file right below
    if (hasPdf && questions.length === 0) {
      var pUrl = ex.pdfUrl || ex.pdfPreviewUrl;
      bodyHtml +=
        '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:12px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:6px;">' +
            '<div style="font-size:12.5px;font-weight:800;color:#1e293b;">Question Paper (PDF)</div>' +
            '<a href="' + escH(pUrl) + '" target="_blank" rel="noopener" style="font-size:11.5px;font-weight:700;color:#4338ca;text-decoration:underline;">Open PDF in New Tab &nearr;</a>' +
          '</div>' +
          '<iframe src="' + escH(pUrl) + '" style="width:100%;height:340px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;"></iframe>' +
        '</div>';

      // Show student's typed answer(s)
      var typedAll = subAns.map(function (a) {
        if (typeof a === 'object' && a !== null) return String(a.answer != null ? a.answer : (a.text || ''));
        return String(a || '');
      }).filter(Boolean).join('\n\n');

      bodyHtml +=
        '<div style="background:#ecfdf5;border:1px solid #6ee7b7;border-left:4px solid #059669;border-radius:12px;padding:13px 15px;">' +
          '<div style="font-size:11.5px;font-weight:800;text-transform:uppercase;color:#065f46;margin-bottom:6px;">Your Submitted Answer</div>' +
          (typedAll
            ? '<div style="font-size:13px;color:#0f172a;white-space:pre-wrap;line-height:1.6;">' + escH(typedAll) + '</div>'
            : '<div style="font-size:12.5px;color:#64748b;">No typed answer submitted.</div>') +
          (ex.answerPdfUrl
            ? '<div style="margin-top:10px;"><a href="' + escH(ex.answerPdfUrl) + '" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:9px;background:#065f46;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">&#128196; Open Uploaded Answer File &nearr;</a></div>'
            : '') +
        '</div>';
    } else {
      // Digital Exam: Question + inline student's answer + per-question mark badge
      if (!questions.length) {
        bodyHtml += '<div style="font-size:13px;color:#64748b;">No question items found for this exam.</div>';
      } else {
        bodyHtml += questions.map(function (q, qIdx) {
          var myAns = findAnswerForQuestion(subAns, q, qIdx).trim();
          var g = findGradeForQuestion(gradeArr, qIdx, q);
          var markChip = '';
          if (g) {
            var got = g.awarded != null ? g.awarded : (g.marks != null ? g.marks : (g.correct ? 1 : 0));
            var outOf = g.maxMarks != null ? g.maxMarks : (g.total != null ? g.total : '');
            var ok = g.correct === true || (Number(got) > 0 && (outOf === '' || Number(got) >= Number(outOf)));
            markChip = '<span style="padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:800;background:' + (ok ? '#dcfce7' : '#fef3c7') + ';color:' + (ok ? '#166534' : '#92400e') + ';">' +
              (ok ? '&#10003; ' : '') + 'Marks: ' + escH(got) + (outOf !== '' ? ' / ' + escH(outOf) : '') + '</span>';
          }
          var qLabel = (q && q.label) ? q.label : ('QUESTION ' + (qIdx + 1));
          return '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:13px 15px;margin-bottom:10px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap;">' +
              '<span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.3px;color:#065f46;">' + escH(qLabel) + '</span>' +
              markChip +
            '</div>' +
            renderRichQuestionText(q) +
            '<div style="margin-top:9px;padding:9px 12px;border-radius:9px;background:' + (myAns ? '#ecfdf5' : '#f1f5f9') + ';border:1px solid ' + (myAns ? '#a7f3d0' : '#cbd5e1') + ';">' +
              '<div style="font-size:10.5px;font-weight:800;text-transform:uppercase;color:' + (myAns ? '#065f46' : '#64748b') + ';margin-bottom:2px;">Your Answer</div>' +
              '<div style="font-size:13px;color:#0f172a;white-space:pre-wrap;line-height:1.5;">' + (myAns ? escH(myAns) : '<span style="color:#94a3b8;font-style:italic;">Not answered</span>') + '</div>' +
            '</div>' +
          '</div>';
        }).join('');
      }
    }

    document.getElementById('ejj-ssm-body').innerHTML = bodyHtml;

    var leftFoot = document.getElementById('ejj-ssm-footer-left');
    leftFoot.innerHTML = ex.answerPdfUrl
      ? '<a href="' + escH(ex.answerPdfUrl) + '" target="_blank" rel="noopener" style="padding:7px 14px;border-radius:9px;background:#065f46;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">Open Full Answer Sheet &nearr;</a>'
      : '';

    modal.style.display = 'flex';
  };
})();
</script>
<!-- EJJ_SP_SCRIPT_REVIEW_END -->
`;

html = html.trimEnd() + '\n' + scriptBlock;
fs.writeFileSync(spPath, html, 'utf8');
console.log('PATCHED OK: StudentPortal.html (Submitted Question + Student Answer Script Modal)');