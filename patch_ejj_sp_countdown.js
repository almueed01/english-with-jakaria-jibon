const fs = require('fs');

const TARGET = 'F:\\english-with-jakaria-jibon-app\\erp-source\\StudentPortal.html';
if (!fs.existsSync(TARGET)) {
  throw new Error('File not found: ' + TARGET);
}

const bakPath = TARGET.replace(/\.html$/i, '.bak-countdown-v1.html');
if (!fs.existsSync(bakPath)) {
  fs.copyFileSync(TARGET, bakPath);
  console.log('Backup created:', bakPath);
}

let html = fs.readFileSync(TARGET, 'utf8');

// Remove previous version of this patch if re-running
html = html.replace(/\n*<!-- EJJ_SP_COUNTDOWN_START -->[\s\S]*?<!-- EJJ_SP_COUNTDOWN_END -->\n*/g, '\n');

const countdownBlock = `
<!-- EJJ_SP_COUNTDOWN_START -->
<style id="ejj-sp-countdown-css">
  .ejj-cd-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border-radius: 10px;
    font-size: 11px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    letter-spacing: .2px;
  }
  .ejj-cd-upcoming {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fde68a;
  }
  .ejj-cd-live {
    background: #dcfce7;
    color: #166534;
    border: 1px solid #86efac;
  }
  .ejj-cd-ended {
    background: #f1f5f9;
    color: #64748b;
    border: 1px solid #cbd5e1;
  }
  .ejj-cd-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: #16a34a;
    display: inline-block;
    animation: ejjPulse 1.2s infinite;
  }
  @keyframes ejjPulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: .45; transform: scale(1.25); }
  }
</style>
<script id="ejj-sp-countdown-v1">
(function () {
  var spCountdownTimer = null;

  function parseScheduleMs(val) {
    if (!val) return null;
    var s = String(val).trim();
    if (!s) return null;
    var d = new Date(s);
    if (!isNaN(d.getTime())) return d.getTime();
    var m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})[T ](\\d{2}):(\\d{2})(?::(\\d{2}))?/);
    if (m) {
      return new Date(
        Number(m[1]), Number(m[2]) - 1, Number(m[3]),
        Number(m[4]), Number(m[5]), Number(m[6] || 0)
      ).getTime();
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
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
      });
    } catch (e) {
      return new Date(ms).toLocaleString();
    }
  }

  function tickExamCountdowns() {
    var now = Date.now();
    var needRerender = false;
    document.querySelectorAll('[data-ejj-cd-target]').forEach(function (el) {
      var targetMs = Number(el.getAttribute('data-ejj-cd-target') || 0);
      var prefix = el.getAttribute('data-ejj-cd-prefix') || '';
      var diff = targetMs - now;
      if (diff <= 0) {
        needRerender = true;
      } else {
        el.textContent = prefix + fmtCountdown(diff);
      }
    });
    if (needRerender) {
      renderSpExams();
    }
  }

  window.renderSpExams = function () {
    var wrap = document.getElementById('sp-exams-list');
    if (!wrap) return;
    if (spCountdownTimer) {
      clearInterval(spCountdownTimer);
      spCountdownTimer = null;
    }

    var exams = (typeof spData !== 'undefined' && spData && spData.exams) ? spData.exams : [];
    if (!exams.length) {
      wrap.innerHTML = '<div class="col-span-2 py-8 text-center text-xs text-slate-400">No online exams available for your class.</div>';
      return;
    }

    var now = Date.now();
    var hasActiveCountdown = false;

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
        scheduleLine = '<p class="text-[11px] text-slate-500 mt-1.5">' + spEsc(parts.join(' • ')) + '</p>';
      }

      var countdownHtml = '';
      var statusLabel = st;
      var actionHtml = '';

      if (st === 'Submitted') {
        var viewQBtn = '<button type="button" onclick="viewSpExamQuestions(' + i + ')" class="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold">View Question</button>';
        var ansHtml = ex.answerPdfUrl
          ? '<a href="' + spEsc(ex.answerPdfUrl) + '" target="_blank" class="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">View Answer Sheet</a>'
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

      return '<div class="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3">' +
        '<div><div class="flex items-center justify-between gap-2">' +
        '<h3 class="text-sm font-bold text-slate-900">' + spEsc(ex.title) + '</h3>' +
        '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">' + spEsc(ex.mode) + '</span></div>' +
        '<p class="text-xs text-slate-500 mt-1">' + spEsc(ex.subject) + ' • ' + spEsc(ex.duration) + ' mins' + (ex.totalMarks ? ' • ' + spEsc(ex.totalMarks) + ' Marks' : '') + '</p>' +
        scheduleLine +
        countdownHtml +
        '</div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">' +
        '<span class="text-[11px] font-semibold text-slate-500">Status: ' + spEsc(statusLabel) + '</span>' + actionHtml + '</div></div>';
    }).join('');

    if (hasActiveCountdown) {
      spCountdownTimer = setInterval(tickExamCountdowns, 1000);
    }
  };
})();
</script>
<!-- EJJ_SP_COUNTDOWN_END -->
`;

html = html.trimEnd() + '\n' + countdownBlock;
fs.writeFileSync(TARGET, html, 'utf8');
console.log('PATCHED OK: StudentPortal.html (Live Exam Schedule Countdown & Auto-Live Unlock)');