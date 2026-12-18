require("dotenv").config();

const express = require("express");
const compression = require("compression");
const path = require("path");
const fs = require("fs");
const https = require("https");
const crypto = require("crypto");
const dns = require("dns");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const nodemailer = require("nodemailer");
const strikeEngine = require("../strike-engine.js");
let webpushConfigured = false;
let webpushInitError = "";
let webpushClientPromise = null;

async function getWebPushClient() {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
        webpushInitError = `missing_env(pub=${Boolean(process.env.VAPID_PUBLIC_KEY)},priv=${Boolean(process.env.VAPID_PRIVATE_KEY)})`;
        return null;
    }
    if (!webpushClientPromise) {
        webpushClientPromise = import("web-push")
            .then((mod) => {
                const wp = mod.default || mod;
                wp.setVapidDetails(
                    process.env.VAPID_SUBJECT || "mailto:contactslogoneducation@gmail.com",
                    process.env.VAPID_PUBLIC_KEY.trim(),
                    process.env.VAPID_PRIVATE_KEY.trim()
                );
                webpushConfigured = true;
                webpushInitError = "";
                return wp;
            })
            .catch((err) => {
                webpushClientPromise = null;
                webpushConfigured = false;
                webpushInitError = (err && err.message) || "import_error";
                console.warn("WebPush initialization skipped:", webpushInitError);
                return null;
            });
    }
    return webpushClientPromise;
}

const unifiedDb = require("./db");
const multer = require("multer");
const xlsx = require("xlsx");
const mammoth = require("mammoth");
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");

function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

const s3Configured = Boolean(
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY
);

const s3Client = s3Configured
    ? new S3Client({
          region: process.env.S3_REGION || "auto",
          endpoint: process.env.S3_ENDPOINT || undefined,
          credentials: {
              accessKeyId: process.env.S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
          }
      })
    : null;

async function getNoteFileBuffer(payload) {
    if (payload && payload.storageKey && s3Client) {
        const resp = await s3Client.send(
            new GetObjectCommand({
                Bucket: process.env.S3_BUCKET,
                Key: payload.storageKey
            })
        );
        const chunks = [];
        for await (const chunk of resp.Body) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        return Buffer.concat(chunks);
    }
    if (payload && payload.fileDataBase64) {
        return Buffer.from(payload.fileDataBase64, "base64");
    }
    return null;
}

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 30 * 1024 * 1024 }
});

const app = express();
app.set("trust proxy", 1);
app.use(compression());
const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, "..");

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
if (!process.env.SESSION_SECRET) {
    const msg = "[SECURITY] SESSION_SECRET is not set. Using an ephemeral runtime secret; sessions and reset tokens will break across restarts/serverless invocations. Set SESSION_SECRET in .env or hosting environment variables.";
    if (process.env.VERCEL || process.env.NODE_ENV === "production") {
        console.error(msg);
    } else {
        console.warn(msg);
    }
}

app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                ...helmet.contentSecurityPolicy.getDefaultDirectives(),
                "script-src": ["'self'", "'unsafe-inline'", "https://accounts.google.com", "https://cdnjs.cloudflare.com"],
                "script-src-attr": ["'self'", "'unsafe-inline'"],
                "style-src": ["'self'", "https:", "'unsafe-inline'"],
                "font-src": ["'self'", "https:", "data:"],
                "img-src": ["'self'", "data:", "blob:", "https://lh3.googleusercontent.com", "https://*.googleusercontent.com", "https://gravatar.com", "https://www.gravatar.com"],
                "frame-src": ["'self'", "https://accounts.google.com"],
                "object-src": ["'self'", "blob:"],
                "worker-src": ["'self'", "blob:", "https://cdnjs.cloudflare.com"],
                "frame-ancestors": ["'self'"],
                "connect-src": ["'self'", "https://accounts.google.com", "https://cdnjs.cloudflare.com"]
            }
        }
    })
);
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// High-performance caching policy: HTML stays strictly fresh; static assets are cached on client & Edge
app.use((req, res, next) => {
    const ext = path.extname(req.path).toLowerCase();
    if (ext === ".html" || req.path === "/" || !ext) {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
    } else if (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".webp" || ext === ".svg" || ext === ".ico") {
        res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
    } else if (ext === ".woff" || ext === ".woff2" || ext === ".ttf") {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    } else if (ext === ".css" || ext === ".js") {
        res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    }
    next();
});

// Handle JSON body parser errors gracefully
app.use((err, req, res, next) => {
    if (err && err.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "The question file or payload exceeds the size limit. Please reduce the file size."
        });
    }
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Malformed data payload received."
        });
    }
    next(err);
});

// Login attempt protection (only failed attempts count so shared campus Wi-Fi users aren't blocked)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 25,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many login attempts. Please try again later."
    }
});

const certKeyPath = path.join(ROOT, "certs", "localhost-key.pem");
const certPath = path.join(ROOT, "certs", "localhost.pem");
const hasCerts = fs.existsSync(certKeyPath) && fs.existsSync(certPath);

// Persistent Session Store (Supabase Cloud PostgreSQL with SQLite fallback)
const Store = session.Store;
class AppSessionStore extends Store {
    get(sid, cb) {
        unifiedDb.getSession(sid)
            .then(sess => cb(null, sess))
            .catch(err => cb(err));
    }
    set(sid, sess, cb) {
        const maxAge = sess.cookie?.maxAge || 90 * 24 * 60 * 60 * 1000;
        const expire = Date.now() + maxAge;
        unifiedDb.setSession(sid, sess, expire)
            .then(() => cb && cb(null))
            .catch(err => cb && cb(err));
    }
    destroy(sid, cb) {
        unifiedDb.destroySession(sid)
            .then(() => cb && cb(null))
            .catch(err => cb && cb(err));
    }
    touch(sid, sess, cb) {
        const maxAge = sess.cookie?.maxAge || 90 * 24 * 60 * 60 * 1000;
        const expire = Date.now() + maxAge;
        unifiedDb.touchSession(sid, expire)
            .then(() => cb && cb(null))
            .catch(err => cb && cb(err));
    }
}

// Session configuration
app.use(
    session({
        name: "slogon.sid",
        secret: SESSION_SECRET,
        store: new AppSessionStore(),
        resave: false,
        saveUninitialized: false,
        rolling: true,
        cookie: {
            httpOnly: true,
            secure: "auto",
            sameSite: "lax",
            maxAge: 90 * 24 * 60 * 60 * 1000
        }
    })
);

// CSRF defense-in-depth: verify Origin/Referer (or Sec-Fetch-Site) on state-changing API calls
app.use((req, res, next) => {
    if (!req.path.startsWith("/api/") || !["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        return next();
    }
    const fetchSite = String(req.get("sec-fetch-site") || "").trim().toLowerCase();
    if (fetchSite === "cross-site") {
        return res.status(403).json({
            success: false,
            message: "Cross-origin state-changing requests are not permitted."
        });
    }
    const sourceHeader = req.get("origin") || req.get("referer");
    if (!sourceHeader) {
        return next();
    }
    try {
        const sourceHost = new URL(sourceHeader).host.toLowerCase();
        const requestHost = String(req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim().toLowerCase();
        if (requestHost && sourceHost !== requestHost) {
            return res.status(403).json({
                success: false,
                message: "Cross-origin state-changing requests are not permitted."
            });
        }
    } catch {
        return res.status(403).json({
            success: false,
            message: "Invalid request origin."
        });
    }
    next();
});

// Prevent access to private project files
app.use((req, res, next) => {
    const blocked =
        /^\/(backend|data|node_modules|certs)(\/|$)/i.test(req.path) ||
        /^\/(\.env|package\.json|package-lock\.json|vercel\.json|README\.md|api\/index\.js)(\/|$)/i.test(req.path);

    if (blocked) {
        return res.sendStatus(404);
    }

    if (/^\/QUESTION_AUTHORING_BLUEPRINT\.pdf$/i.test(req.path)) {
        const isAdmin = req.session && isAnyAdminRole(req.session.candidate);
        if (!isAdmin) {
            return res.sendStatus(404);
        }
    }

    next();
});

// Clean URL Page Routes & Guards
app.get("/api/health", async (req, res) => {
    try {
        const isAdmin = Boolean(
            req.session &&
            req.session.candidate &&
            ["admin", "master admin"].includes(String(req.session.candidate.role || "").trim().toLowerCase())
        );
        if (!isAdmin) {
            return res.json({ status: "ok", timestamp: new Date().toISOString() });
        }
        const isSupabaseActive = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
        const sets = await unifiedDb.listQuestionSets();
        return res.json({
            status: "ok",
            database: isSupabaseActive ? "Supabase Cloud PostgreSQL" : "Local SQLite",
            supabaseConnected: isSupabaseActive,
            questionSetsCount: (sets && sets.length) || 0,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        return res.status(500).json({
            status: "error",
            timestamp: new Date().toISOString()
        });
    }
});
app.get(["/admin", "/admin.html"], (req, res, next) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=admin");
    }
    if (!isAnyAdminRole(req.session.candidate)) {
        return res.redirect("/tests");
    }
    res.sendFile(path.join(ROOT, "admin.html"));
});

app.get(["/authoring-guide", "/authoring-guide.html", "/assets/docs/QUESTION_AUTHORING_BLUEPRINT.pdf"], (req, res) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=admin");
    }
    if (!isAnyAdminRole(req.session.candidate)) {
        return res.redirect("/tests");
    }
    if (req.path === "/assets/docs/QUESTION_AUTHORING_BLUEPRINT.pdf") {
        return res.redirect("/authoring-guide");
    }
    res.sendFile(path.join(ROOT, "authoring-guide.html"));
});

app.get(["/tests", "/tests.html"], (req, res, next) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=tests");
    }
    if (isSubAdminRole(req.session.candidate)) {
        return res.redirect("/admin");
    }
    res.sendFile(path.join(ROOT, "tests.html"));
});

app.get(["/instructions", "/instructions.html"], (req, res) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=tests");
    }
    res.sendFile(path.join(ROOT, "instructions.html"));
});

app.get(["/exam", "/exam.html"], (req, res) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=tests");
    }
    res.sendFile(path.join(ROOT, "exam.html"));
});

app.get(["/result", "/result.html"], (req, res) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=tests");
    }
    res.sendFile(path.join(ROOT, "result.html"));
});

app.get(["/review", "/review.html"], (req, res) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=tests");
    }
    res.sendFile(path.join(ROOT, "review.html"));
});

app.get(["/note-viewer", "/note-viewer.html"], (req, res) => {
    if (!req.session.candidate) {
        return res.redirect("/login?next=tests");
    }
    res.sendFile(path.join(ROOT, "note-viewer.html"));
});

// Main login page
app.get(["/", "/login", "/login.html"], (req, res) => {
    res.sendFile(path.join(ROOT, "login.html"));
});

// Login API
app.post("/api/login", loginLimiter, async (req, res) => {
    const { userId, password } = req.body;

    if (
        typeof userId !== "string" ||
        typeof password !== "string" ||
        !userId.trim() ||
        !password
    ) {
        return res.status(400).json({
            success: false,
            message: "Enter your User ID and password."
        });
    }

    const cleanUserId = userId.trim();
    const candidate = await unifiedDb.findCandidateByUserId(cleanUserId);

    if (!candidate) {
        console.log(`[LOGIN FAILED] User ID not found in database: "${cleanUserId}"`);
        return res.status(401).json({
            success: false,
            message: "Invalid User ID or password."
        });
    }

    if (candidate.active !== 1) {
        console.log(`[LOGIN FAILED] Account is deactivated: "${candidate.user_id}"`);
        return res.status(401).json({
            success: false,
            message: "This account has been deactivated."
        });
    }

    let isMatch = await bcrypt.compare(password, candidate.password_hash);
    if (!isMatch && password.trim() !== password) {
        isMatch = await bcrypt.compare(password.trim(), candidate.password_hash);
    }

    if (!isMatch) {
        console.log(`[LOGIN FAILED] Password mismatch for User ID: "${candidate.user_id}"`);
        return res.status(401).json({
            success: false,
            message: "Invalid User ID or password."
        });
    }

    console.log(`[LOGIN SUCCESS] Authenticated as "${candidate.user_id}" (${candidate.role})`);

    function resolveCandidateCombo(c) {
        const uid = String((c && (c.user_id || c.userId)) || "").trim().toLowerCase();
        const email = String((c && c.email) || "").trim().toLowerCase();
        if (uid === "check" || email === "trail@gmail.com") return "All";
        return (c && (c.examCombination || c.exam_combination)) || "Paper 1 - General Paper";
    }

    const candidateEmail = candidate.email || `${candidate.user_id}@slogon.edu`;
    const candidateRole = candidate.role || "Student";
    const candidatePhone = candidate.phone || "";
    const candidateCombo = resolveCandidateCombo(candidate);

    const sessionCandidate = {
        id: candidate.id,
        userId: candidate.user_id,
        name: candidate.candidate_name,
        email: candidateEmail,
        phone: candidatePhone,
        examCombination: candidateCombo,
        role: candidateRole
    };

    const saveAndRespond = () => {
        req.session.candidate = sessionCandidate;
        if (!isAnyAdminRole(candidate)) {
            req.session.lastActivityLoggedAt = Date.now();
            unifiedDb.recordStudentLoginActivity({
                userId: candidate.user_id,
                examCombination: candidateCombo
            }).catch(() => {});
        }
        req.session.save((saveError) => {
            if (saveError) {
                console.error("Session save error:", saveError);
                return res.status(500).json({
                    success: false,
                    message: "Unable to save login session."
                });
            }

            return res.json({
                success: true,
                message: "Login successful.",
                redirect: isAnyAdminRole(candidate) ? "/admin" : "/tests",
                candidate: {
                    userId: candidate.user_id,
                    name: candidate.candidate_name,
                    email: candidateEmail,
                    phone: candidatePhone,
                    examCombination: candidateCombo,
                    role: candidateRole
                }
            });
        });
    };

    const hasExistingCookie = Boolean(req.headers.cookie && req.headers.cookie.includes("slogon.sid"));
    if (hasExistingCookie && typeof req.session.regenerate === "function") {
        req.session.regenerate((error) => {
            if (error) {
                console.error("Session error:", error);
                return res.status(500).json({
                    success: false,
                    message: "Unable to create login session."
                });
            }
            saveAndRespond();
        });
    } else {
        saveAndRespond();
    }
});

// -------------------------------------------------------------
// AUTOMATED WHATSAPP GREETING NOTIFICATION SERVICE
// Supports Meta Official WhatsApp Cloud API + Twilio Fallback
// -------------------------------------------------------------

