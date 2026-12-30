const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');
html = html.replace(/\n*<!-- EJJ_QBANK_PRO_START -->[\s\S]*?<!-- EJJ_QBANK_PRO_END -->\n*/g, '\n');

const qbankBlock = String.raw`
<!-- EJJ_QBANK_PRO_START -->
<script id="ejj-qbank-pro-v3">
(function () {
  var TOPICS = [
    'All Topics',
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
  var activeTopic = 'All Topics';
  var selectedQs = [];
  var checkedSubMap = {};
  var expandedBankMap = {};

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function alphaLabel(i) {
    var letters = 'abcdefghijklmnopqrstuvwxyz';
    return i < 26 ? letters[i] : ('a' + (i - 25));
  }

  function extractTopic(row) {
    var subj = String(row.subject || '');
    if (subj.indexOf('•') > -1) return subj.split('•').slice(1).join('•').trim();
    if (Array.isArray(row.questions_json) && row.questions_json[0] && row.questions_json[0].topic) {
      return String(row.questions_json[0].topic).trim();
    }
    return 'Full Exam / Other';
  }

  // Normalize single-line Word pastes into structured lines
  function normalizeWordText(raw) {
    var t = String(raw || '').replace(/\r/g, '');
    // Replace bullet/marker before Extra/More Questions with newline
    t = t.replace(/\s*[■●•◆▶\*]*\s*(Extra\s+Questions?|More\s+Questions?)\s*/gi, '\n$1\n');
    // Put newline before section headers if pasted inline
    t = t.replace(/\s+(\d+\.\s*(?:\(?\s*Or\s*\)?[\.\:\-]?\s*)?(?:Choose|Fill|Write\s+True|True\s*\/?\s*False|Answer\s+the|Match|Rearrange|Make\s+sentences|Read\s+the|Complete|Change))/gi, '\n$1');
    // Put newline before sub-question markers (a), (b), ... (z) when preceded by space/punctuation
    t = t.replace(/([\.?!\)\]\d\w])\s+\(([a-z])\)\s+(?=[A-Z0-9"'])/g, '$1\n($2) ');
    // Also handle start-of-string/after-marks like "1×5=5 (a) Porshi"
    t = t.replace(/(\d\s*[×x\*]\s*\d+\s*=\s*\d+)\s*\(([a-z])\)\s+/gi, '$1\n($2) ');
    return t;
  }

  // Split inline Roman/Letter options: "stem i. opt1 (ii) opt2 iii. opt3 (iv) opt4"
  function extractInlineOptions(stemAndOpts) {
    var s = String(stemAndOpts || '').trim();
    // Match i. / (i) / i) option sequences
    var romanRe = /(?:^|\s)(?:\(i\)|i[\.\)])\s+/i;
    var rm = romanRe.exec(s);
    if (rm) {
      var stem = s.slice(0, rm.index).trim();
      var optBlob = s.slice(rm.index).trim();
      var optRe = /(?:^|\s)(?:\((iv|iii|ii|i)\)|(iv|iii|ii|i)[\.\)])\s+/gi;
      var hits = [];
      var hm;
      while ((hm = optRe.exec(optBlob)) !== null) {
        hits.push({ start: hm.index, end: hm.index + hm[0].length, lbl: (hm[1] || hm[2]).toLowerCase() });
      }
      if (hits.length >= 2) {
        var normOpts = hits.slice(0, 4).map(function (h, idx) {
          var nextStart = (idx + 1 < hits.length) ? hits[idx + 1].start : optBlob.length;
          var clean = optBlob.slice(h.end, nextStart).trim();
          return h.lbl + '. ' + clean;
        });
        return { stem: stem, options: normOpts };
      }
    }
    // Match A) ... B) ... C) ... D) ... inline
    var letterRe = /(?:^|\s)(?:\(?A\)?|A[\.\)])\s+/;
    var lm = letterRe.exec(s);
    if (lm && /\s(?:\(?B\)?|B[\.\)])\s+/.test(s)) {
      var lStem = s.slice(0, lm.index).trim();
      var lBlob = s.slice(lm.index).trim();
      var lParts = lBlob.split(/\s*(?=(?:\(?[A-D]\)|[A-D][\.\)])\s+)/)
        .map(function (p) { return p.trim(); })
        .filter(Boolean);
      if (lParts.length >= 2) {
        var normL = lParts.slice(0, 4).map(function (p, idx) {
          var lbs = ['A', 'B', 'C', 'D'];
          var clean = p.replace(/^(?:\(?[A-D]\)|[A-D][\.\)])\s*/, '').trim();
          return (lbs[idx] || String(idx + 1)) + ') ' + clean;
        });
        return { stem: lStem, options: normL };
      }
    }
    return { stem: s, options: [] };
  }

  function parseBulkMcq(rawText, defaultMarks) {
    var blocks = String(rawText || '').trim().split(/\n\s*\n+/).filter(Boolean);
    var out = [];
    blocks.forEach(function (blk) {
      var lines = blk.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      var qLines = [], opts = [], ans = '';
      lines.forEach(function (ln) {
        var am = ln.match(/^(?:ans(?:wer)?|উত্তর)\s*[:=-]\s*(.+)$/i);
        if (am) { ans = am[1].trim(); return; }
        var om = ln.match(/^[\(\[]?([A-Da-dক-ঘ]|iv|iii|ii|i)[\)\]\.\-]\s*(.+)$/i);
        if (om && opts.length < 4 && qLines.length > 0) {
          opts.push(om[1] + ') ' + om[2].trim());
          return;
        }
        qLines.push(ln);
      });
      var rawQ = qLines.join('\n').trim();
      if (!opts.length) {
        var inl = extractInlineOptions(rawQ);
        if (inl.options.length >= 2) {
          rawQ = inl.stem;
          opts = inl.options;
        }
      }
      if (rawQ) {
        var isMcq = opts.length >= 2;
        out.push({
          type: isMcq ? 'MCQ' : 'Written',
          text: rawQ,
          question: rawQ,
          options: opts,
          answer: ans,
          marks: defaultMarks
        });
      }
    });
    return out;
  }

  function parseBulkWritten(rawText, defaultMarks) {
    var blocks = String(rawText || '').split(/\n\s*---+\s*\n/).map(function (b) { return b.trim(); }).filter(Boolean);
    return blocks.map(function (blk) {
      var ans = '';
      var qBody = blk;
      var am = blk.match(/(?:^|\n)(?:ans(?:wer)?|উত্তর)\s*[:=-]\s*([\s\S]+)$/i);
      if (am) {
        ans = am[1].trim();
        qBody = blk.slice(0, am.index).trim();
      }
      return {
        type: 'Written',
        text: qBody,
        question: qBody,
        options: [],
        answer: ans,
        marks: defaultMarks
      };
    });
  }

  function isSectionHeader(ln) {
    return /^(?:Q(?:uestion)?\s*\d+[\.\:\-]|\d+\.\s*(?:\(?\s*Or\s*\)?[\.\:\-]?\s*)?(?:Choose|Fill|Write\s+True|True\s*\/?\s*False|Answer\s+the|Match|Rearrange|Make\s+sentences|Read\s+the|Complete|Change)|(?:Or|OR)[\.\:\-]?\s*(?:Fill|Choose|Write|Answer|Match))/i.test(ln);
  }

  function isExtraMarker(ln) {
    return /^[■●•◆▶\*]*\s*(?:Extra|More)\s+(?:Questions?|MCQs?|Practice|Items?)\s*$/i.test(ln);
  }

  function detectSectionType(title) {
    var t = String(title || '').toLowerCase();
    if (t.indexOf('choose') > -1 || t.indexOf('mcq') > -1 || t.indexOf('multiple choice') > -1 || t.indexOf('best answer') > -1 || t.indexOf('correct answer') > -1) return 'mcq';
    if (t.indexOf('true') > -1 && t.indexOf('false') > -1) return 'tf';
    if (t.indexOf('fill in') > -1 || t.indexOf('box') > -1 || t.indexOf('gaps') > -1) return 'fill';
    if (t.indexOf('answer the') > -1 || t.indexOf('short question') > -1) return 'short';
    return 'model_section';
  }

  function parseModelQuestion(rawText, defaultMarks, wordBoxInput) {
    var normalized = normalizeWordText(rawText);
    var lines = normalized.split('\n');
    var passageLines = [];
    var sections = [];
    var curSec = null;
    var curSub = null;
    var sawSection = false;
    var autoBox = String(wordBoxInput || '').trim();

    function finalizeSub(sub, sec) {
      var full = sub.lines.join('\n').trim();
      var opts = Array.isArray(sub.options) ? sub.options.slice() : [];
      var stem = full;
      if (sec.secType === 'mcq' && opts.length < 2) {
        var ex = extractInlineOptions(full);
        if (ex.options.length >= 2) {
          stem = ex.stem;
          opts = ex.options;
        }
      }
      return {
        label: sub.label,
        text: stem,
        options: opts,
        answer: sub.answer || '',
        marks: sec.secType === 'mcq' || sec.secType === 'tf' || sec.secType === 'fill' ? 1 : Number(sub.marks || 2)
      };
    }

    function flushSub() {
      if (curSub && curSec) {
        var fin = finalizeSub(curSub, curSec);
        if (fin.text) curSec.subItems.push(fin);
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

      // Ignore visual marker lines like "Extra Questions" inside the SAME section (keep adding (f), (g)...!)
      if (isExtraMarker(ln)) {
        if (curSub && curSec) {
          // If the next line starts with i. options (like Screenshot 2 where Extra Questions landed between (e) stem and its i. options), keep curSub open!
          var nextLn = (lines[i + 1] || '').trim();
          if (!/^(?:\(?i\)?|i[\.\)])\s+/i.test(nextLn)) {
            flushSub();
          }
        }
        continue;
      }

      if (isSectionHeader(ln)) {
        flushSec();
        sawSection = true;
        curSec = {
          heading: ln,
          secType: detectSectionType(ln),
          wordBox: '',
          rawLines: [],
          subItems: []
        };
        continue;
      }

      if (!sawSection) {
        passageLines.push(ln);
        continue;
      }

      if (curSec && curSec.secType === 'fill' && !curSec.wordBox && curSec.subItems.length === 0) {
        var boxPrefix = ln.match(/^(?:word\s*box|clues?|box)\s*[:=-]\s*(.+)$/i);
        if (boxPrefix) {
          curSec.wordBox = boxPrefix[1].trim();
          continue;
        }
        if (ln.indexOf('|') > -1 || ln.indexOf('\t') > -1) {
          curSec.wordBox = (curSec.wordBox ? (curSec.wordBox + ' | ') : '') + ln.replace(/\t+/g, ' | ').trim();
          continue;
        }
      }

      // Check for Roman option line inside MCQ (e.g. "i. opt1 (ii) opt2..." OR single option line "(ii) ...")
      if (curSec && curSec.secType === 'mcq' && curSub && curSub.options.length < 4 && /^(?:\(?(?:iv|iii|ii|i)\)|(?:iv|iii|ii|i)[\.\)])\s+/i.test(ln)) {
        var isNewSubI = /^\(i\)\s+[A-Z]/.test(ln) && curSub.label === 'h' && curSub.options.length >= 2;
        if (!isNewSubI) {
          var exLine = extractInlineOptions(ln);
          if (exLine.options.length >= 2) {
            curSub.options = curSub.options.concat(exLine.options).slice(0, 4);
            continue;
          }
          // Single-line option like "i. wash block..."
          if (curSub.options.length === 0 && /^(?:\(?i\)|i[\.\)])\s+/i.test(ln)) {
            curSub.options.push(ln);
            continue;
          }
          if (/^(?:\(?(?:iv|iii|ii)\)|(?:iv|iii|ii)[\.\)])\s+/i.test(ln)) {
            var optRe2 = /(?:^|\s)(?:\((iv|iii|ii|i)\)|(iv|iii|ii|i)[\.\)])\s+/gi;
            var h2 = [], m2;
            while ((m2 = optRe2.exec(ln)) !== null) {
              h2.push({ start: m2.index, end: m2.index + m2[0].length, lbl: (m2[1] || m2[2]).toLowerCase() });
            }
            if (h2.length >= 2) {
              h2.forEach(function (hh, idx2) {
                var ns = (idx2 + 1 < h2.length) ? h2[idx2 + 1].start : ln.length;
                curSub.options.push(hh.lbl + '. ' + ln.slice(hh.end, ns).trim());
              });
              curSub.options = curSub.options.slice(0, 4);
            } else {
              curSub.options.push(ln);
            }
            continue;
          }
        }
      }

      // Detect sub-item start: (a) ..., a. ..., a) ... (never match standalone "i. opt" when curSub has no options yet!)
      var subMatch = ln.match(/^[\(\[]?([a-z])[\)\]\.]\s+(.+)$/);
      if (subMatch && curSec && curSec.secType === 'mcq' && subMatch[1].toLowerCase() === 'i' && curSub && curSub.options.length === 0) {
        curSub.lines.push(ln);
        continue;
      }
      if (subMatch) {
        flushSub();
        curSub = {
          label: subMatch[1].toLowerCase(),
          lines: [subMatch[2].trim()],
          options: [],
          answer: ''
        };
        continue;
      }

      var ansMatch = ln.match(/^(?:ans(?:wer)?|উত্তর)\s*[:=-]\s*(.+)$/i);
      if (ansMatch && curSub) {
        curSub.answer = ansMatch[1].trim();
        continue;
      }

      if (curSub) {
        curSub.lines.push(ln);
      } else if (curSec) {
        curSec.rawLines.push(ln);
      }
    }
    flushSec();

    if (autoBox) {
      var applied = false;
      sections.forEach(function (sec) {
        if (!applied && sec.secType === 'fill') {
          sec.wordBox = sec.wordBox ? (sec.wordBox + ' | ' + autoBox) : autoBox;
          applied = true;
        }
      });
    }

    var passage = passageLines.join('\n').trim();
    if (!sections.length && passage) {
      sections.push({
        heading: 'Model Question Content',
        secType: 'model_section',
        wordBox: autoBox,
        subItems: [{ label: 'a', text: passage, options: [], answer: '', marks: Number(defaultMarks || 5) }]
      });
      passage = '';
    }

    return sections.map(function (sec, idx) {
      var count = sec.subItems.length || 1;
      var secMarks = sec.secType === 'mcq' ? count : Number(defaultMarks || 5);
      var readableBody = sec.heading + (sec.wordBox ? ('\n[Word Box: ' + sec.wordBox + ']') : '') + '\n' +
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
        text: readableBody,
        question: readableBody,
        subItems: sec.subItems.map(function (s, si) {
          return {
            label: s.label || alphaLabel(si),
            text: s.text,
            options: Array.isArray(s.options) ? s.options : [],
            answer: s.answer || '',
            marks: sec.secType === 'mcq' || sec.secType === 'tf' || sec.secType === 'fill' ? 1 : (Math.max(1, Math.round(secMarks / count)))
          };
        }),
        options: [],
        answer: sec.subItems.map(function (s, si) {
          return s.answer ? ('(' + (s.label || alphaLabel(si)) + ') ' + s.answer) : '';
        }).filter(Boolean).join('; '),
        marks: secMarks
      };
    });
  }

  function findBankMountCard() {
    var examTab = document.querySelector('#tab-onlineexams, [data-tab="onlineexams"]');
    if (!examTab) return null;
    var els = examTab.querySelectorAll('div, section');
    var best = null;
    var bestLen = Infinity;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.id === 'ejj-qbank-pro-root' || el.closest('#ejj-qbank-pro-root')) continue;
      if (el.classList && el.classList.contains('admin-tab-panel')) continue;
      var txt = el.textContent || '';
      if (txt.indexOf('Saved Question Bank') !== -1 && el.querySelector('table')) {
        if (txt.length < bestLen) {
          bestLen = txt.length;
          best = el;
        }
      }
    }
    return best;
  }

  function injectStylesOnce() {
    if (document.getElementById('ejj-qbp-style')) return;
    var st = document.createElement('style');
    st.id = 'ejj-qbp-style';
    st.textContent =
      '.ejj-qbp-root{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:18px 20px;margin-bottom:18px;box-shadow:0 2px 10px rgba(15,23,42,.04);font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;}' +
      '.ejj-qbp-pill{border:1px solid #cbd5e1;background:#f8fafc;color:#334155;border-radius:999px;padding:5px 11px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;}' +
      '.ejj-qbp-pill.active{background:#312e81;border-color:#312e81;color:#fff;}' +
      '.ejj-qbp-inp{width:100%;box-sizing:border-box;padding:8px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:12.5px;background:#f8fafc;color:#0f172a;outline:none;}' +
      '.ejj-qbp-inp:focus{border-color:#4f46e5;background:#fff;box-shadow:0 0 0 3px rgba(79,70,229,.1);}' +
      '.ejj-qbp-btn{border:none;border-radius:9px;padding:8px 14px;font-size:12px;font-weight:700;cursor:pointer;}' +
      '.ejj-qbp-card{border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;background:#fff;margin-top:8px;}' +
      '.ejj-qbp-card.sel{border-color:#059669;background:#ecfdf5;}' +
      '.ejj-sub-row{display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;margin-top:5px;font-size:12px;color:#1e293b;cursor:pointer;}' +
      '.ejj-sub-row:hover{background:#f1f5f9;}' +
      '.ejj-sub-row.checked{background:#ecfdf5;border-color:#059669;}' +
      '.ejj-wordbox{display:flex;flex-wrap:wrap;gap:6px;background:#fefce8;border:1px dashed #eab308;padding:8px;border-radius:8px;margin:6px 0;}' +
      '.ejj-wordchip{background:#fff;border:1px solid #fde047;border-radius:6px;padding:2px 8px;font-size:11.5px;font-weight:700;color:#713f12;}';
    document.head.appendChild(st);
  }

  function renderTopicPills() {
    var box = document.getElementById('ejj-qbp-topics');
    if (!box) return;
    box.innerHTML = TOPICS.map(function (t) {
      var cls = 'ejj-qbp-pill' + (activeTopic === t ? ' active' : '');
      return '<button type="button" class="' + cls + '" data-topic="' + esc(t) + '">' + esc(t) + '</button>';
    }).join('');
  }

  function countCheckedSubItems() {
    return Object.keys(checkedSubMap).filter(function (k) { return checkedSubMap[k]; }).length;
  }

  function updateBuilderBtn() {
    var btn = document.getElementById('ejj-qbp-build-btn');
    if (btn) {
      var n = selectedQs.length;
      btn.textContent = 'Build Exam (' + n + ' selected)';
      btn.style.background = n > 0 ? '#065f46' : '#94a3b8';
      btn.disabled = n === 0;
    }
    var subBar = document.getElementById('ejj-qbp-subbar');
    var subCnt = countCheckedSubItems();
    if (subBar) {
      subBar.style.display = subCnt > 0 ? 'flex' : 'none';
      var lbl = document.getElementById('ejj-qbp-subbar-txt');
      if (lbl) lbl.textContent = subCnt + ' sub-item(s) checked across Model Questions';
    }
  }

  function renderWordBoxHtml(wb) {
    if (!wb) return '';
    var words = String(wb).split(/[|,\t]+/).map(function (w) { return w.trim(); }).filter(Boolean);
    if (!words.length) return '';
    return '<div class="ejj-wordbox">' + words.map(function (w) {
      return '<span class="ejj-wordchip">' + esc(w) + '</span>';
    }).join('') + '</div>';
  }

  function renderBankList() {
    var listEl = document.getElementById('ejj-qbp-list');
    var cntEl = document.getElementById('ejj-qbp-count');
    if (!listEl) return;
    var q = (document.getElementById('ejj-qbp-search') && document.getElementById('ejj-qbp-search').value || '').toLowerCase().trim();
    var cf = (document.getElementById('ejj-qbp-filter-class') && document.getElementById('ejj-qbp-filter-class').value) || 'All';

    var filtered = bankCache.filter(function (row) {
      var tp = extractTopic(row);
      var mTopic = activeTopic === 'All Topics' || tp.toLowerCase() === activeTopic.toLowerCase();
      var mClass = cf === 'All' || String(row.class || '').toLowerCase() === cf.toLowerCase() || String(row.class || '').toLowerCase() === 'all';
      var blob = (String(row.title || '') + ' ' + tp + ' ' + JSON.stringify(row.questions_json || [])).toLowerCase();
      var mQ = !q || blob.indexOf(q) > -1;
      return mTopic && mClass && mQ;
    });

    if (cntEl) cntEl.textContent = String(filtered.length);
    if (!filtered.length) {
      listEl.innerHTML = '<div style="font-size:12.5px;color:#94a3b8;padding:12px 0;">No questions found. Click <b>+ Add / Bulk Paste</b> to add Model Questions, Grammar, Written, or MCQ questions.</div>';
      return;
    }

    listEl.innerHTML = filtered.map(function (row) {
      var tp = extractTopic(row);
      var qs = Array.isArray(row.questions_json) ? row.questions_json : [];
      var bid = String(row.bank_id || row.bankId || '');
      var isModel = qs.some(function (x) { return x && Array.isArray(x.subItems) && x.subItems.length > 0; });
      var isExpanded = expandedBankMap[bid] !== false;

      var itemsHtml = '';
      if (isModel && !isExpanded) {
        var totalSubs = qs.reduce(function (s, x) { return s + (x && Array.isArray(x.subItems) ? x.subItems.length : 1); }, 0);
        itemsHtml = '<div style="font-size:12px;color:#64748b;padding:6px 2px;">Collapsed — ' + qs.length + ' section(s), ' + totalSubs + ' pickable sub-item(s). Click <b>Expand Sub-Items</b>.</div>';
      } else {
        itemsHtml = qs.map(function (item, qi) {
          var uid = bid + '__' + qi;
          var selIdx = selectedQs.findIndex(function (s) { return s.uid === uid || String(s.uid || '').indexOf(uid + '__s') === 0; });
          var hasSubs = item && Array.isArray(item.subItems) && item.subItems.length > 0;
          var mk = (item && item.marks) ? item.marks : (item && (item.type === 'MCQ' || item.type === 'mcq') ? 1 : 5);

          if (hasSubs) {
            var passageHtml = item.passage
              ? '<div style="background:#eef2ff;border-left:3px solid #4f46e5;padding:7px 10px;border-radius:6px;font-size:11.8px;color:#1e1b4b;white-space:pre-wrap;margin-bottom:7px;"><b>Passage:</b>\n' + esc(item.passage.length > 420 ? item.passage.slice(0, 420) + '...' : item.passage) + '</div>'
              : '';
            var wbHtml = renderWordBoxHtml(item.wordBox);
            var subRowsHtml = item.subItems.map(function (sub, si) {
              var subKey = bid + '__' + qi + '__' + si;
              var isChk = Boolean(checkedSubMap[subKey]);
              var optsTxt = (sub.options && sub.options.length)
                ? ('<div style="color:#065f46;font-size:11px;font-weight:700;margin-top:3px;">&#9675; ' + esc(sub.options.join('   ○ ')) + '</div>')
                : '';
              return '<label class="ejj-sub-row' + (isChk ? ' checked' : '') + '">' +
                '<input type="checkbox" data-qact="chksub" data-subkey="' + esc(subKey) + '"' + (isChk ? ' checked' : '') + ' style="margin-top:2px;accent-color:#059669;" />' +
                '<div style="flex:1;">' +
                  '<span style="font-weight:800;color:#312e81;">(' + esc(sub.label || alphaLabel(si)) + ')</span> ' +
                  '<span>' + esc(sub.text) + '</span>' +
                  optsTxt +
                '</div>' +
                '<span style="font-size:10.5px;color:' + (sub.options && sub.options.length ? '#065f46' : '#64748b') + ';font-weight:800;white-space:nowrap;">' + (sub.options && sub.options.length ? 'OMR ' : '') + esc(sub.marks || 1) + 'm</span>' +
              '</label>';
            }).join('');

            return '<div class="ejj-qbp-card">' +
              passageHtml +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">' +
                '<div style="font-size:12.5px;font-weight:800;color:#0f172a;">' + esc(item.heading || item.label || ('Section ' + (qi + 1))) + ' <span style="font-size:11px;font-weight:600;color:#64748b;">(' + item.subItems.length + ' items)</span></div>' +
                '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                  '<button type="button" class="ejj-qbp-btn" data-qact="selallsec" data-bid="' + esc(bid) + '" data-qi="' + qi + '" style="padding:4px 9px;font-size:11px;background:#eef2ff;color:#3730a3;">Check All</button>' +
                  '<button type="button" class="ejj-qbp-btn" data-qact="clrsec" data-bid="' + esc(bid) + '" data-qi="' + qi + '" style="padding:4px 9px;font-size:11px;background:#f1f5f9;color:#475569;">Clear</button>' +
                  '<button type="button" class="ejj-qbp-btn" data-qact="toggle" data-bid="' + esc(bid) + '" data-qi="' + qi + '" style="padding:4px 9px;font-size:11px;background:' + (selIdx > -1 ? '#065f46' : '#ecfdf5') + ';color:' + (selIdx > -1 ? '#fff' : '#065f46') + ';">' + (selIdx > -1 ? '&#10003; Added (Remove)' : '+ Add Section') + '</button>' +
                '</div>' +
              '</div>' +
              wbHtml +
              subRowsHtml +
            '</div>';
          }

          var qTxt = typeof item === 'string' ? item : (item.text || item.question || item.prompt || '');
          var preview = qTxt.length > 210 ? qTxt.slice(0, 210) + '...' : qTxt;
          var isMcqCard = item && Array.isArray(item.options) && item.options.length >= 2;
          return '<div class="ejj-qbp-card' + (selIdx > -1 ? ' sel' : '') + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
              '<div style="flex:1;min-width:220px;">' +
                '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:4px;">' +
                  '<span style="background:#e0e7ff;color:#3730a3;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;">' + esc(tp) + '</span>' +
                  '<span style="background:' + (isMcqCard ? '#d1fae5' : '#f1f5f9') + ';color:' + (isMcqCard ? '#065f46' : '#475569') + ';padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;">' + (isMcqCard ? 'OMR MCQ' : 'Written') + '</span>' +
                  '<span style="background:#fef3c7;color:#92400e;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;">' + esc(mk) + ' marks</span>' +
                '</div>' +
                '<div style="font-size:12.5px;color:#0f172a;white-space:pre-wrap;line-height:1.45;">' + esc(preview || row.title || 'Question Item') + '</div>' +
                (isMcqCard ? ('<div style="font-size:11px;color:#065f46;font-weight:700;margin-top:4px;">&#9675; ' + esc(item.options.join('   ○ ')) + '</div>') : '') +
              '</div>' +
              '<div style="display:flex;gap:5px;align-items:center;">' +
                '<button type="button" class="ejj-qbp-btn" data-qact="toggle" data-bid="' + esc(bid) + '" data-qi="' + qi + '" style="background:' + (selIdx > -1 ? '#065f46' : '#eef2ff') + ';color:' + (selIdx > -1 ? '#fff' : '#3730a3') + ';">' +
                  (selIdx > -1 ? ('&#10003; Added (Q' + (selIdx + 1) + ')') : '+ Add to Exam') +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      return '<div style="border:1px solid #cbd5e1;border-radius:14px;padding:12px 14px;background:#f8fafc;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
            '<span style="font-size:13.5px;font-weight:800;color:#0f172a;">' + esc(row.title || tp) + '</span>' +
            '<span style="background:' + (isModel ? '#dbeafe' : '#f1f5f9') + ';color:' + (isModel ? '#1e40af' : '#475569') + ';padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;">' + esc(isModel ? 'Model Question' : tp) + '</span>' +
            '<span style="font-weight:600;color:#64748b;font-size:11.5px;">(' + qs.length + ' ' + (isModel ? 'section' : 'item') + (qs.length === 1 ? '' : 's') + ')</span>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            (isModel ? '<button type="button" data-qact="expand" data-bid="' + esc(bid) + '" style="padding:4px 9px;border-radius:7px;background:#e0e7ff;color:#3730a3;border:none;font-size:11px;font-weight:700;cursor:pointer;">' + (isExpanded ? 'Collapse' : 'Expand Sub-Items') + '</button>' : '') +
            (row.pdf_url ? '<a href="' + esc(row.pdf_url) + '" target="_blank" style="padding:4px 9px;border-radius:7px;background:#e0e7ff;color:#3730a3;font-size:11px;font-weight:700;text-decoration:none;">PDF</a>' : '') +
            '<button type="button" data-qact="delbank" data-bid="' + esc(bid) + '" style="padding:4px 9px;border-radius:7px;background:#fee2e2;color:#b91c1c;border:none;font-size:11px;font-weight:700;cursor:pointer;">Delete Set</button>' +
          '</div>' +
        '</div>' +
        itemsHtml +
      '</div>';
    }).join('');
  }

  // Convert section/sub-items into Student Portal-compatible OMR MCQ or Written items!
  function addWholeSectionToExam(row, sec, uid) {
    if (Array.isArray(sec.subItems) && sec.subItems.length > 0 && sec.secType === 'mcq') {
      sec.subItems.forEach(function (sub, si) {
        var opts = Array.isArray(sub.options) ? sub.options : [];
        var isMcq = opts.length >= 2;
        selectedQs.push({
          uid: uid + '__s' + si,
          topic: extractTopic(row),
          type: isMcq ? 'MCQ' : 'Written',
          text: sub.text,
          question: sub.text,
          options: opts,
          answer: sub.answer || '',
          marks: Number(sub.marks || 1)
        });
      });
      return;
    }
    var txt = String(sec.text || sec.question || '').trim();
    var opts = Array.isArray(sec.options) ? sec.options : [];
    var isMcqItem = opts.length >= 2;
    selectedQs.push({
      uid: uid,
      topic: extractTopic(row),
      type: isMcqItem ? 'MCQ' : 'Written',
      text: txt,
      question: txt,
      options: opts,
      answer: sec.answer || '',
      marks: Number(sec.marks || (isMcqItem ? 1 : 5))
    });
  }

  function addCheckedSubItemsToExam(groupByType) {
    var keys = Object.keys(checkedSubMap).filter(function (k) { return checkedSubMap[k]; });
    if (!keys.length) return;

    var picked = [];
    keys.forEach(function (k) {
      var parts = k.split('__');
      var bid = parts[0], qi = Number(parts[1]), si = Number(parts[2]);
      var row = bankCache.find(function (r) { return String(r.bank_id || r.bankId) === bid; });
      if (!row || !Array.isArray(row.questions_json) || !row.questions_json[qi]) return;
      var sec = row.questions_json[qi];
      if (!Array.isArray(sec.subItems) || !sec.subItems[si]) return;
      var sub = sec.subItems[si];
      picked.push({
        sourceTitle: row.title || 'Model Question',
        topic: extractTopic(row),
        secType: sec.secType || 'model_section',
        heading: sec.heading || 'Questions',
        wordBox: sec.wordBox || '',
        text: sub.text,
        options: Array.isArray(sub.options) ? sub.options : [],
        answer: sub.answer || '',
        marks: Number(sub.marks || 1)
      });
    });

    if (!picked.length) return;

    var writtenPicked = [];
    picked.forEach(function (p, idx) {
      // ANY item with options ALWAYS becomes an individual interactive OMR MCQ!
      if (p.options && p.options.length >= 2) {
        selectedQs.push({
          uid: 'OMR_' + Date.now() + '_' + idx,
          topic: p.topic,
          type: 'MCQ', // <-- EXACT uppercase so Student Portal shows clickable OMR bubbles!
          text: p.text,
          question: p.text,
          options: p.options,
          answer: p.answer,
          marks: Number(p.marks || 1)
        });
      } else {
        writtenPicked.push(p);
      }
    });

    if (writtenPicked.length) {
      if (groupByType) {
        var groups = {};
        var order = [];
        writtenPicked.forEach(function (p) {
          var gk = p.secType + '::' + (p.wordBox || '');
          if (!groups[gk]) {
            groups[gk] = {
              uid: 'WRT_' + Date.now() + '_' + order.length,
              topic: p.topic,
              secType: p.secType,
              heading: p.heading,
              wordBox: p.wordBox,
              items: []
            };
            order.push(gk);
          }
          groups[gk].items.push(p);
        });
        order.forEach(function (gk) {
          var g = groups[gk];
          var renumbered = g.items.map(function (it, idx) {
            return '(' + alphaLabel(idx) + ') ' + it.text;
          }).join('\n');
          var ans = g.items.map(function (it, idx) {
            return it.answer ? ('(' + alphaLabel(idx) + ') ' + it.answer) : '';
          }).filter(Boolean).join('; ');
          var totalMk = g.items.reduce(function (s, it) { return s + Number(it.marks || 1); }, 0);
          var fullTxt = g.heading + (g.wordBox ? ('\n[Word Box: ' + g.wordBox + ']') : '') + '\n' + renumbered;
          selectedQs.push({
            uid: g.uid,
            topic: g.topic,
            type: 'Written',
            wordBox: g.wordBox,
            text: fullTxt,
            question: fullTxt,
            options: [],
            answer: ans,
            marks: totalMk
          });
        });
      } else {
        writtenPicked.forEach(function (p, idx) {
          selectedQs.push({
            uid: 'SUB_' + Date.now() + '_' + idx,
            topic: p.topic,
            type: 'Written',
            text: p.text,
            question: p.text,
            options: [],
            answer: p.answer,
            marks: p.marks
          });
        });
      }
    }

    checkedSubMap = {};
    updateBuilderBtn();
    renderBankList();
  }

  function loadBankData() {
    if (!window.google || !window.google.script || !window.google.script.run) return;
    window.google.script.run
      .withSuccessHandler(function (res) {
        bankCache = (res && (res.questionBank || res.bank || [])) || [];
        classesCache = (res && Array.isArray(res.classes))
          ? res.classes.map(function (c) { return typeof c === 'string' ? c : (c.class_name || c.className || ''); }).filter(Boolean)
          : [];
        ['ejj-qbp-filter-class', 'ejj-qbp-add-class', 'ejj-bld-class'].forEach(function (id) {
          var sel = document.getElementById(id);
          if (!sel) return;
          var prev = sel.value;
          var first = '<option value="All">All Classes</option>';
          sel.innerHTML = first + classesCache.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
          if (prev) sel.value = prev;
        });
        renderBankList();
      })
      .getAdminExamCenterData();
  }

  function buildPrintableText() {
    var title = (document.getElementById('ejj-bld-title') && document.getElementById('ejj-bld-title').value) || 'Exam Paper';
    var cls = (document.getElementById('ejj-bld-class') && document.getElementById('ejj-bld-class').value) || '';
    var dur = (document.getElementById('ejj-bld-dur') && document.getElementById('ejj-bld-dur').value) || '40';
    var sum = selectedQs.reduce(function (s, q) { return s + Number(q.marks || 0); }, 0);
    var head = title + (cls ? (' | Class: ' + cls) : '') + '\nTime: ' + dur + ' minutes   |   Total Marks: ' + sum + '\n\n';
    return head + selectedQs.map(function (q, i) {
      var opts = (q.options && q.options.length) ? ('\n   ' + q.options.join('   ')) : '';
      return (i + 1) + '. ' + (q.text || q.question) + opts + ' [' + q.marks + 'm]';
    }).join('\n\n');
  }

  function openBuilderModal() {
    var m = document.getElementById('ejj-qbp-builder-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'ejj-qbp-builder-modal';
      m.style.cssText = 'display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.62);align-items:center;justify-content:center;padding:14px;';
      m.innerHTML =
        '<div style="background:#fff;border-radius:16px;width:100%;max-width:880px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;">' +
          '<div style="background:#065f46;color:#fff;padding:13px 18px;display:flex;justify-content:space-between;align-items:center;">' +
            '<div style="font-size:15px;font-weight:800;">Build &amp; Publish Exam Paper (OMR + Written)</div>' +
            '<button type="button" id="ejj-bld-close" style="border:none;background:rgba(255,255,255,.2);color:#fff;width:30px;height:30px;border-radius:8px;font-size:18px;cursor:pointer;">&times;</button>' +
          '</div>' +
          '<div style="padding:16px 18px;overflow-y:auto;flex:1;background:#f8fafc;">' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;background:#fff;padding:12px;border-radius:12px;border:1px solid #e2e8f0;margin-bottom:12px;">' +
              '<div><label style="font-size:10.5px;font-weight:800;color:#475569;">EXAM TITLE *</label><input id="ejj-bld-title" class="ejj-qbp-inp" placeholder="e.g., Model Test 04" /></div>' +
              '<div><label style="font-size:10.5px;font-weight:800;color:#475569;">CLASS *</label><select id="ejj-bld-class" class="ejj-qbp-inp"></select></div>' +
              '<div><label style="font-size:10.5px;font-weight:800;color:#475569;">DURATION (MIN)</label><input id="ejj-bld-dur" type="number" value="40" class="ejj-qbp-inp" /></div>' +
              '<div><label style="font-size:10.5px;font-weight:800;color:#475569;">START TIME (OPT)</label><input id="ejj-bld-start" type="datetime-local" class="ejj-qbp-inp" /></div>' +
              '<div><label style="font-size:10.5px;font-weight:800;color:#475569;">END TIME (OPT)</label><input id="ejj-bld-end" type="datetime-local" class="ejj-qbp-inp" /></div>' +
              '<div><label style="font-size:10.5px;font-weight:800;color:#475569;">INSTRUCTIONS</label><input id="ejj-bld-inst" class="ejj-qbp-inp" value="Answer all questions carefully." /></div>' +
            '</div>' +
            '<div id="ejj-bld-items"></div>' +
          '</div>' +
          '<div style="padding:12px 18px;border-top:1px solid #e2e8f0;background:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
            '<div id="ejj-bld-total" style="font-size:13px;font-weight:800;color:#065f46;"></div>' +
            '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
              '<span id="ejj-bld-status" style="font-size:12px;font-weight:700;"></span>' +
              '<button type="button" id="ejj-bld-copy" class="ejj-qbp-btn" style="background:#e0e7ff;color:#3730a3;">Copy for Word</button>' +
              '<button type="button" id="ejj-bld-publish" class="ejj-qbp-btn" style="background:#065f46;color:#fff;">Publish Exam &amp; Push Alert</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(m);
      document.getElementById('ejj-bld-close').onclick = function () { m.style.display = 'none'; };
      document.getElementById('ejj-bld-publish').onclick = publishBuiltExam;
      document.getElementById('ejj-bld-copy').onclick = function () {
        var txt = buildPrintableText();
        var st = document.getElementById('ejj-bld-status');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            st.style.color = '#3730a3';
            st.textContent = 'Copied clean paper! Paste into Word.';
          });
        }
      };
      var clSel = document.getElementById('ejj-bld-class');
      clSel.innerHTML = classesCache.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    }
    renderBuilderItems();
    m.style.display = 'flex';
  }

  function renderBuilderItems() {
    var box = document.getElementById('ejj-bld-items');
    var totEl = document.getElementById('ejj-bld-total');
    if (!box) return;
    var sum = 0;
    box.innerHTML = selectedQs.map(function (q, i) {
      sum += Number(q.marks || 0);
      var isMcq = q.type === 'MCQ' && q.options && q.options.length >= 2;
      var optsHtml = isMcq
        ? '<div style="margin-top:4px;font-size:11.5px;color:#065f46;font-weight:700;">&#9675; ' + esc(q.options.join('   ○ ')) + '</div>'
        : '';
      return '<div style="background:#fff;border:1px solid ' + (isMcq ? '#a7f3d0' : '#e2e8f0') + ';border-radius:10px;padding:10px 12px;margin-bottom:8px;display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">' +
        '<div style="flex:1;"><div style="font-size:11px;font-weight:800;color:' + (isMcq ? '#065f46' : '#312e81') + ';">Q' + (i + 1) + ' • ' + (isMcq ? 'OMR MCQ' : 'Written Box') + ' • ' + esc(q.topic) + '</div>' +
        '<div style="font-size:12.3px;color:#0f172a;white-space:pre-wrap;margin-top:3px;line-height:1.45;">' + esc(String(q.text || q.question || '')) + '</div>' + optsHtml + '</div>' +
        '<div style="display:flex;gap:4px;align-items:center;">' +
          '<input type="number" min="0" value="' + esc(q.marks) + '" data-bidx="' + i + '" class="ejj-bld-mark ejj-qbp-inp" style="width:60px;padding:4px 6px;" title="Marks" />' +
          '<button type="button" data-bmv="up" data-bidx="' + i + '" style="padding:4px 7px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;cursor:pointer;">&uarr;</button>' +
          '<button type="button" data-bmv="dn" data-bidx="' + i + '" style="padding:4px 7px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;cursor:pointer;">&darr;</button>' +
          '<button type="button" data-bmv="rm" data-bidx="' + i + '" style="padding:4px 7px;border:none;border-radius:6px;background:#fee2e2;color:#b91c1c;cursor:pointer;">&times;</button>' +
        '</div>' +
      '</div>';
    }).join('');
    if (totEl) totEl.textContent = 'Total: ' + selectedQs.length + ' Question(s) • ' + sum + ' Marks';
    box.querySelectorAll('.ejj-bld-mark').forEach(function (inp) {
      inp.oninput = function () {
        var idx = Number(inp.getAttribute('data-bidx'));
        if (selectedQs[idx]) selectedQs[idx].marks = Number(inp.value || 0);
        var newSum = selectedQs.reduce(function (s, x) { return s + Number(x.marks || 0); }, 0);
        if (totEl) totEl.textContent = 'Total: ' + selectedQs.length + ' Question(s) • ' + newSum + ' Marks';
      };
    });
    box.querySelectorAll('[data-bmv]').forEach(function (b) {
      b.onclick = function () {
        var idx = Number(b.getAttribute('data-bidx'));
        var mv = b.getAttribute('data-bmv');
        if (mv === 'rm') selectedQs.splice(idx, 1);
        else if (mv === 'up' && idx > 0) { var t = selectedQs[idx - 1]; selectedQs[idx - 1] = selectedQs[idx]; selectedQs[idx] = t; }
        else if (mv === 'dn' && idx < selectedQs.length - 1) { var t2 = selectedQs[idx + 1]; selectedQs[idx + 1] = selectedQs[idx]; selectedQs[idx] = t2; }
        updateBuilderBtn();
        renderBankList();
        renderBuilderItems();
      };
    });
  }

  function publishBuiltExam() {
    var st = document.getElementById('ejj-bld-status');
    var title = (document.getElementById('ejj-bld-title').value || '').trim();
    var cls = (document.getElementById('ejj-bld-class').value || '').trim();
    if (!title) { st.style.color = '#b91c1c'; st.textContent = 'Enter Exam Title.'; return; }
    if (!cls) { st.style.color = '#b91c1c'; st.textContent = 'Select Class.'; return; }
    if (!selectedQs.length) { st.style.color = '#b91c1c'; st.textContent = 'No questions selected.'; return; }
    var btn = document.getElementById('ejj-bld-publish');
    btn.disabled = true;
    btn.textContent = 'Publishing...';
    st.textContent = '';

    // Guarantee EVERY question carries BOTH text + question + uppercase MCQ/Written type!
    var payloadQs = selectedQs.map(function (q) {
      var isMcq = Array.isArray(q.options) && q.options.length >= 2;
      var body = String(q.text || q.question || '').trim();
      return {
        uid: q.uid,
        topic: q.topic || 'English',
        type: isMcq ? 'MCQ' : 'Written',
        text: body,
        question: body,
        options: isMcq ? q.options : [],
        answer: q.answer || '',
        marks: Number(q.marks || (isMcq ? 1 : 5))
      };
    });

    var sVal = document.getElementById('ejj-bld-start').value;
    var eVal = document.getElementById('ejj-bld-end').value;
    window.google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false;
        btn.textContent = 'Publish Exam & Push Alert';
        st.style.color = '#065f46';
        st.textContent = 'Published! (' + (res.questionCount || payloadQs.length) + ' Qs)';
        selectedQs = [];
        updateBuilderBtn();
        renderBankList();
        setTimeout(function () { document.getElementById('ejj-qbp-builder-modal').style.display = 'none'; }, 900);
      })
      .withFailureHandler(function (err) {
        btn.disabled = false;
        btn.textContent = 'Publish Exam & Push Alert';
        st.style.color = '#b91c1c';
        st.textContent = 'Error: ' + (err && err.message ? err.message : err);
      })
      .publishCustomBuiltExam({
        title: title,
        className: cls,
        subject: 'English',
        durationMin: Number(document.getElementById('ejj-bld-dur').value || 40),
        startTime: sVal ? new Date(sVal).toISOString() : null,
        endTime: eVal ? new Date(eVal).toISOString() : null,
        instructions: document.getElementById('ejj-bld-inst').value || '',
        questions: payloadQs
      });
  }

  function updateParsePreview() {
    var prev = document.getElementById('ejj-qbp-preview');
    if (!prev) return;
    var fmt = document.getElementById('ejj-qbp-add-format').value || 'model_auto';
    var rawText = (document.getElementById('ejj-qbp-add-body').value || '').trim();
    var wb = (document.getElementById('ejj-qbp-add-wordbox') && document.getElementById('ejj-qbp-add-wordbox').value) || '';
    var wbWrap = document.getElementById('ejj-qbp-wordbox-wrap');
    if (wbWrap) wbWrap.style.display = fmt === 'model_auto' ? 'block' : 'none';
    if (!rawText) { prev.innerHTML = ''; return; }

    if (fmt === 'model_auto') {
      var secs = parseModelQuestion(rawText, 5, wb);
      var totalSub = secs.reduce(function (s, x) { return s + (x.subItems ? x.subItems.length : 0); }, 0);
      var totalOmr = secs.reduce(function (s, x) {
        return s + (x.subItems ? x.subItems.filter(function (it) { return it.options && it.options.length >= 2; }).length : 0);
      }, 0);
      prev.innerHTML = '<div style="background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;padding:7px 10px;border-radius:8px;font-size:11.5px;font-weight:700;margin-top:8px;">' +
        'Auto-Split Preview: <b>' + secs.length + ' section(s)</b> • <b>' + totalSub + ' sub-item(s)</b> (' + totalOmr + ' OMR MCQ with clickable bubbles!) — ' +
        secs.map(function (s) { return esc(s.heading.slice(0, 30)) + ' (' + (s.subItems ? s.subItems.length : 0) + ')'; }).join(' • ') +
      '</div>';
    } else if (fmt === 'mcq_bulk') {
      var m = parseBulkMcq(rawText, 1);
      var mOmr = m.filter(function (x) { return x.type === 'MCQ'; }).length;
      prev.innerHTML = '<div style="font-size:11.5px;color:#065f46;font-weight:700;margin-top:6px;">Detected ' + m.length + ' item(s) (' + mOmr + ' clickable OMR MCQ).</div>';
    } else if (fmt === 'written_bulk') {
      var w = parseBulkWritten(rawText, 5);
      prev.innerHTML = '<div style="font-size:11.5px;color:#3730a3;font-weight:700;margin-top:6px;">Detected ' + w.length + ' Written item(s).</div>';
    } else {
      prev.innerHTML = '';
    }
  }

  function saveTopicItem() {
    var st = document.getElementById('ejj-qbp-add-status');
    var title = (document.getElementById('ejj-qbp-add-title').value || '').trim();
    var topic = document.getElementById('ejj-qbp-add-topic').value || 'Model Question';
    var cls = document.getElementById('ejj-qbp-add-class').value || 'All';
    var fmt = document.getElementById('ejj-qbp-add-format').value || 'model_auto';
    var marks = Number(document.getElementById('ejj-qbp-add-marks').value || (fmt === 'mcq_bulk' ? 1 : 5));
    var rawText = (document.getElementById('ejj-qbp-add-body').value || '').trim();
    var wb = (document.getElementById('ejj-qbp-add-wordbox') && document.getElementById('ejj-qbp-add-wordbox').value) || '';
    var ansOpt = (document.getElementById('ejj-qbp-add-ans').value || '').trim();

    if (!rawText) { st.style.color = '#b91c1c'; st.textContent = 'Paste question text first.'; return; }

    var questions = [];
    if (fmt === 'model_auto') questions = parseModelQuestion(rawText, marks, wb);
    else if (fmt === 'mcq_bulk') questions = parseBulkMcq(rawText, marks);
    else if (fmt === 'written_bulk') questions = parseBulkWritten(rawText, marks);
    else questions = [{ type: 'Written', text: rawText, question: rawText, options: [], answer: ansOpt, marks: marks }];

    if (!questions.length) { st.style.color = '#b91c1c'; st.textContent = 'Could not parse any questions.'; return; }

    var btn = document.getElementById('ejj-qbp-add-save');
    btn.disabled = true;
    btn.textContent = 'Saving...';
    st.textContent = '';

    window.google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false;
        btn.textContent = 'Save to Topic Bank';
        document.getElementById('ejj-qbp-add-title').value = '';
        document.getElementById('ejj-qbp-add-body').value = '';
        if (document.getElementById('ejj-qbp-add-wordbox')) document.getElementById('ejj-qbp-add-wordbox').value = '';
        document.getElementById('ejj-qbp-add-ans').value = '';
        var pv = document.getElementById('ejj-qbp-preview');
        if (pv) pv.innerHTML = '';
        st.style.color = '#065f46';
        st.textContent = 'Saved ' + (res.count || questions.length) + ' section(s)/item(s) to ' + topic + '!';
        loadBankData();
      })
      .withFailureHandler(function (err) {
        btn.disabled = false;
        btn.textContent = 'Save to Topic Bank';
        st.style.color = '#b91c1c';
        st.textContent = 'Failed: ' + (err && err.message ? err.message : err);
      })
      .saveTopicBankItem({
        title: title || (topic + ' Set'),
        topic: topic,
        className: cls,
        format: fmt === 'mcq_bulk' ? 'MCQ' : (fmt === 'model_auto' ? 'model_section' : 'Written'),
        questions: questions
      });
  }

  function mountUI() {
    var existingRoot = document.getElementById('ejj-qbank-pro-root');
    if (existingRoot) {
      var hostCheck = findBankMountCard();
      if (hostCheck && hostCheck.contains(existingRoot)) return;
      if (hostCheck) { hostCheck.insertBefore(existingRoot, hostCheck.firstChild); return; }
      return;
    }
    var card = findBankMountCard();
    if (!card) return;
    injectStylesOnce();

    var root = document.createElement('div');
    root.id = 'ejj-qbank-pro-root';
    root.className = 'ejj-qbp-root';
    root.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
        '<div>' +
          '<div style="font-size:16px;font-weight:800;color:#0f172a;">English Model Question &amp; Topic Bank (<span id="ejj-qbp-count">0</span>)</div>' +
          '<div style="font-size:12px;color:#64748b;">Paste from Word (inline or multi-line) — MCQs become real clickable OMR bubbles; Fill in the blanks, T/F &amp; Short Questions stay Written Answer Boxes.</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="ejj-qbp-toggle-add" class="ejj-qbp-btn" style="background:#312e81;color:#fff;">+ Add / Bulk Paste</button>' +
          '<button type="button" id="ejj-qbp-build-btn" class="ejj-qbp-btn" style="background:#94a3b8;color:#fff;" disabled>Build Exam (0 selected)</button>' +
        '</div>' +
      '</div>' +

      '<div id="ejj-qbp-subbar" style="display:none;background:#ecfdf5;border:1px solid #10b981;border-radius:10px;padding:9px 12px;margin-bottom:10px;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<span id="ejj-qbp-subbar-txt" style="font-size:12.5px;font-weight:800;color:#065f46;">0 sub-item(s) checked</span>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button type="button" id="ejj-qbp-add-grouped" class="ejj-qbp-btn" style="background:#065f46;color:#fff;padding:6px 12px;">+ Add to Exam (OMR + Re-numbered Written)</button>' +
          '<button type="button" id="ejj-qbp-add-single" class="ejj-qbp-btn" style="background:#e0e7ff;color:#3730a3;padding:6px 12px;">+ Add Separately</button>' +
          '<button type="button" id="ejj-qbp-clr-sub" class="ejj-qbp-btn" style="background:#f1f5f9;color:#475569;padding:6px 10px;">Clear Checks</button>' +
        '</div>' +
      '</div>' +

      '<div id="ejj-qbp-add-panel" style="display:none;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:14px;margin-bottom:12px;">' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:8px;">' +
          '<input id="ejj-qbp-add-title" class="ejj-qbp-inp" placeholder="Set Title (e.g. Model Question 06)" />' +
          '<select id="ejj-qbp-add-topic" class="ejj-qbp-inp">' + TOPICS.slice(1).map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('') + '</select>' +
          '<select id="ejj-qbp-add-class" class="ejj-qbp-inp"><option value="All">All Classes</option></select>' +
          '<select id="ejj-qbp-add-format" class="ejj-qbp-inp">' +
            '<option value="model_auto">Model Question (Smart Auto-Split)</option>' +
            '<option value="written">Single Written / Grammar</option>' +
            '<option value="written_bulk">Bulk Written (--- separated)</option>' +
            '<option value="mcq_bulk">Bulk MCQ (blank line separated)</option>' +
          '</select>' +
          '<input id="ejj-qbp-add-marks" type="number" min="1" value="5" class="ejj-qbp-inp" placeholder="Marks per section" />' +
        '</div>' +
        '<div id="ejj-qbp-wordbox-wrap" style="margin-bottom:8px;">' +
          '<input id="ejj-qbp-add-wordbox" class="ejj-qbp-inp" placeholder="Optional Word Box for Fill-in-the-blanks (comma or | separated)" />' +
        '</div>' +
        '<textarea id="ejj-qbp-add-body" rows="7" class="ejj-qbp-inp" placeholder="Paste directly from Word — even on one single line! Auto-splits (a), (b), (c)... and extracts i. (ii) iii. (iv) into clickable OMR MCQ options."></textarea>' +
        '<div id="ejj-qbp-preview"></div>' +
        '<input id="ejj-qbp-add-ans" class="ejj-qbp-inp" style="margin-top:8px;" placeholder="Optional Answer Key (for single written item)" />' +
        '<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:8px;">' +
          '<span id="ejj-qbp-add-status" style="font-size:12px;font-weight:700;"></span>' +
          '<button type="button" id="ejj-qbp-add-save" class="ejj-qbp-btn" style="background:#065f46;color:#fff;">Save to Topic Bank</button>' +
        '</div>' +
      '</div>' +

      '<div id="ejj-qbp-topics" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<input id="ejj-qbp-search" type="search" class="ejj-qbp-inp" style="max-width:260px;" placeholder="Search questions, passages, topics..." />' +
        '<select id="ejj-qbp-filter-class" class="ejj-qbp-inp" style="max-width:160px;"><option value="All">All Classes</option></select>' +
        '<button type="button" id="ejj-qbp-refresh" class="ejj-qbp-btn" style="background:#f1f5f9;color:#334155;">Refresh</button>' +
      '</div>' +
      '<div id="ejj-qbp-list"></div>';

    card.insertBefore(root, card.firstChild);
    renderTopicPills();
    updateBuilderBtn();

    document.getElementById('ejj-qbp-toggle-add').onclick = function () {
      var p = document.getElementById('ejj-qbp-add-panel');
      p.style.display = p.style.display === 'none' ? 'block' : 'none';
    };
    document.getElementById('ejj-qbp-add-save').onclick = saveTopicItem;
    document.getElementById('ejj-qbp-build-btn').onclick = openBuilderModal;
    document.getElementById('ejj-qbp-search').oninput = renderBankList;
    document.getElementById('ejj-qbp-filter-class').onchange = renderBankList;
    document.getElementById('ejj-qbp-refresh').onclick = loadBankData;
    document.getElementById('ejj-qbp-add-body').oninput = updateParsePreview;
    document.getElementById('ejj-qbp-add-format').onchange = updateParsePreview;
    document.getElementById('ejj-qbp-add-wordbox').oninput = updateParsePreview;
    document.getElementById('ejj-qbp-add-grouped').onclick = function () { addCheckedSubItemsToExam(true); };
    document.getElementById('ejj-qbp-add-single').onclick = function () { addCheckedSubItemsToExam(false); };
    document.getElementById('ejj-qbp-clr-sub').onclick = function () { checkedSubMap = {}; updateBuilderBtn(); renderBankList(); };

    root.addEventListener('change', function (ev) {
      var chk = ev.target.closest('[data-qact="chksub"]');
      if (!chk) return;
      var sk = chk.getAttribute('data-subkey');
      if (chk.checked) checkedSubMap[sk] = true;
      else delete checkedSubMap[sk];
      var lbl = chk.closest('.ejj-sub-row');
      if (lbl) lbl.classList.toggle('checked', chk.checked);
      updateBuilderBtn();
    });

    root.addEventListener('click', function (ev) {
      var tpBtn = ev.target.closest('[data-topic]');
      if (tpBtn) {
        activeTopic = tpBtn.getAttribute('data-topic') || 'All Topics';
        renderTopicPills();
        renderBankList();
        return;
      }
      var actBtn = ev.target.closest('[data-qact]');
      if (!actBtn) return;
      var act = actBtn.getAttribute('data-qact');
      var bid = actBtn.getAttribute('data-bid');

      if (act === 'chksub') return;

      if (act === 'expand') {
        expandedBankMap[bid] = expandedBankMap[bid] === false ? true : false;
        renderBankList();
      } else if (act === 'selallsec' || act === 'clrsec') {
        var qi2 = Number(actBtn.getAttribute('data-qi'));
        var row2 = bankCache.find(function (r) { return String(r.bank_id || r.bankId) === bid; });
        if (row2 && Array.isArray(row2.questions_json) && row2.questions_json[qi2] && Array.isArray(row2.questions_json[qi2].subItems)) {
          row2.questions_json[qi2].subItems.forEach(function (_, si) {
            var sk = bid + '__' + qi2 + '__' + si;
            if (act === 'selallsec') checkedSubMap[sk] = true;
            else delete checkedSubMap[sk];
          });
          updateBuilderBtn();
          renderBankList();
        }
      } else if (act === 'toggle') {
        var qi = Number(actBtn.getAttribute('data-qi'));
        var uid = bid + '__' + qi;
        var hadAny = selectedQs.some(function (s) { return s.uid === uid || String(s.uid || '').indexOf(uid + '__s') === 0; });
        if (hadAny) {
          selectedQs = selectedQs.filter(function (s) { return s.uid !== uid && String(s.uid || '').indexOf(uid + '__s') !== 0; });
        } else {
          var row = bankCache.find(function (r) { return String(r.bank_id || r.bankId) === bid; });
          if (row && Array.isArray(row.questions_json) && row.questions_json[qi]) {
            addWholeSectionToExam(row, row.questions_json[qi], uid);
          }
        }
        updateBuilderBtn();
        renderBankList();
      } else if (act === 'delbank') {
        if (actBtn.getAttribute('data-cf') !== '1') {
          actBtn.setAttribute('data-cf', '1');
          actBtn.textContent = 'Confirm?';
          actBtn.style.background = '#dc2626';
          actBtn.style.color = '#fff';
          setTimeout(function () {
            if (actBtn.getAttribute('data-cf') === '1') {
              actBtn.setAttribute('data-cf', '0');
              actBtn.textContent = 'Delete Set';
              actBtn.style.background = '#fee2e2';
              actBtn.style.color = '#b91c1c';
            }
          }, 4000);
          return;
        }
        window.google.script.run
          .withSuccessHandler(function () { loadBankData(); })
          .deleteQuestionBankItem(bid);
      }
    });

    loadBankData();
  }

  setInterval(mountUI, 900);
})();
</script>
<!-- EJJ_QBANK_PRO_END -->
`;

html = html.trimEnd() + '\n' + qbankBlock;
fs.writeFileSync(oePath, html, 'utf8');
console.log('PATCHED OK: OnlineExams.html (v3: Inline Word Splitter + Real Clickable OMR MCQ + Written Box Sync)');