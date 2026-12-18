const path = require("path");
const fs = require("fs");

let db = null;

try {
    const { DatabaseSync } = require("node:sqlite");
    // Store the database inside the backend folder
    const dbPath = path.join(__dirname, "candidates.sqlite");

    // Create or open the database
    db = new DatabaseSync(dbPath);

    // Enable foreign keys
    db.exec("PRAGMA foreign_keys = ON;");

    // Create candidates table
    db.exec(`
        CREATE TABLE IF NOT EXISTS candidates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            candidate_name TEXT NOT NULL,
            email TEXT,
            phone TEXT,
            role TEXT DEFAULT 'Student',
            active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // Migration for existing database columns
    try {
        db.exec("ALTER TABLE candidates ADD COLUMN email TEXT;");
    } catch (e) {}

    try {
        db.exec("ALTER TABLE candidates ADD COLUMN phone TEXT;");
    } catch (e) {}

    try {
        db.exec("ALTER TABLE candidates ADD COLUMN role TEXT DEFAULT 'Student';");
    } catch (e) {}

    try {
        db.exec("ALTER TABLE candidates ADD COLUMN exam_combination TEXT;");
    } catch (e) {}

    // Seed default Admin and Student accounts if missing (unless disabled via DISABLE_DEFAULT_SEED=true)
    if (process.env.DISABLE_DEFAULT_SEED !== "true") {
        const bcrypt = require("bcryptjs");
        const isProdEnv = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
        try {
            const adminExists = db.prepare("SELECT id FROM candidates WHERE user_id = 'admin'").get();
            if (!adminExists) {
                const defaultAdminPwd = process.env.ADMIN_DEFAULT_PASSWORD || (isProdEnv ? "" : "admin123");
                if (!defaultAdminPwd) {
                    console.error("[SECURITY] Skipping default 'admin' seed in production because ADMIN_DEFAULT_PASSWORD is not set.");
                } else {
                    if (!process.env.ADMIN_DEFAULT_PASSWORD) {
                        console.warn("[SECURITY WARNING] Seeding local dev 'admin' with dev password. Set ADMIN_DEFAULT_PASSWORD in .env for production.");
                    }
                    const adminHash = bcrypt.hashSync(defaultAdminPwd, 12);
                    db.prepare(`
                        INSERT INTO candidates (user_id, password_hash, candidate_name, email, role, active)
                        VALUES (?, ?, ?, ?, ?, 1)
                    `).run("admin", adminHash, "Master Administrator", "admin@slogon.edu", "Admin");
                }
            }

            const naviExists = db.prepare("SELECT id FROM candidates WHERE user_id = 'navi'").get();
            if (!naviExists && process.env.NODE_ENV !== "production") {
                const defaultStudentPwd = process.env.STUDENT_DEFAULT_PASSWORD || "navii007";
                const naviHash = bcrypt.hashSync(defaultStudentPwd, 12);
                db.prepare(`
                    INSERT INTO candidates (user_id, password_hash, candidate_name, email, role, active)
                    VALUES (?, ?, ?, ?, ?, 1)
                `).run("navi", naviHash, "Navi", "navi@slogon.edu", "Student");
            }
        } catch (e) {
            console.error("Account seeding error:", e);
        }
    }

    // Create question_sets table
    db.exec(`
        CREATE TABLE IF NOT EXISTS question_sets (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            subject TEXT,
            file_name TEXT,
            file_type TEXT,
            questions_count INTEGER DEFAULT 0,
            duration INTEGER DEFAULT 180,
            status TEXT DEFAULT 'available',
            questions_json TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // Create sessions table for persistent login sessions across restarts
    db.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
            sid TEXT PRIMARY KEY,
            sess TEXT NOT NULL,
            expire INTEGER NOT NULL
        );
    `);

    // Create exam_attempts table for server-side graded results & leaderboard
    db.exec(`
        CREATE TABLE IF NOT EXISTS exam_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            candidate_user_id TEXT NOT NULL,
            candidate_name TEXT NOT NULL,
            test_id TEXT NOT NULL,
            test_title TEXT,
            subject TEXT,
            total_questions INTEGER NOT NULL,
            attempted INTEGER NOT NULL,
            correct INTEGER NOT NULL,
            wrong INTEGER NOT NULL,
            unanswered INTEGER NOT NULL,
            marks_per_question REAL DEFAULT 1,
            total_marks REAL NOT NULL,
            obtained_marks REAL NOT NULL,
            percentage REAL NOT NULL,
            time_taken_seconds INTEGER DEFAULT 0,
            answers_json TEXT,
            submitted_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // Seed Mock Test 01 if question_sets is empty
    try {
        const countCheck = db.prepare("SELECT COUNT(*) as count FROM question_sets").get();
        if (countCheck && countCheck.count === 0) {
            const mock01Path = path.join(__dirname, "..", "data", "mock01.json");
            if (fs.existsSync(mock01Path)) {
                const rawMock = fs.readFileSync(mock01Path, "utf8");
                const parsedMock = JSON.parse(rawMock);
                db.prepare(`
                    INSERT INTO question_sets (id, title, subject, file_name, file_type, questions_count, duration, status, questions_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).run(
                    "MOCK01",
                    "UGC NET Full-Length Mock Test 01",
                    "Paper 1 (General) & Paper 2 (Subject)",
                    "mock01.json",
                    "json",
                    parsedMock.length,
                    180,
                    "available",
                    rawMock
                );
                console.log("Seeded initial Mock Test 01 into question_sets.");
            }
        }
    } catch (err) {
        console.error("Error seeding initial question set:", err);
    }

    console.log("SLOGON candidate and question database is ready.");
} catch (err) {
    console.warn("Local SQLite unavailable (running in cloud/serverless environment):", err.message);
    // Provide safe no-op mock implementation for serverless runtimes
    db = {
        exec: () => {},
        prepare: () => ({
            get: () => null,
            all: () => [],
            run: () => ({ changes: 0, lastInsertRowid: 0 })
        })
    };
}

module.exports = db;
