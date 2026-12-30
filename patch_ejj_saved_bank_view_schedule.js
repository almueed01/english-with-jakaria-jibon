const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');
html = html.replace(/\n*<!-- EJJ_SAVED_BANK_ENH_START -->[\s\S]*?<!-- EJJ_SAVED_BANK_ENH_END -->\n*/g, '\n');

const block = String.raw`
<!-- EJJ_SAVED_BANK_ENH_START -->
<script id="ejj-saved-bank-enh-v1">
(function () {
  var bankRows = [];
  var lastFetch = 0;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function alphaLabel(i) {
    var l = 'abcdefghijklmnopqrstuvwxyz';
    return i < 26 ? l[i] : ('a' + (i - 25));
  }

  function fetchBank(cb) {
    if (!window.google || !window.google.script || !window.google.script.run) return;
    window.google.script.run
      .withSuccessHandler(function (res) {
        bankRows = (res && (res.questionBank || res.bank || [])) || [];
        lastFetch = Date.now();
        if (cb) cb(bankRows);
      })
      .getAdminExamCenterData();
  }

  function expandRowToQuestions(row) {
    var qs = Array.isArray(row && row.questions_json) ? row.questions_json : [];
    var topic = String(row && row.subject || '').indexOf('•') > -1
      ? String(row.subject).split('•').slice(1).join('•').trim()
      : 'English';
    var out = [];
    qs.forEach(function (sec, qi) {
      if (sec && Array.isArray(sec.subItems) && sec.subItems.length > 0 && sec.secType === 'mcq') {
        sec.subItems.forEach(function (sub, si) {
          var opts = Array.isArray(sub.options) ? sub.options : [];
          var isMcq = opts.length >= 2;
          out.push({
            uid: String(row.bank_id || '') + '_' + qi + '_' + si,
            topic: topic,
            type: isMcq ? 'MCQ' : 'Written',
            text: String(sub.text || '').trim(),
            question: String(sub.text || '').trim(),
            options: isMcq ? opts : [],
            answer: sub.answer || '',
            marks: Number(sub.marks || 1)
          });
        });
      } else {
        var txt = String((sec && (sec.text || sec.question)) || '').trim();
        var opts = (sec && Array.isArray(sec.options)) ? sec.options : [];
        var isMcq = opts.length >= 2;
        if (txt) {
          out.push({
            uid: String(row.bank_id || '') + '_' + qi,
            topic: topic,
            type: isMcq ? 'MCQ' : 'Written',
            text: txt,
            question: txt,
            options: isMcq ? opts : [],
            answer: (sec && sec.answer) || '',
            marks: Number((sec && sec.marks) || (isMcq ? 1 : 5))
          });
        }
      }
    });
    return out;
  }

  function findRowByTitle(titleTxt) {
    var t = String(titleTxt || '').trim().toLowerCase();
    return bankRows.find(function (r) {
      return String(r.title || '').trim().toLowerCase() === t;
    }) || null;
  }

  function openOmrPreviewModal(row) {
    var qs = Array.isArray(row.questions_json) ? row.questions_json : [];
    var expanded = expandRowToQuestions(row);
    var totalMarks = expanded.reduce(function (s, q) { return s + Number(q.marks || 0); }, 0);
    var passage = '';
    qs.forEach(function (s) { if (!passage && s && s.passage) passage = s.passage; });

    var m = document.getElementById('ejj-sb-preview-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'ejj-sb-preview-modal';
      m.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(15,23,42,.68);align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(m);
    }

    var bodyHtml = '';
    if (passage) {
      bodyHtml += '<div style="background:#f8fafc;border-left:4px solid #312e81;padding:12px 14px;border-radius:8px;margin-bottom:14px;font-size:13px;line-height:1.6;color:#1e293b;white-space:pre-wrap;"><b>Passage:</b>\n' + esc(passage) + '</div>';
    }

    qs.forEach(function (sec, qi) {
      if (sec && Array.isArray(sec.subItems) && sec.subItems.length > 0) {
        bodyHtml += '<div style="margin-bottom:16px;">';
        bodyHtml += '<div style="font-size:13.5px;font-weight:800;color:#0f172a;margin-bottom:8px;">' + esc(sec.heading || ('Section ' + (qi + 1))) + ' <span style="font-size:11.5px;color:#475569;">(' + sec.subItems.length + ' items)</span></div>';
        if (sec.wordBox) {
          var words = String(sec.wordBox).split(/[|,\t]+/).map(function (w) { return w.trim(); }).filter(Boolean);
          bodyHtml += '<div style="display:flex;flex-wrap:wrap;gap:6px;background:#fefce8;border:1px dashed #eab308;padding:8px 10px;border-radius:8px;margin-bottom:10px;">' +
            words.map(function (w) { return '<span style="background:#fff;border:1px solid #fde047;border-radius:6px;padding:2px 9px;font-size:12px;font-weight:700;color:#713f12;">' + esc(w) + '</span>'; }).join('') +
            '</div>';
        }
        sec.subItems.forEach(function (sub, si) {
          var lb = sub.label || alphaLabel(si);
          var hasOpts = Array.isArray(sub.options) && sub.options.length >= 2;
          bodyHtml += '<div style="border:1px solid ' + (hasOpts ? '#d1fae5' : '#e2e8f0') + ';background:' + (hasOpts ? '#f0fdf4' : '#fff') + ';border-radius:10px;padding:9px 12px;margin-bottom:7px;">';
          bodyHtml += '<div style="font-size:13px;color:#0f172a;font-weight:600;"><b style="color:#312e81;">(' + esc(lb) + ')</b> ' + esc(sub.text) + '</div>';
          if (hasOpts) {
            bodyHtml += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:6px;margin-top:7px;">' +
              sub.options.map(function (op) {
                return '<div style="display:flex;align-items:center;gap:6px;font-size:12.2px;color:#065f46;font-weight:600;background:#fff;border:1px solid #a7f3d0;border-radius:7px;padding:4px 8px;">' +
                  '<span style="width:13px;height:13px;border:1.5px solid #059669;border-radius:999px;display:inline-block;flex-shrink:0;"></span>' +
                  '<span>' + esc(op) + '</span>' +
                '</div>';
              }).join('') +
              '</div>';
          }
          bodyHtml += '</div>';
        });
        bodyHtml += '</div>';
      } else {
        var t = String((sec && (sec.text || sec.question)) || '').trim();
        bodyHtml += '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:8px;font-size:13px;white-space:pre-wrap;line-height:1.55;"><b>' + (qi + 1) + '.</b> ' + esc(t) + '</div>';
      }
    });

    m.innerHTML =
      '<div style="background:#fff;border-radius:16px;width:100%;max-width:860px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;">' +
        '<div style="background:#1e1b4b;color:#fff;padding:13px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
          '<div><div style="font-size:15px;font-weight:800;">' + esc(row.title) + ' — Formatted OMR Preview</div>' +
          '<div style="font-size:11.5px;opacity:.85;">' + esc(row.class || 'All') + ' • ' + esc(row.subject || 'English') + ' • ' + expanded.length + ' Question(s) • Full Marks: ' + totalMarks + '</div></div>' +
          '<button type="button" id="ejj-sb-prev-close" style="border:none;background:rgba(255,255,255,.2);color:#fff;width:30px;height:30px;border-radius:8px;font-size:18px;cursor:pointer;">&times;</button>' +
        '</div>' +
        '<div style="padding:18px;overflow-y:auto;flex:1;background:#fff;">' +
          '<div style="text-align:center;border-bottom:2px solid #1e1b4b;padding-bottom:10px;margin-bottom:14px;">' +
            '<div style="font-size:20px;font-weight:900;color:#1e1b4b;">English with Jakaria Jibon</div>' +
            '<div style="font-size:11.5px;color:#475569;">2nd Floor, Children Foundation School, Tajmahal Road, Mohammadpur, Dhaka</div>' +
            '<div style="margin-top:6px;font-size:12px;font-weight:700;color:#0f172a;">Class: ' + esc(row.class || 'All') + ' &nbsp;|&nbsp; Questions: ' + expanded.length + ' &nbsp;|&nbsp; Full Marks: ' + totalMarks + '</div>' +
          '</div>' +
          bodyHtml +
        '</div>' +
        '<div style="padding:11px 18px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="ejj-sb-prev-sched" style="border:none;background:#0f766e;color:#fff;border-radius:9px;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">Schedule as Exam</button>' +
          '<button type="button" id="ejj-sb-prev-pub" style="border:none;background:#4338ca;color:#fff;border-radius:9px;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">Publish Now (OMR)</button>' +
        '</div>' +
      '</div>';

    m.style.display = 'flex';
    document.getElementById('ejj-sb-prev-close').onclick = function () { m.style.display = 'none'; };
    document.getElementById('ejj-sb-prev-sched').onclick = function () {
      m.style.display = 'none';
      openScheduleModal(row, true);
    };
    document.getElementById('ejj-sb-prev-pub').onclick = function () {
      m.style.display = 'none';
      openScheduleModal(row, false);
    };
  }

  function openScheduleModal(row, isScheduleMode) {
    var qs = expandRowToQuestions(row);
    var totalMarks = qs.reduce(function (s, q) { return s + Number(q.marks || 0); }, 0);
    var mcqCount = qs.filter(function (q) { return q.type === 'MCQ'; }).length;

    var m = document.getElementById('ejj-sb-sched-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'ejj-sb-sched-modal';
      m.style.cssText = 'display:none;position:fixed;inset:0;z-index:10060;background:rgba(15,23,42,.68);align-items:center;justify-content:center;padding:14px;';
      document.body.appendChild(m);
    }

    var now = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var toLocalInput = function (d) {
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    };
    var startDefault = new Date(now.getTime() + 60 * 60 * 1000);
    var endDefault = new Date(startDefault.getTime() + 45 * 60 * 1000);

    m.innerHTML =
      '<div style="background:#fff;border-radius:16px;width:100%;max-width:520px;overflow:hidden;font-family:Segoe UI,Noto Sans Bengali,Arial,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.25);">' +
        '<div style="background:' + (isScheduleMode ? '#0f766e' : '#4338ca') + ';color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;">' +
          '<div style="font-size:15px;font-weight:800;">' + (isScheduleMode ? 'Schedule Exam from Question Bank' : 'Publish Exam (OMR Ready)') + '</div>' +
          '<button type="button" id="ejj-sb-sc-close" style="border:none;background:rgba(255,255,255,.2);color:#fff;width:30px;height:30px;border-radius:8px;font-size:18px;cursor:pointer;">&times;</button>' +
        '</div>' +
        '<div style="padding:16px 18px;display:flex;flex-direction:column;gap:10px;">' +
          '<div style="background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;padding:8px 11px;border-radius:9px;font-size:12px;font-weight:700;">' +
            qs.length + ' Question(s) • ' + mcqCount + ' Clickable OMR MCQ • Full Marks: ' + totalMarks +
          '</div>' +
          '<div><label style="font-size:11px;font-weight:800;color:#475569;">EXAM TITLE *</label>' +
          '<input id="ejj-sb-sc-title" value="' + esc(row.title || 'Model Exam') + '" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" /></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
            '<div><label style="font-size:11px;font-weight:800;color:#475569;">CLASS *</label>' +
            '<input id="ejj-sb-sc-cls" value="' + esc(row.class || 'All') + '" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" /></div>' +
            '<div><label style="font-size:11px;font-weight:800;color:#475569;">DURATION (MIN)</label>' +
            '<input id="ejj-sb-sc-dur" type="number" min="1" value="' + (mcqCount >= 5 ? mcqCount * 2 : 30) + '" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;" /></div>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;' + (isScheduleMode ? '' : 'opacity:.85;') + '">' +
            '<div><label style="font-size:11px;font-weight:800;color:#475569;">START TIME' + (isScheduleMode ? ' *' : ' (OPT)') + '</label>' +
            '<input id="ejj-sb-sc-start" type="datetime-local" value="' + (isScheduleMode ? toLocalInput(startDefault) : '') + '" style="width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;" /></div>' +
            '<div><label style="font-size:11px;font-weight:800;color:#475569;">END TIME (OPT)</label>' +
            '<input id="ejj-sb-sc-end" type="datetime-local" value="' + (isScheduleMode ? toLocalInput(endDefault) : '') + '" style="width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;" /></div>' +
          '</div>' +
          '<div id="ejj-sb-sc-status" style="font-size:12px;font-weight:700;min-height:16px;"></div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
            '<button type="button" id="ejj-sb-sc-cancel" style="border:1px solid #cbd5e1;background:#f8fafc;color:#334155;border-radius:9px;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">Cancel</button>' +
            '<button type="button" id="ejj-sb-sc-go" style="border:none;background:' + (isScheduleMode ? '#0f766e' : '#4338ca') + ';color:#fff;border-radius:9px;padding:8px 16px;font-size:12.5px;font-weight:700;cursor:pointer;">' + (isScheduleMode ? 'Schedule &amp; Push Alert' : 'Publish Exam &amp; Push Alert') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    m.style.display = 'flex';
    document.getElementById('ejj-sb-sc-close').onclick = function () { m.style.display = 'none'; };
    document.getElementById('ejj-sb-sc-cancel').onclick = function () { m.style.display = 'none'; };
    document.getElementById('ejj-sb-sc-go').onclick = function () {
      var st = document.getElementById('ejj-sb-sc-status');
      var title = (document.getElementById('ejj-sb-sc-title').value || '').trim();
      var cls = (document.getElementById('ejj-sb-sc-cls').value || '').trim();
      var sVal = document.getElementById('ejj-sb-sc-start').value;
      var eVal = document.getElementById('ejj-sb-sc-end').value;
      var dur = Number(document.getElementById('ejj-sb-sc-dur').value || 30);

      if (!title) { st.style.color = '#b91c1c'; st.textContent = 'Enter Exam Title.'; return; }
      if (!cls) { st.style.color = '#b91c1c'; st.textContent = 'Enter Class.'; return; }
      if (isScheduleMode && !sVal) { st.style.color = '#b91c1c'; st.textContent = 'Select Start Date & Time.'; return; }

      var btn = document.getElementById('ejj-sb-sc-go');
      btn.disabled = true;
      btn.textContent = isScheduleMode ? 'Scheduling...' : 'Publishing...';
      st.textContent = '';

      window.google.script.run
        .withSuccessHandler(function (res) {
          btn.disabled = false;
          st.style.color = '#065f46';
          st.textContent = (isScheduleMode ? 'Scheduled! ' : 'Published! ') + '(' + (res.questionCount || qs.length) + ' Qs • ' + totalMarks + ' Marks)';
          setTimeout(function () { m.style.display = 'none'; }, 950);
        })
        .withFailureHandler(function (err) {
          btn.disabled = false;
          btn.textContent = isScheduleMode ? 'Schedule & Push Alert' : 'Publish Exam & Push Alert';
          st.style.color = '#b91c1c';
          st.textContent = 'Error: ' + (err && err.message ? err.message : err);
        })
        .publishCustomBuiltExam({
          title: title,
          className: cls,
          subject: String(row.subject || 'English'),
          durationMin: dur,
          startTime: sVal ? new Date(sVal).toISOString() : null,
          endTime: eVal ? new Date(eVal).toISOString() : null,
          instructions: 'Answer all questions carefully.',
          questions: qs
        });
    };
  }

  function enhanceSavedBankTable() {
    var examTab = document.querySelector('#tab-onlineexams, [data-tab="onlineexams"]');
    if (!examTab) return;
    var tables = examTab.querySelectorAll('table');
    tables.forEach(function (tbl) {
      if (tbl.closest('#ejj-qbank-pro-root')) return;
      var headerTxt = (tbl.querySelector('thead') && tbl.querySelector('thead').textContent || '').toUpperCase();
      if (headerTxt.indexOf('SAVED DATE') === -1 || headerTxt.indexOf('ACTION') === -1) return;

      tbl.querySelectorAll('tbody tr').forEach(function (tr) {
        if (tr.getAttribute('data-ejj-sb-enh') === '1') return;
        var tds = tr.querySelectorAll('td');
        if (tds.length < 5) return;
        var actionTd = tds[tds.length - 1];
        var pubBtn = Array.prototype.find.call(actionTd.querySelectorAll('button'), function (b) {
          return /publish/i.test(b.textContent || '');
        });
        if (!pubBtn) return;
        tr.setAttribute('data-ejj-sb-enh', '1');

        var schedBtn = document.createElement('button');
        schedBtn.type = 'button';
        schedBtn.textContent = 'Schedule';
        schedBtn.className = 'ejj-sb-sched-btn';
        schedBtn.style.cssText = 'background:#0f766e;color:#fff;border:none;border-radius:8px;padding:6px 11px;font-size:12px;font-weight:700;cursor:pointer;margin-left:5px;margin-right:5px;';
        pubBtn.parentNode.insertBefore(schedBtn, pubBtn.nextSibling);

        var rowTitle = (tds[0].textContent || '').trim();
        var handleAction = function (mode) {
          var run = function () {
            var r = findRowByTitle(rowTitle);
            if (!r) return false;
            var hasSub = Array.isArray(r.questions_json) && r.questions_json.some(function (s) { return s && Array.isArray(s.subItems) && s.subItems.length > 0; });
            if (mode === 'schedule') { openScheduleModal(r, true); return true; }
            if (mode === 'publish' && hasSub) { openScheduleModal(r, false); return true; }
            if (mode === 'view' && hasSub) { openOmrPreviewModal(r); return true; }
            return false;
          };
          if (!bankRows.length || Date.now() - lastFetch > 15000) {
            fetchBank(function () { run(); });
          } else {
            run();
          }
        };

        schedBtn.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          handleAction('schedule');
        });

        // Capture View & Publish clicks for Model Question rows so they render/publish REAL OMR!
        pubBtn.addEventListener('click', function (ev) {
          var r = findRowByTitle(rowTitle);
          if (r && Array.isArray(r.questions_json) && r.questions_json.some(function (s) { return s && Array.isArray(s.subItems) && s.subItems.length > 0; })) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            openScheduleModal(r, false);
          }
        }, true);

        var viewBtn = Array.prototype.find.call(actionTd.querySelectorAll('button'), function (b) {
          return /^view$/i.test((b.textContent || '').trim());
        });
        if (viewBtn) {
          viewBtn.addEventListener('click', function (ev) {
            var r = findRowByTitle(rowTitle);
            if (r && Array.isArray(r.questions_json) && r.questions_json.some(function (s) { return s && Array.isArray(s.subItems) && s.subItems.length > 0; })) {
              ev.preventDefault();
              ev.stopImmediatePropagation();
              openOmrPreviewModal(r);
            }
          }, true);
        }
      });
    });
  }

  // Preload bank data quietly & watch for table renders
  setTimeout(function () { fetchBank(); }, 1200);
  setInterval(enhanceSavedBankTable, 900);
})();
</script>
<!-- EJJ_SAVED_BANK_ENH_END -->
`;

html = html.trimEnd() + '\n' + block;
fs.writeFileSync(oePath, html, 'utf8');
console.log('PATCHED OK: OnlineExams.html (Saved Question Bank: Schedule Button + Formatted OMR View + Smart Publish)');