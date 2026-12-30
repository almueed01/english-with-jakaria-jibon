const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';

// =========================================================================
// 1. PATCH OnlineExams.html:
//    - Colorful Orchid-style Exam Header Card
//    - Strip duplicate .ocr-header gray box
//    - Clean Question Cards + Bordered Tables + Answer Box Preview
//    - Crisp A4 Print / PDF
// =========================================================================
const exPath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(exPath)) throw new Error('File not found: ' + exPath);

const exBak = exPath.replace(/\.html$/i, '.bak-v6-ui.html');
if (!fs.existsSync(exBak)) fs.copyFileSync(exPath, exBak);

let exSrc = fs.readFileSync(exPath, 'utf8');
const startMarker = exSrc.includes('  function ejjSanitizeQuestionHtml(raw) {')
  ? '  function ejjSanitizeQuestionHtml(raw) {'
  : '  window.ejjOpenAdminQuestionPreview = function (kind, id) {';
const endMarker = "  document.addEventListener('DOMContentLoaded', function () {";

const sIdx = exSrc.indexOf(startMarker);
const eIdx = exSrc.indexOf(endMarker, sIdx);
if (sIdx === -1 || eIdx === -1) throw new Error('Could not locate preview block in OnlineExams.html');

const upgradedPreviewBlock = `  function ejjSanitizeQuestionHtml(raw) {
    return String(raw || '')
      .replace(/<div\\s+class=["']ocr-header["'][\\s\\S]*?<\\/div>/gi, '')
      .replace(/<script[\\s\\S]*?<\\/script>/gi, '')
      .replace(/<style[\\s\\S]*?<\\/style>/gi, '')
      .replace(/<\\/?(?:iframe|object|embed|form|input|button)[^>]*>/gi, '')
      .replace(/\\son\\w+\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)/gi, '');
  }

  var EJJ_OCR_TABLE_CSS =
    '.ejj-paper-wrap{background:#f8fafc;border-radius:14px;padding:18px;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;color:#0f172a;}' +
    '.ejj-paper-banner{background:linear-gradient(135deg,#1e1b4b 0%,#312e81 55%,#065f46 100%);color:#ffffff;border-radius:14px;padding:20px 22px;text-align:center;margin-bottom:16px;border-bottom:4px solid #f59e0b;box-shadow:0 6px 18px rgba(30,27,75,.18);}' +
    '.ejj-paper-brand{font-size:21px;font-weight:800;letter-spacing:.3px;color:#ffffff;margin-bottom:6px;}' +
    '.ejj-paper-title-pill{display:inline-block;background:#f59e0b;color:#0f172a;font-size:13.5px;font-weight:800;padding:4px 18px;border-radius:999px;margin-bottom:12px;}' +
    '.ejj-paper-meta-row{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;font-size:12px;font-weight:700;}' +
    '.ejj-paper-chip{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);color:#ffffff;padding:4px 12px;border-radius:999px;}' +
    '.ejj-paper-instr{margin-top:10px;font-size:11.5px;color:#e2e8f0;font-style:italic;}' +
    '.ejj-q-card{background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid #4f46e5;border-radius:12px;padding:14px 16px;margin-bottom:12px;box-shadow:0 1px 4px rgba(15,23,42,.04);page-break-inside:avoid;}' +
    '.ejj-q-badge{display:inline-block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:#4338ca;background:#eef2ff;padding:2px 10px;border-radius:999px;margin-bottom:8px;}' +
    '.ejj-ocr-q{font-size:13.5px;line-height:1.65;color:#0f172a;}' +
    '.ejj-ocr-q p{margin:0 0 6px 0;}' +
    '.ejj-ocr-q .ocr-table-wrap{width:100%;overflow-x:auto;margin:8px 0;}' +
    '.ejj-ocr-q table{width:100%;border-collapse:collapse;margin:6px 0 8px 0;font-size:12.5px;background:#ffffff;}' +
    '.ejj-ocr-q th,.ejj-ocr-q td{border:1px solid #334155;padding:6px 9px;text-align:left;vertical-align:top;word-break:break-word;}' +
    '.ejj-ocr-q th{background:#eef2ff;color:#1e1b4b;font-weight:700;}' +
    '.ejj-ocr-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:10px;}' +
    '.ejj-ocr-opt{background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 10px;font-size:12.5px;font-weight:600;color:#1e293b;}' +
    '.ejj-ans-preview{margin-top:10px;border:1.5px dashed #cbd5e1;background:#f8fafc;border-radius:10px;padding:10px 12px;font-size:11.5px;color:#64748b;min-height:46px;}';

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
      '<div id="ejjAdminPaperPrintArea" class="ejj-paper-wrap">' +
      '<div class="ejj-paper-banner">' +
        '<div class="ejj-paper-brand">English with Jakaria Jibon</div>' +
        '<div class="ejj-paper-title-pill">' + esc(title) + '</div>' +
        '<div class="ejj-paper-meta-row">' +
          '<span class="ejj-paper-chip">Class: ' + esc(cls) + '</span>' +
          '<span class="ejj-paper-chip">Subject: ' + esc(sub) + '</span>' +
          '<span class="ejj-paper-chip">Time: ' + esc(dur) + ' mins</span>' +
          (marks ? '<span class="ejj-paper-chip">Full Marks: ' + esc(marks) + '</span>' : '') +
        '</div>' +
        (instr ? '<div class="ejj-paper-instr">Instructions: ' + esc(instr) + '</div>' : '') +
      '</div>';

    if (qs.length > 0) {
      if (pdfUrl) {
        html += '<div class="ejj-no-print" style="text-align:right;margin-bottom:10px;">' +
          '<a href="' + esc(pdfUrl) + '" target="_blank" rel="noopener" style="font-size:11.5px;color:#4338ca;font-weight:700;text-decoration:underline;">Open Original File ↗</a></div>';
      }
      html += qs.map(function (q, i) {
        var qHtml = (q && typeof q === 'object' && q.html) ? ejjSanitizeQuestionHtml(q.html) : '';
        var qText = typeof q === 'string' ? q : (q.question || q.text || q.q || '');
        var opts = (q && Array.isArray(q.options)) ? q.options : [];
        var optHtml = opts.length
          ? '<div class="ejj-ocr-opts">' +
              opts.map(function (o, oi) {
                var os = String(o || '').trim();
                var hasOptPrefix = /^(\\(?[A-Da-dক-ঘ]\\)?[\\.\\):])/.test(os);
                return '<div class="ejj-ocr-opt">' + (hasOptPrefix ? esc(os) : '(' + String.fromCharCode(65 + oi) + ') ' + esc(os)) + '</div>';
              }).join('') +
            '</div>'
          : '<div class="ejj-ans-preview">Student Answer Box (Write answer for Question ' + (i + 1) + ' here...)</div>';
        return '<div class="ejj-q-card">' +
          '<div class="ejj-q-badge">Question ' + (i + 1) + (opts.length ? ' • MCQ' : ' • Written') + '</div>' +
          '<div class="ejj-ocr-q">' + (qHtml || esc(qText)) + '</div>' +
          optHtml +
        '</div>';
      }).join('');
    } else if (pdfUrl) {
      if (isImgUrl) {
        html += '<div style="text-align:center;"><img src="' + esc(pdfUrl) + '" alt="Question Paper" style="max-width:100%;height:auto;border:1px solid #e2e8f0;border-radius:10px;" /></div>';
      } else {
        html += '<div style="text-align:center;"><iframe src="' + esc(pdfUrl) + '" style="width:100%;height:520px;border:1px solid #e2e8f0;border-radius:10px;"></iframe>' +
          '<div style="margin-top:8px;"><a href="' + esc(pdfUrl) + '" target="_blank" rel="noopener" style="font-size:12px;color:#4338ca;font-weight:700;text-decoration:underline;">Open PDF in New Tab ↗</a></div></div>';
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
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Question Paper</title><style>@page{size:A4;margin:12mm;}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.ejj-no-print{display:none !important;}.ejj-paper-wrap{background:#fff !important;padding:0 !important;}' + EJJ_OCR_TABLE_CSS + '</style></head><body>' + area.outerHTML + '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 250);
  };

`;