async function sendWhatsAppWelcomeMessage({ phone, candidateName, userId }) {
    if (!phone) return { success: false, reason: "no_phone" };

    // Standardize phone number to international format without '+'
    let cleanPhone = String(phone).replace(/[^0-9]/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
        return { success: false, reason: "invalid_phone" };
    }

    // Default to Indian country code (91) if 10 digits provided
    if (cleanPhone.length === 10) {
        cleanPhone = "91" + cleanPhone;
    }

    const metaToken = process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_WA_TOKEN;
    const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.META_WA_PHONE_ID;

    const portalUrl = process.env.APP_URL || "https://sloganacademy.in";

    const greetingText =
`🎓 *Welcome to SLOGON ACADEMY!* 🎓\n\n` +
`Hello *${candidateName || "Candidate"}*,\n` +
`Your student account for the *Online Examination Portal* has been registered successfully! 🎉\n\n` +
`📋 *Account Credentials:*\n` +
`• *Candidate ID:* ${userId}\n` +
`• *Status:* Active / Ready for Mock Tests\n` +
`• *Exam Portal:* ${portalUrl}/login\n\n` +
`You can now log in, take practice examinations, and review your performance.\n\n` +
`_Best wishes for your UGC NET and competitive examination preparation!_\n` +
`*SLOGON ACADEMY*`;

    // 1. Meta Official Cloud API (1,000 Free Messages/Month)
    if (metaToken && metaPhoneId) {
        try {
            const endpoint = `https://graph.facebook.com/v21.0/${metaPhoneId}/messages`;
            const payload = {
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: cleanPhone,
                type: "text",
                text: {
                    preview_url: true,
                    body: greetingText
                }
            };

            const response = await fetch(endpoint, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${metaToken}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();
            if (response.ok) {
                console.log(`[WHATSAPP DELIVERED] Meta Cloud API sent greeting to +${cleanPhone} (${userId})`);
                return { success: true, provider: "meta", data };
            } else {
                console.warn(`[WHATSAPP META TEXT ERROR]:`, data);
                // If freeform text is restricted outside 24h window, fallback to pre-approved template
                try {
                    const templatePayload = {
                        messaging_product: "whatsapp",
                        recipient_type: "individual",
                        to: cleanPhone,
                        type: "template",
                        template: {
                            name: "hello_world",
                            language: { code: "en_US" }
                        }
                    };
                    const tmplRes = await fetch(endpoint, {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${metaToken}`,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(templatePayload)
                    });
                    const tmplData = await tmplRes.json();
                    if (tmplRes.ok) {
                        console.log(`[WHATSAPP DELIVERED] Meta pre-approved template delivered to +${cleanPhone}`);
                        return { success: true, provider: "meta_template", data: tmplData };
                    } else {
                        console.warn(`[WHATSAPP META TEMPLATE ERROR]:`, tmplData);
                    }
                } catch (tmplErr) {
                    console.error(`[WHATSAPP TEMPLATE FAILED]:`, tmplErr.message);
                }
                return { success: false, provider: "meta", error: data };
            }
        } catch (err) {
            console.error(`[WHATSAPP META NETWORK FAILED]:`, err.message);
            return { success: false, provider: "meta", error: err.message };
        }
    }

    // 2. Twilio WhatsApp API Fallback
    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioAuth = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_WHATSAPP_FROM;

    if (twilioSid && twilioAuth && twilioFrom) {
        try {
            const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;
            const authHeader = Buffer.from(`${twilioSid}:${twilioAuth}`).toString("base64");
            const params = new URLSearchParams({
                From: twilioFrom.startsWith("whatsapp:") ? twilioFrom : `whatsapp:${twilioFrom}`,
                To: `whatsapp:+${cleanPhone}`,
                Body: greetingText
            });

            const twilioRes = await fetch(twilioUrl, {
                method: "POST",
                headers: {
                    "Authorization": `Basic ${authHeader}`,
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: params.toString()
            });

            const twilioData = await twilioRes.json();
            if (twilioRes.ok) {
                console.log(`[WHATSAPP DELIVERED] Twilio sent greeting to +${cleanPhone} (${userId})`);
                return { success: true, provider: "twilio", data: twilioData };
            } else {
                console.warn(`[WHATSAPP TWILIO ERROR]`, twilioData);
                return { success: false, provider: "twilio", error: twilioData };
            }
        } catch (err) {
            console.error(`[WHATSAPP TWILIO NETWORK FAILED]:`, err.message);
            return { success: false, provider: "twilio", error: err.message };
        }
    }

    // Log gracefully when credentials are not yet added to .env
    console.log(`[WHATSAPP READY (PENDING API KEYS)] Greeting queued for +${cleanPhone} (${userId})`);
    return { success: false, reason: "credentials_not_configured" };
}

async function hasValidEmailMx(email) {
    const clean = String(email || "").trim().toLowerCase();
    const parts = clean.split("@");
    if (parts.length !== 2 || !parts[1]) return false;
    const domain = parts[1];
    try {
        const records = await Promise.race([
            dns.promises.resolveMx(domain),
            new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("DNS timeout"), { code: "ETIMEOUT" })), 2500))
        ]);
        return Array.isArray(records) && records.length > 0;
    } catch (err) {
        if (err && (err.code === "ENOTFOUND" || err.code === "ENODATA" || err.code === "ENOTIMP")) {
            return false;
        }
        return true;
    }
}

function generateRegisterOtpToken({ email, otp }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const otpHash = crypto.createHmac("sha256", SESSION_SECRET).update(`${cleanEmail}:${String(otp).trim()}`).digest("hex");
    const payload = Buffer.from(JSON.stringify({
        purpose: "reg_otp",
        email: cleanEmail,
        otpHash,
        exp: Date.now() + 10 * 60 * 1000
    })).toString("base64url");
    const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    return `${payload}.${sig}`;
}

function verifyRegisterOtpToken({ tokenStr, email, otp }) {
    if (!tokenStr || typeof tokenStr !== "string") return false;
    const parts = tokenStr.split(".");
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return false;
    }
    try {
        const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        const cleanEmail = String(email || "").trim().toLowerCase();
        if (!data || data.purpose !== "reg_otp" || data.email !== cleanEmail || !data.exp || Date.now() > data.exp) {
            return false;
        }
        const expectedHash = crypto.createHmac("sha256", SESSION_SECRET).update(`${cleanEmail}:${String(otp || "").trim()}`).digest("hex");
        const h1 = Buffer.from(String(data.otpHash || ""));
        const h2 = Buffer.from(expectedHash);
        return h1.length === h2.length && crypto.timingSafeEqual(h1, h2);
    } catch {
        return false;
    }
}

function createMailTransporter() {
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = parseInt(process.env.SMTP_PORT || "587", 10);
    const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;
    const smtpFrom = process.env.SMTP_FROM || (smtpUser ? `"SLOGON ACADEMY" <${smtpUser}>` : '"SLOGON ACADEMY" <noreply@slogon.edu>');
    if (!smtpUser || !smtpPass) {
        return { configured: false, smtpFrom, transporter: null };
    }
    const transporter = smtpHost
        ? nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: { user: smtpUser, pass: smtpPass }
        })
        : nodemailer.createTransport({
            service: "gmail",
            auth: { user: smtpUser, pass: smtpPass }
        });
    return { configured: true, smtpFrom, transporter };
}

async function sendRegisterOtpEmail({ toEmail, candidateName, otp }) {
    const { configured, smtpFrom, transporter } = createMailTransporter();
    if (!configured || !transporter) {
        console.log(`[REGISTER OTP READY - SMTP NOT CONFIGURED] Email: ${toEmail} | OTP: ${otp}`);
        return { sent: false, reason: "smtp_not_configured" };
    }
    const safeEsc = s => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const safeName = safeEsc(candidateName || "Scholar");
    const safeOtp = safeEsc(String(otp));
    await transporter.sendMail({
        from: smtpFrom,
        to: toEmail,
        subject: `${safeOtp} is your SLOGON ACADEMY verification code`,
        text: `Hello ${candidateName || "Scholar"},\n\nYour SLOGON ACADEMY email verification code is: ${otp}\n\nThis code is valid for 10 minutes. If you did not try to register, please ignore this email.`,
        html: `
            <div style="font-family: 'Inter', Arial, sans-serif; max-width: 500px; margin: 0 auto; background: #FDF7F1; border: 1px solid #E2B887; border-radius: 16px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #5B1024 0%, #3A010D 100%); padding: 20px 24px; text-align: center; color: #FDF4EE;">
                    <h2 style="margin: 0; font-size: 20px; letter-spacing: 0.6px; color: #FBDEC7;">SLOGON ACADEMY</h2>
                    <p style="margin: 4px 0 0; font-size: 12px; color: #E8C088;">Email Verification Code</p>
                </div>
                <div style="padding: 24px; color: #2E1416; line-height: 1.6; text-align: center;">
                    <p style="margin: 0 0 12px;">Hello <strong>${safeName}</strong>,</p>
                    <p style="margin: 0 0 18px; font-size: 14px;">Enter this 6-digit verification code to verify your email and complete registration:</p>
                    <div style="display: inline-block; background: #FFFFFF; border: 2px solid #781931; border-radius: 12px; padding: 12px 28px; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #5B1024;">${safeOtp}</div>
                    <p style="font-size: 12px; color: #8A6A6E; margin-top: 18px;">This code expires in <strong>10 minutes</strong>.</p>
                </div>
            </div>
        `
    });
    return { sent: true };
}

// Send 6-digit Email OTP for Registration
app.post("/api/register/send-otp", loginLimiter, async (req, res) => {
    try {
        const cleanEmail = String((req.body && req.body.email) || "").trim().toLowerCase();
        const candidateName = String((req.body && req.body.candidateName) || "").trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!cleanEmail || !emailRegex.test(cleanEmail)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email address." });
        }

        const mxOk = await hasValidEmailMx(cleanEmail);
        if (!mxOk) {
            return res.status(400).json({ success: false, message: "Please enter a valid email address." });
        }

        const existingEmail = await unifiedDb.findCandidateByEmail(cleanEmail);
        if (existingEmail) {
            return res.status(400).json({
                success: false,
                message: `An account with email "${cleanEmail}" is already registered. Please sign in instead.`
            });
        }

        const otp = String(crypto.randomInt(100000, 1000000));
        const otpToken = generateRegisterOtpToken({ email: cleanEmail, otp });
        const mailRes = await sendRegisterOtpEmail({ toEmail: cleanEmail, candidateName, otp });

        if (!mailRes.sent) {
            return res.status(503).json({
                success: false,
                smtpNotConfigured: true,
                message: "Email OTP is not configured on the server yet. Please use Continue with Google or contact administrator."
            });
        }

        return res.json({
            success: true,
            otpToken,
            maskedEmail: maskEmailAddress(cleanEmail),
            message: `Verification code sent to ${maskEmailAddress(cleanEmail)}. Check your inbox.`
        });
    } catch (error) {
        console.error("Send registration OTP error:", error);
        return res.status(500).json({ success: false, message: "Unable to send verification code right now." });
    }
});

// Candidate Self-Registration API
app.post("/api/register", loginLimiter, async (req, res) => {
    try {
        const { candidateName, email, phone, examCombination, userId, password, confirmPassword, otp, otpToken } = req.body;

        const cleanName = String(candidateName || "").trim();
        const cleanEmail = String(email || "").trim().toLowerCase();
        const cleanPhone = String(phone || "").trim();
        const cleanExamCombination = String(examCombination || "Paper 1 - General Paper").trim();
        const phoneDigits = cleanPhone.replace(/[\s\-\(\)\+]/g, "");
        const cleanUserId = String(userId || phoneDigits || cleanEmail.split("@")[0].replace(/[^a-zA-Z0-9_\-\.]/g, "")).trim().toLowerCase();
        const cleanPassword = typeof password === "string" ? password : "";
        const cleanConfirm = typeof confirmPassword === "string" ? confirmPassword : cleanPassword;

        if (!cleanName || cleanName.length < 2) {
            return res.status(400).json({
                success: false,
                message: "Please enter your full name (minimum 2 characters)."
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!cleanEmail || !emailRegex.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        const mxOk = await hasValidEmailMx(cleanEmail);
        if (!mxOk) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        const mailSetup = createMailTransporter();
        const isProdEnv = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
        if (isProdEnv || mailSetup.configured || otpToken) {
            const cleanOtp = String(otp || "").trim();
            if (!cleanOtp || !otpToken || !verifyRegisterOtpToken({ tokenStr: otpToken, email: cleanEmail, otp: cleanOtp })) {
                return res.status(400).json({
                    success: false,
                    otpRequired: true,
                    message: "Please enter the valid 6-digit verification code sent to your email."
                });
            }
        }

        if (!cleanPhone || cleanPhone.length < 10 || !/^\+?[0-9]{10,15}$/.test(phoneDigits)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 10-digit mobile phone number."
            });
        }

        if (!cleanUserId || cleanUserId.length < 3 || cleanUserId.length > 30) {
            return res.status(400).json({
                success: false,
                message: "Account User ID must be between 3 and 30 characters."
            });
        }

        if (!/^[a-zA-Z0-9_\-\.]+$/.test(cleanUserId)) {
            return res.status(400).json({
                success: false,
                message: "Account User ID may only contain letters, numbers, underscores, hyphens, and periods (no spaces)."
            });
        }

        if (!cleanPassword || cleanPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long."
            });
        }

        if (cleanPassword !== cleanConfirm) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match. Please re-enter your password."
            });
        }

        // Check if User ID or Email already exists
        const existingUser = await unifiedDb.findCandidateByUserId(cleanUserId);
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: `Account User ID "${cleanUserId}" is already registered. Please choose a different User ID.`
            });
        }
        const existingEmail = await unifiedDb.findCandidateByEmail(cleanEmail);
        if (existingEmail) {
            return res.status(400).json({
                success: false,
                message: `An account with email "${cleanEmail}" is already registered. Please sign in or reset your password.`
            });
        }

        const passwordHash = await bcrypt.hash(cleanPassword, 10);

        const candidate = await unifiedDb.createCandidate({
            userId: cleanUserId,
            passwordHash,
            candidateName: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            examCombination: cleanExamCombination,
            role: "Student"
        });

        console.log(`[REGISTER SUCCESS] New student account created: "${candidate.user_id}" (${candidate.candidate_name}) [Combo: ${cleanExamCombination}]`);

        // Automated WhatsApp Welcome Greeting (non-blocking)
        sendWhatsAppWelcomeMessage({
            phone: cleanPhone,
            candidateName: cleanName,
            userId: cleanUserId
        }).catch((err) => console.warn("[WHATSAPP] Dispatch notice:", err.message));

        const sessionPayload = {
            id: candidate.id,
            userId: candidate.user_id,
            name: candidate.candidate_name,
            email: candidate.email,
            phone: candidate.phone || cleanPhone,
            examCombination: cleanExamCombination,
            role: "Student"
        };

        const attachAndRespond = () => {
            req.session.candidate = sessionPayload;
            req.session.save((saveErr) => {
                if (saveErr) {
                    console.error("Session save error on registration:", saveErr);
                }
                return res.json({
                    success: true,
                    message: "Account created successfully! Welcome to SLOGON Academy.",
                    candidate: req.session.candidate
                });
            });
        };

        const hasExistingCookie = Boolean(req.headers.cookie && req.headers.cookie.includes("slogon.sid"));
        if (hasExistingCookie && typeof req.session.regenerate === "function") {
            req.session.regenerate((error) => {
                if (error) {
                    console.warn("Session regenerate notice on registration, attaching directly:", error.message);
                }
                attachAndRespond();
            });
        } else {
            attachAndRespond();
        }

    } catch (err) {
        console.error("Registration error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to register account: " + err.message
        });
    }
});

// -------------------------------------------------------------
// GOOGLE OAUTH 2.0 & IDENTITY SERVICES
// -------------------------------------------------------------

function generateRegistrationToken(data) {
    const payload = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + 15 * 60 * 1000 })).toString("base64url");
    const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    return `${payload}.${sig}`;
}

function verifyRegistrationToken(tokenStr) {
    if (!tokenStr || typeof tokenStr !== "string") return null;
    const parts = tokenStr.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    if (sig !== expectedSig) return null;
    try {
        const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (!data || !data.exp || Date.now() > data.exp) return null;
        return data;
    } catch (e) {
        return null;
    }
}

function getAppBaseUrl(req) {
    if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
    if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
    }
    const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0].trim().toLowerCase();
    const proto = rawProto === "https" ? "https" : "http";
    const rawHost = String(req.headers["x-forwarded-host"] || req.get("host") || "").split(",")[0].trim();
    const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
    return `${proto}://${safeHost}`;
}

// Google Auth Configuration
app.get("/api/auth/google/config", (req, res) => {
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
    res.json({
        success: true,
        clientId: process.env.GOOGLE_CLIENT_ID || "",
        configured: Boolean(process.env.GOOGLE_CLIENT_ID)
    });
});

// Start Google OAuth flow (Account Picker)
app.get("/api/auth/google/start", (req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
        return res.redirect("/login.html?error=google_not_configured");
    }
    const baseUrl = getAppBaseUrl(req);
    const redirectUri = `${baseUrl}/api/auth/google/callback`;
    const oauthState = crypto.randomBytes(24).toString("hex");
    req.session.googleOAuthState = oauthState;
    const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
        `client_id=${encodeURIComponent(clientId)}&` +
        `redirect_uri=${encodeURIComponent(redirectUri)}&` +
        `response_type=code&` +
        `scope=${encodeURIComponent("openid email profile")}&` +
        `state=${encodeURIComponent(oauthState)}&` +
        `prompt=select_account&` +
        `access_type=offline`;
    req.session.save(() => {
        res.redirect(googleAuthUrl);
    });
});

// Helper: decode JWT payload from direct Google server-to-server token exchange
function decodeGoogleJwtPayload(token) {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    try {
        const payloadBase64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const jsonStr = Buffer.from(payloadBase64, "base64").toString("utf8");
        return JSON.parse(jsonStr);
    } catch (e) {
        return null;
    }
}

function validateGoogleClaims(payload, expectedClientId) {
    if (!payload || !payload.email) return false;
    const emailVerified = payload.email_verified === true || payload.email_verified === "true";
    if (!emailVerified) return false;
    if (expectedClientId && payload.aud !== expectedClientId) return false;
    if (payload.iss && payload.iss !== "accounts.google.com" && payload.iss !== "https://accounts.google.com") {
        return false;
    }
    if (payload.exp && Number(payload.exp) * 1000 <= Date.now()) {
        return false;
    }
    return true;
}

let cachedGoogleJwks = null;
let cachedGoogleJwksAt = 0;

async function getGoogleJwksKeys(forceRefresh = false) {
    if (!forceRefresh && cachedGoogleJwks && Date.now() - cachedGoogleJwksAt < 3600000) {
        return cachedGoogleJwks;
    }
    const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
    if (!res.ok) return cachedGoogleJwks || [];
    const data = await res.json();
    cachedGoogleJwks = Array.isArray(data.keys) ? data.keys : [];
    cachedGoogleJwksAt = Date.now();
    return cachedGoogleJwks;
}

// Helper: cryptographically verify Google ID token locally via cached JWKS (fast) with tokeninfo fallback
async function verifyGoogleIdToken(token) {
    if (!token || typeof token !== "string") return null;
    const expectedClientId = process.env.GOOGLE_CLIENT_ID;
    if (!expectedClientId) return null;

    try {
        const parts = token.split(".");
        if (parts.length === 3) {
            const headerJson = Buffer.from(parts[0].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
            const header = JSON.parse(headerJson);
            const payload = decodeGoogleJwtPayload(token);
            if (header && header.alg === "RS256" && header.kid && validateGoogleClaims(payload, expectedClientId)) {
                let keys = await getGoogleJwksKeys(false);
                let jwk = keys.find(k => k.kid === header.kid);
                if (!jwk) {
                    keys = await getGoogleJwksKeys(true);
                    jwk = keys.find(k => k.kid === header.kid);
                }
                if (jwk) {
                    const pubKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
                    const sigBuf = Buffer.from(parts[2].replace(/-/g, "+").replace(/_/g, "/"), "base64");
                    const isValid = crypto.verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), pubKey, sigBuf);
                    if (isValid) return payload;
                }
            }
        }
    } catch (_) {
        // Fall through to tokeninfo fallback
    }

    try {
        const verifyRes = await fetch(
            `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`
        );
        if (!verifyRes.ok) return null;
        const payload = await verifyRes.json();
        if (!validateGoogleClaims(payload, expectedClientId)) {
            return null;
        }
        return payload;
    } catch (err) {
        console.error("[GOOGLE AUTH] Token verification error:", err.message);
        return null;
    }
}

async function findGoogleCandidate(googleEmail) {
    const baseUserId = googleEmail.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20);
    const [byEmail, byUserId] = await Promise.all([
        unifiedDb.findCandidateByEmail(googleEmail),
        baseUserId ? unifiedDb.findCandidateByUserId(baseUserId) : Promise.resolve(null)
    ]);
    return byEmail || byUserId || null;
}

// Google OAuth Callback (Exchanges authorization code for profile)
app.get("/api/auth/google/callback", async (req, res) => {
    const { code, error, state } = req.query;
    if (error) {
        console.warn("[GOOGLE OAUTH] Google returned error:", error);
        return res.redirect("/login.html?error=google_denied");
    }
    if (!code) {
        return res.redirect("/login.html");
    }
    const expectedState = req.session && req.session.googleOAuthState ? String(req.session.googleOAuthState) : "";
    const returnedState = String(state || "");
    if (req.session) {
        delete req.session.googleOAuthState;
    }
    const expBuf = Buffer.from(expectedState);
    const retBuf = Buffer.from(returnedState);
    if (!expectedState || expBuf.length !== retBuf.length || !crypto.timingSafeEqual(expBuf, retBuf)) {
        console.warn("[GOOGLE OAUTH] Invalid or missing OAuth state parameter.");
        return res.redirect("/login.html?error=invalid_oauth_state");
    }

    try {
        const clientId = process.env.GOOGLE_CLIENT_ID;
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
        const baseUrl = getAppBaseUrl(req);
        const redirectUri = `${baseUrl}/api/auth/google/callback`;

        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                code: String(code),
                client_id: clientId,
                client_secret: clientSecret,
                redirect_uri: redirectUri,
                grant_type: "authorization_code"
            })
        });

        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.id_token) {
            console.error("[GOOGLE OAUTH] Token exchange failed:", tokenData);
            return res.redirect("/login.html?error=google_token_failed");
        }

        const payload = decodeGoogleJwtPayload(tokenData.id_token);
        if (!validateGoogleClaims(payload, clientId)) {
            return res.redirect("/login.html?error=invalid_google_profile");
        }

        const googleEmail = String(payload.email).trim().toLowerCase();
        const googleName = String(payload.name || payload.given_name || "Google Candidate").trim();
        const googlePicture = String(payload.picture || "").trim();
        const googleSub = String(payload.sub || "");

        console.log(`[GOOGLE OAUTH] Verified account: ${googleEmail} (${googleName})`);

        const candidate = await findGoogleCandidate(googleEmail);

        if (candidate) {
            if (candidate.active !== 1) {
                return res.redirect("/login.html?error=account_deactivated");
            }
            const saveCallbackAndRedirect = () => {
                const candidateCombo = (String(candidate.user_id || "").trim().toLowerCase() === "check" || String(candidate.email || "").trim().toLowerCase() === "trail@gmail.com") ? "All" : (candidate.examCombination || candidate.exam_combination || "Paper 1 - General Paper");
                req.session.candidate = {
                    id: candidate.id,
                    userId: candidate.user_id,
                    name: candidate.candidate_name,
                    email: candidate.email || googleEmail,
                    phone: candidate.phone || "",
                    examCombination: candidateCombo,
                    role: candidate.role || "Student",
                    picture: googlePicture || candidate.picture || candidate.avatar_url || ""
                };
                if (req.session.candidate.picture) {
                    unifiedDb.saveCandidateAvatar(candidate.user_id, req.session.candidate.picture, req.session.candidate.email).catch(() => {});
                }
                if (!isAnyAdminRole(candidate)) {
                    req.session.lastActivityLoggedAt = Date.now();
                    unifiedDb.recordStudentLoginActivity({
                        userId: candidate.user_id,
                        examCombination: candidateCombo
                    }).catch(() => {});
                }
                req.session.save(() => {
                    const nextUrl = isAnyAdminRole(candidate) ? "/admin.html" : "/tests.html";
                    res.redirect(nextUrl + "?auth_token=" + Date.now());
                });
            };
            const hasExistingCookie = Boolean(req.headers.cookie && req.headers.cookie.includes("slogon.sid"));
            if (hasExistingCookie && typeof req.session.regenerate === "function") {
                req.session.regenerate((err) => {
                    if (err) {
                        console.error("Session error:", err);
                        return res.redirect("/login.html?error=session_error");
                    }
                    saveCallbackAndRedirect();
                });
            } else {
                saveCallbackAndRedirect();
            }
        } else {
            // New student -> Redirect to Create SLOGON Password slide!
            const regToken = generateRegistrationToken({
                email: googleEmail,
                name: googleName,
                googleId: googleSub,
                picture: googlePicture
            });
            const redirectUrl = `/login.html?complete_reg=1&token=${encodeURIComponent(regToken)}&email=${encodeURIComponent(googleEmail)}&name=${encodeURIComponent(googleName)}`;
            res.redirect(redirectUrl);
        }
    } catch (err) {
        console.error("[GOOGLE OAUTH] Callback error:", err);
        res.redirect("/login.html?error=auth_failed");
    }
});

// Google One-Tap / GIS verification endpoint (Supports instant check)
app.post("/api/auth/google", async (req, res) => {
    try {
        if (!process.env.GOOGLE_CLIENT_ID) {
            return res.status(503).json({ success: false, message: "Google Sign-In is not configured on this server." });
        }

        const { credential } = req.body;
        if (!credential) {
            return res.status(400).json({ success: false, message: "Missing Google credential token." });
        }

        const payload = await verifyGoogleIdToken(credential);
        if (!payload || !payload.email) {
            return res.status(401).json({ success: false, message: "Invalid or expired Google credential token." });
        }

        const googleEmail = String(payload.email).trim().toLowerCase();
        const googleName = String(payload.name || payload.given_name || "Google Candidate").trim();
        const googlePicture = String(payload.picture || "").trim();
        const googleSub = String(payload.sub || "");

        console.log(`[GOOGLE AUTH] Verified Google identity for "${googleEmail}" (${googleName})`);

        const candidate = await findGoogleCandidate(googleEmail);

        if (!candidate) {
            // New Candidate -> Return registration token so UI transitions to "Create Password"
            const regToken = generateRegistrationToken({
                email: googleEmail,
                name: googleName,
                googleId: googleSub,
                picture: googlePicture
            });
            return res.json({
                success: true,
                isNew: true,
                needsPasswordSetup: true,
                token: regToken,
                email: googleEmail,
                name: googleName,
                picture: googlePicture
            });
        }

        if (candidate.active !== 1) {
            return res.status(403).json({
                success: false,
                message: "This account has been deactivated."
            });
        }

        const candidateCombo = (String(candidate.user_id || "").trim().toLowerCase() === "check" || String(candidate.email || "").trim().toLowerCase() === "trail@gmail.com") ? "All" : (candidate.examCombination || candidate.exam_combination || "Paper 1 - General Paper");
        const sessionCandidate = {
            id: candidate.id,
            userId: candidate.user_id,
            name: candidate.candidate_name,
            email: candidate.email || googleEmail,
            phone: candidate.phone || "",
            examCombination: candidateCombo,
            role: candidate.role || "Student",
            picture: googlePicture || candidate.picture || candidate.avatar_url || ""
        };
        if (sessionCandidate.picture) {
            unifiedDb.saveCandidateAvatar(candidate.user_id, sessionCandidate.picture, sessionCandidate.email).catch(() => {});
        }

        const saveGoogleAndRespond = () => {
            req.session.candidate = sessionCandidate;
            if (!isAnyAdminRole(candidate)) {
                req.session.lastActivityLoggedAt = Date.now();
                unifiedDb.recordStudentLoginActivity({
                    userId: candidate.user_id,
                    examCombination: candidateCombo
                }).catch(() => {});
            }
            req.session.save((saveErr) => {
                if (saveErr) console.error("Session save error:", saveErr);
                return res.json({
                    success: true,
                    isNew: false,
                    needsPasswordSetup: false,
                    message: `Welcome back, ${googleName}!`,
                    redirect: isAnyAdminRole(candidate) ? "/admin.html" : "/tests.html",
                    candidate: req.session.candidate
                });
            });
        };

        const hasExistingCookie = Boolean(req.headers.cookie && req.headers.cookie.includes("slogon.sid"));
        if (hasExistingCookie && typeof req.session.regenerate === "function") {
            req.session.regenerate((error) => {
                if (error) {
                    console.error("Session error during Google login:", error);
                    return res.status(500).json({ success: false, message: "Unable to create session." });
                }
                saveGoogleAndRespond();
            });
        } else {
            saveGoogleAndRespond();
        }

    } catch (err) {
        console.error("Google Auth Error:", err);
        return res.status(500).json({ success: false, message: "Google authentication failed: " + err.message });
    }
});

// Complete Google Student Registration (Sets Slogan Password & Phone)
app.post("/api/auth/google/complete-registration", async (req, res) => {
    try {
        const { token, phone, examCombination, userId, password, confirmPassword } = req.body;
        if (!token) {
            return res.status(400).json({ success: false, message: "Missing registration session token." });
        }

        const cleanExamCombination = String(examCombination || "Paper 1 - General Paper").trim();

        const tokenData = verifyRegistrationToken(token);
        if (!tokenData) {
            return res.status(400).json({
                success: false,
                message: "Registration session has expired. Please tap 'Continue with Google' again."
            });
        }

        const cleanEmail = String(tokenData.email).trim().toLowerCase();
        const candidateName = String(tokenData.name).trim();

        if (!phone || typeof phone !== "string") {
            return res.status(400).json({ success: false, message: "Please enter your mobile phone number." });
        }
        const cleanPhone = phone.replace(/[^0-9]/g, "");
        if (cleanPhone.length < 10 || cleanPhone.length > 15) {
            return res.status(400).json({ success: false, message: "Mobile number must be at least 10 digits." });
        }

        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ success: false, message: "Please choose a SLOGON User ID." });
        }
        const cleanUserId = userId.trim().replace(/[^a-zA-Z0-9_]/g, "");
        if (cleanUserId.length < 3 || cleanUserId.length > 30) {
            return res.status(400).json({ success: false, message: "User ID must be between 3 and 30 characters (letters, numbers, underscores)." });
        }

        if (!password || typeof password !== "string" || password.length < 6) {
            return res.status(400).json({ success: false, message: "Password must be at least 6 characters long." });
        }
        if (confirmPassword !== undefined && password !== confirmPassword) {
            return res.status(400).json({ success: false, message: "Passwords do not match." });
        }

        // Check if userId or email is already registered in parallel
        const [existing, emailExisting] = await Promise.all([
            unifiedDb.findCandidateByUserId(cleanUserId),
            unifiedDb.findCandidateByEmail(cleanEmail)
        ]);
        if (existing) {
            return res.status(400).json({ success: false, message: `The User ID "${cleanUserId}" is already taken. Please choose another.` });
        }
        if (emailExisting) {
            return res.status(400).json({ success: false, message: `An account with ${cleanEmail} already exists. Please sign in instead.` });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const newCandidate = await unifiedDb.createCandidate({
            userId: cleanUserId,
            passwordHash,
            candidateName,
            email: cleanEmail,
            phone: cleanPhone,
            examCombination: cleanExamCombination,
            role: "Student"
        });

        console.log(`[GOOGLE REGISTRATION COMPLETE] Created student: "${newCandidate.user_id}" with password & phone. [Combo: ${cleanExamCombination}]`);

        // Automated WhatsApp Welcome Greeting (non-blocking)
        sendWhatsAppWelcomeMessage({
            phone: cleanPhone,
            candidateName,
            userId: cleanUserId
        }).catch((err) => console.warn("[WHATSAPP] Dispatch notice:", err.message));

        const gRegCandidate = {
            id: newCandidate.id,
            userId: newCandidate.user_id,
            name: newCandidate.candidate_name,
            email: newCandidate.email,
            phone: newCandidate.phone || cleanPhone,
            examCombination: cleanExamCombination,
            role: newCandidate.role || "Student",
            picture: tokenData.picture || ""
        };

        const saveGRegAndRespond = () => {
            req.session.candidate = gRegCandidate;
            req.session.save((saveErr) => {
                if (saveErr) console.error("Session save error:", saveErr);
                return res.json({
                    success: true,
                    message: "Account created successfully! Redirecting to test portal...",
                    redirect: "/tests.html",
                    candidate: req.session.candidate
                });
            });
        };

        const hasExistingCookie = Boolean(req.headers.cookie && req.headers.cookie.includes("slogon.sid"));
        if (hasExistingCookie && typeof req.session.regenerate === "function") {
            req.session.regenerate((error) => {
                if (error) {
                    console.error("Session error after Google registration:", error);
                    return res.status(500).json({ success: false, message: "Unable to establish session." });
                }
                saveGRegAndRespond();
            });
        } else {
            saveGRegAndRespond();
        }

    } catch (err) {
        console.error("Google complete registration error:", err);
        return res.status(500).json({ success: false, message: "Registration failed: " + err.message });
    }
});

