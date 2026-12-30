const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');
const beforeLen = html.length;

const blocks = [
  ['EJJ_QBANK_PRO', /\n*<!-- EJJ_QBANK_PRO_START -->[\s\S]*?<!-- EJJ_QBANK_PRO_END -->\n*/g],
  ['EJJ_SAVED_BANK_ENH', /\n*<!-- EJJ_SAVED_BANK_ENH_START -->[\s\S]*?<!-- EJJ_SAVED_BANK_ENH_END -->\n*/g],
  ['EJJ_WORDBOX_HTML', /\n*<!-- EJJ_WORDBOX_HTML_START -->[\s\S]*?<!-- EJJ_WORDBOX_HTML_END -->\n*/g]
];

const removed = [];
blocks.forEach(([name, re]) => {
  if (re.test(html)) {
    html = html.replace(re, '\n');
    removed.push(name);
  }
});

html = html.trimEnd() + '\n';
fs.writeFileSync(oePath, html, 'utf8');
console.log('ROLLBACK OK: OnlineExams.html restored cleanly.');
console.log('Removed blocks:', removed.length ? removed.join(', ') : '(none found — already clean)');
console.log('Size:', beforeLen, '->', html.length, 'bytes');