exSrc = exSrc.slice(0, sIdx) + upgradedPreviewBlock + exSrc.slice(eIdx);
fs.writeFileSync(exPath, exSrc, 'utf8');
console.log('PATCHED OK: OnlineExams.html (Colorful Orchid Header + Clean Question Cards + Answer Box)');

// =========================================================================
// 2. PATCH Fees.html: Clean 3-Sub-Tab Layout + Live Receipt Search
// =========================================================================
const feesPath = path.join(ERP_DIR, 'Fees.html');
if (fs.existsSync(feesPath)) {
  const fBak = feesPath.replace(/\.html$/i, '.bak-v6-fees.html');
  if (!fs.existsSync(fBak)) fs.copyFileSync(feesPath, fBak);
  let fHtml = fs.readFileSync(feesPath, 'utf8');

  if (!fHtml.includes('ejj-fees-tabs-v5')) {
    const feesTabsBlock = `
<!-- EJJ V6 POLISH: Clean 3-Sub-Tab Layout for Fee Collection & Receipt -->
<style id="ejj-fees-tabs-v5-style">
  .ejj-fee-tabbar { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px; background:#fff; padding:8px; border-radius:14px; border:1px solid #e2e8f0; }
  .ejj-fee-tbtn { padding:8px 14px; border-radius:10px; font-size:12px; font-weight:700; color:#475569; background:transparent; cursor:pointer; transition:all .15s; border:none; }
  .ejj-fee-tbtn:hover { background:#f1f5f9; color:#1e293b; }
  .ejj-fee-tbtn.active { background:#4f46e5; color:#fff; box-shadow:0 2px 6px rgba(79,70,229,.22); }
  .ejj-fee-hidden { display:none !important; }
  .ejj-fee-scroll { max-height:380px; overflow-y:auto; border-radius:10px; }
  .ejj-fee-scroll thead th { position:sticky; top:0; background:#f8fafc; z-index:2; }
</style>
<script id="ejj-fees-tabs-v5">
(function () {
  function initFeeTabs() {
    var root = document.getElementById('tab-fees');
    if (!root || root.querySelector('.ejj-fee-tabbar')) return;
    var container = root;
    var kids = Array.prototype.slice.call(root.children).filter(function (el) {
      return el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE';
    });
    if (kids.length === 1 && kids[0].children.length >= 3) {
      container = kids[0];
      kids = Array.prototype.slice.call(container.children).filter(function (el) {
        return el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE';
      });
    }
    if (kids.length < 3) return;

    var groups = { collect: [], setup: [], numbers: [] };
    kids.forEach(function (el) {
      var txt = (el.textContent || '').toLowerCase();
      if (txt.indexOf('official payment numbers') !== -1 || txt.indexOf('bkash number') !== -1) {
        groups.numbers.push(el);
      } else if (txt.indexOf('class-wise & student fixed fees') !== -1 || txt.indexOf('student fixed fees') !== -1) {
        groups.setup.push(el);
      } else {
        groups.collect.push(el);
      }
    });

    kids.forEach(function (card) {
      card.querySelectorAll('table').forEach(function (tbl) {
        if (tbl.parentElement) tbl.parentElement.classList.add('ejj-fee-scroll');
      });
    });

    groups.collect.forEach(function (card) {
      if ((card.textContent || '').toLowerCase().indexOf('recent fee receipts') !== -1 && !card.querySelector('.ejj-receipt-search')) {
        var tbl = card.querySelector('table');
        if (tbl && tbl.parentElement) {
          var inp = document.createElement('input');
          inp.type = 'search';
          inp.placeholder = 'Search receipt no, student name, ID, month, or status...';
          inp.className = 'ejj-receipt-search';
          inp.style.cssText = 'width:100%;max-width:380px;padding:7px 12px;margin-bottom:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:12px;outline:none;display:block;';
          inp.oninput = function () {
            var q = inp.value.trim().toLowerCase();
            tbl.querySelectorAll('tbody tr').forEach(function (tr) {
              tr.style.display = (!q || (tr.textContent || '').toLowerCase().indexOf(q) !== -1) ? '' : 'none';
            });
          };
          tbl.parentElement.parentElement.insertBefore(inp, tbl.parentElement);
        }
      }
    });

    var bar = document.createElement('div');
    bar.className = 'ejj-fee-tabbar';
    var defs = [
      { k: 'collect', label: '1. Collect Fee & Receipts' },
      { k: 'setup', label: '2. Class & Student Fee Setup' },
      { k: 'numbers', label: '3. Payment Numbers (bKash/Nagad/Rocket)' }
    ];

    function show(k) {
      bar.querySelectorAll('.ejj-fee-tbtn').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-k') === k);
      });
      Object.keys(groups).forEach(function (gk) {
        groups[gk].forEach(function (el) {
          el.classList.toggle('ejj-fee-hidden', gk !== k);
        });
      });
      try { sessionStorage.setItem('ejj_fee_subtab', k); } catch (e) {}
    }

    defs.forEach(function (d) {
      if (!groups[d.k].length) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ejj-fee-tbtn';
      b.setAttribute('data-k', d.k);
      b.textContent = d.label;
      b.onclick = function () { show(d.k); };
      bar.appendChild(b);
    });

    container.insertBefore(bar, container.firstChild);
    var saved = 'collect';
    try { saved = sessionStorage.getItem('ejj_fee_subtab') || 'collect'; } catch (e) {}
    show(groups[saved] && groups[saved].length ? saved : 'collect');
  }

  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(initFeeTabs, 250);
    setTimeout(initFeeTabs, 900);
  });
})();
</script>
`;
    fHtml = fHtml + '\n' + feesTabsBlock;
    fs.writeFileSync(feesPath, fHtml, 'utf8');
    console.log('PATCHED OK: Fees.html (3-Sub-Tab Layout + Live Receipt Search)');
  } else {
    console.log('Fees.html already has 3-Sub-Tab Layout.');
  }
}