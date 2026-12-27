<div align="center">

  <img src="./icons/icon.svg" alt="Scanify Logo" width="72" height="72" />

  <h1>Scanify</h1>

  <p><strong>Free Online QR Code Generator &amp; Scanner</strong></p>

  <p>
    Scanify is a modern, client-side web application for generating, customizing, scanning,
    and managing QR codes through a clean, responsive interface.
  </p>

  <p>
    <a href="https://jethwa76.github.io/Scanify/">
      <img src="https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0D9488?style=flat-square" alt="Live Demo" />
    </a>
    <a href="https://github.com/jethwa76/Scanify">
      <img src="https://img.shields.io/badge/Repository-jethwa76%2FScanify-181717?style=flat-square&logo=github" alt="GitHub Repository" />
    </a>
    <img src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML5" />
    <img src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white" alt="CSS3" />
    <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=111827" alt="JavaScript" />
    <img src="https://img.shields.io/badge/Hosting-GitHub%20Pages-222222?style=flat-square&logo=githubpages&logoColor=white" alt="Hosted on GitHub Pages" />
  </p>

  <p>
    <a href="https://jethwa76.github.io/Scanify/"><strong>Live Demo</strong></a>
    ·
    <a href="https://github.com/jethwa76/Scanify"><strong>Source Code</strong></a>
    ·
    <a href="#features"><strong>Features</strong></a>
    ·
    <a href="#local-development-setup"><strong>Run Locally</strong></a>
  </p>

</div>

---

## Live Demo

Visit the deployed website on GitHub Pages:

