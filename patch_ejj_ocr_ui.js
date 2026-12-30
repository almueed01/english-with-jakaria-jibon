const fs = require('fs');
const path = require('path');

const TARGET = 'F:\\english-with-jakaria-jibon-app\\erp-source\\OnlineExams.html';
if (!fs.existsSync(TARGET)) {
  throw new Error('File not found: ' + TARGET);
}

const bakPath = TARGET.replace(/\.html$/i, '.bak-ocr-tables.html');
if (!fs.existsSync(bakPath)) {
  fs.copyFileSync(TARGET, bakPath);
  console.log('Backed up:', bakPath);
}

const src = fs.readFileSync(TARGET, 'utf8');

const startMarker = '  window.ejjOpenAdminQuestionPreview = function (kind, id) {';
const endMarker = '  document.addEventListener(\'DOMContentLoaded\', function () {';

const startIdx = src.indexOf(startMarker);
const endIdx = src.indexOf(endMarker, startIdx);
if (startIdx === -1 || endIdx === -1) {
  throw new Error('Could not find ejjOpenAdminQuestionPreview block in OnlineExams.html');
}

const replacement = `  function ejjSanitizeQuestionHtml(raw) {
    return String(raw || '')
      .replace(/<script[\\s\\S]*?<\\/script>/gi, '')
      .replace(/<style[\\s\\S]*?<\\/style>/gi, '')
      .replace(/<\\/?(?:iframe|object|embed|form|input|button)[^>]*>/gi, '')
      .replace(/\\son\\w+\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)/gi, '');
  }

  var EJJ_OCR_TABLE_CSS =
    '.ejj-ocr-q{margin-bottom:14px;font-size:13.5px;line-height:1.6;color:#0f172a;}' +
    '.ejj-ocr-q p{margin:0 0 6px 0;}' +
    '.ejj-ocr-q .ocr-header{background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;}' +
    '.ejj-ocr-q table{width:100%;border-collapse:collapse;margin:8px 0 10px 0;font-size:12.5px;table-layout:auto;}' +
    '.ejj-ocr-q th,.ejj-ocr-q td{border:1px solid #0f172a;padding:6px 8px;text-align:left;vertical-align:top;word-break:break-word;}' +
    '.ejj-ocr-q th{background:#f1f5f9;font-weight:700;}' +
    '.ejj-ocr-opts{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;margin-top:6px;padding-left:18px;font-size:12.5px;}';

  window.ejjOpenAdminQuestionPreview = function (kind, id) {
    var st = window.examCenterState || {};
    var list = kind === 'bank' ? (st.questionBank || []) : (st.exams || []);
    var item = list.find(function (x) { return String(x.id || x.exam_id || x.bank_id) === String(id); });
    if (!item) return alert('Question data not found. Click Refresh and try again.');

    var title = item.title || 'Question Paper';
    var cls = item.class || item.className || 'All Classes';
    var sub = item.subject || 'General';
    var dur = item.duration || item.duration_min || 30;
    var qs = Array.isArray(item.questions) ? item.questions : (Array.isArray(item.questions_json) ? item.questions_json : []);
    var marks = item.totalMarks || item.total_marks || qs.length || 0;
    var instr = item.instructions || '';
    var pdfUrl = item.pdfUrl || item.pdf_url || '';
    var isImgUrl = /\\.(png|jpe?g|webp|gif)(\\?.*)?$/i.test(pdfUrl);

    document.getElementById('ejjAvqTitle').textContent = title + ' — Question Preview';
    document.getElementById('ejjAvqMeta').textContent = cls + ' • ' + sub + ' • ' + dur + ' min • ' + qs.length + ' Question(s)';

    var html = '<style>' + EJJ_OCR_TABLE_CSS + '</style>' +
      '<div id="ejjAdminPaperPrintArea" style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:24px;font-family:\\'Times New Roman\\',Georgia,serif;color:#0f172a;">' +
      '<div style="text-align:center;border-bottom:2px double #0f172a;padding-bottom:12px;margin-bottom:16px;">' +
        '<div style="font-size:18px;font-weight:800;letter-spacing:.4px;">English with Jakaria Jibon</div>' +
        '<div style="font-size:14px;font-weight:700;margin-top:3px;">' + esc(title) + '</div>' +
        '<div style="font-size:12px;color:#334155;margin-top:6px;display:flex;justify-content:center;gap:16px;flex-wrap:wrap;">' +
          '<span>Class: ' + esc(cls) + '</span>' +
          '<span>Subject: ' + esc(sub) + '</span>' +
          '<span>Time: ' + esc(dur) + ' mins</span>' +
          (marks ? '<span>Full Marks: ' + esc(marks) + '</span>' : '') +
        '</div>' +
        (instr ? '<div style="margin-top:6px;font-size:11.5px;font-style:italic;color:#475569;">Instructions: ' + esc(instr) + '</div>' : '') +
      '</div>';

    if (qs.length > 0) {
      if (pdfUrl) {
        html += '<div class="ejj-no-print" style="text-align:right;margin-bottom:10px;font-family:sans-serif;">' +
          '<a href="' + esc(pdfUrl) + '" target="_blank" rel="noopener" style="font-size:11.5px;color:#4338ca;font-weight:700;text-decoration:underline;">Open Original File ↗</a></div>';
      }
      html += qs.map(function (q, i) {
        var qHtml = (q && typeof q === 'object' && q.html) ? ejjSanitizeQuestionHtml(q.html) : '';
        var qText = typeof q === 'string' ? q : (q.question || q.text || q.q || '');
        var plainCheck = (qHtml ? qHtml.replace(/<[^>]+>/g, ' ') : qText).trim();
        var hasNumPrefix = /^(?:Q[\\.\\s]*\\d+|\\d+[\\.\\)]|[০-৯]+[\\.\\)।]|প্রশ্ন\\s*[০-৯\\d]+)/i.test(plainCheck);
        var opts = (q && Array.isArray(q.options)) ? q.options : [];
        var optHtml = opts.length
          ? '<div class="ejj-ocr-opts">' +
              opts.map(function (o, oi) {
                var os = String(o || '').trim();
                var hasOptPrefix = /^(\\(?[A-Da-dক-ঘ]\\)?[\\.\\):])/.test(os);
                return '<div>' + (hasOptPrefix ? esc(os) : '(' + String.fromCharCode(65 + oi) + ') ' + esc(os)) + '</div>';
              }).join('') +
            '</div>'
          : '';
        if (qHtml) {
          return '<div class="ejj-ocr-q">' + (hasNumPrefix ? '' : '<strong>' + (i + 1) + '.</strong> ') + qHtml + optHtml + '</div>';
        }
        return '<div class="ejj-ocr-q">' + (hasNumPrefix ? '' : '<strong>' + (i + 1) + '.</strong> ') + esc(qText) + optHtml + '</div>';
      }).join('');
    } else if (pdfUrl) {
      if (isImgUrl) {
        html += '<div style="text-align:center;"><img src="' + esc(pdfUrl) + '" alt="Question Paper" style="max-width:100%;height:auto;border:1px solid #e2e8f0;border-radius:8px;" /></div>';
      } else {
        html += '<div style="text-align:center;"><iframe src="' + esc(pdfUrl) + '" style="width:100%;height:520px;border:1px solid #e2e8f0;border-radius:8px;"></iframe>' +
          '<div style="margin-top:8px;font-family:sans-serif;"><a href="' + esc(pdfUrl) + '" target="_blank" rel="noopener" style="font-size:12px;color:#4338ca;font-weight:700;text-decoration:underline;">Open PDF in New Tab ↗</a></div></div>';
      }
    } else {
      html += '<div style="text-align:center;color:#64748b;padding:30px;font-family:sans-serif;font-size:13px;">No digital questions or PDF attached to this exam yet.</div>';
    }
    html += '</div>';

    document.getElementById('ejjAvqBody').innerHTML = html;
    document.getElementById('ejjAdminViewQModal').classList.remove('hidden');
  };

  window.ejjPrintAdminQuestionPaper = function () {
    var area = document.getElementById('ejjAdminPaperPrintArea');
    if (!area) return;
    var w = window.open('', '_blank', 'width=850,height=950');
    if (!w) return alert('Popup blocked! Allow popups to print/save PDF.');
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Question Paper</title><style>@page{size:A4;margin:14mm;}body{margin:0;font-family:\\'Times New Roman\\',Georgia,serif;color:#0f172a;}.ejj-no-print{display:none !important;}' + EJJ_OCR_TABLE_CSS + '</style></head><body>' + area.outerHTML + '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 250);
  };

`;

const out = src.slice(0, startIdx) + replacement + src.slice(endIdx);
fs.writeFileSync(TARGET, out, 'utf8');
console.log('PATCHED OK: OnlineExams.html (OCR Table Preview & A4 Print)');