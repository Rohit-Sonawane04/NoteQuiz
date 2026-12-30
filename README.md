# NoteQuiz – AI-Powered Notes-to-MCQ & Flashcard Practice Tool

NoteQuiz is a zero-login, mobile-first educational web application that turns study notes or typed PDFs into interactive MCQs, 3D flip flashcards, and Assertion-Reason questions grounded strictly in the student's supplied notes.

---

## Features

- **SEO Landing Page**: Search-friendly public landing page with clear CTAs, feature sections, FAQ schema, Open Graph metadata, and app entry flow.
- **My Subjects Examples**: Ready-made DSA, Operating System, and Database Management System subject templates in the subject workspace.
- **Zero-Login Instant Practice**: No registration or account wall.
- **Notes Input & Client-Side PDF Upload**:
  - Paste 50–1,000 words (Free) or up to 5,000 words (Exam Pass Pro).
  - One-click **Try with Sample Notes** (~200-word biology snippet).
  - Drag-and-drop **PDF.js** extraction (max 5 MB; 3 pages Free / 20 pages Pro) directly inside the browser — PDFs are never uploaded to the server.
  - Scanned/image PDF detection (< 30 words extracted).
- **AI-Powered Quiz Generation**:
  - Google Gemini Flash API (`@google/genai`) with strict `responseSchema` JSON output.
  - Modes: **MCQs**, **Flashcards**, and **Assertion-Reason** (Pro).
  - Question counts: **5**, **10**, or **15** (Pro).
  - Difficulty: **Direct** or **Exam-Level**.
  - Languages: **English**, **Hindi**, or **Hinglish**.
- **Interactive Practice Engines**:
  - **MCQ & Assertion-Reason Engine**: Progress bar, instant green/red locking feedback, explanations, Previous/Next state preservation, score & accuracy calculation, **Retry Wrong Answers Only** (zero API call), and **Switch to Flashcards**.
  - **3D Flip Flashcards**: Click/tap or Spacebar flip, **Got It** vs **Ask Again** active recall queue with anti-infinite-loop guard.
- **Zero-Database WhatsApp Sharing**: `lz-string` URL hash compression (`#quiz=...`), capped at 10 questions, Web Share API + Copy Link fallback.
- **Printable A4 Revision PDF (Pro)**: Lazy-loaded `jsPDF` export with branding, questions, options, answer key, explanations, auto page breaks, and page numbers. Blurred preview lock for Free users.
- **Zero-Login Exam Pass Pro**: HMAC-SHA256 signed Pro Access Keys (`verify-key.mjs`), expiry checks, ad-free mode, 40/day fair-use cap, and configurable Razorpay/Cashfree payment links.
- **Daily Usage Limits**: Free (3/day) and Pro (40/day) resetting at midnight IST with live countdown timer.

---

## Technology Stack

- **Frontend**: HTML5, CSS3 (custom design system + CSS variables), Vanilla JavaScript (ES Modules)
- **Backend**: Netlify Serverless Functions (Node.js 20)
- **AI**: Google Gemini Flash API via `@google/genai` SDK (`responseSchema`)
- **Client Libraries (Lazy-loaded where heavy)**: `pdf.js`, `jspdf`, `lz-string`
- **Security**: Cloudflare Turnstile, HMAC-SHA256 signed Pro Access Keys, server-side validation

---

## Project Structure

```text
notequiz/
├── package.json
├── netlify.toml
├── .env.example
├── README.md
├── scripts/
│   ├── generate-pro-key.mjs      # Real HMAC-SHA256 Pro key provisioning CLI
│   └── test-functions.mjs        # Automated backend/security unit tests
├── public/
│   ├── index.html
│   ├── styles.css
│   ├── dashboard.css
│   ├── landing.css
│   └── js/
│       ├── app.js                # Main state controller & landing/app routing
│       ├── views.js              # Dashboard, subjects, practice, analytics views
│       ├── storage.js            # Subjects, history, materials metadata & preferences
│       ├── sampleData.js         # Sample notes & Milestone 1 mock quiz data
│       ├── pdfParser.js          # Client-side PDF.js extractor
│       ├── quizPlayer.js         # MCQ & Assertion-Reason player
│       ├── flashcardPlayer.js    # 3D flip card active recall player
│       ├── pdfExporter.js        # jsPDF A4 revision sheet generator
│       └── shareManager.js       # lz-string URL hash sharing
└── netlify/
    └── functions/
        ├── generate-quiz.mjs     # Gemini Flash serverless endpoint
        └── verify-key.mjs        # Signed Pro Access Key verifier
```