**[https://jethwa76.github.io/Scanify/](https://jethwa76.github.io/Scanify/)**

> Note: Camera-based QR scanning requires a secure context (`https://` or `http://localhost`). Image upload scanning works anywhere.

---

## Project Preview

![Scanify Preview Banner](./icons/og-image.jpg)

Scanify runs entirely in the browser with no backend server, no user accounts, and no trackers. Your inputs, camera stream, uploaded images, and saved history stay strictly on your device.

---

## Features

| Area | Capabilities |
| :--- | :--- |
| **QR Code Generator** | 11 QR formats, category filters, live preview, custom colors & presets, WCAG contrast warning, quiet zone margin, export sizes up to `1024 px`, centered logo overlay, PNG & true vector SVG downloads, clipboard copy |
| **QR Code Scanner** | Real-time camera scanning (`jsQR`), camera switching, drag-and-drop & file upload scanning, large-image downscaling, parsed content summaries, explicit confirmation modal before opening links |
| **History & Favorites** | Persistent `localStorage` history, live activity stats, vector SVG thumbnails, search, filter (`All`, `Generated`, `Scanned`, `Favorites`), List/Grid views, preview modal, JSON export, individual delete & clear all |
| **UI, Accessibility & PWA** | Responsive desktop/mobile layout, light and dark themes, working Reduce Motion toggle, keyboard-accessible tabs & modals, skip-to-content link, `manifest.webmanifest`, offline-caching service worker (`sw.js`) |
| **SEO & Metadata** | Semantic HTML, canonical URL, Open Graph & Twitter Card metadata, JSON-LD `WebApplication` schema, `robots.txt`, `sitemap.xml`, Google Search Console verification tag |

---

## QR Code Generator Functionality

Scanify organizes QR generation into three filterable categories alongside an **All types** view:

- **Popular**
  - **URL** — validates syntax and restricts protocols to `http://` and `https://` (auto-prefixes `https://` when omitted).
  - **Text** — plain text encoding with live character counter (`0 / 1000`).
  - **Wi-Fi** — supports `WPA/WPA2/WPA3`, `WEP`, and open (`nopass`) networks, hidden network flag, password show/hide toggle, and ZXing-compliant character escaping.
  - **Contact / vCard** — generates vCard 3.0 entries (`N`, `FN`, `ORG`, `TITLE`, `TEL`, `EMAIL`, `URL`, `ADR`) with proper escaping.
- **Communication**
  - **Email** — creates `mailto:` URIs with optional subject and message body.
  - **Phone** — validates phone digits and creates `tel:` URIs.
  - **SMS** — creates `SMSTO:` URIs with optional message body.
  - **Social** — normalizes handles or full URLs for GitHub, LinkedIn, Instagram, X / Twitter, YouTube, WhatsApp, and Facebook.
- **Utility**
  - **Location** — validates latitude (`-90` to `90`) and longitude (`-180` to `180`) with optional place label (`geo:` URI).
  - **Event** — generates `BEGIN:VEVENT` calendar payloads with start/end validation.
  - **Payment** — supports **UPI** (`upi://pay`), **PayPal.me**, and **Bitcoin** (`bitcoin:`).

### Customization & Export Options

- **One-click color presets**: `Classic`, `Teal`, `Ocean`, `Forest`, and `Inverted`
- **Custom foreground & background colors**: synced color picker and hex inputs
- **Low-contrast warning**: computes color contrast ratio and warns below `3.0:1`
- **Export size**: `128 px` to `1024 px` (rendered at full selected resolution)
- **Quiet zone margin**: `0` to `6` modules for reliable scanning
- **Error correction level**: `L (7%)`, `M (15%)`, `Q (25%)`, or `H (30%)`
- **Centered logo upload**: validates image type & max size (`2 MB`), preserves aspect ratio, and raises error correction to `H` when previously `L`/`M`
- **Export actions**: **Download PNG**, **Download SVG** (true vector `<path>` markup generated directly from the QR matrix), **Copy Image** (`ClipboardItem` API), and **Copy Payload**
- **Live Preview**, **Regenerate**, **Clear**, inline validation alerts, and collapsible encoded payload preview

---

## QR Code Scanner Functionality

- **Real-time camera scanning** via `MediaDevices.getUserMedia` and `jsQR` with throttled `requestAnimationFrame` (`inversionAttempts: 'attemptBoth'`)
- **Image upload scanning** via file picker or drag-and-drop dropzone (scales large images down to max `1200 px` with full-resolution fallback)
- **Permission & state handling** with dedicated idle, loading, and active scanning states plus clear errors for `NotAllowedError`, `NotFoundError`, `NotReadableError`, and non-HTTPS contexts
- **Multi-camera switching** when more than one video input is available
- **Smart result view**: detects content type, displays parsed summaries (Wi-Fi, vCard, Location, Email, Phone), and shows raw decoded content
- **Safe link handling**: external URLs (`http:`/`https:` only), email, and phone actions require confirmation via an in-app modal before opening
- **Productivity actions**: copy scanned content, native Web Share (when supported), and **Recreate QR** to load decoded text back into the generator
- **Resource cleanup**: automatically stops the camera stream when the tab becomes hidden (`visibilitychange`) or unloads (`beforeunload`)

---

## Additional Features

- **Activity Stats Strip**: displays live local counts for Saved items, Generated, Scanned, and Favorites
- **Quick Hero Preview**: interactive QR card on load with instant PNG download
- **History & Favorites Library**: real vector SVG thumbnails, search by content/type/kind, filter chips, List/Grid toggle, preview modal with PNG/SVG export, and JSON backup export
- **Privacy Controls**: pause/resume local history saving (`Save history locally` toggle in Settings) and real storage usage readout
- **Theme & Accessibility**: persistent dark/light mode synced with `theme-color`, functional **Reduce Motion** switch, keyboard arrow navigation on format tabs, `Escape` handling for modals and mobile drawer
- **Offline App Installation**: `manifest.webmanifest`, icon set, and `sw.js` service worker caching core static files using relative `./` paths

---

## Technologies Used

Only technologies actually present in the repository and loaded by the application are listed below:

| Category | Technology | Source / Notes |
| :--- | :--- | :--- |
| **Markup** | HTML5 | Semantic structure, ARIA roles, JSON-LD, Open Graph, Twitter Card |
| **Styling** | CSS3 | Custom properties, light/dark themes, CSS Grid & Flexbox, responsive media queries |
| **Logic** | Vanilla JavaScript (ES5/ES6 browser APIs) | Modular IIFE architecture in `app.js` |
| **QR Generation** | [`qrcodejs` `1.0.0`](https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js) | Loaded via CDN; matrix extracted for full-res Canvas & true vector SVG |
| **QR Decoding** | [`jsQR` `1.4.0`](https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js) | Loaded via CDN; decodes camera frames & uploaded images locally |
| **Typography** | Google Fonts (`DM Sans`, `JetBrains Mono`) | Loaded via `index.html` |
| **Storage & Offline** | `localStorage`, Service Worker (`sw.js`), Web App Manifest | Strictly client-side |
| **Hosting** | GitHub Pages | Static deployment from `main` branch |
| **Dev Config** | `jest` (`^29.0.0`), `playwright` (`^1.40.0`) | Listed in `package.json` `devDependencies` (no test suites currently added) |

---

## Project Folder Structure

```text
Scanify/
├── icons/
│   ├── apple-touch-icon.png   # iOS home screen icon (180x180)
│   ├── icon-192.png           # PWA icon (192x192)
│   ├── icon-512.png           # PWA icon (512x512)
│   ├── icon.svg               # Scalable app logo & favicon
│   └── og-image.jpg           # Open Graph & Twitter preview banner
├── .gitignore                 # Ignores node_modules, logs, and OS artifacts
├── .nojekyll                  # Disables Jekyll processing on GitHub Pages
├── app.js                     # Generator, scanner, history, modals, theme & PWA logic
├── index.html                 # Main page, semantic sections, SEO & structured data
├── manifest.webmanifest       # Progressive Web App manifest (relative ./ scope)
├── package.json               # Project metadata, scripts, and devDependencies
├── package-lock.json          # Lockfile for declared devDependencies
├── README.md                  # Project documentation
├── robots.txt                 # Crawler instructions & sitemap link
├── sitemap.xml                # XML sitemap for GitHub Pages URL
├── styles.css                 # Minimal SaaS design system (dark & light themes)
├── sw.js                      # Offline caching service worker
└── TODO.md                    # Historical task note from logo-centering fix
```

---

## Installation Instructions

1. **Clone the repository**

   ```bash
   git clone https://github.com/jethwa76/Scanify.git
   cd Scanify
   ```

2. **Dependencies**

   Scanify requires **no `npm install` to run** because it is a static HTML/CSS/JS site with runtime libraries (`qrcodejs` and `jsQR`) loaded via CDN.

   Only install npm packages if you plan to write or run Jest/Playwright tests declared in `package.json`:

   ```bash
   npm install
   ```

---

## Local Development Setup

Serve the project over `http://localhost` (recommended so the service worker and camera API work properly):

**Option 1 — Python 3**

```bash
python -m http.server 8000
```

**Option 2 — VS Code Live Server**

Open `index.html` and click **Go Live**.

Then open `http://localhost:8000` in your browser.

---

## Build Instructions

Scanify uses a **zero-build static architecture** — no bundler, transpiler, or compile step is required. The files in the repository root are served directly in production.

You can run the included sanity check script from `package.json`:

```bash
npm run verify
```

This checks that the core static entry files (`index.html`, `app.js`, and `styles.css`) are present.

> Note: `npm test` (`jest`) and `npm run test:playwright` (`playwright test`) are defined in `package.json`, though automated test files have not yet been added to the repository.

---

## GitHub Pages Deployment Guide

Scanify is pre-configured for GitHub Pages subpath hosting (`https://jethwa76.github.io/Scanify/`):

- All local assets use relative `./` paths (`./styles.css`, `./app.js`, `./manifest.webmanifest`, `./sw.js`, `./icons/...`).
- `.nojekyll` ensures GitHub Pages serves every file verbatim.
- `manifest.webmanifest` and `sw.js` are scoped to `./`.
- `index.html` includes the canonical URL, Open Graph tags, Twitter Card tags, and Google Search Console verification meta tag.

To deploy updates:

1. Push your changes to the `main` branch:

   ```bash
   git add .
   git commit -m "Describe your changes"
   git push origin main
   ```

2. In GitHub, go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose **`main`** and folder **`/ (root)`**, then save.
4. Wait for deployment to complete and visit: `https://jethwa76.github.io/Scanify/`.

---

## Usage Instructions

1. **Generate a QR Code**
   - Go to **Generator**, pick a category or format tab (e.g., URL, Wi-Fi, vCard, Location).
   - Fill in the required fields. With **Live preview** enabled, the QR preview updates automatically.
   - Customize colors, apply a preset, adjust size/quiet zone, or upload a centered logo.
   - Click **Generate & Save** to validate and store the entry in local history.
   - Export with **Download PNG**, **Download SVG**, **Copy Image**, or **Copy Payload**.

2. **Scan a QR Code**
   - Go to **Scanner** and click **Start Camera** (grant camera permission), or drag and drop / upload an image containing a QR code.
   - Review the parsed summary and raw content.
   - Click **Open Link** only if you trust the destination; confirm inside the modal to open it.

3. **Manage History & Favorites**
   - Open **History** to search, filter (`All`, `Generated`, `Scanned`, `Favorites`), toggle List/Grid layout, star important codes, preview full QR codes, or re-download PNG/SVG files.
   - Use **Export JSON** to back up your local history or **Clear All** to wipe it.

4. **Install as an App (Optional)**
   - Click **Install** in the header (or **Settings → Install App**) when prompted by a supported browser.

---

## Screenshots

### Social Preview Banner

![Scanify Open Graph Preview](./icons/og-image.jpg)

### Interface Captures *(Placeholders — add screenshots to `./screenshots/` when ready)*

| View | Screenshot |
| :--- | :--- |
| **Generator (Dark Theme)** | _Add `./screenshots/generator-dark.png`_ |
| **Scanner (Active / Decoded)** | _Add `./screenshots/scanner.png`_ |
| **History & Favorites** | _Add `./screenshots/history.png`_ |
| **Mobile & Light Theme** | _Add `./screenshots/mobile-light.png`_ |

---

## Future Improvements

Planned ideas (not yet implemented):

- Add automated unit and end-to-end test suites using the configured `jest` and `playwright` dependencies.
- Support importing JSON history backups back into `localStorage`.
- Add optional custom QR module/finder styling (rounded dots, styled corner eyes).
- Bundle or locally vendor `qrcodejs` and `jsQR` so first-visit offline use does not depend on external CDNs.
- Add batch QR code generation and ZIP download support.
- Add a standalone `LICENSE` file and `CONTRIBUTING.md` guide once confirmed.

---

## Developer Information

### About the Developer

Hi, I'm **Harsh Jethwa**, a Computer Engineering student at Parul University, passionate about software development, full-stack engineering, problem-solving, and building practical web applications.

I enjoy developing useful applications with modern technologies and continuously improving my software engineering skills.

| Detail | Information |
| :--- | :--- |
| **Full Name** | Harsh Yatinkumar Jethwa |
| **Professional Name** | Harsh Jethwa |
| **Role** | Computer Engineering Student & Full Stack Developer |
| **University** | Parul University |
| **Degree** | B.Tech in Computer Engineering (Graduation: 2028) |
| **Location** | Vadodara, Gujarat, India |

---

## Connect With Me

- **GitHub:** [https://github.com/jethwa76](https://github.com/jethwa76)
- **Portfolio:** [https://jethwa76.github.io/portfolio/](https://jethwa76.github.io/portfolio/)
- **LinkedIn:** [https://www.linkedin.com/in/harsh-jethwa/](https://www.linkedin.com/in/harsh-jethwa/)

---

## License

`package.json` and the application footer currently reference the **MIT License**, though a standalone `LICENSE` file is not yet included in the repository root. Please confirm before publishing or redistributing if a formal license file should be added.
