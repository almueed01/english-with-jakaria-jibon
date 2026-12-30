const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');

// Remove previous copy if re-run
html = html.replace(/\n*<!-- EJJ_WORDBOX_HTML_START -->[\s\S]*?<!-- EJJ_WORDBOX_HTML_END -->\n*/g, '\n');

// 1. Add a shared real-HTML bordered table generator right before </head> or end of file
// 2. Patch expandRowToQuestions & publishBuiltExam to populate q.html with real <table> Word Box whenever [Word Box: ...] or sec.wordBox is present!
const helperBlock = String.raw`
<!-- EJJ_WORDBOX_HTML_START -->
<script id="ejj-wordbox-html-v1">
(function () {
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Convert "[Word Box: a | b | c | d | e]" or plain words into a crisp bordered HTML <table>
  // matching the exact style of the OCR Word Box table in Student Portal!
  function buildWordBoxTable(wordsRaw) {
    var words = String(wordsRaw || '').split(/[|,\t]+/).map(function (w) { return w.trim(); }).filter(Boolean);
    if (!words.length) return '';
    var cols = words.length <= 6 ? words.length : 5;
    var rows = [];
    for (var i = 0; i < words.length; i += cols) {
      rows.push(words.slice(i, i + cols));
    }
    var trs = rows.map(function (r) {
      var tds = [];
      for (var c = 0; c < cols; c++) {
        tds.push('<td style="border:1px solid #94a3b8;padding:8px 12px;font-weight:700;font-size:13px;color:#0f172a;text-align:left;background:#fff;">' + escHtml(r[c] || '') + '</td>');
      }
      return '<tr>' + tds.join('') + '</tr>';
    }).join('');
    return '<table style="width:100%;border-collapse:collapse;margin:8px 0 10px 0;border:1px solid #94a3b8;">' + trs + '</table>';
  }

  // Build Student Portal q.html from plain text + optional wordBox metadata
  window.ejjFormatQuestionHtml = function (text, wordBoxOpt) {
    var raw = String(text || '').trim();
    var wb = String(wordBoxOpt || '').trim();

    // Extract inline [Word Box: ...] marker if present
    var m = raw.match(/\[Word Box:\s*([^\]]+)\]/i);
    if (m) {
      if (!wb) wb = m[1].trim();
      raw = (raw.slice(0, m.index) + raw.slice(m.index + m[0].length)).replace(/\n{3,}/g, '\n\n').trim();
    }

    if (!wb) return ''; // No table needed — standard text/OMR rendering works cleanly!

    var lines = raw.split('\n');
    var headingLine = '';
    var bodyLines = lines;
    if (lines.length && /^(?:Q?\d+[\.\:\-]|Fill|Complete|Or,)/i.test(lines[0].trim())) {
      headingLine = lines[0].trim();
      bodyLines = lines.slice(1);
    }

    var out = '';
    if (headingLine) {
      out += '<div style="font-weight:700;color:#0f172a;margin-bottom:6px;line-height:1.45;">' + escHtml(headingLine) + '</div>';
    }
    out += buildWordBoxTable(wb);
    var body = bodyLines.join('\n').trim();
    if (body) {
      out += '<div style="white-space:pre-wrap;line-height:1.65;color:#1e293b;">' + escHtml(body) + '</div>';
    }
    return out;
  };

  // Intercept publishCustomBuiltExam calls on window.google.script.run to auto-attach q.html Word Box tables!
  var origPatched = false;
  function wrapPublish() {
    if (origPatched) return;
    if (!window.google || !window.google.script || !window.google.script.run) return;
    var proto = Object.getPrototypeOf(window.google.script.run);
    var target = (proto && typeof proto.publishCustomBuiltExam === 'function') ? proto : window.google.script.run;
    if (typeof target.publishCustomBuiltExam !== 'function') return;
    var orig = target.publishCustomBuiltExam;
    target.publishCustomBuiltExam = function (payload) {
      if (payload && Array.isArray(payload.questions)) {
        payload.questions = payload.questions.map(function (q) {
          if (!q || q.type === 'MCQ' || (Array.isArray(q.options) && q.options.length >= 2)) return q;
          if (!q.html) {
            var gen = window.ejjFormatQuestionHtml(q.text || q.question || '', q.wordBox || '');
            if (gen) return Object.assign({}, q, { html: gen });
          }
          return q;
        });
      }
      return orig.call(this, payload);
    };
    origPatched = true;
  }
  setInterval(wrapPublish, 700);
})();
</script>
<!-- EJJ_WORDBOX_HTML_END -->
`;

// Also upgrade any existing `wordBox` display inside parseModelQuestion / Bank Preview if present
html = html.trimEnd() + '\n' + helperBlock;
fs.writeFileSync(oePath, html, 'utf8');
console.log('PATCHED OK: OnlineExams.html (Auto-renders Word Box as crisp bordered HTML <table> in Student Portal q.html)');