---

## Installation & Setup

1. **Install dependencies** (requires Node.js 20+):
   ```bash
   npm install
   ```

2. **Create local `.env` from template**:
   ```bash
   cp .env.example .env
   ```

3. **Set required environment variables** (in `.env` locally, and in Netlify Dashboard for production):
   | Variable | Purpose |
   | --- | --- |
   | `GEMINI_API_KEY` | Google AI Studio API key (never exposed in frontend). |
   | `GEMINI_MODEL` | Optional override for Gemini Flash model (default: `gemini-2.5-flash`). |
   | `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile server-side secret key. |
   | `PRO_KEY_SALT` | Long random secret salt used to sign and verify Pro Access Keys. |
   | `ALLOW_LOCAL_DEV_BYPASS_TURNSTILE` | Set `true` **only** during local testing without Turnstile. Keep `false` in production. |

4. **Update frontend runtime config** in `public/index.html` (`window.NOTEQUIZ_CONFIG`):
   - `turnstileSiteKey`: Your Cloudflare Turnstile Site Key.
   - `paymentLink7Day`: Your ₹29 Razorpay/Cashfree payment link.
   - `paymentLink30Day`: Your ₹49 Razorpay/Cashfree payment link.

---

## Pro Access Key Provisioning (No Database)

Generate real HMAC-SHA256 signed Pro keys using the exact same `PRO_KEY_SALT` configured on Netlify:

```powershell
# PowerShell
$env:PRO_KEY_SALT="replace_with_your_real_salt"
npm run generate:key -- --plan 7D --count 5
npm run generate:key -- --plan 30D --count 5
```

```bash
# macOS / Linux
PRO_KEY_SALT="replace_with_your_real_salt" npm run generate:key -- --plan 7D --count 5
```

Key format: `NQ-<7D|30D>-<EXPIRY_YYYYMMDD>-<NONCE>-<HMAC10>`.
Both `verify-key.mjs` and `generate-quiz.mjs` verify the signature with constant-time `crypto.timingSafeEqual` and reject expired keys automatically.

---

## Local Development & Testing

- **Static UI Preview (Milestone 1 mock fallback on localhost)**:
  ```bash
  npm run dev
  ```
  Opens at `http://localhost:8888`.

- **Full-Stack Local Dev (Live Netlify Functions + Gemini AI)**:
  ```bash
  npm run netlify:dev
  ```

- **Run Backend Security & Validation Tests**:
  ```bash
  npm run test:backend
  ```

---

## Netlify Deployment

1. Push the repository to GitHub (ensure `.env` is ignored by `.gitignore`).
2. Import the repository in **Netlify**.
   - Publish directory: `public` (already configured in `netlify.toml`)
   - Functions directory: `netlify/functions` (already configured in `netlify.toml`)
3. Add `GEMINI_API_KEY`, `TURNSTILE_SECRET_KEY`, and `PRO_KEY_SALT` in **Site Settings → Environment Variables**.
4. Deploy. No manual build command is required.

---

## Known Limitations (MVP v1.0)

- **Daily Usage Limits**: Enforced via `localStorage` in MVP v1.0; users clearing browser storage or switching devices can bypass the client-side count. Upstash Redis / IP rate-limiting is planned for v1.1.
- **No OCR**: Scanned images or handwritten PDFs cannot be extracted client-side and display a clear warning message.
- **URL Sharing Cap**: Shared links are capped at 10 questions to remain within safe browser/WhatsApp URL limits.
- **External Credentials Required**: Live Gemini generation, Turnstile verification, and payment links require your own production keys and links.
