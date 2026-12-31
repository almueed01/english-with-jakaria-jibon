const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');

// Cleanly remove ALL previous experimental Question Bank patches so there is ZERO duplication
const oldMarkers = [
  /\n*<!-- EJJ_QBANK_PRO_START -->[\s\S]*?<!-- EJJ_QBANK_PRO_END -->\n*/g,
  /\n*<!-- EJJ_SAVED_BANK_ENH_START -->[\s\S]*?<!-- EJJ_SAVED_BANK_ENH_END -->\n*/g,
  /\n*<!-- EJJ_WORDBOX_HTML_START -->[\s\S]*?<!-- EJJ_WORDBOX_HTML_END -->\n*/g,
  /\n*<!-- EJJ_PHASE_A_QBANK_START -->[\s\S]*?<!-- EJJ_PHASE_A_QBANK_END -->\n*/g
];
oldMarkers.forEach(function (re) {
  html = html.replace(re, '\n');
});

const phaseABlock = String.raw`
<!-- EJJ_PHASE_A_QBANK_START -->
<script id="ejj-phase-a-qbank-v1">
(function () {
  var TOPICS = [
    'Model Question',
    'Suffix & Prefix',
    'Right Form of Verbs',
    'Preposition',
    'Articles',
    'Narration',
    'Voice',
    'Transformation',
    'Connectors',
    'Tag Question',
    'Punctuation',
    'Synonym & Antonym',
    'Translation',
    'Passage / Reading',
    'Paragraph',
    'Letter / Email',
    'Application',
    'Composition',
    'MCQ',
    'Other'
  ];

  var bankCache = [];
  var classesCache = [];
  var expandedMap = {}; // default COLLAPSED (only true when expanded!)
  var cartItems = []; // [{ uid, sourceTitle, topic, type: 'MCQ'|'Written', isWordBox, wordBox, passage, text, html, options, answer, marks }]
  var hasLoadedOnce = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function alphaLabel(i) {
    var l = 'abcdefghijklmnopqrstuvwxyz';
    return i < 26 ? l[i] : ('a' + (i - 25));
  }

  function buildWordBoxTableHtml(wordsRaw) {
    var words = String(wordsRaw || '').split(/[|,\t]+/).map(function (w) { return w.trim(); }).filter(Boolean);
    if (!words.length) return '';
    var cols = words.length <= 6 ? words.length : 5;
    var rows = [];
    for (var i = 0; i < words.length; i += cols) rows.push(words.slice(i, i + cols));
    return '<table style="width:100%;border-collapse:collapse;margin:8px 0 10px 0;border:1px solid #94a3b8;">' +
      rows.map(function (r) {
        var tds = [];
        for (var c = 0; c < cols; c++) {
          tds.push('<td style="border:1px solid #94a3b8;padding:8px 12px;font-weight:700;font-size:13px;color:#0f172a;background:#fff;text-align:left;">' + esc(r[c] || '') + '</td>');
        }
        return '<tr>' + tds.join('') + '</tr>';
      }).join('') +
      '</table>';
  }

  function buildQuestionHtml(text, wordBox) {
    var wb = String(wordBox || '').trim();
    var raw = String(text || '').trim();
    var m = raw.match(/\[Word Box:\s*([^\]]+)\]/i);
    if (m) {
      if (!wb) wb = m[1].trim();
      raw = (raw.slice(0, m.index) + raw.slice(m.index + m[0].length)).replace(/\n{3,}/g, '\n\n').trim();
    }
    if (!wb) return '';
    var lines = raw.split('\n');
    var headingLine = '';
    var bodyLines = lines;
    if (lines.length && /^(?:Q?\d+[\.\:\-]|Fill|Complete|Or,)/i.test(lines[0].trim())) {
      headingLine = lines[0].trim();
      bodyLines = lines.slice(1);
    }
    var out = '';
    if (headingLine) out += '<div style="font-weight:700;color:#0f172a;margin-bottom:6px;line-height:1.45;">' + esc(headingLine) + '</div>';
    out += buildWordBoxTableHtml(wb);
    var body = bodyLines.join('\n').trim();
    if (body) out += '<div style="white-space:pre-wrap;line-height:1.65;color:#1e293b;">' + esc(body) + '</div>';
    return out;
  }

  // Strict single normalizer so Admin Preview, Exam Cart & Student Portal ALWAYS match 1-to-1!
  function normalizeQuestionItem(raw) {
    var opts = Array.isArray(raw && raw.options) ? raw.options.filter(Boolean) : [];
    var isMcq = opts.length >= 2 || (String(raw && raw.type || '').toUpperCase() === 'MCQ' && opts.length >= 2);
    var body = String((raw && (raw.text || raw.question || raw.prompt)) || '').trim();
    var wb = String((raw && raw.wordBox) || '').trim();
    var qHtml = String((raw && raw.html) || '').trim();
    if (!isMcq && !qHtml && (wb || /\[Word Box:/i.test(body))) {
      qHtml = buildQuestionHtml(body, wb);
    }
    return {
      uid: String((raw && raw.uid) || ('Q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7))),
      sourceTitle: String((raw && raw.sourceTitle) || ''),
      topic: String((raw && raw.topic) || 'English'),
      type: isMcq ? 'MCQ' : 'Written',
      isWordBox: Boolean(!isMcq && (wb || qHtml.indexOf('<table') > -1)),
      wordBox: wb,
      passage: String((raw && raw.passage) || ''),
      text: body,
      question: body,
      html: isMcq ? '' : qHtml,
      options: isMcq ? opts : [],
      answer: String((raw && raw.answer) || '').trim(),
      marks: Number((raw && raw.marks) || (isMcq ? 1 : 5))
    };
  }

  function extractTopic(row) {
    var subj = String(row && row.subject || '');
    if (subj.indexOf('•') > -1) return subj.split('•').slice(1).join('•').trim();
    if (row && Array.isArray(row.questions_json) && row.questions_json[0] && row.questions_json[0].topic) {
      return String(row.questions_json[0].topic).trim();
    }
    return 'General';
  }

  // Expand ANY saved question_bank row (new Model Question OR old OCR/Topic Bank row) into flat pickable items!
  function flattenBankRow(row) {
    var bid = String(row.bank_id || row.bankId || '');
    var topic = extractTopic(row);
    var srcTitle = String(row.title || topic);
    var qs = Array.isArray(row.questions_json) ? row.questions_json : [];
    var items = [];
    var sharedPassage = '';
    qs.forEach(function (sec) {
      if (!sharedPassage && sec && sec.passage) sharedPassage = String(sec.passage).trim();
    });

    qs.forEach(function (sec, qi) {
      if (sec && Array.isArray(sec.subItems) && sec.subItems.length > 0) {
        var wb = String(sec.wordBox || '').trim();
        if (sec.secType === 'mcq') {
          sec.subItems.forEach(function (sub, si) {
            items.push(normalizeQuestionItem({
              uid: bid + '__' + qi + '__' + si,
              sourceTitle: srcTitle,
              topic: topic,
              type: (Array.isArray(sub.options) && sub.options.length >= 2) ? 'MCQ' : 'Written',
              passage: si === 0 ? (sec.passage || sharedPassage) : '',
              text: String(sub.text || '').trim(),
              options: Array.isArray(sub.options) ? sub.options : [],
              answer: sub.answer || '',
              marks: Number(sub.marks || 1)
            }));
          });
        } else {
          // Written / Fill-in-the-blanks / Short Q / T-F sub-items remain individually pickable!
          sec.subItems.forEach(function (sub, si) {
            var subTxt = String(sub.text || '').trim();
            var itemWb = si === 0 ? wb : '';
            var fullTxt = itemWb ? ((sec.heading ? sec.heading + '\n' : '') + '[Word Box: ' + itemWb + ']\n' + subTxt) : subTxt;
            items.push(normalizeQuestionItem({
              uid: bid + '__' + qi + '__' + si,
              sourceTitle: srcTitle,
              topic: topic,
              type: 'Written',
              wordBox: wb,
              passage: '',
              text: fullTxt,
              html: wb ? buildQuestionHtml((sec.heading ? sec.heading + '\n' : '') + subTxt, wb) : '',
              options: [],
              answer: sub.answer || '',
              marks: Number(sub.marks || 2)
            }));
          });
        }
      } else {
        var rawTxt = typeof sec === 'string' ? sec : String((sec && (sec.text || sec.question || sec.prompt)) || '').trim();
        if (!rawTxt) return;
        items.push(normalizeQuestionItem({
          uid: bid + '__' + qi,
          sourceTitle: srcTitle,
          topic: topic,
          type: (sec && sec.type) || 'Written',
          wordBox: (sec && sec.wordBox) || '',
          passage: (sec && sec.passage) || '',
          text: rawTxt,
          html: (sec && sec.html) || '',
          options: (sec && Array.isArray(sec.options)) ? sec.options : [],
          answer: (sec && sec.answer) || '',
          marks: Number((sec && sec.marks) || 5)
        }));
      }
    });
    return { bid: bid, title: srcTitle, className: String(row.class || 'All'), topic: topic, passage: sharedPassage, items: items };
  }

  // ---- PARSERS (Smart Word Copy-Paste, Inline/Multi-line OMR MCQ, Word Box Table, Bulk) ----
  function normalizeWordText(raw) {
    var t = String(raw || '').replace(/\r/g, '');
    t = t.replace(/\s*[■●•◆▶\*]*\s*(Extra\s+Questions?|More\s+Questions?)\s*/gi, '\n$1\n');
    t = t.replace(/\s+(\d+\.\s*(?:\(?\s*Or\s*\)?[\.\:\-]?\s*)?(?:Choose|Fill|Write\s+True|True\s*\/?\s*False|Answer\s+the|Match|Rearrange|Make\s+sentences|Read\s+the|Complete|Change))/gi, '\n$1');
    t = t.replace(/([\.?!\)\]\d\w])\s+\(([a-z])\)\s+(?=[A-Z0-9"'])/g, '$1\n($2) ');
    t = t.replace(/(\d\s*[×x\*]\s*\d+\s*=\s*\d+)\s*\(([a-z])\)\s+/gi, '$1\n($2) ');
    return t;
  }

  function extractInlineOptions(stemAndOpts) {
    var s = String(stemAndOpts || '').trim();
    var romanRe = /(?:^|\s)(?:\(i\)|i[\.\)])\s+/i;
    var rm = romanRe.exec(s);
    if (rm) {
      var stem = s.slice(0, rm.index).trim();
      var optBlob = s.slice(rm.index).trim();
      var optRe = /(?:^|\s)(?:\((iv|iii|ii|i)\)|(iv|iii|ii|i)[\.\)])\s+/gi;
      var hits = [], hm;
      while ((hm = optRe.exec(optBlob)) !== null) {
        hits.push({ start: hm.index, end: hm.index + hm[0].length, lbl: (hm[1] || hm[2]).toLowerCase() });
      }
      if (hits.length >= 2) {
        var normOpts = hits.slice(0, 4).map(function (h, idx) {
          var nextStart = (idx + 1 < hits.length) ? hits[idx + 1].start : optBlob.length;
          return h.lbl + '. ' + optBlob.slice(h.end, nextStart).trim();
        });
        return { stem: stem, options: normOpts };
      }
    }
    var letterRe = /(?:^|\s)(?:\(?A\)?|A[\.\)])\s+/;
    var lm = letterRe.exec(s);
    if (lm && /\s(?:\(?B\)?|B[\.\)])\s+/.test(s)) {
      var lStem = s.slice(0, lm.index).trim();
      var lBlob = s.slice(lm.index).trim();
      var lRe = /(?:^|\s)(?:\(([A-D])\)|([A-D])[\.\)])\s+/g;
      var lh = [], lhm;
      while ((lhm = lRe.exec(lBlob)) !== null) {
        lh.push({ start: lhm.index, end: lhm.index + lhm[0].length, lbl: (lhm[1] || lhm[2]).toUpperCase() });
      }
      if (lh.length >= 2) {
        var normL = lh.slice(0, 4).map(function (h, idx) {
          var ns = (idx + 1 < lh.length) ? lh[idx + 1].start : lBlob.length;
          return h.lbl + ') ' + lBlob.slice(h.end, ns).trim();
        });
        return { stem: lStem, options: normL };
      }
    }
    return { stem: s, options: [] };
  }

  function isSectionHeader(ln) {
    return /^(?:Q(?:uestion)?\s*\d+[\.\:\-]|\d+\.\s*(?:\(?\s*Or\s*\)?[\.\:\-]?\s*)?(?:Choose|Fill|Write\s+True|True\s*\/?\s*False|Answer\s+the|Match|Rearrange|Make\s+sentences|Read\s+the|Complete|Change)|(?:Or|OR)[\.\:\-]?\s*(?:Fill|Choose|Write|Answer|Match))/i.test(ln);
  }

  function isExtraMarker(ln) {
    return /^[■●•◆▶\*]*\s*(?:Extra|More)\s+(?:Questions?|MCQs?|Practice|Items?)\s*$/i.test(ln);
  }

  function detectSectionType(title) {
    var t = String(title || '').toLowerCase();
    if (t.indexOf('choose') > -1 || t.indexOf('mcq') > -1 || t.indexOf('best answer') > -1 || t.indexOf('correct answer') > -1) return 'mcq';
    if (t.indexOf('true') > -1 && t.indexOf('false') > -1) return 'tf';
    if (t.indexOf('fill in') > -1 || t.indexOf('box') > -1 || t.indexOf('gaps') > -1) return 'fill';
    if (t.indexOf('answer the') > -1 || t.indexOf('short question') > -1) return 'short';
    return 'model_section';
  }

  function parseModelQuestion(rawText, defaultMarks, wordBoxInput) {
    var lines = normalizeWordText(rawText).split('\n');
    var passageLines = [], sections = [], curSec = null, curSub = null, sawSection = false;
    var autoBox = String(wordBoxInput || '').trim();

    function flushSub() {
      if (curSub && curSec) {
        var full = curSub.lines.join('\n').trim();
        var opts = Array.isArray(curSub.options) ? curSub.options.slice() : [];
        var stem = full;
        if (curSec.secType === 'mcq' && opts.length < 2) {
          var ex = extractInlineOptions(full);
          if (ex.options.length >= 2) { stem = ex.stem; opts = ex.options; }
        }
        if (stem) {
          curSec.subItems.push({
            label: curSub.label,
            text: stem,
            options: opts,
            answer: curSub.answer || '',
            marks: curSec.secType === 'mcq' || curSec.secType === 'tf' || curSec.secType === 'fill' ? 1 : 2
          });
        }
      }
      curSub = null;
    }
    function flushSec() {
      flushSub();
      if (curSec) {
        if (!curSec.subItems.length && curSec.rawLines.length) {
          var body = curSec.rawLines.join('\n').trim();
          if (body) curSec.subItems.push({ label: 'a', text: body, options: [], answer: '', marks: Number(defaultMarks || 5) });
        }
        delete curSec.rawLines;
        if (curSec.subItems.length || curSec.heading) sections.push(curSec);
      }
      curSec = null;
    }

    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (!ln) continue;
      if (isExtraMarker(ln)) {
        if (curSub && curSec) {
          var nextLn = (lines[i + 1] || '').trim();
          if (!/^(?:\(?i\)?|i[\.\)])\s+/i.test(nextLn)) flushSub();
        }
        continue;
      }
      if (isSectionHeader(ln)) {
        flushSec();
        sawSection = true;
        curSec = { heading: ln, secType: detectSectionType(ln), wordBox: '', rawLines: [], subItems: [] };
        continue;
      }
      if (!sawSection) { passageLines.push(ln); continue; }

      if (curSec && curSec.secType === 'fill' && !curSec.wordBox && curSec.subItems.length === 0) {
        var bm = ln.match(/^(?:word\s*box|clues?|box)\s*[:=-]\s*(.+)$/i);
        if (bm) { curSec.wordBox = bm[1].trim(); continue; }
        if (ln.indexOf('|') > -1 || ln.indexOf('\t') > -1) {
          curSec.wordBox = (curSec.wordBox ? (curSec.wordBox + ' | ') : '') + ln.replace(/\t+/g, ' | ').trim();
          continue;
        }
      }

      if (curSec && curSec.secType === 'mcq' && curSub && curSub.options.length < 4 && /^(?:\(?(?:iv|iii|ii|i)\)|(?:iv|iii|ii|i)[\.\)])\s+/i.test(ln)) {
        var isNewSubI = /^\(i\)\s+[A-Z]/.test(ln) && curSub.label === 'h' && curSub.options.length >= 2;
        if (!isNewSubI) {
          var optRe2 = /(?:^|\s)(?:\((iv|iii|ii|i)\)|(iv|iii|ii|i)[\.\)])\s+/gi;
          var h2 = [], m2;
          while ((m2 = optRe2.exec(ln)) !== null) h2.push({ start: m2.index, end: m2.index + m2[0].length, lbl: (m2[1] || m2[2]).toLowerCase() });
          if (h2.length >= 2) {
            h2.forEach(function (hh, idx2) {
              var ns = (idx2 + 1 < h2.length) ? h2[idx2 + 1].start : ln.length;
              curSub.options.push(hh.lbl + '. ' + ln.slice(hh.end, ns).trim());
            });
            curSub.options = curSub.options.slice(0, 4);
            continue;
          }
          if (curSub.options.length === 0 && /^(?:\(?i\)|i[\.\)])\s+/i.test(ln)) { curSub.options.push(ln); continue; }
          if (/^(?:\(?(?:iv|iii|ii)\)|(?:iv|iii|ii)[\.\)])\s+/i.test(ln)) { curSub.options.push(ln); continue; }
        }
      }

      var subMatch = ln.match(/^[\(\[]?([a-z])[\)\]\.]\s+(.+)$/);
      if (subMatch && curSec && curSec.secType === 'mcq' && subMatch[1].toLowerCase() === 'i' && curSub && curSub.options.length === 0) {
        curSub.lines.push(ln);
        continue;
      }
      if (subMatch) {
        flushSub();
        curSub = { label: subMatch[1].toLowerCase(), lines: [subMatch[2].trim()], options: [], answer: '' };
        continue;
      }
      var am = ln.match(/^(?:ans(?:wer)?|উত্তর)\s*[:=-]\s*(.+)$/i);
      if (am && curSub) { curSub.answer = am[1].trim(); continue; }
      if (curSub) curSub.lines.push(ln);
      else if (curSec) curSec.rawLines.push(ln);
    }
    flushSec();

    if (autoBox) {
      var applied = false;
      sections.forEach(function (sec) {
        if (!applied && sec.secType === 'fill') { sec.wordBox = sec.wordBox ? (sec.wordBox + ' | ' + autoBox) : autoBox; applied = true; }
      });
    }

    var passage = passageLines.join('\n').trim();
    if (!sections.length && passage) {
      sections.push({ heading: 'Question Set', secType: 'model_section', wordBox: autoBox, subItems: [{ label: 'a', text: passage, options: [], answer: '', marks: Number(defaultMarks || 5) }] });
      passage = '';
    }

    return sections.map(function (sec, idx) {
      var count = sec.subItems.length || 1;
      var body = sec.heading + (sec.wordBox ? ('\n[Word Box: ' + sec.wordBox + ']') : '') + '\n' +
        sec.subItems.map(function (s, si) {
          return '(' + (s.label || alphaLabel(si)) + ') ' + s.text + (s.options && s.options.length ? ('\n   ' + s.options.join('   ')) : '');
        }).join('\n\n');
      return {
        type: 'model_section',
        secType: sec.secType,
        label: 'SECTION ' + (idx + 1),
        heading: sec.heading || ('Section ' + (idx + 1)),
        passage: idx === 0 ? passage : '',
        wordBox: sec.wordBox || '',
        text: body,
        question: body,
        subItems: sec.subItems,
        options: [],
        marks: sec.secType === 'mcq' ? count : Number(defaultMarks || 5)
      };
    });
  }

  function parseBulkMcq(rawText, marks) {
    return String(rawText || '').trim().split(/\n\s*\n+/).filter(Boolean).map(function (blk) {
      var lines = blk.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      var qLines = [], opts = [], ans = '';
      lines.forEach(function (ln) {
        var am = ln.match(/^(?:ans(?:wer)?|উত্তর)\s*[:=-]\s*(.+)$/i);
        if (am) { ans = am[1].trim(); return; }
        var om = ln.match(/^[\(\[]?([A-Da-dক-ঘ]|iv|iii|ii|i)[\)\]\.\-]\s*(.+)$/i);
        if (om && opts.length < 4 && qLines.length > 0) { opts.push(om[1] + ') ' + om[2].trim()); return; }
        qLines.push(ln);
      });
      var rawQ = qLines.join('\n').trim();
      if (!opts.length) {
        var ex = extractInlineOptions(rawQ);
        if (ex.options.length >= 2) { rawQ = ex.stem; opts = ex.options; }
      }
      return { type: opts.length >= 2 ? 'MCQ' : 'Written', text: rawQ, question: rawQ, options: opts, answer: ans, marks: marks };
    }).filter(function (x) { return Boolean(x.text); });
  }

  function parseBulkWritten(rawText, marks) {
    return String(rawText || '').split(/\n\s*---+\s*\n/).map(function (b) { return b.trim(); }).filter(Boolean).map(function (blk) {
      var ans = '', body = blk;
      var am = blk.match(/(?:^|\n)(?:ans(?:wer)?|উত্তর)\s*[:=-]\s*([\s\S]+)$/i);
      if (am) { ans = am[1].trim(); body = blk.slice(0, am.index).trim(); }
      return { type: 'Written', text: body, question: body, options: [], answer: ans, marks: marks };
    });
  }

  function injectStyles() {
    if (document.getElementById('ejj-pa-style')) return;
    var st = document.createElement('style');
    st.id = 'ejj-pa-style';
    st.textContent =
      '.ejj-pa-wrap{font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;color:#0f172a;}' +
      '.ejj-pa-topbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;}' +
      '.ejj-pa-btn{border:none;border-radius:10px;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}' +
      '.ejj-pa-filters{display:grid;grid-template-columns:2fr 1fr 1fr 1.2fr auto;gap:8px;margin-bottom:14px;}' +
      '.ejj-pa-inp{width:100%;box-sizing:border-box;padding:8px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:12.5px;background:#fff;color:#0f172a;outline:none;}' +
      '.ejj-pa-inp:focus{border-color:#4f46e5;box-shadow:0 0 0 3px rgba(79,70,229,.1);}' +
      '.ejj-pa-grid{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start;}' +
      '.ejj-pa-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:10px;overflow:hidden;box-shadow:0 1px 4px rgba(15,23,42,.03);}' +
      '.ejj-pa-card-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 14px;background:#fff;cursor:pointer;}' +
      '.ejj-pa-card-hd:hover{background:#f8fafc;}' +
      '.ejj-pa-item{display:flex;align-items:flex-start;gap:9px;padding:9px 12px;border-top:1px solid #f1f5f9;cursor:pointer;background:#fff;}' +
      '.ejj-pa-item:hover{background:#f8fafc;}' +
      '.ejj-pa-item.in-cart{background:#ecfdf5;}' +
      '.ejj-pa-badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.02em;}' +
      '.ejj-b-mcq{background:#dbeafe;color:#1d4ed8;}' +
      '.ejj-b-wb{background:#fef3c7;color:#92400e;}' +
      '.ejj-b-wr{background:#f1f5f9;color:#475569;}' +
      '.ejj-pa-cart{background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:14px;position:sticky;top:14px;box-shadow:0 4px 16px rgba(15,23,42,.06);}' +
      '.ejj-pa-cart-item{border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;background:#f8fafc;margin-bottom:7px;font-size:11.8px;}' +
      '@media (max-width:960px){.ejj-pa-grid{grid-template-columns:1fr;}.ejj-pa-filters{grid-template-columns:1fr 1fr;}.ejj-pa-cart{position:static;}}';
    document.head.appendChild(st);
  }

  function findQuestionBankSubtabContainer() {
    var examTab = document.querySelector('#tab-onlineexams, [data-tab="onlineexams"]');
    if (!examTab) return null;
    var els = examTab.querySelectorAll('div, section');
    var best = null, bestLen = Infinity;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.id === 'ejj-phase-a-root' || el.closest('#ejj-phase-a-root')) continue;
      if (el.classList && el.classList.contains('admin-tab-panel')) continue;
      var txt = el.textContent || '';
      if (txt.indexOf('Saved Question Bank') !== -1 && el.querySelector('table')) {
        if (txt.length < bestLen) { bestLen = txt.length; best = el; }
      }
    }
    return best;
  }

  function inCart(uid) {
    return cartItems.some(function (x) { return x.uid === uid; });
  }

  function renderCart() {
    var badgeBtn = document.getElementById('ejj-pa-cart-top-btn');
    var cntEl = document.getElementById('ejj-pa-cart-count');
    var listEl = document.getElementById('ejj-pa-cart-list');
    var totMarks = cartItems.reduce(function (s, x) { return s + Number(x.marks || 0); }, 0);
    if (badgeBtn) badgeBtn.textContent = 'Exam Cart (' + cartItems.length + ')';
    if (cntEl) cntEl.textContent = cartItems.length + ' selected • ' + totMarks + ' Marks';
    if (!listEl) return;
    if (!cartItems.length) {
      listEl.innerHTML = '<div style="font-size:12px;color:#94a3b8;text-align:center;padding:18px 8px;border:1px dashed #cbd5e1;border-radius:10px;">Tick checkboxes from any Model Question or Topic on the left to build your exam.</div>';
      return;
    }
    listEl.innerHTML = cartItems.map(function (it, i) {
      var bCls = it.type === 'MCQ' ? 'ejj-b-mcq' : (it.isWordBox ? 'ejj-b-wb' : 'ejj-b-wr');
      var bLbl = it.type === 'MCQ' ? 'OMR MCQ' : (it.isWordBox ? 'Word Box' : 'Written');
      var snip = String(it.text || '').replace(/\s+/g, ' ').slice(0, 58);
      return '<div class="ejj-pa-cart-item">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">' +
          '<span class="ejj-pa-badge ' + bCls + '">Q' + (i + 1) + ' • ' + bLbl + '</span>' +
          '<div style="display:flex;gap:3px;align-items:center;">' +
            '<input type="number" min="0" step="0.5" value="' + esc(it.marks) + '" data-cmark="' + i + '" style="width:46px;padding:2px 4px;border:1px solid #cbd5e1;border-radius:5px;font-size:11px;text-align:center;" />' +
            '<button type="button" data-cmv="up" data-cidx="' + i + '" style="border:1px solid #cbd5e1;background:#fff;border-radius:5px;padding:1px 5px;cursor:pointer;font-size:11px;">&uarr;</button>' +
            '<button type="button" data-cmv="dn" data-cidx="' + i + '" style="border:1px solid #cbd5e1;background:#fff;border-radius:5px;padding:1px 5px;cursor:pointer;font-size:11px;">&darr;</button>' +
            '<button type="button" data-cmv="rm" data-cidx="' + i + '" style="border:none;background:#fee2e2;color:#b91c1c;border-radius:5px;padding:1px 6px;cursor:pointer;font-size:11px;font-weight:800;">&times;</button>' +
          '</div>' +
        '</div>' +
        '<div style="color:#1e293b;line-height:1.35;">' + esc(snip) + (it.text.length > 58 ? '...' : '') + '</div>' +
      '</div>';
    }).join('');
  }

  function renderBankList() {
    var box = document.getElementById('ejj-pa-bank-list');
    if (!box) return;
    var q = (document.getElementById('ejj-pa-search') && document.getElementById('ejj-pa-search').value || '').toLowerCase().trim();
    var cls = (document.getElementById('ejj-pa-cls') && document.getElementById('ejj-pa-cls').value) || 'All';
    var top = (document.getElementById('ejj-pa-topic') && document.getElementById('ejj-pa-topic').value) || 'All';
    var typ = (document.getElementById('ejj-pa-type') && document.getElementById('ejj-pa-type').value) || 'All';

    var sets = bankCache.map(flattenBankRow).filter(function (set) {
      if (cls !== 'All' && set.className.toLowerCase() !== cls.toLowerCase() && set.className.toLowerCase() !== 'all') return false;
      if (top !== 'All' && set.topic.toLowerCase() !== top.toLowerCase()) return false;
      var matchingItems = set.items.filter(function (it) {
        if (typ === 'MCQ' && it.type !== 'MCQ') return false;
        if (typ === 'WORDBOX' && !it.isWordBox) return false;
        if (typ === 'WRITTEN' && (it.type === 'MCQ' || it.isWordBox)) return false;
        if (q) {
          var blob = (set.title + ' ' + set.topic + ' ' + it.text + ' ' + it.options.join(' ')).toLowerCase();
          if (blob.indexOf(q) === -1) return false;
        }
        return true;
      });
      set._visible = matchingItems;
      return matchingItems.length > 0 || (!q && typ === 'All');
    });

    if (!sets.length) {
      box.innerHTML = '<div style="background:#fff;border:1px dashed #cbd5e1;border-radius:12px;padding:24px;text-align:center;color:#64748b;font-size:13px;">' +
        (hasLoadedOnce ? 'No matching questions found. Click <b>+ Add Question</b> to add Model Questions, Word Box tables, or Grammar items.' : 'Loading Question Bank...') +
        '</div>';
      return;
    }

    box.innerHTML = sets.map(function (set) {
      var isExp = Boolean(expandedMap[set.bid]);
      var vis = set._visible || set.items;
      var checkedCount = vis.filter(function (it) { return inCart(it.uid); }).length;

      var bodyHtml = '';
      if (isExp) {
        var passageHtml = set.passage
          ? '<div style="background:#eff6ff;border-left:3px solid #2563eb;padding:8px 12px;margin:0 12px 6px 12px;border-radius:6px;font-size:12px;color:#1e3a8a;white-space:pre-wrap;line-height:1.5;"><b>Passage:</b>\n' + esc(set.passage.length > 520 ? set.passage.slice(0, 520) + '...' : set.passage) + '</div>'
          : '';
        bodyHtml =
          '<div style="padding:8px 0 4px 0;border-top:1px solid #f1f5f9;">' +
            '<div style="display:flex;justify-content:flex-end;gap:6px;padding:0 12px 6px 12px;">' +
              '<button type="button" data-paact="selall" data-bid="' + esc(set.bid) + '" style="border:none;background:#e0e7ff;color:#3730a3;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Check All (' + vis.length + ')</button>' +
              '<button type="button" data-paact="clrall" data-bid="' + esc(set.bid) + '" style="border:none;background:#f1f5f9;color:#475569;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Clear</button>' +
            '</div>' +
            passageHtml +
            vis.map(function (it) {
              var chk = inCart(it.uid);
              var bCls = it.type === 'MCQ' ? 'ejj-b-mcq' : (it.isWordBox ? 'ejj-b-wb' : 'ejj-b-wr');
              var bLbl = it.type === 'MCQ' ? 'OMR MCQ' : (it.isWordBox ? 'Word Box Table' : 'Written');
              var optsHtml = it.type === 'MCQ'
                ? '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:5px;">' +
                    it.options.map(function (op) {
                      return '<span style="font-size:11.5px;color:#065f46;font-weight:600;display:inline-flex;align-items:center;gap:4px;"><span style="width:11px;height:11px;border:1.5px solid #059669;border-radius:999px;display:inline-block;"></span>' + esc(op) + '</span>';
                    }).join('') +
                  '</div>'
                : '';
              var contentHtml = it.html ? it.html : ('<div style="white-space:pre-wrap;font-size:12.5px;color:#0f172a;line-height:1.45;">' + esc(it.text) + '</div>');
              return '<label class="ejj-pa-item' + (chk ? ' in-cart' : '') + '">' +
                '<input type="checkbox" data-paact="chk" data-uid="' + esc(it.uid) + '" data-bid="' + esc(set.bid) + '"' + (chk ? ' checked' : '') + ' style="margin-top:3px;accent-color:#059669;width:15px;height:15px;flex-shrink:0;" />' +
                '<div style="flex:1;min-width:0;">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">' +
                    '<span class="ejj-pa-badge ' + bCls + '">' + bLbl + '</span>' +
                    '<span style="font-size:11px;color:#64748b;font-weight:700;">' + esc(it.marks) + ' mark' + (it.marks === 1 ? '' : 's') + '</span>' +
                  '</div>' +
                  contentHtml +
                  optsHtml +
                '</div>' +
              '</label>';
            }).join('') +
          '</div>';
      }

      return '<div class="ejj-pa-card">' +
        '<div class="ejj-pa-card-hd" data-paact="expand" data-bid="' + esc(set.bid) + '">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">' +
            '<span style="font-weight:800;font-size:13.5px;color:#0f172a;">' + esc(set.title) + '</span>' +
            '<span class="ejj-pa-badge ejj-b-wr">' + esc(set.className) + '</span>' +
            '<span class="ejj-pa-badge ejj-b-mcq">' + esc(set.topic) + '</span>' +
            '<span style="font-size:11.5px;color:#64748b;font-weight:600;">' + vis.length + ' Q' + (vis.length === 1 ? '' : 's') + '</span>' +
            (checkedCount > 0 ? '<span class="ejj-pa-badge" style="background:#d1fae5;color:#065f46;">' + checkedCount + ' in cart</span>' : '') +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
            '<button type="button" data-paact="expand" data-bid="' + esc(set.bid) + '" style="border:none;background:#eef2ff;color:#3730a3;border-radius:7px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">' + (isExp ? 'Collapse' : 'Expand') + '</button>' +
            '<button type="button" data-paact="del" data-bid="' + esc(set.bid) + '" style="border:none;background:#fee2e2;color:#b91c1c;border-radius:7px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Delete</button>' +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>';
    }).join('');
  }

  function findItemByUid(bid, uid) {
    var row = bankCache.find(function (r) { return String(r.bank_id || r.bankId) === bid; });
    if (!row) return null;
    var flat = flattenBankRow(row);
    return flat.items.find(function (x) { return x.uid === uid; }) || null;
  }

  function openPreviewModal() {
    if (!cartItems.length) return;
    var title = (document.getElementById('ejj-pa-etitle') && document.getElementById('ejj-pa-etitle').value.trim()) || 'Exam Paper Preview';
    var cls = (document.getElementById('ejj-pa-ecls') && document.getElementById('ejj-pa-ecls').value) || 'All';
    var dur = (document.getElementById('ejj-pa-edur') && document.getElementById('ejj-pa-edur').value) || '40';
    var sum = cartItems.reduce(function (s, x) { return s + Number(x.marks || 0); }, 0);

    var m = document.getElementById('ejj-pa-preview-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'ejj-pa-preview-modal';
      m.style.cssText = 'display:none;position:fixed;inset:0;z-index:10100;background:rgba(15,23,42,.7);align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(m);
    }

    var qHtml = cartItems.map(function (it, idx) {
      if (it.type === 'MCQ') {
        return '<div style="margin-bottom:14px;">' +
          '<div style="font-size:13.5px;font-weight:700;color:#0f172a;margin-bottom:6px;">' + (idx + 1) + '. ' + esc(it.text) + ' <span style="float:right;font-size:11.5px;color:#475569;">[' + esc(it.marks) + 'm]</span></div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:7px;">' +
            it.options.map(function (op) {
              return '<div style="border:1px solid #cbd5e1;border-radius:9px;padding:6px 10px;font-size:12.5px;color:#1e293b;display:flex;align-items:center;gap:7px;background:#fff;">' +
                '<span style="width:13px;height:13px;border:1.5px solid #64748b;border-radius:999px;display:inline-block;flex-shrink:0;"></span>' + esc(op) +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';
      }
      var body = it.html ? it.html : ('<div style="white-space:pre-wrap;line-height:1.6;color:#0f172a;">' + esc(it.text) + '</div>');
      return '<div style="margin-bottom:16px;">' +
        '<div style="font-size:13.5px;font-weight:700;color:#312e81;margin-bottom:4px;">' + (idx + 1) + '. <span style="float:right;font-size:11.5px;color:#475569;">[' + esc(it.marks) + 'm]</span></div>' +
        body +
        '<div style="margin-top:7px;border:1px solid #cbd5e1;border-radius:9px;padding:10px 12px;color:#94a3b8;font-size:12px;background:#f8fafc;">Write your answer here...</div>' +
      '</div>';
    }).join('');

    m.innerHTML =
      '<div style="background:#fff;border-radius:16px;width:100%;max-width:860px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;">' +
        '<div style="background:#065f46;color:#fff;padding:13px 18px;display:flex;justify-content:space-between;align-items:center;">' +
          '<div><div style="font-size:15px;font-weight:800;">' + esc(title) + ' — Exact Student Portal Preview</div>' +
          '<div style="font-size:11.5px;opacity:.9;">Class: ' + esc(cls) + ' • Time: ' + esc(dur) + ' mins • Full Marks: ' + sum + '</div></div>' +
          '<button type="button" id="ejj-pa-prev-close" style="border:none;background:rgba(255,255,255,.2);color:#fff;width:30px;height:30px;border-radius:8px;font-size:18px;cursor:pointer;">&times;</button>' +
        '</div>' +
        '<div style="padding:20px;overflow-y:auto;flex:1;">' + qHtml + '</div>' +
      '</div>';
    m.style.display = 'flex';
    document.getElementById('ejj-pa-prev-close').onclick = function () { m.style.display = 'none'; };
  }

  function openAddModal() {
    var m = document.getElementById('ejj-pa-add-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'ejj-pa-add-modal';
      m.style.cssText = 'display:none;position:fixed;inset:0;z-index:10100;background:rgba(15,23,42,.68);align-items:center;justify-content:center;padding:14px;';
      m.innerHTML =
        '<div style="background:#fff;border-radius:16px;width:100%;max-width:740px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;">' +
          '<div style="background:#312e81;color:#fff;padding:13px 18px;display:flex;justify-content:space-between;align-items:center;">' +
            '<div style="font-size:15px;font-weight:800;">+ Add Question Set to Bank</div>' +
            '<button type="button" id="ejj-pa-add-close" style="border:none;background:rgba(255,255,255,.2);color:#fff;width:30px;height:30px;border-radius:8px;font-size:18px;cursor:pointer;">&times;</button>' +
          '</div>' +
          '<div style="padding:16px 18px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:9px;">' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;">' +
              '<input id="ejj-pa-a-title" class="ejj-pa-inp" placeholder="Title (e.g., Model Question 06)" />' +
              '<select id="ejj-pa-a-topic" class="ejj-pa-inp">' + TOPICS.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('') + '</select>' +
              '<select id="ejj-pa-a-cls" class="ejj-pa-inp"><option value="All">All Classes</option></select>' +
              '<select id="ejj-pa-a-fmt" class="ejj-pa-inp">' +
                '<option value="model_auto">Model Question (Smart Auto-Split)</option>' +
                '<option value="wordbox">Word Box Table + Fill in blanks</option>' +
                '<option value="mcq_bulk">Bulk OMR MCQ (blank line)</option>' +
                '<option value="written_bulk">Bulk Written (--- separated)</option>' +
                '<option value="written">Single Written Question</option>' +
              '</select>' +
            '</div>' +
            '<div id="ejj-pa-a-wb-wrap">' +
              '<input id="ejj-pa-a-wb" class="ejj-pa-inp" placeholder="Word Box words (comma or | separated, e.g., upset | caught | polythene | how | pollute)" />' +
            '</div>' +
            '<textarea id="ejj-pa-a-body" rows="8" class="ejj-pa-inp" placeholder="Paste directly from Word (inline or multi-line)..."></textarea>' +
            '<div id="ejj-pa-a-prev" style="font-size:12px;font-weight:700;color:#065f46;"></div>' +
            '<div id="ejj-pa-a-status" style="font-size:12px;font-weight:700;"></div>' +
          '</div>' +
          '<div style="padding:11px 18px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:8px;background:#f8fafc;">' +
            '<button type="button" id="ejj-pa-a-cancel" class="ejj-pa-btn" style="background:#e2e8f0;color:#334155;">Cancel</button>' +
            '<button type="button" id="ejj-pa-a-save" class="ejj-pa-btn" style="background:#065f46;color:#fff;">Save to Question Bank</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(m);
      document.getElementById('ejj-pa-add-close').onclick = function () { m.style.display = 'none'; };
      document.getElementById('ejj-pa-a-cancel').onclick = function () { m.style.display = 'none'; };
      document.getElementById('ejj-pa-a-fmt').onchange = updateAddPreview;
      document.getElementById('ejj-pa-a-body').oninput = updateAddPreview;
      document.getElementById('ejj-pa-a-wb').oninput = updateAddPreview;
      document.getElementById('ejj-pa-a-save').onclick = saveFromAddModal;
    }
    var clSel = document.getElementById('ejj-pa-a-cls');
    if (clSel) clSel.innerHTML = '<option value="All">All Classes</option>' + classesCache.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    updateAddPreview();
    m.style.display = 'flex';
  }

  function updateAddPreview() {
    var fmt = (document.getElementById('ejj-pa-a-fmt') && document.getElementById('ejj-pa-a-fmt').value) || 'model_auto';
    var wbWrap = document.getElementById('ejj-pa-a-wb-wrap');
    if (wbWrap) wbWrap.style.display = (fmt === 'model_auto' || fmt === 'wordbox') ? 'block' : 'none';
    var body = (document.getElementById('ejj-pa-a-body') && document.getElementById('ejj-pa-a-body').value.trim()) || '';
    var wb = (document.getElementById('ejj-pa-a-wb') && document.getElementById('ejj-pa-a-wb').value.trim()) || '';
    var pv = document.getElementById('ejj-pa-a-prev');
    if (!pv) return;
    if (!body) { pv.innerHTML = ''; return; }
    if (fmt === 'model_auto') {
      var secs = parseModelQuestion(body, 5, wb);
      var subTot = secs.reduce(function (s, x) { return s + (x.subItems ? x.subItems.length : 0); }, 0);
      var mcqTot = secs.reduce(function (s, x) { return s + (x.subItems ? x.subItems.filter(function (i) { return i.options && i.options.length >= 2; }).length : 0); }, 0);
      pv.innerHTML = 'Preview: ' + secs.length + ' section(s) • ' + subTot + ' item(s) (' + mcqTot + ' clickable OMR MCQ)';
    } else if (fmt === 'wordbox') {
      pv.innerHTML = '<div style="margin-top:4px;">Word Box Table Preview:</div>' + buildWordBoxTableHtml(wb);
    } else if (fmt === 'mcq_bulk') {
      var mcqs = parseBulkMcq(body, 1);
      pv.innerHTML = 'Preview: ' + mcqs.length + ' item(s) (' + mcqs.filter(function (x) { return x.type === 'MCQ'; }).length + ' OMR MCQ)';
    } else if (fmt === 'written_bulk') {
      pv.innerHTML = 'Preview: ' + parseBulkWritten(body, 5).length + ' Written item(s)';
    } else {
      pv.innerHTML = 'Preview: 1 Written Question';
    }
  }

  function saveFromAddModal() {
    var st = document.getElementById('ejj-pa-a-status');
    var title = (document.getElementById('ejj-pa-a-title').value || '').trim();
    var topic = document.getElementById('ejj-pa-a-topic').value || 'Model Question';
    var cls = document.getElementById('ejj-pa-a-cls').value || 'All';
    var fmt = document.getElementById('ejj-pa-a-fmt').value || 'model_auto';
    var wb = (document.getElementById('ejj-pa-a-wb').value || '').trim();
    var body = (document.getElementById('ejj-pa-a-body').value || '').trim();
    if (!body) { st.style.color = '#b91c1c'; st.textContent = 'Paste question text first.'; return; }

    var questions = [];
    if (fmt === 'model_auto') questions = parseModelQuestion(body, 5, wb);
    else if (fmt === 'wordbox') {
      questions = [{
        type: 'Written',
        wordBox: wb,
        text: (wb ? ('[Word Box: ' + wb + ']\n') : '') + body,
        question: (wb ? ('[Word Box: ' + wb + ']\n') : '') + body,
        html: buildQuestionHtml(body, wb),
        options: [],
        marks: 5
      }];
    } else if (fmt === 'mcq_bulk') questions = parseBulkMcq(body, 1);
    else if (fmt === 'written_bulk') questions = parseBulkWritten(body, 5);
    else questions = [{ type: 'Written', text: body, question: body, options: [], marks: 5 }];

    var btn = document.getElementById('ejj-pa-a-save');
    btn.disabled = true; btn.textContent = 'Saving...'; st.textContent = '';

    window.google.script.run
      .withSuccessHandler(function () {
        btn.disabled = false; btn.textContent = 'Save to Question Bank';
        document.getElementById('ejj-pa-a-title').value = '';
        document.getElementById('ejj-pa-a-body').value = '';
        document.getElementById('ejj-pa-a-wb').value = '';
        st.style.color = '#065f46'; st.textContent = 'Saved successfully!';
        loadBankData();
        setTimeout(function () { document.getElementById('ejj-pa-add-modal').style.display = 'none'; st.textContent = ''; }, 550);
      })
      .withFailureHandler(function (err) {
        btn.disabled = false; btn.textContent = 'Save to Question Bank';
        st.style.color = '#b91c1c'; st.textContent = 'Error: ' + (err && err.message ? err.message : err);
      })
      .saveTopicBankItem({
        title: title || (topic + ' Set'),
        topic: topic,
        className: cls,
        format: fmt === 'mcq_bulk' ? 'MCQ' : (fmt === 'model_auto' ? 'model_section' : 'Written'),
        questions: questions
      });
  }

  function publishFromCart() {
    var st = document.getElementById('ejj-pa-cart-status');
    var title = (document.getElementById('ejj-pa-etitle').value || '').trim();
    var cls = (document.getElementById('ejj-pa-ecls').value || '').trim();
    if (!cartItems.length) { st.style.color = '#b91c1c'; st.textContent = 'Select at least 1 question.'; return; }
    if (!title) { st.style.color = '#b91c1c'; st.textContent = 'Enter Exam Title.'; return; }
    if (!cls || cls === 'All') { st.style.color = '#b91c1c'; st.textContent = 'Select a Class.'; return; }

    var btn = document.getElementById('ejj-pa-publish');
    btn.disabled = true; btn.textContent = 'Publishing...'; st.textContent = '';

    var sVal = document.getElementById('ejj-pa-estart').value;
    var eVal = document.getElementById('ejj-pa-eend').value;
    var payloadQs = cartItems.map(function (it) { return normalizeQuestionItem(it); });

    window.google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false; btn.textContent = 'Publish / Schedule';
        st.style.color = '#065f46';
        st.textContent = (sVal ? 'Scheduled! ' : 'Published! ') + '(' + (res.questionCount || payloadQs.length) + ' Qs)';
        cartItems = [];
        renderCart();
        renderBankList();
      })
      .withFailureHandler(function (err) {
        btn.disabled = false; btn.textContent = 'Publish / Schedule';
        st.style.color = '#b91c1c';
        st.textContent = 'Error: ' + (err && err.message ? err.message : err);
      })
      .publishCustomBuiltExam({
        title: title,
        className: cls,
        subject: 'English',
        durationMin: Number(document.getElementById('ejj-pa-edur').value || 40),
        startTime: sVal ? new Date(sVal).toISOString() : null,
        endTime: eVal ? new Date(eVal).toISOString() : null,
        instructions: 'Answer all questions carefully.',
        questions: payloadQs
      });
  }

  function copyWordFromCart() {
    if (!cartItems.length) return;
    var title = (document.getElementById('ejj-pa-etitle').value || '').trim() || 'Exam Paper';
    var cls = (document.getElementById('ejj-pa-ecls').value || '').trim();
    var dur = (document.getElementById('ejj-pa-edur').value || '40');
    var sum = cartItems.reduce(function (s, x) { return s + Number(x.marks || 0); }, 0);
    var txt = title + (cls ? (' | Class: ' + cls) : '') + '\nTime: ' + dur + ' min | Full Marks: ' + sum + '\n\n' +
      cartItems.map(function (it, i) {
        var opts = (it.options && it.options.length) ? ('\n   ' + it.options.join('   ')) : '';
        return (i + 1) + '. ' + it.text + opts + ' [' + it.marks + 'm]';
      }).join('\n\n');
    var st = document.getElementById('ejj-pa-cart-status');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { st.style.color = '#3730a3'; st.textContent = 'Copied clean paper for Word!'; });
    }
  }

  function loadBankData() {
    if (!window.google || !window.google.script || !window.google.script.run) return;
    window.google.script.run
      .withSuccessHandler(function (res) {
        hasLoadedOnce = true;
        bankCache = (res && (res.questionBank || res.bank || [])) || [];
        classesCache = (res && Array.isArray(res.classes))
          ? res.classes.map(function (c) { return typeof c === 'string' ? c : (c.class_name || c.className || ''); }).filter(Boolean)
          : [];
        ['ejj-pa-cls', 'ejj-pa-ecls'].forEach(function (id) {
          var sel = document.getElementById(id);
          if (!sel) return;
          var prev = sel.value;
          sel.innerHTML = (id === 'ejj-pa-cls' ? '<option value="All">All Classes</option>' : '<option value="">Select Class</option>') +
            classesCache.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
          if (prev) sel.value = prev;
        });
        renderBankList();
        renderCart();
      })
      .getAdminExamCenterData();
  }

  function mount() {
    var oldCard = findQuestionBankSubtabContainer();
    if (!oldCard) return;
    if (document.getElementById('ejj-phase-a-root')) {
      oldCard.style.display = 'none';
      return;
    }
    injectStyles();

    var root = document.createElement('div');
    root.id = 'ejj-phase-a-root';
    root.className = 'ejj-pa-wrap';
    root.innerHTML =
      '<div class="ejj-pa-topbar">' +
        '<div>' +
          '<div style="font-size:18px;font-weight:900;color:#0f172a;">Question Bank &amp; Exam Builder</div>' +
          '<div style="font-size:12px;color:#64748b;">Pick items across any Model Question or Topic into the Exam Cart, preview exact Student Portal view, then Publish or Schedule.</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="ejj-pa-add-btn" class="ejj-pa-btn" style="background:#4f46e5;color:#fff;">+ Add Question</button>' +
          '<button type="button" id="ejj-pa-cart-top-btn" class="ejj-pa-btn" style="background:#059669;color:#fff;">Exam Cart (0)</button>' +
        '</div>' +
      '</div>' +

      '<div class="ejj-pa-filters">' +
        '<input id="ejj-pa-search" type="search" class="ejj-pa-inp" placeholder="Search questions, passages, topics..." />' +
        '<select id="ejj-pa-cls" class="ejj-pa-inp"><option value="All">All Classes</option></select>' +
        '<select id="ejj-pa-topic" class="ejj-pa-inp"><option value="All">All Topics</option>' + TOPICS.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('') + '</select>' +
        '<select id="ejj-pa-type" class="ejj-pa-inp">' +
          '<option value="All">Type: All</option>' +
          '<option value="MCQ">OMR MCQ</option>' +
          '<option value="WORDBOX">Word Box Table</option>' +
          '<option value="WRITTEN">Written</option>' +
        '</select>' +
        '<button type="button" id="ejj-pa-refresh" class="ejj-pa-btn" style="background:#f1f5f9;color:#334155;">Refresh</button>' +
      '</div>' +

      '<div class="ejj-pa-grid">' +
        '<div id="ejj-pa-bank-list"></div>' +
        '<div class="ejj-pa-cart">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
            '<div style="font-size:14px;font-weight:800;color:#0f172a;">Exam Cart</div>' +
            '<div id="ejj-pa-cart-count" style="font-size:11.5px;font-weight:800;color:#065f46;">0 selected • 0 Marks</div>' +
          '</div>' +
          '<div id="ejj-pa-cart-list" style="max-height:290px;overflow-y:auto;margin-bottom:10px;"></div>' +
          '<div style="display:flex;flex-direction:column;gap:7px;border-top:1px solid #e2e8f0;padding-top:10px;">' +
            '<input id="ejj-pa-etitle" class="ejj-pa-inp" placeholder="Exam Title (e.g., Model Test 06)" />' +
            '<div style="display:grid;grid-template-columns:1fr 90px;gap:6px;">' +
              '<select id="ejj-pa-ecls" class="ejj-pa-inp"><option value="">Select Class</option></select>' +
              '<input id="ejj-pa-edur" type="number" min="1" value="40" class="ejj-pa-inp" title="Duration (min)" />' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
              '<div><label style="font-size:10px;font-weight:700;color:#64748b;">START (OPT)</label><input id="ejj-pa-estart" type="datetime-local" class="ejj-pa-inp" style="padding:5px 6px;font-size:11px;" /></div>' +
              '<div><label style="font-size:10px;font-weight:700;color:#64748b;">END (OPT)</label><input id="ejj-pa-eend" type="datetime-local" class="ejj-pa-inp" style="padding:5px 6px;font-size:11px;" /></div>' +
            '</div>' +
            '<div id="ejj-pa-cart-status" style="font-size:11.5px;font-weight:700;min-height:14px;"></div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
              '<button type="button" id="ejj-pa-preview" class="ejj-pa-btn" style="justify-content:center;background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;">Preview Paper</button>' +
              '<button type="button" id="ejj-pa-copy" class="ejj-pa-btn" style="justify-content:center;background:#eef2ff;color:#3730a3;">Copy Word</button>' +
            '</div>' +
            '<button type="button" id="ejj-pa-publish" class="ejj-pa-btn" style="justify-content:center;background:#065f46;color:#fff;width:100%;">Publish / Schedule</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Replace the old cluttered Saved Question Bank visually with ONE clean workspace (zero data loss!)
    oldCard.parentNode.insertBefore(root, oldCard);
    oldCard.style.display = 'none';

    document.getElementById('ejj-pa-add-btn').onclick = openAddModal;
    document.getElementById('ejj-pa-cart-top-btn').onclick = function () {
      var c = document.querySelector('.ejj-pa-cart');
      if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    document.getElementById('ejj-pa-refresh').onclick = loadBankData;
    document.getElementById('ejj-pa-search').oninput = renderBankList;
    document.getElementById('ejj-pa-cls').onchange = renderBankList;
    document.getElementById('ejj-pa-topic').onchange = renderBankList;
    document.getElementById('ejj-pa-type').onchange = renderBankList;
    document.getElementById('ejj-pa-preview').onclick = openPreviewModal;
    document.getElementById('ejj-pa-copy').onclick = copyWordFromCart;
    document.getElementById('ejj-pa-publish').onclick = publishFromCart;

    root.addEventListener('change', function (ev) {
      var cm = ev.target.closest('[data-cmark]');
      if (cm) {
        var ci = Number(cm.getAttribute('data-cmark'));
        if (cartItems[ci]) cartItems[ci].marks = Number(cm.value || 0);
        renderCart();
        return;
      }
      var chk = ev.target.closest('[data-paact="chk"]');
      if (chk) {
        var uid = chk.getAttribute('data-uid');
        var bid = chk.getAttribute('data-bid');
        if (chk.checked) {
          if (!inCart(uid)) {
            var it = findItemByUid(bid, uid);
            if (it) cartItems.push(it);
          }
        } else {
          cartItems = cartItems.filter(function (x) { return x.uid !== uid; });
        }
        renderCart();
        renderBankList();
      }
    });

    root.addEventListener('click', function (ev) {
      var mv = ev.target.closest('[data-cmv]');
      if (mv) {
        var idx = Number(mv.getAttribute('data-cidx'));
        var act = mv.getAttribute('data-cmv');
        if (act === 'rm') cartItems.splice(idx, 1);
        else if (act === 'up' && idx > 0) { var t = cartItems[idx - 1]; cartItems[idx - 1] = cartItems[idx]; cartItems[idx] = t; }
        else if (act === 'dn' && idx < cartItems.length - 1) { var t2 = cartItems[idx + 1]; cartItems[idx + 1] = cartItems[idx]; cartItems[idx] = t2; }
        renderCart();
        renderBankList();
        return;
      }

      var b = ev.target.closest('[data-paact]');
      if (!b) return;
      var a = b.getAttribute('data-paact');
      var bid = b.getAttribute('data-bid');
      if (a === 'chk') return;
      if (a === 'expand') {
        if (ev.target.closest('[data-paact="del"]')) return;
        expandedMap[bid] = !expandedMap[bid];
        renderBankList();
      } else if (a === 'selall' || a === 'clrall') {
        var row = bankCache.find(function (r) { return String(r.bank_id || r.bankId) === bid; });
        if (!row) return;
        var flat = flattenBankRow(row);
        if (a === 'selall') {
          flat.items.forEach(function (it) { if (!inCart(it.uid)) cartItems.push(it); });
        } else {
          var ids = flat.items.map(function (it) { return it.uid; });
          cartItems = cartItems.filter(function (x) { return ids.indexOf(x.uid) === -1; });
        }
        renderCart();
        renderBankList();
      } else if (a === 'del') {
        ev.stopPropagation();
        if (b.getAttribute('data-cf') !== '1') {
          b.setAttribute('data-cf', '1'); b.textContent = 'Confirm?'; b.style.background = '#dc2626'; b.style.color = '#fff';
          setTimeout(function () {
            if (b.getAttribute('data-cf') === '1') {
              b.setAttribute('data-cf', '0'); b.textContent = 'Delete'; b.style.background = '#fee2e2'; b.style.color = '#b91c1c';
            }
          }, 4000);
          return;
        }
        window.google.script.run.withSuccessHandler(function () {
          cartItems = cartItems.filter(function (x) { return String(x.uid).indexOf(bid + '__') !== 0; });
          loadBankData();
        }).deleteQuestionBankItem(bid);
      }
    });

    loadBankData();
  }

  setInterval(mount, 850);
})();
</script>
<!-- EJJ_PHASE_A_QBANK_END -->
`;

html = html.trimEnd() + '\n' + phaseABlock;
fs.writeFileSync(oePath, html, 'utf8');
console.log('PHASE A INSTALLED OK: Unified Question Bank & Exam Builder (no duplicate tables, default collapsed, sticky Exam Cart, OMR MCQ + Word Box HTML Table, exact Preview)');