// Check current login
app.get("/api/me", async (req, res) => {
    if (!req.session.candidate) {
        return res.status(401).json({
            success: false,
            authenticated: false,
            message: "Please log in."
        });
    }

    let needsProfileSetup = false;
    try {
        const uid = String(req.session.candidate.userId || "").trim().toLowerCase();
        if (uid === "admin" || uid === "check") {
            const locked = await unifiedDb.isProfileLocked(uid);
            needsProfileSetup = !locked;
        }
        if (isAnyAdminRole(req.session.candidate)) {
            const fresh = await unifiedDb.findCandidateByUserId(req.session.candidate.userId);
            if (fresh) {
                req.session.candidate = {
                    ...req.session.candidate,
                    name: fresh.candidate_name || req.session.candidate.name,
                    email: fresh.email || req.session.candidate.email,
                    phone: fresh.phone || req.session.candidate.phone,
                    examCombination: fresh.examCombination || req.session.candidate.examCombination,
                    role: fresh.role || req.session.candidate.role
                };
            }
        }
        if (!req.session.candidate.picture || String(req.session.candidate.picture).includes("d=mp")) {
            const savedPic = await unifiedDb.getCandidateAvatar(req.session.candidate.userId, req.session.candidate.email);
            if (savedPic) {
                req.session.candidate.picture = savedPic;
            } else if (req.session.candidate.email) {
                const cleanEmail = String(req.session.candidate.email).trim().toLowerCase();
                if (cleanEmail.includes("@")) {
                    const hash = crypto.createHash("sha256").update(cleanEmail).digest("hex");
                    req.session.candidate.picture = `https://gravatar.com/avatar/${hash}?s=160&d=404`;
                }
            }
        }
    } catch (e) {}

    if (!isAnyAdminRole(req.session.candidate)) {
        const lastLog = Number(req.session.lastActivityLoggedAt || 0);
        if (!lastLog || Date.now() - lastLog > 15 * 60 * 1000) {
            req.session.lastActivityLoggedAt = Date.now();
            unifiedDb.recordStudentLoginActivity({
                userId: req.session.candidate.userId,
                examCombination: req.session.candidate.examCombination
            }).catch(() => {});
        }
    }

    const assignedPaper = getAdminPaperScope(req.session.candidate);
    res.json({
        success: true,
        authenticated: true,
        needsProfileSetup,
        isMasterAdmin: isMasterAdminRole(req.session.candidate),
        isSubAdmin: isSubAdminRole(req.session.candidate),
        assignedPaper,
        assignedPaperLabel: getPaperLabelForScope(assignedPaper),
        candidate: req.session.candidate
    });
});

app.post("/api/account/profile-setup/send-otp", loginLimiter, async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in." });
    }
    const uid = String(req.session.candidate.userId || "").trim().toLowerCase();
    if (uid !== "admin" && uid !== "check") {
        return res.status(403).json({ success: false, message: "Not applicable for this account." });
    }
    try {
        if (await unifiedDb.isProfileLocked(uid)) {
            return res.status(400).json({ success: false, message: "Profile details are already locked." });
        }
        const email = String((req.body && req.body.email) || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email address." });
        }
        const otp = String(crypto.randomInt(100000, 1000000));
        req.session.profileSetupOtp = {
            email,
            otp,
            attempts: 0,
            expiresAt: Date.now() + 10 * 60 * 1000
        };
        const mailResult = await sendRegisterOtpEmail({
            toEmail: email,
            candidateName: req.session.candidate.name || uid,
            otp
        });
        if (!mailResult || mailResult.sent === false) {
            return res.status(500).json({ success: false, message: "SMTP is not configured on the server." });
        }
        return res.json({ success: true, message: "OTP sent to your email." });
    } catch (err) {
        console.error("Profile setup send-otp error:", err);
        return res.status(500).json({ success: false, message: "Failed to send OTP. Please try again." });
    }
});

app.post("/api/account/profile-setup/complete", loginLimiter, async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in." });
    }
    const uid = String(req.session.candidate.userId || "").trim().toLowerCase();
    if (uid !== "admin" && uid !== "check") {
        return res.status(403).json({ success: false, message: "Not applicable for this account." });
    }
    try {
        if (await unifiedDb.isProfileLocked(uid)) {
            return res.status(400).json({ success: false, message: "Profile details are already locked." });
        }
        const name = String((req.body && req.body.name) || "").trim();
        const email = String((req.body && req.body.email) || "").trim().toLowerCase();
        const phone = String((req.body && req.body.phone) || "").trim();
        const otp = String((req.body && req.body.otp) || "").trim();
        if (!name || name.length < 2) {
            return res.status(400).json({ success: false, message: "Please enter your full name." });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email address." });
        }
        if (!phone || phone.length < 7) {
            return res.status(400).json({ success: false, message: "Please enter a valid phone number." });
        }
        const pending = req.session.profileSetupOtp;
        if (!pending || Date.now() > pending.expiresAt) {
            delete req.session.profileSetupOtp;
            return res.status(400).json({ success: false, message: "Invalid or expired OTP." });
        }
        if (pending.email !== email || pending.otp !== otp) {
            pending.attempts = (pending.attempts || 0) + 1;
            if (pending.attempts >= 5) {
                delete req.session.profileSetupOtp;
                return res.status(429).json({ success: false, message: "Too many invalid OTP attempts. Please request a new OTP." });
            }
            return res.status(400).json({ success: false, message: "Invalid or expired OTP." });
        }
        await unifiedDb.lockAndSaveProfile(req.session.candidate.userId, { name, email, phone });
        delete req.session.profileSetupOtp;
        req.session.candidate = {
            ...req.session.candidate,
            name,
            email,
            phone
        };
        return res.json({ success: true, candidate: req.session.candidate });
    } catch (err) {
        console.error("Profile setup complete error:", err);
        return res.status(500).json({ success: false, message: "Failed to save profile details." });
    }
});

app.post("/api/admin/profile/verify-password", loginLimiter, requireAdmin, async (req, res) => {
    try {
        const password = String((req.body && req.body.password) || "");
        if (!password) {
            return res.status(400).json({ success: false, message: "Please enter your current password." });
        }
        const candidate = await unifiedDb.findCandidateByUserId(req.session.candidate.userId);
        if (!candidate) {
            return res.status(404).json({ success: false, message: "Admin account not found." });
        }
        const isMatch = await bcrypt.compare(password, candidate.password_hash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Incorrect current password." });
        }
        req.session.adminProfileVerifiedAt = Date.now();
        return res.json({
            success: true,
            profile: {
                name: candidate.candidate_name || req.session.candidate.name || "",
                email: candidate.email || req.session.candidate.email || "",
                phone: candidate.phone || req.session.candidate.phone || ""
            }
        });
    } catch (err) {
        console.error("Admin verify-password error:", err);
        return res.status(500).json({ success: false, message: "Failed to verify password." });
    }
});

app.post("/api/admin/profile/send-email-otp", loginLimiter, requireAdmin, async (req, res) => {
    try {
        if (!req.session.adminProfileVerifiedAt || Date.now() - req.session.adminProfileVerifiedAt > 15 * 60 * 1000) {
            return res.status(403).json({ success: false, message: "Please verify your current password first." });
        }
        const email = String((req.body && req.body.email) || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email address." });
        }
        const otp = String(crypto.randomInt(100000, 1000000));
        req.session.adminEmailOtp = {
            email,
            otp,
            attempts: 0,
            expiresAt: Date.now() + 10 * 60 * 1000
        };
        const mailResult = await sendRegisterOtpEmail({
            toEmail: email,
            candidateName: req.session.candidate.name || "Master Administrator",
            otp
        });
        if (!mailResult || mailResult.sent === false) {
            return res.status(500).json({ success: false, message: "SMTP is not configured on the server." });
        }
        return res.json({ success: true, message: "OTP sent to " + email });
    } catch (err) {
        console.error("Admin send-email-otp error:", err);
        return res.status(500).json({ success: false, message: "Failed to send OTP." });
    }
});

app.post("/api/admin/profile/update", loginLimiter, requireAdmin, async (req, res) => {
    try {
        if (!req.session.adminProfileVerifiedAt || Date.now() - req.session.adminProfileVerifiedAt > 15 * 60 * 1000) {
            return res.status(403).json({ success: false, message: "Please verify your current password first." });
        }
        const name = String((req.body && req.body.name) || "").trim();
        const phone = String((req.body && req.body.phone) || "").trim();
        const email = String((req.body && req.body.email) || "").trim().toLowerCase();
        const otp = String((req.body && req.body.otp) || "").trim();

        if (!name || name.length < 2) {
            return res.status(400).json({ success: false, message: "Please enter a valid name." });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email address." });
        }

        const currentEmail = String(req.session.candidate.email || "").trim().toLowerCase();
        if (email !== currentEmail) {
            const pending = req.session.adminEmailOtp;
            if (!pending || Date.now() > pending.expiresAt) {
                delete req.session.adminEmailOtp;
                return res.status(400).json({ success: false, message: "Please enter the valid OTP sent to your new email." });
            }
            if (pending.email !== email || pending.otp !== otp) {
                pending.attempts = (pending.attempts || 0) + 1;
                if (pending.attempts >= 5) {
                    delete req.session.adminEmailOtp;
                    return res.status(429).json({ success: false, message: "Too many invalid OTP attempts. Please request a new OTP." });
                }
                return res.status(400).json({ success: false, message: "Please enter the valid OTP sent to your new email." });
            }
            delete req.session.adminEmailOtp;
        }

        await unifiedDb.lockAndSaveProfile(req.session.candidate.userId, { name, email, phone });
        if (String(req.session.candidate.userId || "").trim().toLowerCase() === "admin") {
            await unifiedDb.lockAndSaveProfile("check", { name, email, phone }).catch(() => {});
        }
        req.session.candidate = {
            ...req.session.candidate,
            name,
            email,
            phone
        };
        return req.session.save(() => {
            res.json({ success: true, candidate: req.session.candidate });
        });
    } catch (err) {
        console.error("Admin profile update error:", err);
        return res.status(500).json({ success: false, message: "Failed to update account details." });
    }
});

// -------------------------------------------------------------
// PASSWORD & SECURITY (CHANGE PASSWORD & EMAIL RESET LINK)
// -------------------------------------------------------------

function hashPasswordFingerprint(passwordHash) {
    return crypto.createHash("sha256").update(String(passwordHash || "")).digest("hex").slice(0, 16);
}

function generatePasswordResetToken({ userId, email, passwordHash }) {
    const payload = Buffer.from(JSON.stringify({
        purpose: "pwd_reset",
        userId: String(userId || "").trim(),
        email: String(email || "").trim().toLowerCase(),
        pwdFp: hashPasswordFingerprint(passwordHash),
        exp: Date.now() + 30 * 60 * 1000
    })).toString("base64url");
    const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    return `${payload}.${sig}`;
}

function verifyPasswordResetToken(tokenStr) {
    if (!tokenStr || typeof tokenStr !== "string") return null;
    const parts = tokenStr.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
    }
    try {
        const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (!data || data.purpose !== "pwd_reset" || !data.userId || !data.exp || Date.now() > data.exp) {
            return null;
        }
        return data;
    } catch {
        return null;
    }
}

function maskEmailAddress(email) {
    const clean = String(email || "").trim();
    const parts = clean.split("@");
    if (parts.length !== 2) return clean;
    const [local, domain] = parts;
    if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
    return `${local.slice(0, 2)}***@${domain}`;
}

