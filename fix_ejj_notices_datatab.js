const fs = require('fs');
const path = require('path');

const ERP_DIR = 'F:\\english-with-jakaria-jibon-app\\erp-source';
const stPath = path.join(ERP_DIR, 'Settings.html');
if (!fs.existsSync(stPath)) throw new Error('Settings.html not found: ' + stPath);

let stHtml = fs.readFileSync(stPath, 'utf8');

// Fix 1: Add data-tab="notices" so switchAdminTab() finds & unhides the panel!
stHtml = stHtml.replace(
  '<div id="tab-notices" class="admin-tab-panel hidden space-y-5">',
  '<div id="tab-notices" data-tab="notices" class="admin-tab-panel hidden space-y-5">'
);

// Fix 2: Ensure panel placement uses [data-tab="settings"] fallback and immediately reveals if active
stHtml = stHtml.replace(
  "var stTab = document.getElementById('tab-settings');",
  "var stTab = document.querySelector('.admin-tab-panel[data-tab=\"settings\"]') || document.getElementById('tab-settings');"
);

if (!stHtml.includes('data-tab="notices"')) {
  throw new Error('Could not find #tab-notices in Settings.html. Run patch_ejj_notices_sidebar_tab.js first.');
}

fs.writeFileSync(stPath, stHtml, 'utf8');
console.log('FIXED OK: Added data-tab="notices" to #tab-notices in Settings.html!');