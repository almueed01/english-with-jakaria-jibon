# AGENTS.md — English with Jakaria Jibon ERP

> Operating rules and guardrails for any AI coding agent (Antigravity, Gemini, Claude Code, etc.) working on the **English with Jakaria Jibon** coaching ERP project.

## 1. Project Identity & Scope Boundaries
- **Product**: **English with Jakaria Jibon** Coaching Management ERP (Tenant #1 under **Orchid Soft**).
- **Working Folders (ONLY edit inside these two folders)**:
  - App & ERP Source: `F:\english-with-jakaria-jibon-app\`
    - All 14 ERP HTML modules live in `F:\english-with-jakaria-jibon-app\erp-source\`
    - Build script: `F:\english-with-jakaria-jibon-app\build-www.js` (reads from `erp-source\`, outputs `www\index.html`)
    - Archive/backups: `F:\english-with-jakaria-jibon-app\ejj-archive\`
  - Public Website & Portal: `F:\english-with-jakaria-jibon-web\`
    - Landing page: `index.html`
    - Live web portal: `portal.html` (exact copy of `www\index.html`)
- **DO NOT TOUCH**:
  - `F:\oakridge-school-erp\` (untouched Orchid Soft master template)
  - `F:\oakridge-school-erp-live\` (legacy folder — no longer used for Jakaria Sir)
  - `F:\orchid-exam-prep-*` (completely separate product)

## 2. Language & Communication Rules
- **Software UI Text**: 100% clean **English** across Admin Panel and Student Portal (unless an exam question itself is in Bengali).
- **Chat Communication**: Warm, concise **Bengali** with the owner.
- **Commands**: Always use small, sequential Windows `cmd` commands. Never use unescaped `<`, `>`, `&`, `|`, `\"` inside `node -e "..."` one-liners.

## 3. Non-Negotiable Architecture & Security Rules
1. **Backend**: Supabase project `rirfpanvcsbnsdhkhgic` (`https://rirfpanvcsbnsdhkhgic.supabase.co`), Edge Function `dynamic-task` (`v4-hardened`). Never revert to Google Apps Script.
2. **Never Leak Answer Keys**: Strip `answer_key_json` from every exam payload returned to students (`getStudentPortalData`, `startOrResumeStudentExam`).
3. **Never Trust Client Payment Status**: `payStudentFee` (and any `session.role === "student"` call) MUST hardcode `status: "Pending"`, bind `admission_no: session.admissionNo`, and reject `amount <= 0`.
4. **Strict Student Auth**: Students log in ONLY with `admission_no` (`YYYY001` format, starting `2027001`) + registered phone/WhatsApp number. Never allow `admission_no` as password. Reject non-Active students.
5. **Exam Integrity**: Enforce `start_time` and `end_time` strictly on the server (no client `ignoreSchedule` bypass). Block duplicate exam submissions when session status is `Submitted`.
6. **Zero Cross-Class Data Leaks**: If a student profile is missing (`null`) or `class` is empty, reject the session (`Unauthorized: Session expired`) instead of returning other classes' exams or routines.
7. **Strict CORS**: Allow only `https://almueed01.github.io`, `capacitor://localhost`, `http://localhost`, `https://localhost`, `http://127.0.0.1`.
8. **Update Popup Policy**: `New Update Available` modal MUST show ONLY on native Android (`window.Capacitor?.isNativePlatform?.()`), NEVER on web (`portal.html`).
9. **Safe Script Tag Escaping**: Never put literal `</script>` inside a JS string in any `.html` file; always split as `<' + '/script>`.

## 4. Build, Test & Deploy Checklist
Before shipping ANY frontend change:
1. Run `node --check` on any modified `.js` file.
2. Rebuild bundle: `cd /d F:\english-with-jakaria-jibon-app && node build-www.js`
3. Deploy web portal:
   ```cmd
   copy /y F:\english-with-jakaria-jibon-app\www\index.html F:\english-with-jakaria-jibon-web\portal.html
   cd /d F:\english-with-jakaria-jibon-web
   git add portal.html && git commit -m "<clear message>" && git push
   ```
4. For Android APK updates:
   ```cmd
   cd /d F:\english-with-jakaria-jibon-app
   set ANDROID_HOME=F:\Android\Sdk
   set JAVA_HOME=F:\Android\Sdk\jbr
   npx cap sync android
   cd android && gradlew.bat assembleRelease
   copy /y app\build\outputs\apk\release\app-release.apk F:\english-with-jakaria-jibon-app\english-with-jakaria-jibon.apk
   ```
   Upload `english-with-jakaria-jibon.apk` to GitHub Releases (`almueed01/english-with-jakaria-jibon`).

## 5. Mandatory Pre-Ship Audit
Before marking any major feature complete, run a brief **Red Team / Devil's Advocate** check for:
- Auth/RBAC bypass or student data leaks
- Field-name mismatches (`snake_case` DB vs `camelCase` UI)
- Mobile + Desktop layout overflow or hidden navigation
- Broken refresh/session persistence