async function sendPasswordResetEmail({ toEmail, candidateName, userId, resetUrl }) {
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = parseInt(process.env.SMTP_PORT || "587", 10);
    const smtpUser = process.env.SMTP_USER || process.env.GMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;
    const smtpFrom = process.env.SMTP_FROM || (smtpUser ? `"SLOGON ACADEMY" <${smtpUser}>` : '"SLOGON ACADEMY" <noreply@slogon.edu>');

    if (!smtpUser || !smtpPass) {
        console.log(`[PASSWORD RESET LINK READY - SMTP NOT CONFIGURED] User: ${userId} | Email: ${toEmail} | Link: ${resetUrl}`);
        return { sent: false, reason: "smtp_not_configured" };
    }

    const transporter = smtpHost
        ? nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: { user: smtpUser, pass: smtpPass }
        })
        : nodemailer.createTransport({
            service: "gmail",
            auth: { user: smtpUser, pass: smtpPass }
        });

    const safeName = escapeHtml(candidateName || userId || "Scholar");
    const safeUrl = escapeHtml(resetUrl);

    await transporter.sendMail({
        from: smtpFrom,
        to: toEmail,
        subject: "SLOGON ACADEMY — Reset Your Account Password",
        text: `Hello ${candidateName || userId},\n\nWe received a request to reset your SLOGON ACADEMY password.\n\nChange your password using this link (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
        html: `
            <div style="font-family: 'Inter', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #FDF7F1; border: 1px solid #E2B887; border-radius: 16px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #5B1024 0%, #3A010D 100%); padding: 22px 24px; text-align: center; color: #FDF4EE;">
                    <h2 style="margin: 0; font-size: 20px; letter-spacing: 0.6px; color: #FBDEC7;">SLOGON ACADEMY</h2>
                    <p style="margin: 4px 0 0; font-size: 12px; color: #E8C088;">Account Password &amp; Security</p>
                </div>
                <div style="padding: 24px; color: #2E1416; line-height: 1.6;">
                    <p style="margin: 0 0 12px;">Hello <strong>${safeName}</strong>,</p>
                    <p style="margin: 0 0 18px;">Click the button below to change your password for your SLOGON ACADEMY account. This link expires in <strong>30 minutes</strong>.</p>
                    <div style="text-align: center; margin: 22px 0;">
                        <a href="${safeUrl}" style="display: inline-block; background: linear-gradient(135deg, #7C1B34 0%, #4E0C1D 100%); color: #FDF4EE; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 26px; border-radius: 999px; border: 1px solid #E8C088;">Change Password &rarr;</a>
                    </div>
                    <p style="font-size: 12px; color: #6E4A4E; word-break: break-all;">Or copy and paste this link into your browser:<br>${safeUrl}</p>
                    <p style="font-size: 12px; color: #8A6A6E; margin-top: 18px;">If you did not request a password change, you can safely ignore this email.</p>
                </div>
            </div>
        `
    });

    return { sent: true };
}

// Change Password (Authenticated User from Profile -> Password & Security)
app.post("/api/account/change-password", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({
            success: false,
            message: "Please log in to update your password."
        });
    }

    try {
        const { currentPassword, newPassword, confirmPassword } = req.body || {};
        const cleanCurrent = typeof currentPassword === "string" ? currentPassword : "";
        const cleanNew = typeof newPassword === "string" ? newPassword : "";
        const cleanConfirm = typeof confirmPassword === "string" ? confirmPassword : "";

        if (!cleanCurrent) {
            return res.status(400).json({
                success: false,
                message: "Please enter your current password."
            });
        }

        if (!cleanNew || cleanNew.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long."
            });
        }

        if (cleanNew !== cleanConfirm) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match. Please re-enter to confirm."
            });
        }

        const userId = req.session.candidate.userId;
        const candidate = await unifiedDb.findCandidateByUserId(userId);
        if (!candidate) {
            return res.status(404).json({
                success: false,
                message: "Account record not found. Please contact administrator."
            });
        }

        const currentMatches = await bcrypt.compare(cleanCurrent, candidate.password_hash);
        if (!currentMatches) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect."
            });
        }

        const passwordHash = await bcrypt.hash(cleanNew, 10);
        const updated = await unifiedDb.updateCandidatePassword(userId, passwordHash);

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: "Account record not found. Please contact administrator."
            });
        }

        console.log(`[SECURITY] Password changed for account "${userId}"`);
        return res.json({
            success: true,
            message: "Password changed successfully for your account."
        });
    } catch (error) {
        console.error("Change password error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update password right now. Please try again."
        });
    }
});

// Forgot Password -> Send Reset Link to Registered Email
app.post("/api/account/forgot-password", loginLimiter, async (req, res) => {
    try {
        const rawIdentifier = req.body && typeof req.body.identifier === "string" ? req.body.identifier.trim() : "";
        let candidate = null;

        if (rawIdentifier) {
            candidate = rawIdentifier.includes("@")
                ? await unifiedDb.findCandidateByEmail(rawIdentifier)
                : await unifiedDb.findCandidateByUserId(rawIdentifier);
            if (!candidate && rawIdentifier.includes("@")) {
                candidate = await unifiedDb.findCandidateByUserId(rawIdentifier);
            }
        } else if (req.session && req.session.candidate) {
            candidate = await unifiedDb.findCandidateByUserId(req.session.candidate.userId);
            if (!candidate && req.session.candidate.email) {
                candidate = await unifiedDb.findCandidateByEmail(req.session.candidate.email);
            }
        }

        if (!candidate) {
            if (rawIdentifier) {
                return res.json({
                    success: true,
                    emailSent: true,
                    message: "If an account matches that Email or User ID, a password reset link has been sent."
                });
            }
            return res.status(404).json({
                success: false,
                message: "Unable to locate your registered account."
            });
        }

        const registeredEmail = String(candidate.email || (req.session && req.session.candidate && req.session.candidate.email) || "").trim();
        if (!registeredEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registeredEmail)) {
            if (rawIdentifier) {
                return res.json({
                    success: true,
                    emailSent: true,
                    message: "If an account matches that Email or User ID, a password reset link has been sent."
                });
            }
            return res.status(400).json({
                success: false,
                message: "No valid registered email address is linked to this account."
            });
        }

        const resetToken = generatePasswordResetToken({
            userId: candidate.user_id,
            email: registeredEmail,
            passwordHash: candidate.password_hash
        });
        const baseUrl = getAppBaseUrl(req);
        const resetUrl = `${baseUrl}/login?reset_token=${encodeURIComponent(resetToken)}`;

        const mailRes = await sendPasswordResetEmail({
            toEmail: registeredEmail,
            candidateName: candidate.candidate_name,
            userId: candidate.user_id,
            resetUrl
        });

        const isAuthenticatedSelf = Boolean(req.session && req.session.candidate);
        const masked = isAuthenticatedSelf ? maskEmailAddress(registeredEmail) : undefined;

        if (!mailRes.sent) {
            return res.status(503).json({
                success: false,
                smtpNotConfigured: true,
                maskedEmail: masked,
                message: "Email delivery is temporarily unavailable. Please contact the administrator."
            });
        }

        return res.json({
            success: true,
            emailSent: true,
            maskedEmail: masked,
            message: isAuthenticatedSelf
                ? `Password reset link sent to your registered email (${masked}). Check your inbox.`
                : "If an account matches that Email or User ID, a password reset link has been sent."
        });
    } catch (error) {
        console.error("Forgot password error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to send password reset email. Please try again later."
        });
    }
});

// Reset Password Using Signed Email Token
app.post("/api/auth/reset-password", loginLimiter, async (req, res) => {
    try {
        const { token, newPassword, confirmPassword } = req.body || {};
        const tokenData = verifyPasswordResetToken(token);
        if (!tokenData) {
            return res.status(400).json({
                success: false,
                message: "This password reset link is invalid or has expired. Please request a new one."
            });
        }

        const cleanNew = typeof newPassword === "string" ? newPassword : "";
        const cleanConfirm = typeof confirmPassword === "string" ? confirmPassword : "";

        if (!cleanNew || cleanNew.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long."
            });
        }

        if (cleanNew !== cleanConfirm) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match. Please re-enter to confirm."
            });
        }

        const candidate = await unifiedDb.findCandidateByUserId(tokenData.userId);
        if (!candidate) {
            return res.status(404).json({
                success: false,
                message: "Account not found for this reset link."
            });
        }

        const currentFp = hashPasswordFingerprint(candidate.password_hash);
        if (!tokenData.pwdFp || tokenData.pwdFp !== currentFp) {
            return res.status(400).json({
                success: false,
                message: "This password reset link has already been used or is no longer valid. Please request a new one."
            });
        }

        const passwordHash = await bcrypt.hash(cleanNew, 10);
        const updated = await unifiedDb.updateCandidatePassword(tokenData.userId, passwordHash);

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: "Account not found for this reset link."
            });
        }

        console.log(`[SECURITY] Password reset completed via email link for "${tokenData.userId}"`);
        return res.json({
            success: true,
            message: "Password updated successfully! You can now sign in with your new password."
        });
    } catch (error) {
        console.error("Reset password error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to reset password right now. Please try again."
        });
    }
});

// Role & Paper Scope Helpers (Master Admin vs Sub-Admin)
function isMasterAdminRole(candidate) {
    const r = String((candidate && candidate.role) || "").trim().toLowerCase();
    return r === "admin" || r === "master admin";
}

function isSubAdminRole(candidate) {
    const r = String((candidate && candidate.role) || "").trim().toLowerCase();
    return r === "sub-admin";
}

function isAnyAdminRole(candidate) {
    return isMasterAdminRole(candidate) || isSubAdminRole(candidate);
}

function getAdminPaperScope(candidate) {
    if (!isSubAdminRole(candidate)) return "all";
    const combo = String((candidate && (candidate.examCombination || candidate.exam_combination)) || "").trim().toLowerCase();
    return /tamil|paper\s*2|paper2/.test(combo) ? "paper2" : "paper1";
}

function getPaperLabelForScope(scope) {
    if (scope === "paper2") return "Paper 2 - Tamil Paper";
    if (scope === "paper1") return "Paper 1 - General Paper";
    return "All";
}

function subjectMatchesAdminScope(subjectStr, scope) {
    if (!scope || scope === "all") return true;
    const s = String(subjectStr || "").trim().toLowerCase();
    if (!s || s === "all" || s.includes("all students") || s.includes("common stream")) return false;
    const isP2 = /tamil|paper\s*2|paper2/i.test(s);
    return scope === "paper2" ? isP2 : !isP2;
}

// Middleware: Admin authorization (Master Admin or Paper-scoped Sub-Admin)
function requireAdmin(req, res, next) {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({
            success: false,
            message: "Authentication required. Please log in."
        });
    }
    if (!isAnyAdminRole(req.session.candidate)) {
        return res.status(403).json({
            success: false,
            message: "Access denied. Administrator privileges required."
        });
    }
    req.adminScope = getAdminPaperScope(req.session.candidate);
    next();
}

// Middleware: Master Admin ONLY authorization
function requireMasterAdmin(req, res, next) {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({
            success: false,
            message: "Authentication required. Please log in."
        });
    }
    if (!isMasterAdminRole(req.session.candidate)) {
        return res.status(403).json({
            success: false,
            message: "Access denied. Master Administrator privileges required."
        });
    }
    req.adminScope = "all";
    next();
}

// Helper: extract raw text from PDF buffer
async function extractPdfText(buffer) {
    try {
        const pdfModule = require("pdf-parse");
        if (typeof pdfModule === "function") {
            const data = await pdfModule(buffer);
            return data.text || "";
        } else if (pdfModule && pdfModule.PDFParse) {
            const parser = new pdfModule.PDFParse({ data: buffer });
            const result = await parser.getText();
            if (typeof parser.destroy === "function") {
                await parser.destroy();
            }
            return result.text || "";
        }
    } catch (err) {
        console.error("PDF parse extraction error:", err);
    }
    return "";
}

// Helper: convert HTML tables (from Word or rich text) into clean markdown tables
function convertHtmlTablesToMarkdown(html) {
    if (!html) return "";
    let processed = html.replace(/<table[\s\S]*?<\/table>/gi, (tableHtml) => {
        if (/\b(?:colspan|rowspan)\s*=/i.test(tableHtml)) {
            const trMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
            const htmlRows = [];
            trMatches.forEach((tr, rIdx) => {
                const cellMatches = tr.match(/<(?:td|th)[\s\S]*?<\/(?:td|th)>/gi) || [];
                const htmlCells = [];
                for (const cell of cellMatches) {
                    const tagMatch = cell.match(/^<(td|th)([^>]*)>([\s\S]*)<\/(?:td|th)>$/i);
                    if (!tagMatch) continue;
                    const attrs = tagMatch[2] || "";
                    const colspanM = attrs.match(/\bcolspan\s*=\s*["']?(\d+)["']?/i);
                    const rowspanM = attrs.match(/\browspan\s*=\s*["']?(\d+)["']?/i);
                    const spanAttrs = (colspanM ? ` colspan="${colspanM[1]}"` : "") + (rowspanM ? ` rowspan="${rowspanM[1]}"` : "");
                    const cellTag = (tagMatch[1].toLowerCase() === "th" || rIdx < 2 && (colspanM || rowspanM || trMatches.length > 2)) ? "th" : "td";
                    const cellText = tagMatch[3].replace(/<br\s*\/?>/gi, " ").replace(/<\/p>\s*<p[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
                    const escText = cellText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
                    htmlCells.push(`<${cellTag}${spanAttrs}>${escText}</${cellTag}>`);
                }
                if (htmlCells.length > 0) htmlRows.push(`<tr>${htmlCells.join("")}</tr>`);
            });
            if (htmlRows.length > 0) {
                return `\n\n<div class="neat-table-scroll"><table class="neat-exam-table"><tbody>${htmlRows.join("")}</tbody></table></div>\n\n`;
            }
            return "";
        }

        const rows = [];
        const trMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
        for (const tr of trMatches) {
            const cells = [];
            const cellMatches = tr.match(/<(?:td|th)[\s\S]*?<\/(?:td|th)>/gi) || [];
            for (const cell of cellMatches) {
                const cellText = cell.replace(/<[^>]+>/g, "").trim();
                cells.push(cellText);
            }
            if (cells.length > 0) {
                rows.push("| " + cells.join(" | ") + " |");
            }
        }
        if (rows.length > 0) {
            return "\n\n" + rows.join("\n") + "\n\n";
        }
        return "";
    });

    // Convert Word/HTML <ol><li> list items into numbered statements if not already numbered
    processed = processed.replace(/<ol[\s\S]*?<\/ol>/gi, (olHtml) => {
        let idx = 1;
        const romanMap = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"];
        return olHtml.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (m, content) => {
            const clean = content.replace(/<[^>]+>/g, "").trim();
            if (/^\(?([0-9]+|[a-d]|[ivx]+)\)[\.\:\-\s]/i.test(clean)) {
                return "\n" + clean + "\n";
            }
            const badge = idx <= romanMap.length ? `(${romanMap[idx - 1]})` : `(${idx})`;
            idx++;
            return `\n${badge} ${clean}\n`;
        });
    });

    const preservedTables = [];
    processed = processed.replace(/<div class="neat-table-scroll"><table class="neat-exam-table">[\s\S]*?<\/table><\/div>/gi, (m) => {
        const token = `__NEAT_TABLE_${preservedTables.length}__`;
        preservedTables.push(m);
        return token;
    });

    processed = processed
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(?:p|div|tr|li|h[1-6])>/gi, "\n")
        .replace(/<[^>]+>/g, "");

    preservedTables.forEach((tbl, i) => {
        processed = processed.replace(`__NEAT_TABLE_${i}__`, tbl);
    });
    return processed;
}

// Helper: smart option splitter for numeric (1-4), letter (A-D), and Tamil (அ-ஈ) choices
function splitOptionsSmart(str) {
    if (!str || typeof str !== "string") return null;

    const candidates = [];

    // Helper to find valid 4-option sequences
    function findSeq(regex, keys, labelList, mapFn) {
        const matches = [];
        let m;
        while ((m = regex.exec(str)) !== null) {
            const lineStart = str.lastIndexOf("\n", m.index) + 1;
            const lineEndIdx = str.indexOf("\n", m.index);
            const lineText = str.slice(lineStart, lineEndIdx === -1 ? str.length : lineEndIdx).trim();
            if (lineText.startsWith("|")) continue;
            matches.push({ key: mapFn ? mapFn(m[1]) : m[1], rawLabel: m[1], index: m.index, len: m[0].length });
        }
        for (let i = 0; i <= matches.length - 4; i++) {
            if (matches[i].key === keys[0] && matches[i + 1].key === keys[1] && matches[i + 2].key === keys[2] && matches[i + 3].key === keys[3]) {
                const m0 = matches[i];
                const m1 = matches[i + 1];
                const m2 = matches[i + 2];
                const m3 = matches[i + 3];

                let optD = str.slice(m3.index + m3.len).trim();
                const trail = optD.match(/\s*(?:SECTION\s+[A-Z]|Directions\s*:|Passage\s*:|Correct\s*Answer\s*[:\-]|Faculty\s+Answer\s*[:\-]|Answer\s+Key\s*[:\-]|சரியான\s*விடை\s*[:\-]|Solution\s*(?:\/\s*Explanation)?\s*[:\-]|சுருக்கமான\s*விளக்கம்\s*[:\-]|விரிவான\s*விளக்கம்\s*[:\-]|குறுகிய\s*விளக்கம்\s*[:\-]|விளக்கம்\s*[:\-]|(?:Short\s*)?Explanation\s*[:\-]|பதில்\s*[:\-]|தடயவியல்\s*பகுப்பாய்வு)[\s\S]*$/i);
                if (trail) {
                    optD = optD.slice(0, trail.index).trim();
                }

                candidates.push({
                    startIndex: m0.index,
                    options: {
                        A: str.slice(m0.index + m0.len, m1.index).trim(),
                        B: str.slice(m1.index + m1.len, m2.index).trim(),
                        C: str.slice(m2.index + m2.len, m3.index).trim(),
                        D: optD
                    },
                    optionLabels: {
                        A: labelList[0],
                        B: labelList[1],
                        C: labelList[2],
                        D: labelList[3]
                    },
                    body: str.slice(0, m0.index).trim()
                });
            }
        }
    }

    // 1. Strictly numbered options: (1) ... (2) ... (3) ... (4) ...
    findSeq(/(?:^|\n|\s)\(([1-4])\)\s+/g, ["1", "2", "3", "4"], ["1", "2", "3", "4"]);

    // 2. Lettered options: (A)... (B)... (C)... (D)...
    findSeq(/(?:^|\n|\s)\(([A-D])\)\s+/gi, ["A", "B", "C", "D"], ["A", "B", "C", "D"], k => k.toUpperCase());

    // 2a. Dot-lettered options: A. ... B. ... C. ... D. ... (must start a line or follow 2+ spaces, never 'and D.')
    findSeq(/(?:^|\n|\s{2,})([A-D])\.\s+/g, ["A", "B", "C", "D"], ["A", "B", "C", "D"], k => k.toUpperCase());

    // 2b. Tamil lettered options: (அ)... (ஆ)... (இ)... (ஈ)...
    findSeq(/(?:^|\n|\s)\(([அஆஇஈ])\)\s+/gi, ["A", "B", "C", "D"], ["அ", "ஆ", "இ", "ஈ"], k => k === "அ" ? "A" : k === "ஆ" ? "B" : k === "இ" ? "C" : "D");

    // 2c. Roman-numeral options from Word <ol> lists: (i) ... (ii) ... (iii) ... (iv) ...
    findSeq(/(?:^|\n|\s)\((i|ii|iii|iv)\)\s+/gi, ["A", "B", "C", "D"], ["A", "B", "C", "D"], k => {
        const lower = k.toLowerCase();
        return lower === "i" ? "A" : lower === "ii" ? "B" : lower === "iii" ? "C" : "D";
    });

    if (candidates.length > 0) {
        // Pick candidate closest to bottom of question to avoid matching embedded List II items
        candidates.sort((a, b) => b.startIndex - a.startIndex);
        return candidates[0];
    }

    // 3. Fallback: 4 consecutive lines (e.g. Q1-Q5 unlabeled numbers)
    const lines = str.split("\n").map(l => l.trim()).filter(Boolean);
    if (lines.length >= 5) {
        const candidateOpts = lines.slice(-4);
        const qLines = lines.slice(0, -4);
        if (candidateOpts.every(c => c.length < 80 && !c.includes("?") && !c.includes("|"))) {
            return {
                startIndex: 0,
                options: {
                    A: candidateOpts[0],
                    B: candidateOpts[1],
                    C: candidateOpts[2],
                    D: candidateOpts[3]
                },
                optionLabels: {
                    A: "1",
                    B: "2",
                    C: "3",
                    D: "4"
                },
                body: qLines.join("\n").trim()
            };
        }
    }

    return null;
}

// Helper: format statements vertically line-by-line if merged together on the same line
function formatStatementsVertical(text) {
    if (!text || typeof text !== "string") return text;

    // Skip if it's already match lists (List-I/List-II, Set-I/Set-II) or contains a markdown table
    if (/(?:^|\n)\s*\|[^\n]+\|/.test(text)) {
        return text;
    }
    if (/(?:(?:List|Set)\s*[-–—:]?\s*(?:I|1|A|One)|பட்டியல்\s*[-–—:]?\s*(?:I|1|ஒன்று|முதல்))/i.test(text) &&
        /(?:(?:List|Set)\s*[-–—:]?\s*(?:II|2|B|Two)|பட்டியல்\s*[-–—:]?\s*(?:II|2|இரண்டு))/i.test(text)) {
        return text;
    }

    let formatted = text;

    // 0. Normalize split prompt headers like "பல்கூற்று \n\n த் தேர்வு வினா" or "காலவரிசை \n\n வினா"
    formatted = formatted.replace(/^(?:\[?\s*)?(பல்கூற்று|பல்நோக்கு|காலவரிசை|நிரல்படுத்துக|பொருத்துக|கூற்று)\s*\n+\s*(?:த்?\s*தேர்வு\s*)?(வினா|காரணம்)[^\]\n]*\]?/im, (m, p1, p2) => {
        if (/தேர்வு/i.test(m)) return `${p1}த் தேர்வு ${p2}`;
        return `${p1} ${p2}`;
    });
    formatted = formatted.replace(/^பல்கூற்று\s*\n+\s*த்\s*தேர்வு\s*வினா/im, "பல்கூற்றுத் தேர்வு வினா");

    // 1. Statement 1 & 2 / கூற்று 1 & 2: ensure on newlines
    formatted = formatted.replace(/([^\n])\s*(கூற்று\s*2|Statement\s*(?:2|II))[:\.]\s*/gi, "$1\n$2: ");

    // 2. Letters A, B, C, D: if preceded by sentence and space, put each on a newline
    if (/(?:^|\n|\s)A[\.:\)]\s+/i.test(formatted) && /(?:^|\n|\s)B[\.:\)]\s+/i.test(formatted)) {
        formatted = formatted.replace(/([^\n])\s+(A[\.:\)]\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(B[\.:\)]\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(C[\.:\)]\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(D[\.:\)]\s+)/i, "$1\n$2");
    }

    // 3. Parenthesized (A), (B), (C), (D)
    if (/(?:^|\n|\s)\(A\)\s+/i.test(formatted) && /(?:^|\n|\s)\(B\)\s+/i.test(formatted)) {
        formatted = formatted.replace(/([^\n])\s+(\(A\)\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(\(B\)\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(\(C\)\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(\(D\)\s+)/i, "$1\n$2");
    }

    // 4. Roman (i), (ii), (iii), (iv)
    if (/(?:^|\n|\s)\(i\)\s+/i.test(formatted) && /(?:^|\n|\s)\(ii\)\s+/i.test(formatted)) {
        formatted = formatted.replace(/([^\n])\s+(\(i\)\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(\(ii\)\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(\(iii\)\s+)/i, "$1\n$2");
        formatted = formatted.replace(/([^\n])\s+(\(iv\)\s+)/i, "$1\n$2");
    }

    return formatted;
}

// Helper: normalize an answer token (A-D, 1-4, அ-ஈ, i-iv, (B), Option C, [Option D], or matching option text) to A/B/C/D
function normalizeAnswerLetter(rawVal, options) {
    if (rawVal === undefined || rawVal === null) return null;
    const cleaned = String(rawVal)
        .replace(/\*{1,2}|_{1,2}/g, "")
        .trim();
    if (!cleaned) return null;

    const tamilMap = { "அ": "A", "ஆ": "B", "இ": "C", "ஈ": "D" };
    const numMap = { "1": "A", "2": "B", "3": "C", "4": "D" };
    const romanMap = { "I": "A", "II": "B", "III": "C", "IV": "D" };
    const mapTok = (rawTok) => {
        const tok = String(rawTok || "").toUpperCase();
        if (["A", "B", "C", "D"].includes(tok)) return tok;
        if (numMap[tok]) return numMap[tok];
        if (tamilMap[tok]) return tamilMap[tok];
        if (romanMap[tok]) return romanMap[tok];
        return null;
    };

    // 1. Match explicit option token at start (e.g. "C", "(3)", "[B]", "Option C", "D - text")
    const tokenMatch = cleaned.match(/^(?:(?:Option|Choice|Opt|விருப்பம்)\s*)?(?:\(|\[)?(iv|iii|ii|i|[1-4A-Da-dஅஆஇஈ])(?:\)|\])?(?=$|[\s\.\)\],;:\-–—])/i);
    if (tokenMatch) {
        const mapped = mapTok(tokenMatch[1]);
        if (mapped) return mapped;
    }

    // 2. Match explicit "[Option D]" / "(Option B)" / "Option C" anywhere in the answer line
    const embeddedOptMatch = cleaned.match(/(?:\(|\[)\s*(?:Option|Choice|Opt|விருப்பம்)\s*([1-4A-Da-dஅஆஇஈ])\s*(?:\)|\])/i)
        || cleaned.match(/\b(?:Option|Choice|Opt|விருப்பம்)\s*\(?([1-4A-Da-dஅஆஇஈ])\)?(?=$|[\s\.\)\],;:\-–—])/i);
    if (embeddedOptMatch) {
        const mapped = mapTok(embeddedOptMatch[1]);
        if (mapped) return mapped;
    }

    // 3. Fallback: match against option text if provided (ignoring trailing punctuation)
    if (options && typeof options === "object") {
        const norm = s => String(s || "").replace(/\s+/g, " ").replace(/[\.\s]+$/, "").trim().toLowerCase();
        const target = norm(cleaned.replace(/[\[\(]\s*(?:Option|Choice|Opt|விருப்பம்)?\s*[1-4A-Da-dஅஆஇஈ]\s*[\]\)]\s*$/i, ""));
        if (target.length >= 1) {
            for (const key of ["A", "B", "C", "D"]) {
                const optVal = norm(options[key]);
                if (optVal && optVal === target) return key;
            }
        }
    }

    return null;
}

// Helper: extract inline answer & explanation block safely from the end of a question chunk
function extractInlineAnswerBlock(chunk) {
    if (!chunk || typeof chunk !== "string") return null;
    // Require either line-start + keyword + separator (: - – —) OR explicit "Correct Answer / சரியான விடை"
    const re = /(?:^|\n)\s*(?:\*{1,2})?(?:(?:Correct\s*Answer|Right\s*Answer|Correct\s*Option|சரியான\s*விடை)(?:\*{1,2})?\s*[:\-–—\s]+|(?:Answer|Ans|Key|பதில்|விடை)(?:\*{1,2})?\s*[:\-–—]\s*)([^\n]+)(?:\s*(?:Solution\s*(?:\/\s*Explanation)?|(?:Short\s*)?Explanation|சுருக்கமான\s*விளக்கம்|விரிவான\s*விளக்கம்|குறுகிய\s*விளக்கம்|தடயவியல்\s*பகுப்பாய்வு|விளக்கம்)(?:\*{1,2})?[:\s\n]+([\s\S]*))?$/i;
    const m = chunk.match(re);
    if (!m) return null;
    return {
        index: m.index,
        ansText: (m[1] || "").trim(),
        explanation: (m[2] || "").replace(/\s*(?:Directions\s*:|Passage\s*:|SECTION\s+[A-Z]|Read\s+the\s+(?:following\s+)?passage)[\s\S]*$/i, "").trim()
    };
}

// Helper: robust parser for MCQ questions from text (PDF, Word, or plain text)
function parseMcqText(rawText) {
    if (!rawText || typeof rawText !== "string") return [];

    // 1. Extract all Faculty Answer Keys (Section B & C)
    const facultyKeys = new Map();
    const facultyBlockRegex = /SECTION\s+[B-Z]\s*[—–-]\s*(?:[A-Z\s-]+)?ANSWER\s+KEY[\s\S]*?(?=(?:SECTION\s+A|Q\d+\.|\d+\.\s+[A-Za-z]|(?:வினா|வினா\s*எண்)\s*\d+[:\.]|\d+\s*[:\.]\s*(?:பொருத்துக|பல்நோக்கு|காலவரிசை|சரியான|கூற்று|வினா)|$))/gi;
    let fbMatch;
    while ((fbMatch = facultyBlockRegex.exec(rawText)) !== null) {
        const block = fbMatch[0];
        const itemRegex = /(?:Q|வினா\s*எண்|வினா)?\s*(\d+)[:\.\)]\s*(?:(?:Correct\s*Answer|Answer|Ans|Key|சரியான\s*விடை|பதில்|விடை)[:\s\-–—]+)?([^\n]*?)(?:\n\s*(?:Explanation|விளக்கம்|குறுகிய\s*விளக்கம்)[:\s]+([\s\S]*?))?(?=(?:(?:^|\n)\s*(?:Q|வினா\s*எண்|வினா)?\s*\d+[:\.\)]|SECTION|$))/gi;
        let im;
        while ((im = itemRegex.exec(block)) !== null) {
            const qNum = parseInt(im[1], 10);
            const ans = normalizeAnswerLetter(im[2]);
            const exp = (im[3] || "").trim();
            if (ans) {
                facultyKeys.set(qNum, { answer: ans, explanation: exp });
            }
        }

        const tableItemRegex = /Q?\s*(\d+)\s*[:\.\-\s]*\(([1-4A-Da-dஅஆஇஈ])\)/gi;
        let tim;
        while ((tim = tableItemRegex.exec(block)) !== null) {
            const qNum = parseInt(tim[1], 10);
            const ans = normalizeAnswerLetter(tim[2]);
            if (ans && !facultyKeys.has(qNum)) {
                facultyKeys.set(qNum, { answer: ans, explanation: "Passage-grounded direct comprehension response." });
            }
        }
    }

    // 2. Remove Section B & C blocks from text
    const cleanDoc = rawText.replace(facultyBlockRegex, "\n\n");

    // 3. Match question headers (supports Q1., Question 1:, வினா 1:, வினா எண்: 68, 68 [உறுதிக்கூற்று], 1: தலைப்பு, 1. கேள்வி)
    const qHeaderRegex = /(?:^|\n)\s*(?:Q\s*[:\.]?\s*(\d+)[\.:\)]?|Question\s*[:\.]?\s*(\d+)[\.:\)]?|(?:வினா(?:\s*எண்)?)\s*[:\.]?\s*(\d+)(?:\s*(?:\[[^\]]+\]|\([^\)]+\)))?[:\.]?|(\d+)(?:\s*[:\.\-]\s*|\s+)(?:\[[A-Za-z\u0B80-\u0BFF][^\]]*\]|\([A-Za-z\u0B80-\u0BFF][^\)=+\*\/]*\)|பொருத்துக|பல்நோக்கு|பல்கூற்று|காலவரிசை|நிரல்படுத்துக|சரியான|கூற்று|வினா|உறுதிக்கூற்று)|(\d+)[\.:\)]\s+)/gi;

    const matches = [];
    let m;
    while ((m = qHeaderRegex.exec(cleanDoc)) !== null) {
        const num = parseInt(m[1] || m[2] || m[3] || m[4] || m[5], 10);
        const isBareNumber = Boolean(m[5] && !m[1] && !m[2] && !m[3] && !m[4]);
        matches.push({ num, index: m.index, len: m[0].length, headerText: m[0].trim(), isBareNumber });
    }

    // Filter sublabel (வினா 1 after question 50) and bare numbered statements (1., 2., 3.) inside a question
    const validMatches = [];
    for (let idx = 0; idx < matches.length; idx++) {
        const item = matches[idx];
        if (item.num === 1 && idx > 5) continue;
        if (item.isBareNumber && validMatches.length > 0) {
            const prev = validMatches[validMatches.length - 1];
            if (item.num <= prev.num) continue;
            const between = cleanDoc.slice(prev.index + prev.len, item.index);
            const hasOptionBetween = /(?:^|\n)\s*(?:[A-Da-d][\.\):]|\([a-dA-D]\))/.test(between);
            if (!prev.isBareNumber && !hasOptionBetween) continue;
        }
        validMatches.push(item);
    }

    // 4. Find preamble (Table 1 & Table 2) before Q1
    let passageBeforeQ1 = "";
    const firstQMatch = validMatches.length > 0 ? validMatches[0] : null;
    if (firstQMatch && firstQMatch.index > 0) {
        passageBeforeQ1 = cleanDoc.slice(0, firstQMatch.index).trim();
    } else {
        const q1Idx = cleanDoc.search(/(?:^|\n)Q1\./i);
        if (q1Idx > 0) {
            passageBeforeQ1 = cleanDoc.slice(0, q1Idx).trim();
        }
    }

    // Standalone single question fallback (e.g. user pasted 1 question without explicit Q number header)
    if (validMatches.length === 0) {
        const inlineAns = extractInlineAnswerBlock(cleanDoc);
        const bodyForOpts = inlineAns ? cleanDoc.slice(0, inlineAns.index).trim() : cleanDoc;
        const smartRes = splitOptionsSmart(bodyForOpts) || splitOptionsSmart(cleanDoc);
        if (smartRes) {
            const parsedAns = inlineAns ? normalizeAnswerLetter(inlineAns.ansText, smartRes.options) : null;
            const answer = parsedAns || "A";
            const explanation = inlineAns ? inlineAns.explanation : "";
            let questionPrompt = formatStatementsVertical(smartRes.body);

            return [{
                id: 1,
                number: 1,
                section: "Tamil Paper 2",
                question: questionPrompt,
                text: questionPrompt,
                options: smartRes.options,
                optionLabels: smartRes.optionLabels || { A: "A", B: "B", C: "C", D: "D" },
                correctAnswer: answer,
                answer: answer,
                explanation: explanation
            }];
        }
    }

    // Dynamic Passage and Directions scanner (e.g. Questions 16-20, Questions 1-5, வினாக்கள் 1 முதல் 5)
    const passageList = [];
    const passageFinderRegex = /(?:Directions[:\s]+[^\n]*?(?:Questions?|வினாக்கள்?)\s*(\d+)\s*(?:to|[-–—]|முதல்)\s*(\d+)[^\n]*|Passage\s*[:\n])[^\n]*\n([\s\S]*?)(?=(?:^|\n)\s*(?:Q\s*\d+|Question\s*\d+|(?:வினா(?:\s*எண்)?)\s*\d+|\d+[\.:\)]))/gi;
    let pm;
    while ((pm = passageFinderRegex.exec(cleanDoc)) !== null) {
        let startQ = parseInt(pm[1], 10);
        let endQ = parseInt(pm[2], 10);
        let pText = pm[0].trim();

        // Check where this passage physically appears in the document relative to questions
        const nextQ = validMatches.find(m => m.index > pm.index);
        const prevQ = [...validMatches].reverse().find(m => m.index < pm.index);

        // If the passage is before Q1, passageBeforeQ1 already handles Q1-Q5
        if (!prevQ && validMatches.length > 0 && pm.index < validMatches[0].index) {
            continue;
        }

        if (nextQ) {
            // If the document copy-pasted a template like "Questions 1-5" after question 15 (e.g., between Q15 and Q16),
            // the passage belongs to the upcoming questions (e.g., Q16-Q20), NEVER to previous questions!
            if (prevQ && startQ && startQ <= prevQ.num) {
                const span = (endQ && endQ >= startQ) ? (endQ - startQ) : 4;
                const actualStart = nextQ.num;
                const actualEnd = actualStart + span;
                pText = pText.replace(/(?:Questions?|வினாக்கள்?)\s*\d+\s*(?:to|[-–—]|முதல்)\s*\d+/i, `Questions ${actualStart}–${actualEnd}`);
                startQ = actualStart;
                endQ = actualEnd;
            } else if (!startQ || !endQ) {
                startQ = nextQ.num;
                endQ = nextQ.num + 4;
            }
        }

        if (startQ && endQ) {
            passageList.push({ startQ, endQ, text: pText });
        }
    }

    const questions = [];

    for (let i = 0; i < validMatches.length; i++) {
        const curr = validMatches[i];
        const next = validMatches[i + 1];
        let rawChunk = cleanDoc.slice(curr.index + curr.len, next ? next.index : cleanDoc.length).trim();
        const qNum = curr.num;

        let answer = "A";
        let explanation = "";

        // Merge faculty key if present
        if (facultyKeys.has(qNum)) {
            const fk = facultyKeys.get(qNum);
            if (fk.answer) answer = fk.answer;
            if (fk.explanation) explanation = fk.explanation;
        }

        // Inline answer and explanation (extracted safely so prose words like "Answer any" never false-match)
        const inlineAns = extractInlineAnswerBlock(rawChunk);
        if (inlineAns) {
            if (!explanation && inlineAns.explanation) {
                explanation = inlineAns.explanation;
            }
            rawChunk = rawChunk.slice(0, inlineAns.index).trim();
        }

        // Remove options label e.g. விருப்பங்கள் / தெரிவுகள் / Options:
        rawChunk = rawChunk.replace(/(?:^|\n)\s*(?:விருப்பங்கள்|தெரிவுகள்|Options)\s*:\s*/gi, "\n");

        let options = { A: "Option A", B: "Option B", C: "Option C", D: "Option D" };
        let optionLabels = { A: "A", B: "B", C: "C", D: "D" };
        let questionPrompt = rawChunk;

        const smartRes = splitOptionsSmart(rawChunk);
        if (smartRes) {
            options = smartRes.options;
            optionLabels = smartRes.optionLabels || optionLabels;
            questionPrompt = smartRes.body;
        }

        if (inlineAns) {
            const resolved = normalizeAnswerLetter(inlineAns.ansText, options);
            if (resolved) answer = resolved;
        }

        // Attach header line if it contains title info (like "பொருத்துக (சங்க இலக்கியச் சொற்களும் பொருள்களும்)")
        const headerInfo = curr.headerText.replace(/^(?:Q\s*\d+[\.:\)]|Question\s*\d+[\.:\)]|\d+\.\s+|\d+\s*[:\.]\s*|(?:வினா(?:\s*எண்)?)\s*\d+[:\.]?)\s*/i, "").trim();
        if (headerInfo && !questionPrompt.startsWith(headerInfo)) {
            questionPrompt = headerInfo + "\n\n" + questionPrompt;
        }

        // Attach passageBeforeQ1 only to Q1–Q5 (or matched range)
        if (qNum <= 5 && passageBeforeQ1 && !questionPrompt.includes(passageBeforeQ1.slice(0, 50))) {
            questionPrompt = passageBeforeQ1 + "\n\n" + questionPrompt;
        }

        // Attach any dynamically found passage that covers this question
        for (const p of passageList) {
            if (qNum >= p.startQ && qNum <= p.endQ && !questionPrompt.includes(p.text.slice(0, 50))) {
                questionPrompt = p.text + "\n\n" + questionPrompt;
            }
        }

        // Clean out any trailing SECTION headers
        questionPrompt = questionPrompt.replace(/\n\s*SECTION\s+[B-Z][\s\S]*$/i, "").trim();

        const section = qNum <= 50 ? "Paper 1" : "Tamil Paper 2";

        // Format statements vertically line by line if merged together on the same line
        questionPrompt = formatStatementsVertical(questionPrompt);

        questions.push({
            id: qNum,
            number: qNum,
            section: section,
            question: questionPrompt,
            text: questionPrompt,
            options: options,
            optionLabels: optionLabels,
            correctAnswer: answer,
            answer: answer,
            explanation: explanation
        });
    }

    // Attach reading passage between Q15 and Q16 if present in doc and not already attached by passageList
    const q15Match = validMatches.find(x => x.num === 15);
    const q16Match = validMatches.find(x => x.num === 16);
    if (q15Match && q16Match) {
        const between15and16 = cleanDoc.slice(q15Match.index, q16Match.index);
        const passMatch = between15and16.match(/(?:Directions:\s*Read\s+the\s+following\s+passage|Passage\s*\n\s*Educational\s+success)[\s\S]*$/i);
        if (passMatch) {
            const passageText = passMatch[0].trim().replace(/Questions\s+1[–-]5/i, "Questions 16–20");
            const passBodySnippet = passageText.replace(/^(?:Directions:[^\n]*\n+|Passage:?\s*\n+)/i, "").trim().slice(0, 60);
            for (const q of questions) {
                const coveredByList = passageList.some(p => q.number >= p.startQ && q.number <= p.endQ);
                const alreadyHasPassage = (passBodySnippet && q.question.includes(passBodySnippet)) || q.question.includes("Educational success");
                if (q.number >= 16 && q.number <= 20 && !coveredByList && !alreadyHasPassage) {
                    q.question = passageText + "\n\n" + q.question;
                    q.text = q.question;
                }
            }
        }
    }

    return questions;
}

// Helper: parse uploaded exam files into single split questions (supports PDF, Excel, CSV, JSON, TXT)
async function parseUploadedQuestions(file) {
    const ext = path.extname(file.originalname).toLowerCase();
    let questions = [];

    if (ext === ".pdf") {
        const text = await extractPdfText(file.buffer);
        questions = parseMcqText(text);
    } else if (ext === ".docx") {
        try {
            const htmlResult = await mammoth.convertToHtml({ buffer: file.buffer });
            if (htmlResult && htmlResult.value) {
                questions = parseMcqText(convertHtmlTablesToMarkdown(htmlResult.value));
            } else {
                const docxResult = await mammoth.extractRawText({ buffer: file.buffer });
                questions = parseMcqText(docxResult.value);
            }
        } catch (docxErr) {
            console.error("DOCX parsing error:", docxErr);
            questions = parseMcqText(file.buffer.toString("utf8"));
        }
    } else if (ext === ".json") {
        const parsed = JSON.parse(file.buffer.toString("utf8"));
        if (Array.isArray(parsed)) {
            questions = parsed.map((q, idx) => {
                const opts = {
                    A: String(q.options?.A || q.option_a || q.A || ""),
                    B: String(q.options?.B || q.option_b || q.B || ""),
                    C: String(q.options?.C || q.option_c || q.C || ""),
                    D: String(q.options?.D || q.option_d || q.D || "")
                };
                const ans = normalizeAnswerLetter(q.correctAnswer ?? q.answer ?? q.correct, opts) || "A";
                return {
                    id: q.id || idx + 1,
                    number: q.number || q.id || idx + 1,
                    section: q.section || "Paper 1",
                    question: q.question || q.text || "",
                    text: q.question || q.text || "",
                    options: opts,
                    correctAnswer: ans,
                    answer: ans,
                    explanation: q.explanation || ""
                };
            });
        }
    } else if (ext === ".xlsx" || ext === ".xls" || ext === ".csv" || ext === ".tsv") {
        const workbook = xlsx.read(file.buffer, { type: "buffer" });
        const sheetName = workbook.SheetNames[0];
        const rows = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });
        const pickCol = (row, names) => {
            const entries = Object.entries(row);
            for (const name of names) {
                if (row[name] !== undefined && row[name] !== "") return row[name];
                const target = name.toLowerCase();
                const found = entries.find(([k, v]) => k.trim().toLowerCase() === target && v !== undefined && v !== "");
                if (found) return found[1];
            }
            return "";
        };

        questions = rows.map((row, idx) => {
            const qText = pickCol(row, ["Question", "Text", "Q", "Question Text", "வினா"]) || `Question ${idx + 1}`;
            const optA = pickCol(row, ["Option A", "OptionA", "option_a", "A"]);
            const optB = pickCol(row, ["Option B", "OptionB", "option_b", "B"]);
            const optC = pickCol(row, ["Option C", "OptionC", "option_c", "C"]);
            const optD = pickCol(row, ["Option D", "OptionD", "option_d", "D"]);
            const opts = {
                A: String(optA).trim(),
                B: String(optB).trim(),
                C: String(optC).trim(),
                D: String(optD).trim()
            };
            const ansRaw = pickCol(row, ["Correct Answer", "Answer", "Correct", "Correct Option", "Right Answer", "Ans", "Key", "சரியான விடை", "விடை", "பதில்"]);
            const ans = normalizeAnswerLetter(ansRaw, opts) || "A";
            const exp = pickCol(row, ["Explanation", "Solution", "விளக்கம்"]);
            const sec = pickCol(row, ["Section"]) || "Paper 1";

            return {
                id: idx + 1,
                number: idx + 1,
                section: sec,
                question: String(qText).trim(),
                text: String(qText).trim(),
                options: opts,
                correctAnswer: ans,
                answer: ans,
                explanation: String(exp).trim()
            };
        });
    } else {
        // Plain text fallback
        const textContent = file.buffer.toString("utf8");
        questions = parseMcqText(textContent);
    }

    if (Array.isArray(questions)) {
        questions.forEach((q, idx) => {
            q.id = idx + 1;
            q.number = idx + 1;
        });
    }

    return questions;
}

// -----------------------------------------------------
// MASTER ADMIN: QUESTION SETS APIS
// -----------------------------------------------------

// Helper: generate guaranteed unique Question Set ID that avoids primary key collisions
async function getNextUniqueSetId() {
    try {
        const sets = await unifiedDb.listQuestionSets();
        const existingIds = new Set((sets || []).map(s => String(s.id || "").trim().toUpperCase()));

        let maxNum = 0;
        for (const id of existingIds) {
            const match = id.match(/^SET(\d+)$/i);
            if (match) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxNum) {
                    maxNum = num;
                }
            }
        }

        let candidateNum = maxNum + 1;
        let candidateId = `SET${String(candidateNum).padStart(2, "0")}`;
        while (existingIds.has(candidateId.toUpperCase())) {
            candidateNum++;
            candidateId = `SET${String(candidateNum).padStart(2, "0")}`;
        }
        return candidateId;
    } catch (e) {
        console.error("Error generating unique set ID:", e);
        return `SET_${Date.now()}`;
    }
}

const activePushDispatches = new Set();

async function dispatchExamUnlockPushNotifications(setRow) {
    if (!setRow || !setRow.id) return;
    const wp = await getWebPushClient();
    if (!wp) return;
    const setId = String(setRow.id).trim();
    if (activePushDispatches.has(setId)) return;
    activePushDispatches.add(setId);

    try {
        const subscribers = await unifiedDb.getPushAlertSubscribers(setId);
        if (!subscribers || subscribers.length === 0) return;

        const payload = JSON.stringify({
            title: "SLOGON ACADEMY • Examination Live",
            body: `${setRow.title || setId} is now open for candidates. Select Open Portal to begin.`,
            url: "/tests",
            tag: `slogon-unlock-${setId}`,
            requireInteraction: true,
            actions: [
                { action: "open", title: "Open Portal" },
                { action: "dismiss", title: "Dismiss" }
            ]
        });

        await Promise.allSettled(
            subscribers.map((sub) =>
                wp.sendNotification(
                    { endpoint: sub.endpoint, keys: sub.keys },
                    payload
                ).catch((err) => {
                    if (err && (err.statusCode === 404 || err.statusCode === 410)) {
                        return unifiedDb.removePushAlertSubscriber(setId, sub.endpoint);
                    }
                    console.warn("Push notification send failed:", err && err.message);
                })
            )
        );
        await unifiedDb.clearPushAlertSubscribers(setId);
    } catch (err) {
        console.warn("Dispatch push alerts error:", err && err.message);
    } finally {
        activePushDispatches.delete(setId);
    }
}

app.get("/api/push/vapid-public-key", async (req, res) => {
    const wp = await getWebPushClient();
    const publicKey = (process.env.VAPID_PUBLIC_KEY || "").trim();
    return res.json({
        success: true,
        configured: Boolean(wp && webpushConfigured && publicKey),
        publicKey
    });
});

app.post("/api/push/subscribe", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in to enable push alerts." });
    }
    try {
        const { setId, subscription, setTitle } = req.body || {};
        if (!setId || !subscription || !subscription.endpoint) {
            return res.status(400).json({ success: false, message: "Missing setId or push subscription." });
        }
        const userId = req.session.candidate.userId || "";
        await unifiedDb.savePushAlertSubscriber(setId, subscription, userId);

        let confirmationSent = false;
        try {
            const wp = await getWebPushClient();
            if (wp && subscription.keys) {
                const label = setTitle ? `"${String(setTitle).trim()}"` : "this examination";
                await wp.sendNotification(
                    { endpoint: subscription.endpoint, keys: subscription.keys },
                    JSON.stringify({
                        title: "SLOGON ACADEMY • Reminder Scheduled",
                        body: `Notification confirmed for ${label}. You will be alerted when the examination opens.`,
                        url: "/tests",
                        tag: `slogon-confirm-${setId}`,
                        actions: [{ action: "open", title: "View Schedule" }]
                    })
                );
                confirmationSent = true;
            }
        } catch (confirmErr) {
            console.warn("Confirmation push skipped:", confirmErr && confirmErr.message);
        }

        return res.json({ success: true, confirmationSent, message: "Mobile push alert enabled." });
    } catch (error) {
        console.error("Push subscribe error:", error);
        return res.status(500).json({ success: false, message: "Failed to save mobile push alert." });
    }
});

app.post("/api/push/unsubscribe", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in to manage push alerts." });
    }
    try {
        const { setId, endpoint } = req.body || {};
        if (!setId || !endpoint) {
            return res.status(400).json({ success: false, message: "Missing setId or endpoint." });
        }
        await unifiedDb.removePushAlertSubscriber(setId, endpoint);
        return res.json({ success: true, message: "Mobile push alert removed." });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to remove mobile push alert." });
    }
});

function resolveScheduledSetStatus(setRow) {
    if (!setRow) return setRow;
    const rawStatus = String(setRow.status || "available");
    if (!rawStatus.startsWith("scheduled:")) {
        return setRow;
    }
    const releaseAt = rawStatus.slice("scheduled:".length).trim();
    const releaseMs = Date.parse(releaseAt);
    if (!Number.isNaN(releaseMs) && Date.now() >= releaseMs) {
        dispatchExamUnlockPushNotifications(setRow).catch(() => {});
        return { ...setRow, status: "available", releaseAt };
    }
    return { ...setRow, status: "coming", releaseAt };
}

let cachedQuestionSets = null;
let cachedQuestionSetsAt = 0;

async function getCachedQuestionSets() {
    if (!process.env.VERCEL && cachedQuestionSets && (Date.now() - cachedQuestionSetsAt < 60000)) {
        return cachedQuestionSets;
    }
    const rawSets = await unifiedDb.listQuestionSets();
    cachedQuestionSets = rawSets;
    cachedQuestionSetsAt = Date.now();
    return cachedQuestionSets;
}

function invalidateQuestionSetsCache() {
    cachedQuestionSets = null;
    cachedQuestionSetsAt = 0;
}

// Real-time Analytics Dashboard data (Master Admin ONLY)
app.get("/api/admin/analytics", requireMasterAdmin, async (req, res) => {
    try {
        const rawRange = String(req.query.range || "all").trim().toLowerCase();
        const rangeDays = rawRange === "all"
            ? "all"
            : (rawRange === "today" ? 1 : ([1, 7, 30, 90].includes(Number(rawRange)) ? Number(rawRange) : "all"));
        const paper = String(req.query.paper || "all").toLowerCase();
        const partPaper = ["paper1", "paper2"].includes(String(req.query.partPaper || "").toLowerCase())
            ? String(req.query.partPaper).toLowerCase()
            : "paper1";
        const testId = String(req.query.testId || "all").trim();
        const forceRefresh = req.query.refresh === "1";
        const analytics = await unifiedDb.getAnalyticsData({ rangeDays, paper, partPaper, testId, forceRefresh });
        return res.json({ success: true, analytics });
    } catch (error) {
        console.error("Admin analytics error:", error);
        return res.status(500).json({ success: false, message: "Failed to load analytics data." });
    }
});

// -------------------------------------------------------------
// SUB-ADMIN MANAGEMENT (MASTER ADMIN ONLY + EMAIL OTP)
// -------------------------------------------------------------

app.get("/api/admin/sub-admins", requireMasterAdmin, async (req, res) => {
    try {
        const subAdmins = await unifiedDb.listSubAdmins();
        return res.json({ success: true, total: subAdmins.length, subAdmins });
    } catch (error) {
        console.error("List sub-admins error:", error);
        return res.status(500).json({ success: false, message: "Failed to load sub-admins." });
    }
});

app.post("/api/admin/sub-admins/send-otp", requireMasterAdmin, async (req, res) => {
    try {
        const { name, phone, email, userId, password, paper } = req.body || {};
        const cleanName = String(name || "").trim();
        const cleanPhone = String(phone || "").trim();
        const cleanEmail = String(email || "").trim().toLowerCase();
        const cleanUserId = String(userId || "").trim();
        const cleanPass = String(password || "");
        const cleanPaper = paper === "paper2" ? "paper2" : "paper1";

        if (cleanName.length < 2) {
            return res.status(400).json({ success: false, message: "Please enter a valid admin name." });
        }
        if (!/^[0-9+\-\s]{7,18}$/.test(cleanPhone)) {
            return res.status(400).json({ success: false, message: "Please enter a valid phone number." });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email ID." });
        }
        if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(cleanUserId)) {
            return res.status(400).json({ success: false, message: "User ID must be 3–32 characters (letters, numbers, ., _, -)." });
        }
        if (cleanPass.length < 6) {
            return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
        }

        const existingById = await unifiedDb.findCandidateByUserId(cleanUserId);
        if (existingById) {
            return res.status(409).json({ success: false, message: `User ID "${cleanUserId}" is already in use.` });
        }
        const existingByEmail = await unifiedDb.findCandidateByEmail(cleanEmail);
        if (existingByEmail) {
            return res.status(409).json({ success: false, message: `Email "${cleanEmail}" is already registered.` });
        }

        const otp = String(crypto.randomInt(100000, 1000000));
        req.session.subAdminOtp = {
            name: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            userId: cleanUserId,
            password: cleanPass,
            paper: cleanPaper,
            otp,
            expiresAt: Date.now() + 10 * 60 * 1000
        };

        const mailResult = await sendRegisterOtpEmail({
            toEmail: cleanEmail,
            candidateName: cleanName,
            otp
        });
        if (!mailResult || mailResult.sent === false) {
            return res.status(500).json({
                success: false,
                message: "Email OTP is not configured on the server."
            });
        }

        return req.session.save(() => {
            res.json({ success: true, message: `Verification code sent to ${cleanEmail}.` });
        });
    } catch (error) {
        console.error("Sub-admin send-otp error:", error);
        return res.status(500).json({ success: false, message: "Failed to send verification email." });
    }
});

app.post("/api/admin/sub-admins", requireMasterAdmin, async (req, res) => {
    try {
        const cleanOtp = String((req.body && req.body.otp) || "").trim();
        const pending = req.session.subAdminOtp;
        if (!pending || Date.now() > pending.expiresAt) {
            return res.status(400).json({ success: false, message: "Verification session expired. Please request a new code." });
        }
        if (!cleanOtp || pending.otp !== cleanOtp) {
            return res.status(400).json({ success: false, message: "Invalid email verification number." });
        }

        const existingById = await unifiedDb.findCandidateByUserId(pending.userId);
        if (existingById) {
            return res.status(409).json({ success: false, message: `User ID "${pending.userId}" is already in use.` });
        }

        const passwordHash = await bcrypt.hash(pending.password, 10);
        const examCombination = pending.paper === "paper2"
            ? "Paper 2 - Tamil Paper"
            : "Paper 1 - General Paper";

        const created = await unifiedDb.createCandidate({
            userId: pending.userId,
            passwordHash,
            candidateName: pending.name,
            email: pending.email,
            phone: pending.phone,
            examCombination,
            role: "Sub-Admin"
        });

        delete req.session.subAdminOtp;
        return req.session.save(() => {
            res.json({
                success: true,
                message: `Sub-admin "${pending.name}" created for ${examCombination}.`,
                subAdmin: {
                    userId: created.user_id,
                    name: created.candidate_name,
                    email: created.email,
                    phone: created.phone,
                    examCombination: created.examCombination,
                    paperKey: pending.paper
                }
            });
        });
    } catch (error) {
        console.error("Create sub-admin error:", error);
        return res.status(500).json({ success: false, message: "Failed to create sub-admin: " + error.message });
    }
});

app.put("/api/admin/sub-admins/:userId", requireMasterAdmin, async (req, res) => {
    try {
        const userId = String(req.params.userId || "").trim();
        const paper = (req.body && req.body.paper) === "paper2" ? "paper2" : "paper1";
        const examCombination = paper === "paper2"
            ? "Paper 2 - Tamil Paper"
            : "Paper 1 - General Paper";
        await unifiedDb.updateSubAdminPaper(userId, examCombination);
        return res.json({ success: true, message: `Updated assigned paper to ${examCombination}.` });
    } catch (error) {
        console.error("Update sub-admin error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to update sub-admin." });
    }
});

app.delete("/api/admin/sub-admins/:userId", requireMasterAdmin, async (req, res) => {
    try {
        const userId = String(req.params.userId || "").trim();
        await unifiedDb.deleteSubAdmin(userId);
        return res.json({ success: true, message: "Sub-admin account deleted." });
    } catch (error) {
        console.error("Delete sub-admin error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to delete sub-admin." });
    }
});

// List all registered students (Admin only, scoped by Sub-Admin paper)
app.get("/api/admin/students", requireAdmin, async (req, res) => {
    try {
        let students = await unifiedDb.listRegisteredStudents();
        if (req.adminScope !== "all") {
            students = students
                .filter(s => subjectMatchesAdminScope(s.examCombination, req.adminScope))
                .map((s, idx) => ({ ...s, sno: idx + 1 }));
        }
        return res.json({ success: true, total: students.length, students });
    } catch (error) {
        console.error("Admin fetch students error:", error);
        return res.status(500).json({ success: false, message: "Failed to load registered students." });
    }
});

// Delete a registered student account (Admin only, scoped by Sub-Admin paper)
app.delete("/api/admin/students/:userId", requireAdmin, async (req, res) => {
    try {
        const userId = String(req.params.userId || "").trim();
        if (!userId) {
            return res.status(400).json({ success: false, message: "Student ID is required." });
        }
        if (req.adminScope !== "all") {
            const target = await unifiedDb.findCandidateByUserId(userId);
            if (!target || !subjectMatchesAdminScope(target.examCombination, req.adminScope)) {
                return res.status(403).json({ success: false, message: "Access denied for this student's paper." });
            }
        }
        await unifiedDb.deleteRegisteredStudent(userId);
        return res.json({ success: true });
    } catch (error) {
        console.error("Admin delete student error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete student." });
    }
});

// Export registered students as an Excel (.xlsx) spreadsheet
app.get("/api/admin/students/export", requireAdmin, async (req, res) => {
    try {
        let students = await unifiedDb.listRegisteredStudents();
        if (req.adminScope !== "all") {
            students = students.filter(s => subjectMatchesAdminScope(s.examCombination, req.adminScope));
        }
        const sheetRows = students.map((s, idx) => ({
            "S.No": idx + 1,
            "User ID": s.userId || "",
            "Full Name": s.name || "",
            "Email": s.email || "",
            "Mobile Number": s.phone || "",
            "Exam Combination": s.examCombination || "",
            "Status": s.active ? "Active" : "Inactive",
            "Registered On": s.createdAt ? new Date(s.createdAt).toLocaleString("en-IN") : ""
        }));
        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.json_to_sheet(sheetRows);
        xlsx.utils.book_append_sheet(wb, ws, "Students");
        const buf = xlsx.write(wb, { type: "buffer", bookType: "xlsx" });
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", 'attachment; filename="slogon-registered-students.xlsx"');
        return res.send(buf);
    } catch (error) {
        console.error("Admin export students error:", error);
        return res.status(500).json({ success: false, message: "Failed to export students spreadsheet." });
    }
});

// Get all Question Sets (scoped by Sub-Admin paper)
app.get("/api/admin/sets", requireAdmin, async (req, res) => {
    try {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        const rawSets = await getCachedQuestionSets();
        let sets = rawSets.map(resolveScheduledSetStatus);
        if (req.adminScope !== "all") {
            sets = sets.filter(s => subjectMatchesAdminScope(s.subject, req.adminScope));
        }
        return res.json({ success: true, sets });
    } catch (error) {
        console.error("Admin fetch sets error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve question sets." });
    }
});

// Get a specific Question Set with all single split questions
app.get("/api/admin/sets/:id", requireAdmin, async (req, res) => {
    try {
        const setId = req.params.id;
        const row = await unifiedDb.getQuestionSetById(setId);

        if (!row) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }
        if (req.adminScope !== "all" && !subjectMatchesAdminScope(row.subject, req.adminScope)) {
            return res.status(403).json({ success: false, message: "Access denied for this paper's question set." });
        }

        const questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
        return res.json({
            success: true,
            set: {
                id: row.id,
                title: row.title,
                subject: row.subject,
                fileName: row.file_name,
                fileType: row.file_type,
                questionsCount: row.questions_count,
                duration: row.duration,
                status: row.status,
                createdAt: row.created_at,
                questions: questions
            }
        });
    } catch (error) {
        console.error("Admin fetch set detail error:", error);
        return res.status(500).json({ success: false, message: "Failed to load set questions." });
    }
});

async function saveUploadedQuestionSet({ file, title, subject, duration, releaseMode, releaseAt }) {
    if (!title || !title.trim()) {
        return { status: 400, body: { success: false, message: "Please provide a title for the Question Set." } };
    }

    if (!file) {
        return { status: 400, body: { success: false, message: "Please select an Excel (.xlsx), CSV, JSON, or PDF file to upload." } };
    }

    const questions = await parseUploadedQuestions(file);

    if (!questions || questions.length === 0) {
        return {
            status: 400,
            body: {
                success: false,
                message: "Unable to extract single questions from the uploaded file. Please ensure the file contains multiple-choice questions with options (A, B, C, D) and answers."
            }
        };
    }

    // Generate collision-free next ID
    const ext = path.extname(file.originalname).toLowerCase().replace(".", "");
    const setId = await getNextUniqueSetId();

    const setDuration = parseInt(duration, 10) || 180;
    const setSubject = subject && subject.trim() ? subject.trim() : "General Paper";

    let initialStatus = "available";
    let scheduledIso = null;
    if (releaseMode === "testing") {
        initialStatus = "testing";
    } else if (releaseMode === "scheduled" && releaseAt) {
        const parsedMs = Date.parse(releaseAt);
        if (!Number.isNaN(parsedMs) && parsedMs > Date.now()) {
            scheduledIso = new Date(parsedMs).toISOString();
            initialStatus = `scheduled:${scheduledIso}`;
        }
    }

    await unifiedDb.createQuestionSet({
        id: setId,
        title: title.trim(),
        subject: setSubject,
        fileName: file.originalname,
        fileType: ext,
        questionsCount: questions.length,
        duration: setDuration,
        status: initialStatus,
        questionsJson: questions
    });
    invalidateQuestionSetsCache();

    if (initialStatus === "available") {
        dispatchExamUnlockPushNotifications({ id: setId, title: title.trim() }).catch(() => {});
    }

    return {
        status: 200,
        body: {
            success: true,
            status: initialStatus === "testing" ? "testing" : (scheduledIso ? "coming" : "available"),
            releaseAt: scheduledIso,
            message: initialStatus === "testing"
                ? `Uploaded ${questions.length} questions to Testing Phase (visible only to Admin & Check accounts).`
                : scheduledIso
                    ? `Question Set "${title.trim()}" scheduled for release (${questions.length} questions)!`
                    : `Question Set "${title.trim()}" uploaded successfully with ${questions.length} single split questions!`,
            setId: setId,
            questionsCount: questions.length
        }
    };
}

// Upload and parse file into a Question Set with single split questions
app.post("/api/admin/sets/upload", requireAdmin, upload.single("file"), async (req, res) => {
    try {
        const { title, duration, releaseMode, releaseAt } = req.body;
        let { subject } = req.body;
        if (req.adminScope !== "all") {
            subject = getPaperLabelForScope(req.adminScope);
        }
        const result = await saveUploadedQuestionSet({ file: req.file, title, subject, duration, releaseMode, releaseAt });
        return res.status(result.status).json(result.body);
    } catch (error) {
        console.error("Upload question set error:", error);
        return res.status(500).json({ success: false, message: "Failed to process and save question set." });
    }
});

// Store a single file chunk for large question set uploads (bypasses 4.5 MB serverless body limit)
app.post("/api/admin/sets/upload-chunk", requireAdmin, async (req, res) => {
    try {
        const { uploadId, chunkIndex, totalChunks, chunkBase64 } = req.body || {};
        if (!uploadId || !/^[a-zA-Z0-9_-]{6,80}$/.test(String(uploadId))) {
            return res.status(400).json({ success: false, message: "Invalid uploadId." });
        }
        const idx = Number(chunkIndex);
        const total = Number(totalChunks);
        if (!Number.isInteger(idx) || !Number.isInteger(total) || idx < 0 || total <= 0 || total > 50 || idx >= total) {
            return res.status(400).json({ success: false, message: "Invalid chunk metadata." });
        }
        if (typeof chunkBase64 !== "string" || !chunkBase64.length) {
            return res.status(400).json({ success: false, message: "Empty chunk payload." });
        }
        await unifiedDb.setSession(
            `upload_chunk:${uploadId}:${idx}`,
            { data: chunkBase64 },
            Date.now() + 15 * 60 * 1000
        );
        return res.json({ success: true, chunkIndex: idx });
    } catch (error) {
        console.error("Upload chunk error:", error);
        return res.status(500).json({ success: false, message: "Failed to store upload chunk." });
    }
});

// Assemble chunked upload and parse Question Set
app.post("/api/admin/sets/upload-complete", requireAdmin, async (req, res) => {
    try {
        const { uploadId, totalChunks, fileName, mimeType, title, duration, releaseMode, releaseAt } = req.body || {};
        let { subject } = req.body || {};
        if (req.adminScope !== "all") {
            subject = getPaperLabelForScope(req.adminScope);
        }
        if (!uploadId || !/^[a-zA-Z0-9_-]{6,80}$/.test(String(uploadId))) {
            return res.status(400).json({ success: false, message: "Invalid uploadId." });
        }
        const total = Number(totalChunks);
        if (!Number.isInteger(total) || total <= 0 || total > 50) {
            return res.status(400).json({ success: false, message: "Invalid totalChunks." });
        }

        const chunkBuffers = [];
        for (let i = 0; i < total; i++) {
            const chunkRecord = await unifiedDb.getSession(`upload_chunk:${uploadId}:${i}`);
            if (!chunkRecord || typeof chunkRecord.data !== "string") {
                return res.status(400).json({ success: false, message: `Missing upload chunk ${i + 1} of ${total}. Please retry upload.` });
            }
            chunkBuffers.push(Buffer.from(chunkRecord.data, "base64"));
        }

        // Clean up temporary chunk records
        Promise.allSettled(
            Array.from({ length: total }, (_, i) => unifiedDb.destroySession(`upload_chunk:${uploadId}:${i}`))
        ).catch(() => {});

        const assembledFile = {
            originalname: String(fileName || "questions.docx"),
            mimetype: String(mimeType || "application/octet-stream"),
            buffer: Buffer.concat(chunkBuffers)
        };

        const result = await saveUploadedQuestionSet({ file: assembledFile, title, subject, duration, releaseMode, releaseAt });
        return res.status(result.status).json(result.body);
    } catch (error) {
        console.error("Upload complete error:", error);
        return res.status(500).json({ success: false, message: "Failed to assemble and save question set." });
    }
});

// Publish a question set from Testing Phase (Immediate or Scheduled)
app.post("/api/admin/sets/:id/publish", requireAdmin, async (req, res) => {
    try {
        const setId = String(req.params.id || "").trim().toUpperCase();
        if (!setId) {
            return res.status(400).json({ success: false, message: "Question set ID is required." });
        }
        const existing = await unifiedDb.getQuestionSetById(setId);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }
        if (req.adminScope !== "all" && !subjectMatchesAdminScope(existing.subject, req.adminScope)) {
            return res.status(403).json({ success: false, message: "Access denied for this paper's question set." });
        }

        const { releaseMode, releaseAt } = req.body || {};
        let nextStatus = "available";
        let scheduledIso = null;
        if (releaseMode === "scheduled" && releaseAt) {
            const parsedMs = Date.parse(releaseAt);
            if (Number.isNaN(parsedMs) || parsedMs <= Date.now()) {
                return res.status(400).json({ success: false, message: "Please select a future date and time." });
            }
            scheduledIso = new Date(parsedMs).toISOString();
            nextStatus = `scheduled:${scheduledIso}`;
        }

        await unifiedDb.updateQuestionSetDetails(setId, { status: nextStatus });
        invalidateQuestionSetsCache();

        if (nextStatus === "available") {
            dispatchExamUnlockPushNotifications({ id: setId, title: existing.title || setId }).catch(() => {});
        }

        return res.json({
            success: true,
            status: scheduledIso ? "coming" : "available",
            releaseAt: scheduledIso,
            message: scheduledIso
                ? `"${existing.title || setId}" scheduled for release.`
                : `"${existing.title || setId}" is now live for all students!`
        });
    } catch (err) {
        console.error("Publish set error:", err);
        return res.status(500).json({ success: false, message: "Failed to publish question set." });
    }
});

// -------------------------------------------------------------
// STUDY NOTES (ADMIN UPLOAD / SCHEDULE & STUDENT DELIVERY)
// -------------------------------------------------------------

function parseNotePayload(row) {
    if (!row) return {};
    const raw = row.questions_json;
    if (!raw) return {};
    if (typeof raw === "string") {
        try { return JSON.parse(raw); } catch { return {}; }
    }
    return raw;
}

function formatStudyNoteMeta(row) {
    if (!row) return null;
    const payload = parseNotePayload(row);

    // Extract paper & unit
    let paper = payload.paper;
    let unit = payload.unit;
    if (!paper && row.subject) {
        const parts = String(row.subject).split("|");
        paper = parts[0] ? parts[0].trim() : "Paper 1";
        if (parts[1]) {
            const uMatch = parts[1].match(/\d+/);
            if (uMatch) unit = parseInt(uMatch[0], 10);
        }
    }
    if (!unit) unit = row.questions_count || 1;
    if (!paper) paper = "Paper 1";

    // Extract release status & schedule
    let releaseAt = payload.releaseAt || null;
    const rowStatus = String(row.status || "");
    if (!releaseAt && rowStatus.startsWith("note:scheduled:")) {
        const parts = rowStatus.split(":");
        releaseAt = parts[2] ? parts.slice(2).join(":") : null;
    }
    const relMs = releaseAt ? Date.parse(releaseAt) : NaN;
    const isScheduledFuture = !Number.isNaN(relMs) && relMs > Date.now();
    const status = isScheduledFuture ? "scheduled" : "published";

    // Check custom cover
    const hasCustomCover = payload.coverType === "custom" || rowStatus.includes("custom_cover");

    const fileType = payload.fileType || row.file_type || "file";
    let fileMime = payload.fileMime || "application/octet-stream";
    if (fileType === "pdf") fileMime = "application/pdf";
    else if (["png", "jpg", "jpeg", "webp"].includes(fileType)) fileMime = `image/${fileType === "jpg" ? "jpeg" : fileType}`;

    return {
        id: row.id,
        title: row.title,
        paper: paper,
        unit: Number(unit),
        fileName: payload.fileName || row.file_name || "Note",
        fileType: fileType,
        fileMime: fileMime,
        fileSize: Number(payload.fileSize || row.duration || 0),
        coverType: hasCustomCover ? "custom" : "fixed",
        hasCustomCover,
        coverUrl: hasCustomCover ? `/api/notes/${encodeURIComponent(row.id)}/cover` : null,
        downloadUrl: `/api/notes/${encodeURIComponent(row.id)}/download`,
        status,
        releaseAt,
        createdAt: row.created_at || payload.createdAt || null
    };
}

let cachedNotesMeta = null;
let cachedNotesMetaAt = 0;

async function getCachedNotesMeta() {
    if (!process.env.VERCEL && cachedNotesMeta && Date.now() - cachedNotesMetaAt < 60000) {
        return cachedNotesMeta;
    }
    const rows = await unifiedDb.listStudyNotes();
    cachedNotesMeta = rows.map(formatStudyNoteMeta);
    cachedNotesMetaAt = Date.now();
    return cachedNotesMeta;
}

const recentNoteRowCache = new Map();

async function getCachedNoteRow(id) {
    const key = String(id || "").trim();
    const cached = recentNoteRowCache.get(key);
    if (cached && Date.now() - cached.at < 15000) {
        return cached.row;
    }
    const row = await unifiedDb.getStudyNoteById(key);
    if (row) {
        if (recentNoteRowCache.size >= 5) {
            const oldestKey = recentNoteRowCache.keys().next().value;
            recentNoteRowCache.delete(oldestKey);
        }
        recentNoteRowCache.set(key, { row, at: Date.now() });
    }
    return row;
}

function invalidateNotesMetaCache() {
    cachedNotesMeta = null;
    cachedNotesMetaAt = 0;
    recentNoteRowCache.clear();
}

app.post(
    "/api/admin/notes/upload",
    requireAdmin,
    upload.fields([
        { name: "file", maxCount: 1 },
        { name: "cover", maxCount: 1 }
    ]),
    async (req, res) => {
        try {
            const { title, paper, unit, coverMode, releaseMode, releaseAt } = req.body;
            const noteFile = req.files && req.files.file && req.files.file[0];
            const coverFile = req.files && req.files.cover && req.files.cover[0];

            if (!title || !title.trim()) {
                return res.status(400).json({ success: false, message: "Please provide a name for the note." });
            }
            if (!noteFile) {
                return res.status(400).json({ success: false, message: "Please select a note file to upload." });
            }

            const unitNum = Math.min(10, Math.max(1, parseInt(unit, 10) || 1));
            const paperName = req.adminScope !== "all"
                ? (req.adminScope === "paper2" ? "Paper 2" : "Paper 1")
                : (paper && paper.trim() ? paper.trim() : "Paper 1");
            const ext = path.extname(noteFile.originalname).toLowerCase().replace(".", "") || "file";

            let scheduledIso = null;
            if (releaseMode === "scheduled" && releaseAt) {
                const parsedMs = Date.parse(releaseAt);
                if (!Number.isNaN(parsedMs) && parsedMs > Date.now()) {
                    scheduledIso = new Date(parsedMs).toISOString();
                }
            }

            const useCustomCover = coverMode === "custom" && coverFile;
            const noteId = `NOTE_${Date.now().toString(36).toUpperCase()}_${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

            let storageKey = null;
            let fileDataBase64 = null;
            if (s3Client) {
                const safeKeyName = String(noteFile.originalname || "note").replace(/[^a-zA-Z0-9._-]/g, "_");
                storageKey = `notes/${noteId}/${safeKeyName}`;
                await s3Client.send(
                    new PutObjectCommand({
                        Bucket: process.env.S3_BUCKET,
                        Key: storageKey,
                        Body: noteFile.buffer,
                        ContentType: noteFile.mimetype || "application/octet-stream"
                    })
                );
            } else {
                fileDataBase64 = noteFile.buffer.toString("base64");
            }

            const notePayload = {
                kind: "study_note",
                paper: paperName,
                unit: unitNum,
                fileName: noteFile.originalname,
                fileType: ext,
                fileMime: noteFile.mimetype || "application/octet-stream",
                fileSize: noteFile.size || noteFile.buffer.length,
                storageKey,
                fileDataBase64,
                coverType: useCustomCover ? "custom" : "fixed",
                coverMime: useCustomCover ? (coverFile.mimetype || "image/png") : null,
                coverDataBase64: useCustomCover ? coverFile.buffer.toString("base64") : null,
                releaseAt: scheduledIso,
                createdAt: new Date().toISOString()
            };

            let noteStatus = scheduledIso ? `note:scheduled:${scheduledIso}` : "note:published";
            if (useCustomCover) {
                noteStatus += ":custom_cover";
            }

            await unifiedDb.createStudyNote({
                id: noteId,
                title: title.trim(),
                paper: paperName,
                unit: unitNum,
                fileName: noteFile.originalname,
                fileType: ext,
                fileSize: noteFile.size || noteFile.buffer.length,
                status: noteStatus,
                notePayload
            });
            invalidateNotesMetaCache();

            return res.json({
                success: true,
                status: scheduledIso ? "scheduled" : "published",
                releaseAt: scheduledIso,
                noteId,
                message: scheduledIso
                    ? `Note "${title.trim()}" scheduled for ${paperName} · Unit ${unitNum}!`
                    : `Note "${title.trim()}" published to ${paperName} · Unit ${unitNum}!`
            });
        } catch (error) {
            console.error("Upload study note error:", error);
            return res.status(500).json({ success: false, message: "Failed to upload study note: " + error.message });
        }
    }
);

