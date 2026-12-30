const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');
html = html.replace(/\n*<!-- EJJ_QBANK_PRO_START -->[\s\S]*?<!-- EJJ_QBANK_PRO_END -->\n*/g, '\n');

const qbankBlock = String.raw`
<!-- EJJ_QBANK_PRO_START -->
<script id="ejj-qbank-pro-v1">
(function () {
  var TOPICS = [
    'All Topics',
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
  var selectedQs = []; // [{ uid, title, topic, type, question, options, answer, marks }]

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function extractTopic(row) {
    var subj = String(row.subject || '');
    if (subj.indexOf('•') > -1) return subj.split('•').slice(1).join('•').trim();
    if (Array.isArray(row.questions_json) && row.questions_json[0] && row.questions_json[0].topic) {
      return String(row.questions_json[0].topic).trim();
    }
    return 'Full Exam / Other';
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
        var om = ln.match(/^[\(\[]?([A-Da-dক-ঘ])[\)\]\.\-]\s*(.+)$/);
        if (om && opts.length < 4) { opts.push(om[1].toUpperCase() + ') ' + om[2].trim()); return; }
        qLines.push(ln);
      });
      if (qLines.length) {
        out.push({
          type: 'mcq',
          question: qLines.join('\n'),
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
        type: 'written',
        question: qBody,
        options: [],
        answer: ans,
        marks: defaultMarks
      };
    });
  }

  function findBankMountCard() {
    var cards = document.querySelectorAll('#tab-onlineexams > div, [data-tab="onlineexams"] > div, main div');
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      if (el.id === 'ejj-qbank-pro-root') continue;
      var txt = (el.textContent || '');
      if (txt.indexOf('Saved Question Bank') !== -1 && el.querySelector('table')) {
        return el;
      }
    }
    return null;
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
      '.ejj-qbp-card.sel{border-color:#059669;background:#ecfdf5;}';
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

  function updateBuilderBtn() {
    var btn = document.getElementById('ejj-qbp-build-btn');
    if (!btn) return;
    var n = selectedQs.length;
    btn.textContent = 'Build Exam (' + n + ' selected)';
    btn.style.background = n > 0 ? '#065f46' : '#94a3b8';
    btn.disabled = n === 0;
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
      listEl.innerHTML = '<div style="font-size:12.5px;color:#94a3b8;padding:12px 0;">No topic questions found. Click <b>+ Add / Bulk Paste</b> to add English Grammar, Written, or MCQ questions.</div>';
      return;
    }

    listEl.innerHTML = filtered.map(function (row) {
      var tp = extractTopic(row);
      var qs = Array.isArray(row.questions_json) ? row.questions_json : [];
      var bid = String(row.bank_id || row.bankId || '');
      var itemsHtml = qs.map(function (item, qi) {
        var uid = bid + '__' + qi;
        var selIdx = selectedQs.findIndex(function (s) { return s.uid === uid; });
        var qTxt = typeof item === 'string' ? item : (item.question || item.text || item.prompt || '');
        var preview = qTxt.length > 210 ? qTxt.slice(0, 210) + '...' : qTxt;
        var mk = (item && item.marks) ? item.marks : (item && item.type === 'mcq' ? 1 : 5);
        return '<div class="ejj-qbp-card' + (selIdx > -1 ? ' sel' : '') + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
            '<div style="flex:1;min-width:220px;">' +
              '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:4px;">' +
                '<span style="background:#e0e7ff;color:#3730a3;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;">' + esc(tp) + '</span>' +
                '<span style="background:#f1f5f9;color:#475569;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;">' + esc(row.class || 'All') + '</span>' +
                '<span style="background:#fef3c7;color:#92400e;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;">' + esc(mk) + ' marks</span>' +
              '</div>' +
              '<div style="font-size:12.5px;color:#0f172a;white-space:pre-wrap;line-height:1.45;">' + esc(preview || row.title || 'Question Item') + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:5px;align-items:center;">' +
              '<button type="button" class="ejj-qbp-btn" data-qact="toggle" data-bid="' + esc(bid) + '" data-qi="' + qi + '" style="background:' + (selIdx > -1 ? '#065f46' : '#eef2ff') + ';color:' + (selIdx > -1 ? '#fff' : '#3730a3') + ';">' +
                (selIdx > -1 ? ('&#10003; Added (Q' + (selIdx + 1) + ')') : '+ Add to Exam') +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');

      return '<div style="border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;background:#f8fafc;margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<div style="font-size:13px;font-weight:800;color:#0f172a;">' + esc(row.title || tp) + ' <span style="font-weight:600;color:#64748b;font-size:11.5px;">(' + qs.length + ' item' + (qs.length === 1 ? '' : 's') + ')</span></div>' +
          '<div style="display:flex;gap:6px;">' +
            (row.pdf_url ? '<a href="' + esc(row.pdf_url) + '" target="_blank" style="padding:4px 9px;border-radius:7px;background:#e0e7ff;color:#3730a3;font-size:11px;font-weight:700;text-decoration:none;">PDF</a>' : '') +
            '<button type="button" data-qact="delbank" data-bid="' + esc(bid) + '" style="padding:4px 9px;border-radius:7px;background:#fee2e2;color:#b91c1c;border:none;font-size:11px;font-weight:700;cursor:pointer;">Delete Set</button>' +
          '</div>' +
        '</div>' +
        itemsHtml +
      '</div>';
    }).join('');
  }

  function loadBankData() {
    if (!window.google || !window.google.script || !window.google.script.run) return;
    window.google.script.run
      .withSuccessHandler(function (res) {
        bankCache = (res && (res.questionBank || res.bank || [])) || [];
        classesCache = (res && Array.isArray(res.classes)) ? res.classes : [];
        ['ejj-qbp-filter-class', 'ejj-qbp-add-class', 'ejj-bld-class'].forEach(function (id) {
          var sel = document.getElementById(id);
          if (!sel) return;
          var prev = sel.value;
          var first = id === 'ejj-qbp-filter-class' ? '<option value="All">All Classes</option>' : '<option value="All">All Classes</option>';
          sel.innerHTML = first + classesCache.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
          if (prev) sel.value = prev;
        });
        renderBankList();
      })
      .getOnlineExamsInitData();
  }

  function openBuilderModal() {
    var m = document.getElementById('ejj-qbp-builder-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'ejj-qbp-builder-modal';
      m.style.cssText = 'display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.62);align-items:center;justify-content:center;padding:14px;';
      m.innerHTML =
        '<div style="background:#fff;border-radius:16px;width:100%;max-width:860px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;">' +
          '<div style="background:#065f46;color:#fff;padding:13px 18px;display:flex;justify-content:space-between;align-items:center;">' +
            '<div style="font-size:15px;font-weight:800;">Build &amp; Publish Exam Paper</div>' +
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
            '<div style="display:flex;gap:8px;align-items:center;">' +
              '<span id="ejj-bld-status" style="font-size:12px;font-weight:700;"></span>' +
              '<button type="button" id="ejj-bld-publish" class="ejj-qbp-btn" style="background:#065f46;color:#fff;">Publish Exam &amp; Push Alert</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(m);
      document.getElementById('ejj-bld-close').onclick = function () { m.style.display = 'none'; };
      document.getElementById('ejj-bld-publish').onclick = publishBuiltExam;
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
      return '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:8px;display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">' +
        '<div style="flex:1;"><div style="font-size:11px;font-weight:800;color:#312e81;">Q' + (i + 1) + ' • ' + esc(q.topic) + '</div>' +
        '<div style="font-size:12.5px;color:#0f172a;white-space:pre-wrap;margin-top:3px;">' + esc(String(q.question || '').slice(0, 220)) + '</div></div>' +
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
        renderBuilderItems();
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

    var sVal = document.getElementById('ejj-bld-start').value;
    var eVal = document.getElementById('ejj-bld-end').value;
    window.google.script.run
      .withSuccessHandler(function (res) {
        btn.disabled = false;
        btn.textContent = 'Publish Exam & Push Alert';
        st.style.color = '#065f46';
        st.textContent = 'Published! (' + (res.questionCount || selectedQs.length) + ' Qs)';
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
        questions: selectedQs
      });
  }

  function saveTopicItem() {
    var st = document.getElementById('ejj-qbp-add-status');
    var title = (document.getElementById('ejj-qbp-add-title').value || '').trim();
    var topic = document.getElementById('ejj-qbp-add-topic').value || 'MCQ';
    var cls = document.getElementById('ejj-qbp-add-class').value || 'All';
    var fmt = document.getElementById('ejj-qbp-add-format').value || 'written';
    var marks = Number(document.getElementById('ejj-qbp-add-marks').value || (fmt === 'mcq' ? 1 : 5));
    var rawText = (document.getElementById('ejj-qbp-add-body').value || '').trim();
    var ansOpt = (document.getElementById('ejj-qbp-add-ans').value || '').trim();

    if (!rawText) { st.style.color = '#b91c1c'; st.textContent = 'Paste question text first.'; return; }

    var questions = [];
    if (fmt === 'mcq_bulk') questions = parseBulkMcq(rawText, marks);
    else if (fmt === 'written_bulk') questions = parseBulkWritten(rawText, marks);
    else questions = [{ type: 'written', question: rawText, options: [], answer: ansOpt, marks: marks }];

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
        document.getElementById('ejj-qbp-add-ans').value = '';
        st.style.color = '#065f46';
        st.textContent = 'Saved ' + (res.count || questions.length) + ' item(s) to ' + topic + '!';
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
        format: fmt.indexOf('mcq') > -1 ? 'mcq' : 'written',
        questions: questions
      });
  }

  function mountUI() {
    if (document.getElementById('ejj-qbank-pro-root')) return;
    var card = findBankMountCard();
    if (!card || !card.parentNode) return;
    injectStylesOnce();

    var root = document.createElement('div');
    root.id = 'ejj-qbank-pro-root';
    root.className = 'ejj-qbp-root';
    root.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
        '<div>' +
          '<div style="font-size:16px;font-weight:800;color:#0f172a;">English Topic-Wise Question Bank (<span id="ejj-qbp-count">0</span>)</div>' +
          '<div style="font-size:12px;color:#64748b;">Save Grammar, Written &amp; MCQ items by topic, then click to build a full exam paper without uploading PDFs.</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="ejj-qbp-toggle-add" class="ejj-qbp-btn" style="background:#312e81;color:#fff;">+ Add / Bulk Paste</button>' +
          '<button type="button" id="ejj-qbp-build-btn" class="ejj-qbp-btn" style="background:#94a3b8;color:#fff;" disabled>Build Exam (0 selected)</button>' +
        '</div>' +
      '</div>' +

      '<div id="ejj-qbp-add-panel" style="display:none;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:14px;margin-bottom:12px;">' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:8px;">' +
          '<input id="ejj-qbp-add-title" class="ejj-qbp-inp" placeholder="Set Title (e.g. Suffix Set 1)" />' +
          '<select id="ejj-qbp-add-topic" class="ejj-qbp-inp">' + TOPICS.slice(1).map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('') + '</select>' +
          '<select id="ejj-qbp-add-class" class="ejj-qbp-inp"><option value="All">All Classes</option></select>' +
          '<select id="ejj-qbp-add-format" class="ejj-qbp-inp">' +
            '<option value="written">Single Written / Grammar</option>' +
            '<option value="written_bulk">Bulk Written (--- separated)</option>' +
            '<option value="mcq_bulk">Bulk MCQ (blank line separated)</option>' +
          '</select>' +
          '<input id="ejj-qbp-add-marks" type="number" min="1" value="5" class="ejj-qbp-inp" placeholder="Marks each" />' +
        '</div>' +
        '<textarea id="ejj-qbp-add-body" rows="5" class="ejj-qbp-inp" placeholder="Paste your question(s) here...\nFor Bulk Written: separate items with --- on a new line.\nFor Bulk MCQ: separate questions with a blank line (A) ... B) ... C) ... D) ... Ans: A)."></textarea>' +
        '<input id="ejj-qbp-add-ans" class="ejj-qbp-inp" style="margin-top:8px;" placeholder="Optional Answer Key (for single written item)" />' +
        '<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:8px;">' +
          '<span id="ejj-qbp-add-status" style="font-size:12px;font-weight:700;"></span>' +
          '<button type="button" id="ejj-qbp-add-save" class="ejj-qbp-btn" style="background:#065f46;color:#fff;">Save to Topic Bank</button>' +
        '</div>' +
      '</div>' +

      '<div id="ejj-qbp-topics" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<input id="ejj-qbp-search" type="search" class="ejj-qbp-inp" style="max-width:260px;" placeholder="Search questions or topics..." />' +
        '<select id="ejj-qbp-filter-class" class="ejj-qbp-inp" style="max-width:160px;"><option value="All">All Classes</option></select>' +
        '<button type="button" id="ejj-qbp-refresh" class="ejj-qbp-btn" style="background:#f1f5f9;color:#334155;">Refresh</button>' +
      '</div>' +
      '<div id="ejj-qbp-list"></div>';

    card.parentNode.insertBefore(root, card);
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
      if (act === 'toggle') {
        var qi = Number(actBtn.getAttribute('data-qi'));
        var uid = bid + '__' + qi;
        var exIdx = selectedQs.findIndex(function (s) { return s.uid === uid; });
        if (exIdx > -1) {
          selectedQs.splice(exIdx, 1);
        } else {
          var row = bankCache.find(function (r) { return String(r.bank_id || r.bankId) === bid; });
          if (row && Array.isArray(row.questions_json) && row.questions_json[qi]) {
            var q = row.questions_json[qi];
            selectedQs.push({
              uid: uid,
              topic: extractTopic(row),
              type: q.type || 'written',
              question: typeof q === 'string' ? q : (q.question || q.text || ''),
              options: Array.isArray(q.options) ? q.options : [],
              answer: q.answer || '',
              marks: Number(q.marks || (q.type === 'mcq' ? 1 : 5))
            });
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

  // Mount once DOM & sub-tabs settle
  setInterval(mountUI, 900);
})();
</script>
<!-- EJJ_QBANK_PRO_END -->
`;

html = html.trimEnd() + '\n' + qbankBlock;
fs.writeFileSync(oePath, html, 'utf8');
console.log('PATCHED OK: OnlineExams.html (English Topic-Wise Question Bank + Bulk Paste + Exam Builder)');