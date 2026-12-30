const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const oePath = path.join(ERP_DIR, 'OnlineExams.html');
if (!fs.existsSync(oePath)) throw new Error('OnlineExams.html not found: ' + oePath);

let html = fs.readFileSync(oePath, 'utf8');
if (!html.includes('.getOnlineExamsInitData()')) {
  throw new Error('Could not find .getOnlineExamsInitData() in OnlineExams.html.');
}

html = html.replace(/\.getOnlineExamsInitData\(\)/g, '.getAdminExamCenterData()');
// Also accept classes array as strings or objects just in case
html = html.replace(
  /classesCache = \(res && Array\.isArray\(res\.classes\)\) \? res\.classes : \[\];/,
  "classesCache = (res && Array.isArray(res.classes)) ? res.classes.map(function (c) { return typeof c === 'string' ? c : (c.class_name || c.className || ''); }).filter(Boolean) : [];"
);

fs.writeFileSync(oePath, html, 'utf8');
console.log('FIXED OK: OnlineExams.html (Switched Question Bank loader to getAdminExamCenterData)');