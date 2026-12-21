# Clinic feedback kiosk + admin panel

Patients rate doctors, nurses and the clinic on a tablet (Uzbek / Russian).
Admins manage employees (with photo and direction), directions, and read feedback and statistics.

- **Frontend:** React + Vite, hosted free on **Netlify**
- **Database:** a **Google Sheet** (via Google Apps Script). Staff photos are saved to **Google Drive**
- **Kiosk:** `https://<your-site>.netlify.app/` · **Admin:** `https://<your-site>.netlify.app/admin`

Without the Google setup the site runs in **demo mode** (data stays in that browser, password `admin123`).

---

## 1. Google Sheet + Apps Script (backend, ~5 min)

1. Create a new Google Sheet, e.g. **"Clinic feedback"**.
2. In the Sheet: **Extensions → Apps Script**. Delete the sample code and paste all of [`apps-script/Code.gs`](apps-script/Code.gs). Save.
3. In the function dropdown pick **`setup`** → **Run**. Allow the permissions (Sheets + Drive).
   This creates the sheets `Направления`, `Сотрудники`, `Отзывы о врачах`, `Отзывы о медсёстрах`, `Отзывы о клинике` (Russian column headers), a Drive folder **"Clinic feedback photos"**, and the default password `admin123`.
   Settings (password, clinic name, timers) are kept in **Apps Script → ⚙ Project Settings → Script properties**, not in a sheet.
4. **Deploy → New deployment → ⚙ Select type: Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - **Deploy** → copy the **Web app URL** (ends with `/exec`).
5. Change the admin password: in the admin panel → Sozlamalar → Admin paroli (or edit the `adminPassword` script property).

> When you change `Code.gs` later: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (the URL stays the same).

## 2. Netlify (frontend)

1. https://app.netlify.com → **Add new site → Import an existing project → GitHub** → pick `clinic-feedback`.
2. Build settings are read from `netlify.toml` (build `npm run build`, publish `dist`). Click **Deploy**.
3. **Site configuration → Environment variables → Add variable**
   `VITE_API_URL` = your Apps Script `/exec` URL.
4. **Deploys → Trigger deploy → Deploy site** (env vars apply at build time).
5. Optional: **Domain management** → rename the site (e.g. `javohir-clinic.netlify.app`).

Every push to `main` redeploys automatically.

## 3. Kiosk tablet / terminal

The kiosk is built for clinic tablets and floor-stand terminals, in **portrait or landscape**
(tested at 768×1024, 800×1280, 1080×1920, 1024×768, 1280×800). It never scrolls the page, uses large touch targets,
blocks pinch-zoom and long-press menus, and goes full screen on the first tap.

**Android tablet / terminal (recommended)**
1. Open `https://<your-site>.netlify.app` in Chrome → ⋮ → **Add to Home screen / Install app**. It opens full screen, without the address bar.
2. Lock the device to this app: Settings → Security → **App pinning** (Screen pinning), open the app, pin it.
   For a dedicated terminal, a kiosk browser such as *Fully Kiosk Browser* (start URL = your site) also works and can auto-start on boot.
3. Turn off auto-sleep (Display → Screen timeout → max) and keep the device on its charger.

**iPad**: Safari → Share → **Add to Home Screen**, then Settings → Accessibility → **Guided Access** to lock it.

After a submission the kiosk returns home in 8 s, and after 45 s of inactivity — both editable in Sozlamalar.

---

## Data model (Google Sheet, headers in Russian)

| Sheet | Columns |
|---|---|
| Направления | [ID] · Название (на узбекском) · Название (на русском) · [Цвет] · [Порядок] |
| Сотрудники | [ID] · Врач или медсестра · [ID направления] · Направление · ФИО (на узбекском) · ФИО (на русском) · Должность ×2 · Ссылка на фото · [ID фото] · Показывать в киоске (Да/Нет) · Дата добавления |
| Отзывы о врачах | [ID] · Дата и время · Язык пациента · [ID сотрудника] · Врач · Направление · Оценка (1–5) · Звёзды · Что отметил пациент · Комментарий пациента |
| Отзывы о медсёстрах | same, with «Медсестра» |
| Отзывы о клинике | [ID] · Дата и время · Язык пациента · Тема · Оценка (1–5) · Звёзды · Что отметил пациент · Комментарий пациента |

[..] columns are hidden technical columns (IDs, colour, order): the app needs them, so don't delete them. Colours and order are managed in the admin panel.
Columns are read by position: headers can be renamed, but don't reorder or insert columns.
Settings live in Script properties: `adminPassword`, `clinicName`, `returnSeconds`, `idleSeconds`, `photoFolderId`.

## Where photos are stored

Photos never go to Netlify. The admin's browser shrinks each photo to max 800 px JPEG (usually 50–150 KB) and sends it to Apps Script,
which saves it in your Google Drive folder **"Clinic feedback photos"** (shared as "anyone with the link can view") and writes the link into `Сотрудники → Фото`.
Replacing or deleting an employee moves the old photo to Drive's trash.

Feedback reasons and topics are always saved in Uzbek, whatever language the patient used.
Deleting an employee keeps their old feedback rows.

## Local development

```bash
npm install
cp .env.example .env.local   # put VITE_API_URL here, or leave empty for demo mode
npm run dev
```

## Notes & limits

- Admin login uses one password; sessions last 6 hours. The password is checked inside Apps Script, never shipped to the browser.
- Photos are resized in the browser to max 800 px before upload and shared as "anyone with the link can view" so the kiosk can show them. If your Google Workspace blocks public link sharing, photos will not load on the kiosk.
- Apps Script free quotas are far above a single clinic's traffic (thousands of submissions per day).

## Employee order

The kiosk shows employees in the same order as the rows in the **Сотрудники** sheet.
Change it in the admin panel (drag the ⠿ handle in Xodimlar, or focus it and press ↑ / ↓),
or move rows in the sheet itself. New employees are added at the end.
