const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';

// =========================================================================
// 1. PATCH OnlineExams.html
//    - Guarantees Start Date & Time, End Date & Time, Total Marks, Instructions
//      are read & sent with exact ISO timezone to Supabase on Publish / Save.
//    - Shows clear Scheduled / Live Now / Ended badge + date/time details +
//      live countdown in "3. Published Exams" without touching any buttons.
// =========================================================================
const exPath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(exPath)) throw new Error('File not found: ' + exPath);

const exBak = exPath.replace(/\.html$/i, '.bak-sched-v8.html');
if (!fs.existsSync(exBak)) fs.copyFileSync(exPath, exBak);

let exHtml = fs.readFileSync(exPath, 'utf8');
exHtml = exHtml.replace(/\n*<!-- EJJ_ADMIN_SCHEDULE_START -->[\s\S]*?<!-- EJJ_ADMIN_SCHEDULE_END -->\n*/g, '\n');

const adminScheduleBlock = `
<!-- EJJ_ADMIN_SCHEDULE_START -->
<style id="ejj-admin-sched-css">
  .ejj-adm-sched-wrap { margin-top: 5px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .ejj-adm-badge {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 2px 8px; border-radius: 999px;
    font-size: 10.5px; font-weight: 800; font-variant-numeric: tabular-nums;
  }
  .ejj-adm-scheduled { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
  .ejj-adm-live { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
  .ejj-adm-ended { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
  .ejj-adm-dt { font-size: 11px; color: #475569; font-weight: 600; }
  .ejj-adm-dot { width: 6px; height: 6px; border-radius: 999px; background: #16a34a; display: inline-block; }
</style>
<script id="ejj-admin-sched-v8">
(function () {
  function toIsoWithTz(val) {
    if (!val) return '';
    var s = String(val).trim();
    if (!s) return '';
    var d = new Date(s);
    if (!isNaN(d.getTime())) return d.toISOString();
    var m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})[T ](\\d{2}):(\\d{2})(?::(\\d{2}))?/);
    if (m) {
      var ld = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
      if (!isNaN(ld.getTime())) return ld.toISOString();
    }
    return s;
  }

  function parseMs(val) {
    if (!val) return null;
    var s = String(val).trim();
    if (!s) return null;
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d.getTime();
  }

  function fmtDt(ms) {
    if (!ms) return '';
    try {
      return new Date(ms).toLocaleString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
      });
    } catch (e) {
      return new Date(ms).toLocaleString();
    }
  }

  function fmtCd(ms) {
    var sec = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(sec / 86400);
    var h = Math.floor((sec % 86400) / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    var p = function (n) { return String(n).padStart(2, '0'); };
    return (d > 0 ? d + 'd ' : '') + p(h) + 'h ' + p(m) + 'm ' + p(s) + 's';
  }

  function readScheduleFormValues() {
    var root = document.getElementById('tab-online-exams') || document.getElementById('tab-exams') || document;
    var dtInputs = root.querySelectorAll('input[type="datetime-local"]');
    var startEl = document.getElementById('exStartTime') || document.getElementById('exStart') || dtInputs[0] || null;
    var endEl = document.getElementById('exEndTime') || document.getElementById('exEnd') || dtInputs[1] || null;
    var marksEl = document.getElementById('exTotalMarks') || document.getElementById('exMarks') || root.querySelector('input[placeholder*="50"]');
    var instrEl = document.getElementById('exInstructions') || document.getElementById('exInstr') || root.querySelector('input[placeholder*="Answer all"]');
    return {
      startTime: startEl && startEl.value ? toIsoWithTz(startEl.value) : '',
      endTime: endEl && endEl.value ? toIsoWithTz(endEl.value) : '',
      totalMarks: marksEl && marksEl.value ? Number(marksEl.value) : 0,
      instructions: instrEl && instrEl.value ? String(instrEl.value).trim() : ''
    };
  }

  // Intercept google.script.run.uploadExamPdfAndCreate so schedule fields ALWAYS reach Supabase
  function hookUploadPayload() {
    if (!window.google || !window.google.script || !window.google.script.run) return;
    var proto = Object.getPrototypeOf(window.google.script.run);
    if (!proto || proto.__ejjSchedHooked) return;
    var origUpload = proto.uploadExamPdfAndCreate || window.google.script.run.uploadExamPdfAndCreate;
    if (typeof origUpload === 'function') {
      var wrapped = function (payload) {
        var extra = readScheduleFormValues();
        var merged = Object.assign({}, payload || {});
        if (!merged.startTime && extra.startTime) merged.startTime = extra.startTime;
        else if (merged.startTime) merged.startTime = toIsoWithTz(merged.startTime);
        if (!merged.endTime && extra.endTime) merged.endTime = extra.endTime;
        else if (merged.endTime) merged.endTime = toIsoWithTz(merged.endTime);
        if ((!merged.totalMarks || Number(merged.totalMarks) === 0) && extra.totalMarks) merged.totalMarks = extra.totalMarks;
        if (!merged.instructions && extra.instructions) merged.instructions = extra.instructions;
        return origUpload.call(this, merged);
      };
      if (proto.uploadExamPdfAndCreate) proto.uploadExamPdfAndCreate = wrapped;
      else window.google.script.run.uploadExamPdfAndCreate = wrapped;
      proto.__ejjSchedHooked = true;
    }
  }

  // Also patch fetch fallback for Supabase bridge in case google.script.run uses Proxy
  if (!window.__ejjFetchSchedHooked && typeof window.fetch === 'function') {
    var origFetch = window.fetch;
    window.fetch = function (url, opts) {
      try {
        if (opts && typeof opts.body === 'string' && opts.body.indexOf('uploadExamPdfAndCreate') !== -1) {
          var bodyObj = JSON.parse(opts.body);
          var args = Array.isArray(bodyObj.args) ? bodyObj.args : (bodyObj.payload ? [bodyObj.payload] : null);
          var p = args && args[0] && typeof args[0] === 'object' ? args[0] : (bodyObj.data && typeof bodyObj.data === 'object' ? bodyObj.data : null);
          if (p) {
            var extra = readScheduleFormValues();
            if (!p.startTime && extra.startTime) p.startTime = extra.startTime;
            else if (p.startTime) p.startTime = toIsoWithTz(p.startTime);
            if (!p.endTime && extra.endTime) p.endTime = extra.endTime;
            else if (p.endTime) p.endTime = toIsoWithTz(p.endTime);
            if ((!p.totalMarks || Number(p.totalMarks) === 0) && extra.totalMarks) p.totalMarks = extra.totalMarks;
            if (!p.instructions && extra.instructions) p.instructions = extra.instructions;
            opts = Object.assign({}, opts, { body: JSON.stringify(bodyObj) });
          }
        }
      } catch (e) {}
      return origFetch.call(this, url, opts);
    };
    window.__ejjFetchSchedHooked = true;
  }

  function decorateAdminPublishedRows() {
    var tbody = document.getElementById('exPublishedBody');
    var st = window.examCenterState || {};
    var exams = st.exams || [];
    if (!tbody || !exams.length) return;

    var rows = tbody.querySelectorAll('tr');
    var now = Date.now();

    rows.forEach(function (tr, idx) {
      var ex = exams[idx];
      if (!ex) return;
      var firstTd = tr.querySelector('td');
      if (!firstTd) return;

      var old = firstTd.querySelector('.ejj-adm-sched-wrap');
      if (old) old.remove();

      var startMs = parseMs(ex.startTime || ex.start_time);
      var endMs = parseMs(ex.endTime || ex.end_time);
      if (!startMs && !endMs) return;

      var wrap = document.createElement('div');
      wrap.className = 'ejj-adm-sched-wrap';

      var badgeHtml = '';
      if (startMs && now < startMs) {
        badgeHtml = '<span class="ejj-adm-badge ejj-adm-scheduled" data-ejj-adm-cd="' + startMs + '">Scheduled • Starts in ' + fmtCd(startMs - now) + '</span>';
      } else if (endMs && now > endMs) {
        badgeHtml = '<span class="ejj-adm-badge ejj-adm-ended">Schedule Ended</span>';
      } else {
        badgeHtml = '<span class="ejj-adm-badge ejj-adm-live"><span class="ejj-adm-dot"></span>Live Now</span>';
      }

      var dtParts = [];
      if (startMs) dtParts.push('Start: ' + fmtDt(startMs));
      if (endMs) dtParts.push('End: ' + fmtDt(endMs));

      wrap.innerHTML = badgeHtml + '<span class="ejj-adm-dt">' + dtParts.join(' • ') + '</span>';
      firstTd.appendChild(wrap);
    });
  }

  setInterval(function () {
    hookUploadPayload();
    var now = Date.now();
    var needRefresh = false;
    document.querySelectorAll('[data-ejj-adm-cd]').forEach(function (el) {
      var t = Number(el.getAttribute('data-ejj-adm-cd') || 0);
      if (t - now <= 0) needRefresh = true;
      else el.textContent = 'Scheduled • Starts in ' + fmtCd(t - now);
    });
    if (needRefresh) decorateAdminPublishedRows();
  }, 1000);

  function watchAdminTable() {
    var tbody = document.getElementById('exPublishedBody');
    if (!tbody || tbody.__ejjSchedWatched) return;
    tbody.__ejjSchedWatched = true;
    var obs = new MutationObserver(function () {
      setTimeout(decorateAdminPublishedRows, 30);
    });
    obs.observe(tbody, { childList: true });
    decorateAdminPublishedRows();
  }

  document.addEventListener('DOMContentLoaded', function () {
    hookUploadPayload();
    watchAdminTable();
  });
  setTimeout(function () { hookUploadPayload(); watchAdminTable(); }, 500);
})();
</script>
<!-- EJJ_ADMIN_SCHEDULE_END -->
`;