app.get("/api/admin/notes", requireAdmin, async (req, res) => {
    try {
        let notes = await getCachedNotesMeta();
        if (req.adminScope !== "all") {
            notes = notes.filter(n => subjectMatchesAdminScope(n.paper, req.adminScope));
        }
        return res.json({ success: true, notes });
    } catch (error) {
        console.error("List admin notes error:", error);
        return res.status(500).json({ success: false, message: "Failed to load notes." });
    }
});

app.delete("/api/admin/notes/:id", requireAdmin, async (req, res) => {
    try {
        const existing = await unifiedDb.getStudyNoteById(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Note not found." });
        }
        if (req.adminScope !== "all" && !subjectMatchesAdminScope(existing.subject, req.adminScope)) {
            return res.status(403).json({ success: false, message: "Access denied for this paper's note." });
        }
        const payload = parseNotePayload(existing);
        const deleted = await unifiedDb.deleteStudyNote(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Note not found." });
        }
        if (payload && payload.storageKey && s3Client) {
            try {
                await s3Client.send(
                    new DeleteObjectCommand({
                        Bucket: process.env.S3_BUCKET,
                        Key: payload.storageKey
                    })
                );
            } catch (s3Err) {
                console.warn("Failed to delete note object from S3/R2:", s3Err.message);
            }
        }
        invalidateNotesMetaCache();
        return res.json({ success: true, message: "Study note deleted." });
    } catch (error) {
        console.error("Delete study note error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete note." });
    }
});

