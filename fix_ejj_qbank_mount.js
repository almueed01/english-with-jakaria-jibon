const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');

const oldFnRe = /function findBankMountCard\(\)\s*\{[\s\S]*?\n  \}/;
if (!oldFnRe.test(html)) {
  throw new Error('Could not find findBankMountCard() in OnlineExams.html.');
}

// Strict INNERMOST card match inside [data-tab="onlineexams"] ONLY
const newFn = `function findBankMountCard() {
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
  }`;

html = html.replace(oldFnRe, newFn);

// Mount INSIDE the Saved Question Bank card (at its very top, before its first child)
// so it hides & shows strictly with the "2. Question Bank" sub-tab!
const oldInsert = 'card.parentNode.insertBefore(root, card);';
const newInsert = 'card.insertBefore(root, card.firstChild);';
if (!html.includes(oldInsert)) {
  throw new Error('Could not find card.parentNode.insertBefore(root, card); in OnlineExams.html.');
}
html = html.replace(oldInsert, newInsert);

// Also remove any previously misplaced root outside the Saved Question Bank card on re-run
const oldGuard = "if (document.getElementById('ejj-qbank-pro-root')) return;";
const newGuard = `var existingRoot = document.getElementById('ejj-qbank-pro-root');
    if (existingRoot) {
      var hostCheck = findBankMountCard();
      if (hostCheck && hostCheck.contains(existingRoot)) return;
      if (hostCheck) { hostCheck.insertBefore(existingRoot, hostCheck.firstChild); return; }
      return;
    }`;
if (html.includes(oldGuard)) {
  html = html.replace(oldGuard, newGuard);
}

fs.writeFileSync(oePath, html, 'utf8');
console.log('FIXED OK: OnlineExams.html (Question Bank Pro mounted strictly inside 2. Question Bank sub-tab)');