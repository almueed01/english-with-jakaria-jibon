const fs = require('fs');
const path = require('path');

const APP_DIR = 'F:\\english-with-jakaria-jibon-app';
const CFG_PATH = path.join(APP_DIR, 'capacitor.config.json');

if (!fs.existsSync(CFG_PATH)) {
  throw new Error('capacitor.config.json not found at: ' + CFG_PATH);
}

const bakPath = path.join(APP_DIR, 'capacitor.config.bak-offline.json');
if (!fs.existsSync(bakPath)) {
  fs.copyFileSync(CFG_PATH, bakPath);
  console.log('Backup created:', bakPath);
}

const cfg = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));

cfg.server = Object.assign({}, cfg.server || {}, {
  url: 'https://almueed01.github.io/english-with-jakaria-jibon/portal.html',
  cleartext: false,
  allowNavigation: [
    'almueed01.github.io',
    '*.supabase.co'
  ]
});

fs.writeFileSync(CFG_PATH, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
console.log('UPDATED OK: capacitor.config.json -> Live Auto-Update enabled!');
console.log('Target URL:', cfg.server.url);