app.get("/api/notes", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in to access study notes." });
    }
    try {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        const allMeta = await getCachedNotesMeta();
        const paperFilter = req.query.paper ? String(req.query.paper).trim().toLowerCase() : "";
        const unitFilter = req.query.unit ? parseInt(req.query.unit, 10) : 0;

        const nowMs = Date.now();
        const notes = allMeta
            .map(n => {
                if (n.releaseAt) {
                    const ms = Date.parse(n.releaseAt);
                    if (!Number.isNaN(ms) && ms <= nowMs) {
                        return { ...n, status: "published" };
                    }
                }
                return n;
            })
            .filter(n => n.status === "published")
            .filter(n => !paperFilter || n.paper.toLowerCase() === paperFilter)
            .filter(n => !unitFilter || n.unit === unitFilter);

        return res.json({ success: true, notes });
    } catch (error) {
        console.error("List student notes error:", error);
        return res.status(500).json({ success: false, message: "Failed to load study notes." });
    }
});

app.get("/api/notes/:id", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in to access study notes." });
    }
    try {
        const row = await getCachedNoteRow(req.params.id);
        if (!row) {
            return res.status(404).json({ success: false, message: "Study note not found." });
        }
        const meta = formatStudyNoteMeta(row);
        if (meta.status !== "published" && !canBypassExamRestrictions(req.session.candidate)) {
            return res.status(403).json({ success: false, message: "This study note is not published yet." });
        }
        res.setHeader("Cache-Control", "private, no-store");
        return res.json({ success: true, note: meta });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to load study note." });
    }
});

