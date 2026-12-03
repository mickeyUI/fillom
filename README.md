# Fillom — AI-Powered Browser Autofill Agent

Chrome Manifest V3 extension built with React, TypeScript, Vite, Tailwind CSS, and Dexie.js (IndexedDB).

## Features

- **Local-First Profile Management**: Full CRUD for personal info, education, skills, work experience, projects, and certifications stored in IndexedDB.
- **CV Import & Review**: Upload PDF or DOCX resumes, extract text locally (PDF.js / Mammoth), parse structured fields via an OpenAI-compatible LLM, detect duplicates, and review before saving.
- **Document Library**: Store resumes, profile pictures, transcripts, certificates, and recommendations in IndexedDB with separate blob storage, previewing, renaming, and categorization.
- **Webpage Form Analysis & Matching**: Read-only DOM inspection (including open Shadow DOM) with deterministic + optional AI classification and profile matching.
- **Safe Review & Verified Autofill**: Review, edit, or exclude every proposed value before filling; supports text, textarea, select, multi-select, radio, checkbox, comma-separated, tag inputs, autocomplete, file uploads (`DataTransfer` with manual fallback), and AI-generated application answers. Never auto-selects legal/consent checkboxes and never auto-submits forms.

## Permissions

- `activeTab` & `scripting`: Inspect and fill forms on the active tab when triggered by the user.
- `storage`: Persist extension settings (AI consent, OpenAI-compatible endpoint/model/key, answer length) and recoverable service worker workflow state in `chrome.storage.local`.
- `host_permissions` (`https://*/*`, `http://localhost/*`): Allow user-configured OpenAI-compatible API or local proxy requests.

## Setup & Build

```bash
npm install
npm run typecheck
npm test
npm run build
```

## Load in Chrome

1. Open `chrome://extensions/` and enable **Developer mode**.
2. Click **Load unpacked** and select the `dist/` directory.
3. Open Fillom, configure your AI provider in **Settings** (optional for deterministic autofill; required for CV extraction and AI answers), and build or import your profile.
