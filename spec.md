# SPEC.md — English with Jakaria Jibon ERP

## 1. Institute & Live Endpoints
- **Institute Name**: English with Jakaria Jibon
- **Address**: 2nd Floor, Children Foundation School, Tajmahal Road, Mohammadpur, Dhaka
- **Phone**: `01705212151`
- **Brand Palette**: Deep Indigo `#1E1B4B` / `#312E81`, Gold `#F59E0B`, Emerald `#10B981`
- **Homepage**: `https://almueed01.github.io/english-with-jakaria-jibon/`
- **Web Portal**: `https://almueed01.github.io/english-with-jakaria-jibon/portal.html`
- **1-Click Direct APK (GitHub Releases)**: `https://github.com/almueed01/english-with-jakaria-jibon/releases/latest/download/english-with-jakaria-jibon.apk` (Current: `v2.1.0`)
- **Supabase Project**: `rirfpanvcsbnsdhkhgic`
  - Edge Function: `https://rirfpanvcsbnsdhkhgic.supabase.co/functions/v1/dynamic-task`
  - Storage Buckets: `erp-photos` (logo at `erp-photos/logo.png`, student photos), `erp-exams` (question PDFs/images & answer keys)

## 2. Database Schema (21 Tables in Supabase `public`)
- **Core Config & Auth**: `config`, `admin_users`, `auth_sessions`, `login_attempts`
- **Academics & People**: `classes`, `subjects`, `staff`, `students`, `admissions`, `enrollment_history`
- **Finance**: `class_fees`, `student_fees`, `fees`
- **Exams & Results**: `results`, `question_bank`, `exams` (includes `start_time`, `end_time`, `total_marks`, `instructions`), `exam_sessions`, `exam_submissions`
- **Communication & Logs**: `notices`, `routine`, `activity_log`

## 3. Implemented Modules & Current State
### Admin Portal (`Index.html` + 12 Module HTMLs in `erp-source\`)
1. **Main Dashboard (`Dashboard.html`)**: Live counts, fee charts, recent exams/notices/activity.
2. **New Admission & Biodata (`Admission.html`)**: Auto-generated `YYYY001` Student ID (`2027001`, `2027002`...), Pending Online Applications card with `Load & Admit`.
3. **Class Promotion (`Promotion.html`)**: Live student search (Name/ID/Phone/Class), compact scrollable student & history lists, bulk promotion.
4. **Students & Biodata (`Students.html`)**: Search, class/status filters, Biodata/Edit/Photo/ID Card/TC actions.
5. **Fee Collection & Receipt (`Fees.html`)**: 3 clean sub-tabs (`1. Collect Fee & Receipts`, `2. Class & Student Fee Setup`, `3. Payment Numbers`), receipt search, sticky scrollable tables.
6. **Results & Marks Entry (`Results.html`)** & **Marksheet (`Marksheet.html`)**: Bulk marks entry, printable PDF marksheet & WhatsApp share.
7. **Online Exams (`OnlineExams.html`)**: 4 clean sub-tabs (`1. Create / Upload Exam`, `2. Question Bank`, `3. Published Exams`, `4. Sessions & Submissions`), Admin `View Question` + A4 Print/PDF modal, Exam Schedule (`start_time`, `end_time`, `total_marks`, `instructions`), Answer Key & Auto-Check.
8. **Teachers & Staff (`Staff.html`)**, **User Management (`Users.html`)**, **Settings (`Settings.html`)** (3 sub-tabs: `Institute, Branding & App`, `Classes & Subjects`, `Notices & Class Routine`).

### Student Portal (`StudentPortal.html`)
- Zero-flash session restore + active tab persistence on refresh.
- Always-visible Desktop Top Navigation Bar (`Overview`, `Fees & Payments`, `Online Exams`, `Exam Results`, `Routine & Notices`) + mobile drawer + `← Back to Overview` buttons.
- Clickable Overview stat cards (`Regular Monthly Fee`, `Paid Receipts`, `Available Exams`, `Published Results`).
- Academic question-paper layout (centered header, metadata bar, instructions, numbered questions, 2-column MCQ options) + A4 `Download / Print Question PDF`.

## 4. Next Priority Upgrade (Deadline: Dec 29, 2026)
### OCR & Table-Perfect Question Paper Engine
- **Goal**: Restore and exceed the original Google Apps Script OCR workflow on Supabase so English 1st & 2nd Paper exams with **tables** (Information Transfer, Matching Column A/B/C, Substitution Tables, Cloze Test Word Boxes) and **MCQs** render cleanly.
- **Required Modes**:
  1. `useOcr = ON`: Extract structured questions + MCQ options + **HTML bordered tables** (from uploaded PDF/Image or direct paste), with a live preview/edit step before publishing.
  2. `useOcr = OFF`: Skip OCR and store/display the original uploaded PDF/Image directly from Supabase `erp-exams` Storage.
- **Render Parity**: Admin `View Question`, Student Portal `Start Exam`, and A4 `Print / PDF` must all render tables with crisp borders and zero broken columns.

## 5. Pending Owner/Client Setup (By Jakaria Sir)
- Enter real **bKash / Nagad / Rocket** numbers in `Admin → Fees → Payment Numbers` (replacing `01700-000000`).
- Change `mostafisur@ejj.com` password from temporary `123456` in `Admin → Users`.
