# SLOGON ACADEMY — MCQ Assessment & Learning Portal

Online examination, study notes, cohort leaderboard, and analytics platform built with **Express**, **Supabase** (with local **SQLite** fallback), **Cloudflare R2**, and **Web Push**.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, CSS3, ES6+ JavaScript, Progressive Web App (`sw.js`, `manifest.webmanifest`) |
| **Backend Runtime** | Node.js, Express 5 (`Backend/server.js`), Vercel Serverless (`api/index.js`) |
| **Database** | Supabase PostgreSQL (`@supabase/supabase-js`) with local SQLite fallback (`Backend/database.js`) via `Backend/db.js` |
| **Storage & Media** | Cloudflare R2 (`@aws-sdk/client-s3`) for study note PDFs and cover assets |
| **Document Parsing** | `pdf-parse` (PDF), `mammoth` (DOCX), `xlsx` (Excel / CSV / TSV) |
| **Security & Auth** | `helmet`, `express-session`, `express-rate-limit`, `bcryptjs`, Google Sign-In, Email OTP (`nodemailer`) |
| **Notifications** | Web Push (`web-push`) with scheduled/live alerts |

---

## Architecture Diagram

```mermaid
flowchart TB
    Student((Student)) -->|signs in| login["login.js"]
    Admin((Admin / Sub-Admin)) -->|manages portal| adminJs["admin.js"]

    subgraph AUTH["Identity & Access"]
        login
        authGuard["auth-guard.js"]
        profileSetup["profile-setup.js"]
    end

    subgraph ADMIN["Administration"]
        adminJs
        adminEdit["admin-account-edit.js"]
    end

    subgraph RUNTIME["Application Runtime"]
        indexJs["api/index.js"] -->|exports app| serverJs["Backend/server.js"]
        serverJs -->|uses data access| dbJs["Backend/db.js"]
        dbJs -->|SQLite fallback| sqliteDb["Backend/database.js"]
        dbJs -->|uses scoring| strikeJs["strike-engine.js"]
    end

    subgraph LEARN["Assessment & Learning"]
        testsJs["tests.js"]
        examJs["exam.js"]
        timerJs["timer.js"]
        resultJs["result.js"]
        reviewJs["review.js"]
        colonyJs["colony-leaderboard.js"]
        qFmt["questionFormatter.js"]
    end

    login -->|authenticates via| serverJs
    authGuard -->|checks session| serverJs
    profileSetup -->|submits setup| serverJs

    adminJs -->|manages sets, notes, analytics| serverJs
    adminEdit -->|edits accounts| serverJs
    adminJs -->|formats questions| qFmt

    testsJs -->|loads tests & notes| serverJs
    colonyJs -->|loads leaderboard| serverJs
    examJs -->|checks session & submits| serverJs
    examJs -->|uses timing| timerJs
    examJs -->|formats questions| qFmt
    resultJs -->|loads/saves results| serverJs
    reviewJs -->|loads saved review| serverJs
    reviewJs -->|formats questions| qFmt

    classDef actor fill:#781931,stroke:#E8C088,stroke-width:2px,color:#FDF4EE
    classDef authNode fill:#1E3A5F,stroke:#60A5FA,stroke-width:1.5px,color:#F1F5F9
    classDef adminNode fill:#5B1024,stroke:#E8C088,stroke-width:1.5px,color:#FDF4EE
    classDef runtimeNode fill:#14532D,stroke:#34D399,stroke-width:1.5px,color:#ECFDF5
    classDef learnNode fill:#7C2D12,stroke:#FDBA74,stroke-width:1.5px,color:#FFF7ED

    class Student,Admin actor
    class login,authGuard,profileSetup authNode
    class adminJs,adminEdit adminNode
    class indexJs,serverJs,dbJs,sqliteDb,strikeJs runtimeNode
    class testsJs,examJs,timerJs,resultJs,reviewJs,colonyJs,qFmt learnNode

    style AUTH fill:#0F172A,stroke:#3B82F6,stroke-width:1.5px,color:#93C5FD
    style ADMIN fill:#3A010D,stroke:#E8C088,stroke-width:1.5px,color:#FBDEC7
    style RUNTIME fill:#064E3B,stroke:#34D399,stroke-width:1.5px,color:#A7F3D0
    style LEARN fill:#431407,stroke:#FB923C,stroke-width:1.5px,color:#FED7AA
```

---

## Project Layout

| Path | Description |
| :--- | :--- |
| `api/` | Vercel serverless entry point (`api/index.js`) |
| `Backend/` | Express API server (`server.js`), unified DB adapter (`db.js`), SQLite store (`database.js`), schema (`supabase_schema.sql`), and tests (`Backend/test/`) |
| `data/` | Application seed and mock question/reference data |
| `assets/images/` | Logos, hero card artwork, banners, and favicons |
| `assets/docs/` | Authoring guide and documentation assets |
| Root `*.html` & `*.js` | Page entry points, client controllers, shared helpers, and PWA service worker |

---

## Pages & Client Modules

| Page | Controller Script(s) | Purpose |
| :--- | :--- | :--- |
| `login.html` | `login.js`, `loader.js` | Candidate & admin sign-in, registration with OTP, password reset, and Google OAuth |
| `tests.html` | `tests.js`, `colony-leaderboard.js`, `auth-guard.js`, `profile-setup.js` | Student dashboard, exam catalog, study notes, notifications, leaderboard, and profile |
| `instructions.html` | `instructions.js`, `auth-guard.js` | Pre-exam rules and launch flow |
| `exam.html` | `exam.js`, `timer.js`, `questionFormatter.js`, `auth-guard.js` | Timed MCQ exam runner with bilingual formatting, flagging, and auto-save |
| `result.html` | `result.js`, `result-strike-card.js`, `auth-guard.js` | Score summary, accuracy breakdown, and Colony Strike card |
| `review.html` | `review.js`, `questionFormatter.js`, `auth-guard.js` | Question-by-question answer review and explanations |
| `note-viewer.html` | `note-viewer.js`, `auth-guard.js` | Embedded PDF study note viewer |
| `admin.html` | `admin.js`, `admin-account-edit.js`, `questionFormatter.js`, `profile-setup.js` | Master Admin & Sub-Admin console for sets, uploads, notes, students, ranks, and analytics |

---

## Backend & Shared Modules

| Module | Role |
| :--- | :--- |
| `api/index.js` | Exports the Express application from `Backend/server.js` for serverless hosting |
| `Backend/server.js` | REST API routes, session auth, MCQ file parser (PDF/DOCX/XLSX/CSV/JSON/TXT), and push notifications |
| `Backend/db.js` | Unified data access layer switching between Supabase and SQLite |
| `Backend/database.js` | Local SQLite schema and query helpers (`node:sqlite`) |
| `strike-engine.js` | Shared scoring, Colony Strike, and ranking calculation logic |
| `questionFormatter.js` | Shared formatter for bilingual Tamil/English statements, match lists, and tables |
| `auth-guard.js` | Client-side session verification guard against `/api/me` |
| `loader.js` | Shared full-page loader overlay and skeleton placeholders |

---

## Local Development

```bash
# Install dependencies
npm install

# Configure environment variables (copy .env.example to .env)
# Start the server
npm start

# Run backend tests
npm test
```