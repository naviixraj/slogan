# Slogan MCQ

## Project layout

- `Backend/` - API server, database modules, and tests
- `api/` - serverless API entry point
- `data/` - application seed and mock data
- `assets/images/` - images and icon assets
- `assets/docs/` - authoring and other project documents
- Root HTML and JavaScript files - application entry pages and page scripts

## Architecture & Module Connections

- **Application Runtime**
  - `api/index.js` exports the Express app from `Backend/server.js` for serverless deployment.
  - `Backend/server.js` serves the REST API and uses `Backend/db.js` for unified data access.
  - `Backend/db.js` connects to Supabase in production and falls back to `Backend/database.js` (SQLite) locally, and uses `strike-engine.js` for scoring and ranking calculations.
- **Identity & Access**
  - `login.js` authenticates students and admins via `Backend/server.js`.
  - `auth-guard.js` checks active sessions via `Backend/server.js` (`/api/me`) across protected pages.
  - `profile-setup.js` submits candidate profile setup via `Backend/server.js`.
- **Administration**
  - `admin.js` manages exams, question sets, study notes, and analytics via `Backend/server.js`, and uses `questionFormatter.js` for formatting questions.
  - `admin-account-edit.js` edits and manages candidate/admin accounts via `Backend/server.js`.
- **Assessment & Learning**
  - `tests.js` loads available/upcoming exams, study notes, and notifications via `Backend/server.js`.
  - `colony-leaderboard.js` fetches cohort/colony leaderboard standings via `Backend/server.js`.
  - `exam.js` runs timed exams (checking session and submitting answers via `Backend/server.js`), uses `timer.js` for countdown timing, and uses `questionFormatter.js` to render questions.
  - `result.js` loads and submits exam results via `Backend/server.js`.
  - `review.js` loads saved answer reviews via `Backend/server.js` and uses `questionFormatter.js` to render questions.