app.get("/api/notes/:id/cover", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).send("Authentication required.");
    }
    try {
        const row = await getCachedNoteRow(req.params.id);
        const payload = parseNotePayload(row);
        if (!row || payload.coverType !== "custom" || !payload.coverDataBase64) {
            return res.status(404).send("Cover not found");
        }
        const buf = Buffer.from(payload.coverDataBase64, "base64");
        res.setHeader("Content-Type", payload.coverMime || "image/png");
        res.setHeader("Cache-Control", "private, max-age=3600");
        return res.send(buf);
    } catch (error) {
        return res.status(500).send("Failed to load cover");
    }
});

app.get("/api/notes/:id/view", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).send("Please log in to view study notes.");
    }
    try {
        const row = await getCachedNoteRow(req.params.id);
        const payload = parseNotePayload(row);
        if (!row || (!payload.fileDataBase64 && !payload.storageKey)) {
            return res.status(404).send("Note file not found.");
        }
        const meta = formatStudyNoteMeta(row);
        if (meta.status !== "published" && !canBypassExamRestrictions(req.session.candidate)) {
            return res.status(403).send("This study note is not published yet.");
        }

        const ext = String(payload.fileType || "").toLowerCase();
        const mime = String(payload.fileMime || "").toLowerCase();

        const wrapViewOnlyHtml = (bodyHtml, extraStyles = "", extraHead = "") => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(row.title || payload.fileName || "Study Note")}</title>
${extraHead}
<style>
* { box-sizing: border-box; -webkit-user-select: none; user-select: none; }
html, body { margin: 0; padding: 0; background: #FFFFFF; color: #111827; font-family: Inter, system-ui, -apple-system, sans-serif; }
@media print { body { display: none !important; } }
${extraStyles}
</style>
</head>
<body oncontextmenu="return false;">
${bodyHtml}
<script>
document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && ["s", "p", "u", "c"].includes(String(e.key || "").toLowerCase())) {
        e.preventDefault();
    }
});
</script>
</body>
</html>`;

        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");

        if (ext === "pdf" || mime.includes("pdf")) {
            const downloadBase = `/api/notes/${encodeURIComponent(row.id)}/download`;
            const pdfUrl = `${downloadBase}#toolbar=0&navpanes=0&scrollbar=1`;
            return res.send(wrapViewOnlyHtml(
                `<div id="noteLoading" style="position:fixed; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; font-size:14px; font-weight:600; color:#4B5563; background:#FAF0E6; z-index:10;"><div>Loading document...</div></div>
                <div id="pdfTopBar" style="position:sticky; top:0; z-index:5; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 14px; background:#5B0F23; color:#FDF4EE; font-size:13px; font-weight:700; box-shadow:0 2px 10px rgba(0,0,0,0.18);">
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(row.title || "Study Note")}</span>
                    <span id="pdfPageBadge" style="flex-shrink:0; padding:3px 10px; border-radius:999px; background:rgba(255,255,255,0.14); border:1px solid rgba(232,192,136,0.55); font-size:11.5px;">PDF</span>
                </div>
                <div id="pdfPagesWrap" style="max-width:920px; margin:0 auto; padding:12px 10px 28px; display:flex; flex-direction:column; gap:12px;"></div>
                <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
                <script>
                (function () {
                    var loadingEl = document.getElementById("noteLoading");
                    var pagesWrap = document.getElementById("pdfPagesWrap");
                    var badgeEl = document.getElementById("pdfPageBadge");
                    function fallbackIframe() {
                        if (loadingEl) loadingEl.style.display = "none";
                        pagesWrap.style.maxWidth = "none";
                        pagesWrap.style.padding = "0";
                        pagesWrap.innerHTML = '<iframe src="${pdfUrl}" style="width:100vw;height:calc(100vh - 44px);border:0;display:block;" title="${escapeHtml(row.title)}"></iframe>';
                    }
                    if (!window.pdfjsLib) { fallbackIframe(); return; }
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
                    fetch("${downloadBase}", { credentials: "same-origin" })
                        .then(function (r) { if (!r.ok) throw new Error("Failed"); return r.arrayBuffer(); })
                        .then(function (buf) { return window.pdfjsLib.getDocument({ data: buf }).promise; })
                        .then(async function (pdf) {
                            if (badgeEl) badgeEl.textContent = pdf.numPages + (pdf.numPages === 1 ? " Page" : " Pages");
                            if (loadingEl) loadingEl.style.display = "none";
                            var containerW = Math.min(880, Math.max(300, window.innerWidth - 20));
                            var dpr = Math.min(window.devicePixelRatio || 1, 2);
                            for (var p = 1; p <= pdf.numPages; p++) {
                                var page = await pdf.getPage(p);
                                var baseVp = page.getViewport({ scale: 1 });
                                var scale = (containerW / baseVp.width) * dpr;
                                var vp = page.getViewport({ scale: scale });
                                var canvas = document.createElement("canvas");
                                canvas.width = Math.floor(vp.width);
                                canvas.height = Math.floor(vp.height);
                                canvas.style.width = "100%";
                                canvas.style.height = "auto";
                                canvas.style.display = "block";
                                canvas.style.background = "#FFFFFF";
                                canvas.style.borderRadius = "10px";
                                canvas.style.boxShadow = "0 4px 14px rgba(58,1,13,0.12)";
                                pagesWrap.appendChild(canvas);
                                await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
                            }
                        })
                        .catch(fallbackIframe);
                })();
                </script>`,
                `html, body { background: #FAF0E6; min-height: 100%; }`
            ));
        }

        if (["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg"].includes(ext) || mime.startsWith("image/")) {
            const imgUrl = `/api/notes/${encodeURIComponent(row.id)}/download`;
            return res.send(wrapViewOnlyHtml(
                `<div style="min-height:100vh; display:flex; align-items:center; justify-content:center; padding:12px; background:#111827;"><img src="${imgUrl}" alt="${escapeHtml(row.title)}" draggable="false" style="max-width:100%; max-height:96vh; object-fit:contain; pointer-events:none;"></div>`,
                "",
                `<link rel="preload" href="${imgUrl}" as="image">`
            ));
        }

        if (ext === "docx") {
            const buf = await getNoteFileBuffer(payload);
            if (!buf) return res.status(404).send("Note file not found.");
            res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'none'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'");
            const result = await mammoth.convertToHtml({ buffer: buf });
            return res.send(wrapViewOnlyHtml(
                `<main class="doc-body">${result.value || "<p>Empty document.</p>"}</main>`,
                `.doc-body { max-width: 820px; margin: 0 auto; padding: 24px 20px 48px; line-height: 1.65; font-size: 15px; }
                 .doc-body img { max-width: 100%; height: auto; pointer-events: none; }
                 .doc-body table { width: 100%; border-collapse: collapse; margin: 14px 0; }
                 .doc-body td, .doc-body th { border: 1px solid #D1D5DB; padding: 8px 10px; text-align: left; }`
            ));
        }

        if (["xlsx", "xls", "csv"].includes(ext)) {
            const buf = await getNoteFileBuffer(payload);
            if (!buf) return res.status(404).send("Note file not found.");
            res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'none'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'");
            const wb = xlsx.read(buf, { type: "buffer" });
            const tablesHtml = wb.SheetNames.map(name => {
                const html = xlsx.utils.sheet_to_html(wb.Sheets[name]);
                return `<section style="margin-bottom:24px;"><h2 style="font-size:15px; margin:0 0 8px;">${escapeHtml(name)}</h2>${html}</section>`;
            }).join("");
            return res.send(wrapViewOnlyHtml(
                `<main class="sheet-body">${tablesHtml}</main>`,
                `.sheet-body { padding: 18px; overflow-x: auto; font-size: 13px; }
                 table { border-collapse: collapse; width: 100%; }
                 td, th { border: 1px solid #D1D5DB; padding: 6px 10px; }`
            ));
        }

        if (["txt", "json", "md", "log"].includes(ext) || mime.startsWith("text/")) {
            const buf = await getNoteFileBuffer(payload);
            if (!buf) return res.status(404).send("Note file not found.");
            return res.send(wrapViewOnlyHtml(
                `<pre style="max-width:880px; margin:0 auto; padding:22px; white-space:pre-wrap; word-break:break-word; font-size:14px; line-height:1.6;">${escapeHtml(buf.toString("utf8"))}</pre>`
            ));
        }

        const fallbackUrl = `/api/notes/${encodeURIComponent(row.id)}/download`;
        return res.send(wrapViewOnlyHtml(
            `<iframe src="${fallbackUrl}" style="width:100vw; height:100vh; border:0; display:block;" title="${escapeHtml(row.title)}"></iframe>`,
            `html, body { overflow: hidden; height: 100%; }`
        ));
    } catch (error) {
        console.error("View note error:", error);
        return res.status(500).send("Failed to render study note online.");
    }
});

app.get("/api/notes/:id/download", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in to download study notes." });
    }
    try {
        const row = await getCachedNoteRow(req.params.id);
        const payload = parseNotePayload(row);
        if (!row || (!payload.fileDataBase64 && !payload.storageKey)) {
            return res.status(404).json({ success: false, message: "Note file not found." });
        }
        const meta = formatStudyNoteMeta(row);
        if (meta.status !== "published" && !canBypassExamRestrictions(req.session.candidate)) {
            return res.status(403).json({ success: false, message: "This study note is not published yet." });
        }
        const buf = await getNoteFileBuffer(payload);
        if (!buf) {
            return res.status(404).json({ success: false, message: "Note file not found." });
        }
        const safeName = String(payload.fileName || "note").replace(/["\r\n]/g, "_");
        res.setHeader("Content-Type", payload.fileMime || "application/octet-stream");
        res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "private, no-store");
        return res.send(buf);
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to download note file." });
    }
});

// Delete a Question Set
app.delete("/api/admin/sets/:id", requireAdmin, async (req, res) => {
    try {
        const setId = req.params.id;
        if (req.adminScope !== "all") {
            const existing = await unifiedDb.getQuestionSetById(setId);
            if (!existing) {
                return res.status(404).json({ success: false, message: "Question set not found." });
            }
            if (!subjectMatchesAdminScope(existing.subject, req.adminScope)) {
                return res.status(403).json({ success: false, message: "Access denied for this paper's question set." });
            }
        }
        const deleted = await unifiedDb.deleteQuestionSet(setId);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }
        invalidateQuestionSetsCache();

        return res.json({ success: true, message: `Question set ${setId} deleted.` });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to delete question set." });
    }
});

// Delete a single question from a Question Set
app.delete("/api/admin/sets/:id/questions/:qNum", requireAdmin, async (req, res) => {
    try {
        const setId = req.params.id;
        const targetNum = Number(req.params.qNum);

        const row = await unifiedDb.getQuestionSetById(setId);
        if (!row) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }
        if (req.adminScope !== "all" && !subjectMatchesAdminScope(row.subject, req.adminScope)) {
            return res.status(403).json({ success: false, message: "Access denied for this paper's question set." });
        }

        let questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
        const originalCount = questions.length;

        questions = questions.filter((q, idx) => {
            const currentNum = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
            return currentNum !== targetNum && (idx + 1) !== targetNum;
        });

        if (questions.length === originalCount) {
            return res.status(404).json({ success: false, message: "Question not found in set." });
        }

        // Re-index remaining questions cleanly
        questions.forEach((q, idx) => {
            q.id = idx + 1;
            q.number = idx + 1;
        });

        await unifiedDb.updateQuestionSetQuestions(setId, questions, questions.length);

        return res.json({
            success: true,
            message: `Question ${targetNum} deleted successfully.`,
            remainingCount: questions.length
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to delete question: " + error.message });
    }
});

// Bulk delete multiple questions from a Question Set
app.post("/api/admin/sets/:id/questions/bulk-delete", requireAdmin, async (req, res) => {
    try {
        const setId = req.params.id;
        const { questionNumbers } = req.body;

        if (!Array.isArray(questionNumbers) || questionNumbers.length === 0) {
            return res.status(400).json({ success: false, message: "No question numbers provided for bulk deletion." });
        }

        const deleteSet = new Set(questionNumbers.map(n => Number(n)));

        const row = await unifiedDb.getQuestionSetById(setId);
        if (!row) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }

        let questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
        const originalCount = questions.length;

        questions = questions.filter((q, idx) => {
            const currentNum = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
            return !deleteSet.has(currentNum) && !deleteSet.has(idx + 1);
        });

        const deletedCount = originalCount - questions.length;
        if (deletedCount === 0) {
            return res.status(404).json({ success: false, message: "None of the selected questions were found in the set." });
        }

        // Re-index remaining questions cleanly
        questions.forEach((q, idx) => {
            q.id = idx + 1;
            q.number = idx + 1;
        });

        await unifiedDb.updateQuestionSetQuestions(setId, questions, questions.length);

        return res.json({
            success: true,
            message: `Successfully deleted ${deletedCount} questions. Remaining: ${questions.length}`,
            deletedCount: deletedCount,
            remainingCount: questions.length
        });
    } catch (error) {
        console.error("Bulk delete questions error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete questions: " + error.message });
    }
});

// Reorder questions in a Question Set
app.post("/api/admin/sets/:id/questions/reorder", requireAdmin, async (req, res) => {
    try {
        const setId = req.params.id;
        const { orderedQuestionNumbers } = req.body;

        if (!Array.isArray(orderedQuestionNumbers) || orderedQuestionNumbers.length === 0) {
            return res.status(400).json({ success: false, message: "Ordered question numbers array is required." });
        }

        const row = await unifiedDb.getQuestionSetById(setId);
        if (!row) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }

        let questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
        if (!Array.isArray(questions)) {
            return res.status(500).json({ success: false, message: "Questions payload corrupt." });
        }

        // Map existing questions by their current number / id
        const questionMap = new Map();
        questions.forEach((q, idx) => {
            const num = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
            questionMap.set(Number(num), q);
        });

        // Reorder questions according to orderedQuestionNumbers
        const newQuestions = [];
        const seen = new Set();
        orderedQuestionNumbers.forEach(num => {
            const n = Number(num);
            if (questionMap.has(n) && !seen.has(n)) {
                newQuestions.push(questionMap.get(n));
                seen.add(n);
            }
        });

        // Safety fallback: append any questions that were omitted
        questions.forEach((q, idx) => {
            const num = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
            if (!seen.has(Number(num))) {
                newQuestions.push(q);
                seen.add(Number(num));
            }
        });

        // Re-index remaining questions cleanly (1, 2, 3...)
        newQuestions.forEach((q, idx) => {
            q.id = idx + 1;
            q.number = idx + 1;
        });

        await unifiedDb.updateQuestionSetQuestions(setId, newQuestions, newQuestions.length);

        return res.json({
            success: true,
            message: "Questions reordered successfully.",
            questions: newQuestions
        });
    } catch (error) {
        console.error("Reorder questions error:", error);
        return res.status(500).json({ success: false, message: "Failed to reorder questions: " + error.message });
    }
});

// Update Question Set Details (Title, Subject, Duration)
app.put("/api/admin/sets/:id", requireAdmin, async (req, res) => {
    try {
        const setId = req.params.id;
        const { title, subject, duration } = req.body;

        const row = await unifiedDb.getQuestionSetById(setId);
        if (!row) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }
        if (req.adminScope !== "all" && !subjectMatchesAdminScope(row.subject, req.adminScope)) {
            return res.status(403).json({ success: false, message: "Access denied for this paper's question set." });
        }

        if (title !== undefined && !String(title).trim()) {
            return res.status(400).json({ success: false, message: "Examination title cannot be blank." });
        }

        const durNum = duration !== undefined ? parseInt(duration, 10) : undefined;
        if (durNum !== undefined && (isNaN(durNum) || durNum <= 0)) {
            return res.status(400).json({ success: false, message: "Duration must be a positive number of minutes." });
        }

        const safeSubject = req.adminScope !== "all"
            ? getPaperLabelForScope(req.adminScope)
            : (subject ? String(subject).trim() : undefined);

        const updated = await unifiedDb.updateQuestionSetDetails(setId, {
            title: title ? String(title).trim() : undefined,
            subject: safeSubject,
            duration: durNum
        });

        return res.json({
            success: true,
            message: "Question set details updated successfully.",
            set: updated
        });
    } catch (error) {
        console.error("Update question set details error:", error);
        return res.status(500).json({ success: false, message: "Failed to update question set details: " + error.message });
    }
});

// Update an individual question inside a Question Set
app.put("/api/admin/sets/:id/questions/:qNum", requireAdmin, async (req, res) => {
    try {
        const setId = req.params.id;
        const targetQNum = Number(req.params.qNum);
        const { question, options, correctAnswer, explanation } = req.body;

        if (!question || !String(question).trim()) {
            return res.status(400).json({ success: false, message: "Question statement cannot be empty." });
        }

        const row = await unifiedDb.getQuestionSetById(setId);
        if (!row) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }

        let questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
        if (!Array.isArray(questions)) {
            return res.status(500).json({ success: false, message: "Questions payload corrupt." });
        }

        const qIndex = questions.findIndex((q, idx) => {
            const num = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
            return Number(num) === targetQNum || idx + 1 === targetQNum;
        });

        if (qIndex === -1) {
            return res.status(404).json({ success: false, message: `Question ${targetQNum} not found in this set.` });
        }

        // Update question properties while preserving metadata
        const existingQ = questions[qIndex];
        const updatedQ = {
            ...existingQ,
            question: String(question).trim(),
            options: {
                A: options?.A !== undefined ? String(options.A).trim() : (existingQ.options?.A || ""),
                B: options?.B !== undefined ? String(options.B).trim() : (existingQ.options?.B || ""),
                C: options?.C !== undefined ? String(options.C).trim() : (existingQ.options?.C || ""),
                D: options?.D !== undefined ? String(options.D).trim() : (existingQ.options?.D || "")
            },
            correctAnswer: correctAnswer ? String(correctAnswer).trim().toUpperCase() : (existingQ.correctAnswer || "A"),
            explanation: explanation !== undefined ? String(explanation).trim() : (existingQ.explanation || "")
        };

        // Also normalize answer field for backwards compatibility
        updatedQ.answer = updatedQ.correctAnswer;
        questions[qIndex] = updatedQ;

        await unifiedDb.updateQuestionSetQuestions(setId, questions, questions.length);

        return res.json({
            success: true,
            message: `Question ${targetQNum} updated successfully.`,
            question: updatedQ
        });
    } catch (error) {
        console.error("Update single question error:", error);
        return res.status(500).json({ success: false, message: "Failed to update question: " + error.message });
    }
});

// -----------------------------------------------------
// STUDENT APIS: DYNAMIC TESTS CATALOG & EXAM LOADER
// -----------------------------------------------------

// Helper to determine if a candidate is eligible for a test based on their registered exam combination
function canBypassExamRestrictions(candidate) {
    if (!candidate) return false;
    const role = String(candidate.role || "").trim().toLowerCase();
    const uid = String(candidate.userId || candidate.user_id || "").trim().toLowerCase();
    const email = String(candidate.email || "").trim().toLowerCase();
    return role === "admin" || role === "master admin" || uid === "check" || email === "trail@gmail.com";
}

function isCandidateEligibleForSubject(studentCombo, testSubject) {
    const studentStr = String(studentCombo || "Paper 1 - General Paper").trim().toLowerCase();
    const subjectStr = String(testSubject || "All").trim().toLowerCase();

    // "All", "all students", or empty means open to all registered students
    if (!subjectStr || subjectStr === "all" || subjectStr.includes("all")) {
        return true;
    }

    // Exact match
    if (studentStr === subjectStr) {
        return true;
    }

    // If student registered for both Paper 1 + Paper 2 (Combo)
    const studentHasBoth = studentStr.includes("+") || (studentStr.includes("paper 1") && studentStr.includes("paper 2"));
    if (studentHasBoth) {
        if (subjectStr.includes("paper 1") || subjectStr.includes("paper 2")) {
            return true;
        }
    }

    // If student registered ONLY for Paper 1
    const studentOnlyPaper1 = studentStr.includes("paper 1") && !studentStr.includes("paper 2") && !studentStr.includes("+");
    if (studentOnlyPaper1) {
        if (subjectStr.includes("paper 1") && !subjectStr.includes("+") && !subjectStr.includes("paper 2")) {
            return true;
        }
        return false;
    }

    // If student registered ONLY for Paper 2
    const studentOnlyPaper2 = studentStr.includes("paper 2") && !studentStr.includes("paper 1") && !studentStr.includes("+");
    if (studentOnlyPaper2) {
        if (subjectStr.includes("paper 2") || subjectStr.includes("tamil")) {
            return true;
        }
        return false;
    }

    return false;
}

// Get dynamic test catalog for student tests.html (filtered by registered paper combination)
app.get("/api/student/tests", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({
            success: false,
            message: "Please log in to view available examinations."
        });
    }

    try {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        const rawTests = await getCachedQuestionSets();
        const allTests = rawTests
            .filter(t => !String(t.id || "").toUpperCase().startsWith("PROFILE_LOCK_"))
            .filter(t => !String(t.id || "").toUpperCase().startsWith("AVATAR_"))
            .map(resolveScheduledSetStatus);
        const candidate = req.session.candidate;

        // Admins and check account see all tests (including testing phase)
        if (canBypassExamRestrictions(candidate)) {
            return res.json({ success: true, tests: allTests, studentCombo: "All" });
        }

        const studentCombo = candidate.examCombination || candidate.exam_combination || "Paper 1 - General Paper";

        // Filter tests so students only see questions assigned to their chosen paper stream or 'All'
        const filteredTests = allTests.filter(test => {
            if (test.status === "testing") return false;
            return isCandidateEligibleForSubject(studentCombo, test.subject);
        });

        return res.json({ success: true, tests: filteredTests, studentCombo });
    } catch (error) {
        console.error("Error loading student tests catalog:", error);
        return res.status(500).json({ success: false, message: "Failed to load examination catalog." });
    }
});

