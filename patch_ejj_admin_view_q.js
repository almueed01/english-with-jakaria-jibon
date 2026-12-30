const fs = require('fs');
const path = require('path');

const TARGET = 'F:\\english-with-jakaria-jibon-app\\erp-source\\OnlineExams.html';
if (!fs.existsSync(TARGET)) {
  throw new Error('File not found: ' + TARGET);
}

const bakPath = TARGET.replace(/\.html$/i, '.bak-viewq-v7.html');
if (!fs.existsSync(bakPath)) {
  fs.copyFileSync(TARGET, bakPath);
  console.log('Backup created:', bakPath);
}

let src = fs.readFileSync(TARGET, 'utf8');

const startMarker = src.includes('  function ejjSanitizeQuestionHtml(raw) {')
  ? '  function ejjSanitizeQuestionHtml(raw) {'
  : '  window.ejjOpenAdminQuestionPreview = function (kind, id) {';
const endMarker = "  document.addEventListener('DOMContentLoaded', function () {";

const sIdx = src.indexOf(startMarker);
const eIdx = src.indexOf(endMarker, sIdx);
if (sIdx === -1 || eIdx === -1) {
  throw new Error('Could not locate ejjOpenAdminQuestionPreview block in OnlineExams.html');
}

const replacement = `  function ejjSanitizeQuestionHtml(raw) {
    return String(raw || '')
      .replace(/<div\\s+class=["']ocr-header["'][\\s\\S]*?<\\/div>/gi, '')
      .replace(/<script[\\s\\S]*?<\\/script>/gi, '')
      .replace(/<style[\\s\\S]*?<\\/style>/gi, '')
      .replace(/<\\/?(?:iframe|object|embed|form|input|textarea|button)[^>]*>/gi, '')
      .replace(/\\son\\w+\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)/gi, '');
  }

  var EJJ_OCR_TABLE_CSS =
    '.ejj-paper-sheet{background:#ffffff;border:2px solid #1e1b4b;border-radius:12px;padding:24px 26px;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;color:#0f172a;}' +
    '.ejj-paper-head{text-align:center;}' +
    '.ejj-paper-school{font-size:21px;font-weight:800;color:#1e1b4b;letter-spacing:.2px;line-height:1.25;}' +
    '.ejj-paper-addr{font-size:11.5px;color:#64748b;margin-top:4px;}' +
    '.ejj-paper-pill{display:inline-block;margin:12px auto 14px;background:#1e1b4b;color:#ffffff;font-size:14px;font-weight:800;padding:6px 24px;border-radius:999px;letter-spacing:.2px;}' +
    '.ejj-paper-meta{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px 18px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:9px 16px;font-size:12.5px;font-weight:700;color:#0f172a;text-align:left;}' +
    '.ejj-paper-print-row{margin-top:14px;text-align:center;}' +
    '.ejj-paper-print-btn{display:inline-block;background:#f59e0b;color:#0f172a;border:none;border-radius:8px;padding:8px 18px;font-size:12.5px;font-weight:800;cursor:pointer;box-shadow:0 1px 3px rgba(15,23,42,.12);}' +
    '.ejj-paper-print-btn:hover{background:#d97706;color:#ffffff;}' +
    '.ejj-paper-divider{border:none;border-top:2px solid #1e1b4b;margin:16px 0 20px 0;}' +
    '.ejj-paper-instr{margin-bottom:14px;padding:8px 12px;background:#f8fafc;border-left:3px solid #1e1b4b;border-radius:4px;font-size:12px;color:#334155;font-style:italic;}' +
    '.ejj-q-item{padding:0 0 16px 0;margin-bottom:16px;border-bottom:1px dashed #cbd5e1;page-break-inside:avoid;}' +
    '.ejj-q-item:last-child{border-bottom:none;margin-bottom:0;padding-bottom:0;}' +
    '.ejj-q-row{display:flex;align-items:flex-start;gap:10px;}' +
    '.ejj-q-num{font-size:14px;font-weight:800;color:#312e81;min-width:22px;padding-top:1px;flex-shrink:0;}' +
    '.ejj-ocr-q{flex:1;min-width:0;font-size:13.5px;line-height:1.68;color:#0f172a;font-weight:500;}' +
    '.ejj-ocr-q p{margin:0 0 8px 0;}' +
    '.ejj-ocr-q p:last-child{margin-bottom:0;}' +
    '.ejj-ocr-q .ocr-table-wrap{width:100%;overflow-x:auto;margin:10px 0;}' +
    '.ejj-ocr-q table{width:100%;border-collapse:collapse;margin:8px 0 10px 0;font-size:12.5px;background:#ffffff;}' +
    '.ejj-ocr-q th,.ejj-ocr-q td{border:1px solid #94a3b8;padding:7px 10px;text-align:left;vertical-align:top;word-break:break-word;color:#0f172a;}' +
    '.ejj-ocr-q th{background:#f8fafc;font-weight:700;text-align:center;}' +
    '.ejj-ocr-q table tr:only-child td{text-align:center;font-weight:700;background:#f8fafc;}' +
    '.ejj-ocr-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:10px;}' +
    '.ejj-ocr-opt{background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 10px;font-size:12.5px;font-weight:600;color:#1e293b;}';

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

    var titleEl = document.getElementById('ejjAvqTitle');
    var metaEl = document.getElementById('ejjAvqMeta');
    if (titleEl) titleEl.textContent = title + ' — Question Paper Preview';
    if (metaEl) metaEl.textContent = cls + ' • ' + sub + ' • ' + dur + ' min • ' + qs.length + ' Question(s)';

    var html = '<style>' + EJJ_OCR_TABLE_CSS + '</style>' +
      '<div id="ejjAdminPaperPrintArea" class="ejj-paper-sheet">' +
        '<div class="ejj-paper-head">' +
          '<div class="ejj-paper-school">English with Jakaria Jibon</div>' +
          '<div class="ejj-paper-addr">2nd Floor, Children Foundation School, Tajmahal Road, Mohammadpur, Dhaka</div>' +
          '<div class="ejj-paper-pill">' + esc(title) + '</div>' +
          '<div class="ejj-paper-meta">' +
            '<span>Class: ' + esc(cls) + '</span>' +
            '<span>Subject: ' + esc(sub) + '</span>' +
            '<span>Time: ' + esc(dur) + ' min</span>' +
            '<span>Full Marks: ' + esc(marks) + '</span>' +
          '</div>' +
          '<div class="ejj-paper-print-row ejj-no-print">' +
            '<button type="button" onclick="ejjPrintAdminQuestionPaper()" class="ejj-paper-print-btn">Download / Print Question PDF</button>' +
          '</div>' +
        '</div>' +
        '<hr class="ejj-paper-divider" />' +
        (instr ? '<div class="ejj-paper-instr">Instructions: ' + esc(instr) + '</div>' : '');

    if (qs.length > 0) {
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
                return '<div class="ejj-ocr-opt">' + (hasOptPrefix ? esc(os) : '(' + String.fromCharCode(65 + oi) + ') ' + esc(os)) + '</div>';
              }).join('') +
            '</div>'
          : '';
        return '<div class="ejj-q-item">' +
          '<div class="ejj-q-row">' +
            (hasNumPrefix ? '' : '<div class="ejj-q-num">' + (i + 1) + '.</div>') +
            '<div class="ejj-ocr-q">' + (qHtml || esc(qText)) + optHtml + '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    } else if (pdfUrl) {
      if (isImgUrl) {
        html += '<div style="text-align:center;"><img src="' + esc(pdfUrl) + '" alt="Question Paper" style="max-width:100%;height:auto;border:1px solid #cbd5e1;border-radius:8px;" /></div>';
      } else {
        html += '<div style="text-align:center;"><iframe src="' + esc(pdfUrl) + '" style="width:100%;height:520px;border:1px solid #cbd5e1;border-radius:8px;"></iframe>' +
          '<div class="ejj-no-print" style="margin-top:8px;"><a href="' + esc(pdfUrl) + '" target="_blank" rel="noopener" style="font-size:12px;color:#312e81;font-weight:700;text-decoration:underline;">Open PDF in New Tab ↗</a></div></div>';
      }
    } else {
      html += '<div style="text-align:center;color:#64748b;padding:30px;font-size:13px;">No digital questions or PDF attached to this exam yet.</div>';
    }
    html += '</div>';

    document.getElementById('ejjAvqBody').innerHTML = html;
    document.getElementById('ejjAdminViewQModal').classList.remove('hidden');
  };

  window.ejjPrintAdminQuestionPaper = function () {
    var area = document.getElementById('ejjAdminPaperPrintArea');
    if (!area) return;
    var w = window.open('', '_blank', 'width=900,height=950');
    if (!w) return alert('Popup blocked! Allow popups to print/save PDF.');
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Question Paper</title><style>@page{size:A4;margin:12mm;}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.ejj-no-print{display:none !important;}.ejj-paper-sheet{border:2px solid #1e1b4b;border-radius:10px;padding:18px 20px;}' + EJJ_OCR_TABLE_CSS + '</style></head><body>' + area.outerHTML + '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 250);
  };

`;

src = src.slice(0, sIdx) + replacement + src.slice(eIdx);
fs.writeFileSync(TARGET, src, 'utf8');
console.log('PATCHED OK: OnlineExams.html (Student-Portal-Style Read-Only View Question Preview)');