exHtml = exHtml.trimEnd() + '\n' + adminScheduleBlock;
fs.writeFileSync(exPath, exHtml, 'utf8');
console.log('PATCHED OK: OnlineExams.html (Schedule Payload + Admin Scheduled Badge & Countdown)');

// =========================================================================
// 2. PATCH StudentPortal.html
//    - Live 1s Countdown ("Starts in ...") + Scheduled Date/Time details
//    - Auto-unlocks to green "LIVE NOW" + "Start Exam" when countdown hits 0
//    - Auto-locks to "Exam Ended" when End Time passes
// =========================================================================
const spPath = path.join(ERP_DIR, 'StudentPortal.html');
if (!fs.existsSync(spPath)) throw new Error('File not found: ' + spPath);

const spBak = spPath.replace(/\.html$/i, '.bak-countdown-v8.html');
if (!fs.existsSync(spBak)) fs.copyFileSync(spPath, spBak);

let spHtml = fs.readFileSync(spPath, 'utf8');
spHtml = spHtml.replace(/\n*<!-- EJJ_SP_COUNTDOWN_START -->[\s\S]*?<!-- EJJ_SP_COUNTDOWN_END -->\n*/g, '\n');

const studentCountdownBlock = `
<!-- EJJ_SP_COUNTDOWN_START -->
<style id="ejj-sp-countdown-css">
  .ejj-cd-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 5px 10px; border-radius: 10px;
    font-size: 11px; font-weight: 800; font-variant-numeric: tabular-nums;
    letter-spacing: .2px;
  }
  .ejj-cd-upcoming { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
  .ejj-cd-live { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
  .ejj-cd-ended { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
  .ejj-cd-dot {
    width: 7px; height: 7px; border-radius: 999px; background: #16a34a;
    display: inline-block; animation: ejjPulse 1.2s infinite;
  }
  @keyframes ejjPulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: .45; transform: scale(1.25); }
  }
</style>
<script id="ejj-sp-countdown-v8">
(function () {
  var spCountdownTimer = null;
  var renderingLock = false;

  function parseScheduleMs(val) {
    if (!val) return null;
    var s = String(val).trim();
    if (!s) return null;
    var d = new Date(s);
    if (!isNaN(d.getTime())) return d.getTime();
    var m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})[T ](\\d{2}):(\\d{2})(?::(\\d{2}))?/);
    if (m) {
      return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0)).getTime();
    }
    return null;
  }

  function fmtCountdown(ms) {
    var totalSec = Math.max(0, Math.floor(ms / 1000));
    var days = Math.floor(totalSec / 86400);
    var hrs = Math.floor((totalSec % 86400) / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;
    var pad = function (n) { return String(n).padStart(2, '0'); };
    if (days > 0) return days + 'd ' + pad(hrs) + 'h ' + pad(mins) + 'm ' + pad(secs) + 's';
    return pad(hrs) + 'h ' + pad(mins) + 'm ' + pad(secs) + 's';
  }

  function fmtScheduleDate(ms) {
    if (!ms) return '';
    try {
      return new Date(ms).toLocaleString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
      });
    } catch (e) {
      return new Date(ms).toLocaleString();
    }
  }

  function escLocal(s) {
    if (typeof spEsc === 'function') return spEsc(s);
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function tickExamCountdowns() {
    var now = Date.now();
    var needRerender = false;
    document.querySelectorAll('[data-ejj-cd-target]').forEach(function (el) {
      var targetMs = Number(el.getAttribute('data-ejj-cd-target') || 0);
      var prefix = el.getAttribute('data-ejj-cd-prefix') || '';
      var diff = targetMs - now;
      if (diff <= 0) needRerender = true;
      else el.textContent = prefix + fmtCountdown(diff);
    });
    if (needRerender) renderSpExamsWithCountdown();
  }

  function renderSpExamsWithCountdown() {
    var wrap = document.getElementById('sp-exams-list');
    if (!wrap || renderingLock) return;
    if (spCountdownTimer) {
      clearInterval(spCountdownTimer);
      spCountdownTimer = null;
    }

    var exams = (typeof spData !== 'undefined' && spData && spData.exams) ? spData.exams : [];
    if (!exams.length) {
      renderingLock = true;
      wrap.innerHTML = '<div class="col-span-2 py-8 text-center text-xs text-slate-400">No online exams available for your class.</div>';
      renderingLock = false;
      return;
    }

    var now = Date.now();
    var hasActiveCountdown = false;

    renderingLock = true;
    wrap.innerHTML = exams.map(function (ex, i) {
      var st = ex.sessionStatus || 'Ready';
      var startMs = parseScheduleMs(ex.startTime || ex.start_time);
      var endMs = parseScheduleMs(ex.endTime || ex.end_time);
      var isUpcoming = Boolean(startMs && now < startMs);
      var isEnded = Boolean(endMs && now > endMs);

      var scheduleLine = '';
      if (startMs || endMs) {
        var parts = [];
        if (startMs) parts.push('Starts: ' + fmtScheduleDate(startMs));
        if (endMs) parts.push('Ends: ' + fmtScheduleDate(endMs));
        scheduleLine = '<p class="text-[11px] text-slate-500 mt-1.5 font-medium">' + escLocal(parts.join(' • ')) + '</p>';
      }

      var countdownHtml = '';
      var statusLabel = st;
      var actionHtml = '';

      if (st === 'Submitted') {
        var viewQBtn = '<button type="button" onclick="viewSpExamQuestions(' + i + ')" class="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold">View Question</button>';
        var ansHtml = ex.answerPdfUrl
          ? '<a href="' + escLocal(ex.answerPdfUrl) + '" target="_blank" class="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">View Answer Sheet</a>'
          : '<span class="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold">Submitted ✓</span>';
        actionHtml = '<div class="flex flex-wrap items-center gap-1.5">' + viewQBtn + ansHtml + '</div>';
      } else if (st === 'Locked') {
        actionHtml = '<span class="px-3 py-1 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold">Locked (Contact Admin)</span>';
      } else if (isUpcoming) {
        hasActiveCountdown = true;
        statusLabel = 'Scheduled';
        countdownHtml =
          '<div class="mt-2.5">' +
            '<span class="ejj-cd-pill ejj-cd-upcoming" data-ejj-cd-target="' + startMs + '" data-ejj-cd-prefix="Starts in ">Starts in ' + fmtCountdown(startMs - now) + '</span>' +
          '</div>';
        actionHtml = '<button type="button" disabled class="px-4 py-1.5 rounded-xl bg-slate-200 text-slate-500 text-xs font-bold cursor-not-allowed">Upcoming</button>';
      } else if (isEnded) {
        statusLabel = 'Ended';
        countdownHtml = '<div class="mt-2.5"><span class="ejj-cd-pill ejj-cd-ended">Schedule Ended</span></div>';
        actionHtml = '<button type="button" disabled class="px-4 py-1.5 rounded-xl bg-slate-200 text-slate-500 text-xs font-bold cursor-not-allowed">Exam Ended</button>';
      } else {
        if (startMs || endMs) {
          statusLabel = st === 'Active' ? 'In Progress' : 'Live Now';
          if (endMs) {
            hasActiveCountdown = true;
            countdownHtml =
              '<div class="mt-2.5 flex flex-wrap items-center gap-1.5">' +
                '<span class="ejj-cd-pill ejj-cd-live"><span class="ejj-cd-dot"></span>LIVE NOW</span>' +
                '<span class="ejj-cd-pill ejj-cd-upcoming" data-ejj-cd-target="' + endMs + '" data-ejj-cd-prefix="Closes in ">Closes in ' + fmtCountdown(endMs - now) + '</span>' +
              '</div>';
          } else {
            countdownHtml =
              '<div class="mt-2.5"><span class="ejj-cd-pill ejj-cd-live"><span class="ejj-cd-dot"></span>LIVE NOW</span></div>';
          }
        }
        actionHtml = '<button type="button" onclick="startSpExam(' + i + ')" class="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold">' + (st === 'Active' ? 'Resume Exam' : 'Start Exam') + '</button>';
      }

      return '<div data-ejj-sp-card="1" class="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3">' +
        '<div><div class="flex items-center justify-between gap-2">' +
        '<h3 class="text-sm font-bold text-slate-900">' + escLocal(ex.title) + '</h3>' +
        '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">' + escLocal(ex.mode) + '</span></div>' +
        '<p class="text-xs text-slate-500 mt-1">' + escLocal(ex.subject) + ' • ' + escLocal(ex.duration) + ' mins' + (ex.totalMarks ? ' • ' + escLocal(ex.totalMarks) + ' Marks' : '') + '</p>' +
        scheduleLine +
        countdownHtml +
        '</div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">' +
        '<span class="text-[11px] font-semibold text-slate-500">Status: ' + escLocal(statusLabel) + '</span>' + actionHtml + '</div></div>';
    }).join('');
    renderingLock = false;

    if (hasActiveCountdown) {
      spCountdownTimer = setInterval(tickExamCountdowns, 1000);
    }
  }

  window.renderSpExams = renderSpExamsWithCountdown;

  function watchSpExamsList() {
    var wrap = document.getElementById('sp-exams-list');
    if (!wrap || wrap.__ejjWatched) return;
    wrap.__ejjWatched = true;
    var obs = new MutationObserver(function () {
      if (renderingLock) return;
      if (typeof spData !== 'undefined' && spData && Array.isArray(spData.exams) && spData.exams.length > 0) {
        if (!wrap.querySelector('[data-ejj-sp-card="1"]')) {
          renderSpExamsWithCountdown();
        }
      }
    });
    obs.observe(wrap, { childList: true });
  }

  document.addEventListener('DOMContentLoaded', watchSpExamsList);
  setTimeout(watchSpExamsList, 500);
})();
</script>
<!-- EJJ_SP_COUNTDOWN_END -->
`;

spHtml = spHtml.trimEnd() + '\n' + studentCountdownBlock;
fs.writeFileSync(spPath, spHtml, 'utf8');
console.log('PATCHED OK: StudentPortal.html (Live Countdown + Auto-Live Unlock + Schedule Details)');