// Lightweight test metadata endpoint (used by instructions.html without downloading all questions)
app.get("/api/mock-tests/:testId/meta", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({
            success: false,
            message: "Please log in to view examination details."
        });
    }
    try {
        const rawId = req.params.testId.toUpperCase();
        const sets = await getCachedQuestionSets();
        const row = (sets || []).find(s => String(s.id || "").toUpperCase() === rawId);
        const candidate = req.session.candidate;

        if (row) {
            if (!canBypassExamRestrictions(candidate)) {
                const resolvedSet = resolveScheduledSetStatus(row);
                if (resolvedSet.status === "testing") {
                    return res.status(403).json({
                        success: false,
                        message: "This examination is currently under testing."
                    });
                }
                if (resolvedSet.status === "scheduled") {
                    return res.status(403).json({
                        success: false,
                        message: "This examination is scheduled for a future release."
                    });
                }
                if (row.subject) {
                    const studentCombo = candidate.examCombination || candidate.exam_combination || "Paper 1 - General Paper";
                    if (!isCandidateEligibleForSubject(studentCombo, row.subject)) {
                        return res.status(403).json({
                            success: false,
                            message: "You are not eligible for this examination."
                        });
                    }
                }
            }
            return res.json({
                success: true,
                testId: rawId,
                testTitle: row.title || "Mock Test",
                subject: row.subject || "All",
                duration: row.duration || 180,
                totalQuestions: row.questions_count || 0
            });
        }

        if (rawId === "MOCK01") {
            const fileContent = await fs.promises.readFile(path.join(ROOT, "data", "mock01.json"), "utf8");
            const questions = JSON.parse(fileContent);
            return res.json({
                success: true,
                testId: "MOCK01",
                testTitle: "UGC NET Full-Length Mock Test 01",
                subject: "All",
                duration: 180,
                totalQuestions: Array.isArray(questions) ? questions.length : 150
            });
        }

        return res.status(404).json({
            success: false,
            message: `Examination set "${req.params.testId}" not found.`
        });
    } catch (error) {
        console.error("Test metadata error:", error);
        return res.status(500).json({ success: false, message: "Unable to load examination metadata." });
    }
});

// Universal question loader for mock01 and any dynamic question sets
app.get("/api/mock-tests/:testId/questions", async (req, res) => {
    if (!req.session.candidate) {
        return res.status(401).json({
            success: false,
            message: "Please log in to access this examination."
        });
    }

    try {
        const rawId = req.params.testId.toUpperCase();
        let questions = null;
        let testTitle = "";

        // Look up in database
        const row = await unifiedDb.getQuestionSetById(rawId);
        if (row && row.questions_json) {
            questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
            testTitle = row.title;
        } else if (rawId === "MOCK01") {
            const questionsPath = path.join(ROOT, "data", "mock01.json");
            const fileContent = await fs.promises.readFile(questionsPath, "utf8");
            questions = JSON.parse(fileContent);
        }

        if (!questions || !Array.isArray(questions)) {
            return res.status(404).json({
                success: false,
                message: `Examination set "${req.params.testId}" not found.`
            });
        }

        // Scheduled release & stream eligibility checks: protect against direct URL bypass
        const candidate = req.session.candidate;
        if (!canBypassExamRestrictions(candidate) && row) {
            const resolvedSet = resolveScheduledSetStatus(row);
            if (resolvedSet.status === "testing") {
                return res.status(403).json({
                    success: false,
                    message: "This examination is currently under testing."
                });
            }
            if (resolvedSet.status === "scheduled") {
                return res.status(403).json({
                    success: false,
                    message: "This examination is scheduled for a future release and is not open yet."
                });
            }
        }
        if (!canBypassExamRestrictions(candidate) && row && row.subject) {
            const studentCombo = candidate.examCombination || candidate.exam_combination || "Paper 1 - General Paper";
            if (!isCandidateEligibleForSubject(studentCombo, row.subject)) {
                return res.status(403).json({
                    success: false,
                    message: `This examination is designated specifically for "${row.subject}". Your registered paper stream is "${studentCombo}".`
                });
            }
        }

        // Guarantee unique sequential IDs and numbers, and strip answer keys during active exams
        const sanitizedQuestions = questions.map((q, idx) => {
            const safeQ = { ...q, id: idx + 1, number: idx + 1 };
            delete safeQ.correctAnswer;
            delete safeQ.answer;
            delete safeQ.explanation;
            return safeQ;
        });

        // Record server-side exam start timestamp for tamper-resistant duration tracking
        if (req.session) {
            req.session.examStartedAt = { testId: rawId, startedAt: Date.now() };
        }
        if (String(req.query.entry || "") === "1" && !isAnyAdminRole(candidate)) {
            unifiedDb.recordStudentExamEntry({
                userId: candidate.userId || candidate.user_id,
                testId: rawId,
                subject: (row && row.subject) ? row.subject : "",
                examCombination: candidate.examCombination || candidate.exam_combination || ""
            }).catch(() => {});
        }

        res.set("Cache-Control", "no-store");
        return res.json({
            success: true,
            testId: rawId,
            testTitle: testTitle,
            subject: (row && row.subject) ? row.subject : "All",
            duration: (row && row.duration) ? row.duration : 180,
            totalQuestions: sanitizedQuestions.length,
            questions: sanitizedQuestions
        });
    } catch (error) {
        console.error("Test loading error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load examination questions."
        });
    }
});

// Server-side Exam Grading & Persistence
app.post("/api/exams/:testId/submit", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({
            success: false,
            message: "Please log in to submit this examination."
        });
    }

    try {
        const rawId = req.params.testId.toUpperCase();
        let questions = null;
        let testTitle = "Mock Test";

        const row = await unifiedDb.getQuestionSetById(rawId);
        if (row && row.questions_json) {
            questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
            testTitle = row.title || testTitle;
        } else if (rawId === "MOCK01") {
            const questionsPath = path.join(ROOT, "data", "mock01.json");
            const fileContent = await fs.promises.readFile(questionsPath, "utf8");
            questions = JSON.parse(fileContent);
            testTitle = "UGC NET Full-Length Mock Test 01";
        }

        if (!questions || !Array.isArray(questions) || questions.length === 0) {
            return res.status(404).json({
                success: false,
                message: `Examination set "${req.params.testId}" not found.`
            });
        }

        const candidate = req.session.candidate;
        if (!canBypassExamRestrictions(candidate) && row) {
            const resolvedSet = resolveScheduledSetStatus(row);
            if (resolvedSet.status === "testing") {
                return res.status(403).json({
                    success: false,
                    message: "This examination is currently under testing."
                });
            }
            if (resolvedSet.status === "scheduled") {
                return res.status(403).json({
                    success: false,
                    message: "This examination is not open for submission yet."
                });
            }
        }
        if (!canBypassExamRestrictions(candidate) && row && row.subject) {
            const studentCombo = candidate.examCombination || candidate.exam_combination || "Paper 1 - General Paper";
            if (!isCandidateEligibleForSubject(studentCombo, row.subject)) {
                return res.status(403).json({
                    success: false,
                    message: "You are not eligible to submit this examination."
                });
            }
        }

        const submittedAnswers = (req.body && typeof req.body.answers === "object" && req.body.answers) ? req.body.answers : {};
        const submittedStatus = (req.body && typeof req.body.questionStatus === "object" && req.body.questionStatus) ? req.body.questionStatus : {};
        const sessionStart = req.session && req.session.examStartedAt && req.session.examStartedAt.testId === rawId
            ? Number(req.session.examStartedAt.startedAt)
            : NaN;
        const clientStart = Number(req.body && req.body.startedAt);
        const startedAtMs = Number.isFinite(sessionStart) && sessionStart > 0 ? sessionStart : clientStart;
        const maxDurationSeconds = ((row && Number(row.duration)) ? Number(row.duration) : 180) * 60 + 300;
        const timeTakenSeconds = Number.isFinite(startedAtMs) && startedAtMs > 0
            ? Math.min(maxDurationSeconds, Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)))
            : 0;
        if (req.session && req.session.examStartedAt && req.session.examStartedAt.testId === rawId) {
            delete req.session.examStartedAt;
        }

        let correct = 0;
        let attempted = 0;
        const normalizedAnswers = {};

        questions.forEach((q, idx) => {
            const qNum = idx + 1;
            const qKey = String(qNum);
            const rawChoice = submittedAnswers[qKey] ?? submittedAnswers[String(q.id)] ?? "";
            const selectedAnswer = String(rawChoice || "").trim().toUpperCase();
            const correctAnswer = String(q.correctAnswer || q.answer || "").trim().toUpperCase();

            if (selectedAnswer) {
                attempted++;
                normalizedAnswers[qKey] = selectedAnswer;
                if (selectedAnswer === correctAnswer) {
                    correct++;
                }
            }
        });

        const total = questions.length;
        const unanswered = total - attempted;
        const wrong = attempted - correct;
        const firstMarks = Number(questions[0] && questions[0].marks);
        const marksPerQuestion = (Number.isFinite(firstMarks) && firstMarks > 0) ? firstMarks : 1;
        const totalMarks = total * marksPerQuestion;
        const obtainedMarks = correct * marksPerQuestion;
        const percentage = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;
        const submittedAt = new Date().toISOString();

        const examResult = {
            testId: rawId.toLowerCase(),
            testTitle: testTitle,
            subject: (row && row.subject) ? row.subject : "All",
            candidate: {
                name: candidate.name || "",
                registerNumber: candidate.userId || "",
                userId: candidate.userId || "",
                subject: (row && row.subject) ? row.subject : (candidate.examCombination || "General Paper"),
                exam: testTitle
            },
            totalQuestions: total,
            attempted: attempted,
            correct: correct,
            wrong: wrong,
            unanswered: unanswered,
            marksPerQuestion: marksPerQuestion,
            totalMarks: totalMarks,
            obtainedMarks: obtainedMarks,
            percentage: percentage,
            timeTakenSeconds: timeTakenSeconds,
            answers: normalizedAnswers,
            questionStatus: submittedStatus,
            submittedAt: submittedAt
        };

        await unifiedDb.saveExamAttempt({
            candidateUserId: candidate.userId,
            candidateName: candidate.name || candidate.userId,
            testId: rawId,
            testTitle: testTitle,
            subject: examResult.subject,
            totalQuestions: total,
            attempted: attempted,
            correct: correct,
            wrong: wrong,
            unanswered: unanswered,
            marksPerQuestion: marksPerQuestion,
            totalMarks: totalMarks,
            obtainedMarks: obtainedMarks,
            percentage: percentage,
            timeTakenSeconds: timeTakenSeconds,
            answers: normalizedAnswers,
            submittedAt: submittedAt
        });

        try {
            const isPaper2 = String(examResult.subject || "").toLowerCase().includes("paper 2") || total > 60;
            const paperId = isPaper2 ? "paper2" : "paper1";
            const spec = strikeEngine.PAPER_SPECS[paperId];
            const remainingSec = Math.max(0, spec.totalDurationSeconds - (Number(timeTakenSeconds) || 0));
            const strikeData = strikeEngine.computeExamStrike({
                correct,
                totalQuestions: total || spec.totalQuestions,
                remainingSeconds: remainingSec,
                totalDurationSeconds: spec.totalDurationSeconds
            });
            const { isFirstAttempt } = await unifiedDb.recordColonyAttempt({
                userId: candidate.userId,
                userName: candidate.name || candidate.userId,
                examId: rawId,
                paperId,
                strikeData
            });
            const ranked = strikeEngine.rankColonyStudents(await unifiedDb.listColonyLeaderboard(paperId));
            const myEntry = ranked.find(r => String(r.userId).toLowerCase() === String(candidate.userId).toLowerCase());
            examResult.remainingSec = remainingSec;
            examResult.strikeResult = {
                paperId,
                colonyLabel: spec.label,
                isFirstAttempt,
                strike: isFirstAttempt ? strikeData : { ...strikeData, exactStrike: 0, accuracyStrike: 0, speedBonus: 0 },
                colonyRank: myEntry ? myEntry.rank : null
            };
        } catch (strikeErr) {
            console.warn("Colony strike record warning:", strikeErr);
        }

        if (req.session) {
            req.session.submittedTests = req.session.submittedTests || {};
            req.session.submittedTests[rawId] = true;
        }

        return res.json({ success: true, result: examResult });
    } catch (error) {
        console.error("Exam submission error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to grade and save examination submission."
        });
    }
});

// Fetch latest graded attempt for the logged-in student
app.get("/api/student/results/latest", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in." });
    }
    try {
        const candidate = req.session.candidate;
        const latest = await unifiedDb.getLatestExamAttemptByUser(candidate.userId);
        if (!latest) {
            return res.json({ success: true, result: null });
        }
        const answers = typeof latest.answers_json === "string" ? JSON.parse(latest.answers_json) : (latest.answers_json || {});
        return res.json({
            success: true,
            result: {
                testId: String(latest.test_id || "").toLowerCase(),
                testTitle: latest.test_title || "Mock Test",
                subject: latest.subject || "General Paper",
                candidate: {
                    name: latest.candidate_name || candidate.name,
                    registerNumber: latest.candidate_user_id || candidate.userId,
                    userId: latest.candidate_user_id || candidate.userId,
                    subject: latest.subject || candidate.examCombination,
                    exam: latest.test_title || "Mock Test"
                },
                totalQuestions: latest.total_questions,
                attempted: latest.attempted,
                correct: latest.correct,
                wrong: latest.wrong,
                unanswered: latest.unanswered,
                marksPerQuestion: latest.marks_per_question || 1,
                totalMarks: latest.total_marks,
                obtainedMarks: latest.obtained_marks,
                percentage: latest.percentage,
                timeTakenSeconds: latest.time_taken_seconds || 0,
                answers: answers,
                submittedAt: latest.submitted_at
            }
        });
    } catch (error) {
        console.error("Error fetching latest exam attempt:", error);
        return res.status(500).json({ success: false, message: "Unable to load latest result." });
    }
});

// Fetch graded questions for answer review (only if candidate has submitted this test or is Admin)
app.get("/api/exams/:testId/review", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in." });
    }
    try {
        const candidate = req.session.candidate;
        const exactId = String(req.params.testId || "").trim();
        const upperId = exactId.toUpperCase();
        let row = await unifiedDb.getQuestionSetById(exactId);
        if (!row && upperId !== exactId) {
            row = await unifiedDb.getQuestionSetById(upperId);
        }

        if (!canBypassExamRestrictions(candidate)) {
            if (row) {
                const resolvedSet = resolveScheduledSetStatus(row);
                if (resolvedSet.status === "testing" || resolvedSet.status === "scheduled") {
                    return res.status(403).json({
                        success: false,
                        message: "Answer review is not available for unreleased examinations."
                    });
                }
            }
            const hasSessionSubmit = Boolean(req.session.submittedTests && req.session.submittedTests[upperId]);
            const hasDbSubmit = hasSessionSubmit ? true : await unifiedDb.hasAttemptForTest(candidate.userId, upperId);
            if (!hasDbSubmit) {
                return res.status(403).json({
                    success: false,
                    message: "Answer review is only available after submitting this examination."
                });
            }
        }

        let questions = null;
        if (row && row.questions_json) {
            questions = typeof row.questions_json === "string" ? JSON.parse(row.questions_json) : row.questions_json;
        } else if (upperId === "MOCK01") {
            const fileContent = await fs.promises.readFile(path.join(ROOT, "data", "mock01.json"), "utf8");
            questions = JSON.parse(fileContent);
        }
        if (!questions || !Array.isArray(questions)) {
            return res.status(404).json({ success: false, message: "Question set not found." });
        }
        questions.forEach((q, idx) => {
            q.id = idx + 1;
            q.number = idx + 1;
        });
        res.set("Cache-Control", "no-store");
        return res.json({ success: true, testId: exactId, questions });
    } catch (error) {
        console.error("Error loading review questions:", error);
        return res.status(500).json({ success: false, message: "Unable to load answer review." });
    }
});

app.post("/api/colony/record-attempt", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in." });
    }
    try {
        const candidate = req.session.candidate;
        const body = req.body || {};
        const examId = String(body.examId || "MOCK01").trim().toUpperCase();

        const latest = await unifiedDb.getLatestExamAttemptByUser(candidate.userId);
        if (!latest || String(latest.test_id || "").trim().toUpperCase() !== examId) {
            return res.status(403).json({
                success: false,
                message: "No verified exam submission found for this examination."
            });
        }

        const totalQuestions = Number(latest.total_questions) || 50;
        const isPaper2 = String(latest.subject || "").toLowerCase().includes("paper 2") || totalQuestions > 60;
        const paperId = isPaper2 ? "paper2" : "paper1";
        const spec = strikeEngine.PAPER_SPECS[paperId];
        const remainingSec = Math.max(0, spec.totalDurationSeconds - (Number(latest.time_taken_seconds) || 0));

        const strikeData = strikeEngine.computeExamStrike({
            correct: Number(latest.correct) || 0,
            totalQuestions: totalQuestions || spec.totalQuestions,
            remainingSeconds: remainingSec,
            totalDurationSeconds: spec.totalDurationSeconds
        });

        const { isFirstAttempt, stats } = await unifiedDb.recordColonyAttempt({
            userId: candidate.userId,
            userName: candidate.name || candidate.userId,
            examId,
            paperId,
            strikeData
        });

        const rawList = await unifiedDb.listColonyLeaderboard(paperId);
        const ranked = strikeEngine.rankColonyStudents(rawList);
        const myEntry = ranked.find(r => String(r.userId).toLowerCase() === String(candidate.userId).toLowerCase());

        return res.json({
            success: true,
            paperId,
            colonyLabel: spec.label,
            isFirstAttempt,
            strike: isFirstAttempt ? strikeData : { ...strikeData, exactStrike: 0, accuracyStrike: 0, speedBonus: 0 },
            stats,
            colonyRank: myEntry ? myEntry.rank : null
        });
    } catch (err) {
        console.error("Colony record-attempt error:", err);
        return res.status(500).json({ success: false, message: "Failed to record strike." });
    }
});

app.get("/api/colony/leaderboard", async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in." });
    }
    try {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        const isMaster = isMasterAdminRole(req.session.candidate);
        const isAnyAdmin = isAnyAdminRole(req.session.candidate);
        const adminScope = getAdminPaperScope(req.session.candidate);
        const comboRaw = String(req.session.candidate.examCombination || "").trim().toLowerCase();
        const studentPaper = (comboRaw.includes("paper2") || comboRaw === "2" || comboRaw.includes("paper 2"))
            ? "paper2"
            : "paper1";
        const allowedColonies = isMaster
            ? ["paper1", "paper2"]
            : (isAnyAdmin ? [adminScope] : [studentPaper]);
        const requestedColony = req.query.colony === "paper2" ? "paper2" : "paper1";
        const paperId = isMaster ? requestedColony : (isAnyAdmin ? adminScope : studentPaper);

        const currentUserId = String(req.session.candidate.userId || "").toLowerCase();
        const rawList = await unifiedDb.listColonyLeaderboard(paperId);
        const ranked = strikeEngine.rankColonyStudents(rawList).map(entry => ({
            ...entry,
            isCurrentUser: String(entry.userId || "").toLowerCase() === currentUserId
        }));
        return res.json({
            success: true,
            colony: paperId,
            allowedColonies,
            isAdmin: isAnyAdmin,
            entries: ranked
        });
    } catch (err) {
        console.error("Colony leaderboard error:", err);
        return res.status(500).json({ success: false, message: "Failed to load colony leaderboard." });
    }
});

// Live Exam Leaderboard Standings (Student and Admin)
app.get(["/api/student/leaderboard", "/api/leaderboard"], async (req, res) => {
    if (!req.session || !req.session.candidate) {
        return res.status(401).json({ success: false, message: "Please log in to view the leaderboard." });
    }
    try {
        res.setHeader("Cache-Control", "private, max-age=15, stale-while-revalidate=60");
        const currentUserId = String(req.session.candidate.userId || "").toLowerCase();
        const rows = await unifiedDb.getLeaderboardStandings(20);
        const entries = (rows || []).map((row, idx) => {
            const name = String(row.candidate_name || row.candidate_user_id || "Candidate");
            const inits = name.trim().split(/\s+/).slice(0, 2).map(p => (p[0] || "").toUpperCase()).join("") || "ST";
            return {
                rank: idx + 1,
                userId: row.candidate_user_id,
                name: name,
                initials: inits,
                testId: row.test_id,
                testTitle: row.test_title || row.test_id || "Mock Test",
                obtainedMarks: Number(row.obtained_marks || 0),
                totalMarks: Number(row.total_marks || 0),
                percentage: Number(row.percentage || 0),
                timeTakenSeconds: Number(row.time_taken_seconds || 0),
                submittedAt: row.submitted_at,
                isCurrentUser: String(row.candidate_user_id || "").toLowerCase() === currentUserId
            };
        });
        return res.json({
            success: true,
            currentUserId: req.session.candidate.userId,
            entries,
            leaderboard: entries
        });
    } catch (error) {
        console.error("Leaderboard error:", error);
        return res.status(500).json({ success: false, message: "Unable to load leaderboard standings." });
    }
});

// Logout API
app.post("/api/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                success: false,
                message: "Logout failed."
            });
        }

        res.clearCookie("slogon.sid");

        res.json({
            success: true,
            message: "Logged out successfully."
        });
    });
});

// Serve existing website files
app.use(express.static(ROOT, { index: false }));

// Global error-handling middleware (Multer, JSON size/syntax, and unhandled route errors)
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({
                success: false,
                message: "Uploaded file exceeds the 30 MB limit. Please upload a smaller file."
            });
        }
        return res.status(400).json({
            success: false,
            message: "Invalid file upload. Please check the file size and format."
        });
    }
    if (err && err.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "The question file or payload exceeds the size limit. Please reduce the file size."
        });
    }
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Malformed data payload received."
        });
    }
    console.error("Unhandled Express error:", err);
    return res.status(500).json({
        success: false,
        message: "An unexpected server error occurred."
    });
});

// Start server (HTTPS if certificates exist, otherwise HTTP for local development)
if (!process.env.VERCEL) {
    if (hasCerts) {
        const HTTPS_OPTIONS = {
            key: fs.readFileSync(certKeyPath),
            cert: fs.readFileSync(certPath)
        };
        https.createServer(HTTPS_OPTIONS, app).listen(PORT, () => {
            console.log("----------------------------------");
            console.log("SLOGON ACADEMY MOCK TEST SERVER");
            console.log("----------------------------------");
            console.log(`Secure server running at https://localhost:${PORT}`);
        });
    } else {
        app.listen(PORT, () => {
            console.log("----------------------------------");
            console.log("SLOGON ACADEMY MOCK TEST SERVER");
            console.log("----------------------------------");
            console.log(`Server running at http://localhost:${PORT}`);
        });
    }
}

app._parseMcqText = parseMcqText;
module.exports = app;
