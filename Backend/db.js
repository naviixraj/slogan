/**
 * SLOGON ACADEMY - UNIFIED DATABASE MODULE
 * Supports Supabase Cloud PostgreSQL with automatic SQLite local fallback
 */
require("dotenv").config();
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;
const isSupabase = Boolean(supabaseUrl && supabaseKey);

const r2Configured = Boolean(
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY
);

const r2Client = r2Configured
    ? new S3Client({
          region: process.env.S3_REGION || "auto",
          endpoint: process.env.S3_ENDPOINT || undefined,
          credentials: {
              accessKeyId: process.env.S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
          }
      })
    : null;

function isInternalRecordId(id) {
    const upper = String(id || "").trim().toUpperCase();
    return (
        upper.startsWith("NOTE_") ||
        upper.startsWith("PUSH_") ||
        upper.startsWith("PROFILE_LOCK_") ||
        upper.startsWith("COLONY_STATS_") ||
        upper.startsWith("AVATAR_") ||
        upper.startsWith("ACTIVITY_")
    );
}

function extractR2Pointer(questionsJson) {
    if (!questionsJson) return null;
    let parsed = questionsJson;
    if (typeof parsed === "string") {
        try {
            parsed = JSON.parse(parsed);
        } catch (e) {
            return null;
        }
    }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && typeof parsed.r2Key === "string" && parsed.r2Key) {
        return parsed.r2Key;
    }
    return null;
}

async function putQuestionSetToR2(setId, jsonVal) {
    const key = `question-sets/${String(setId || "").trim()}.json`;
    await r2Client.send(
        new PutObjectCommand({
            Bucket: process.env.S3_BUCKET,
            Key: key,
            Body: Buffer.from(JSON.stringify(jsonVal), "utf8"),
            ContentType: "application/json; charset=utf-8"
        })
    );
    return key;
}

async function getQuestionSetFromR2(key) {
    const resp = await r2Client.send(
        new GetObjectCommand({
            Bucket: process.env.S3_BUCKET,
            Key: key
        })
    );
    const chunks = [];
    for await (const chunk of resp.Body) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function deleteQuestionSetFromR2(key) {
    if (!r2Client || !key) return;
    await r2Client.send(
        new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET,
            Key: key
        })
    );
}

function getEmailAvatarUrl(email, storedPicture) {
    const pic = String(storedPicture || "").trim();
    if (pic) return pic;
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) return "";
    const hash = crypto.createHash("sha256").update(cleanEmail).digest("hex");
    return `https://gravatar.com/avatar/${hash}?s=160&d=404`;
}

async function saveCandidateAvatar(userId, pictureUrl, email) {
    const cleanId = String(userId || "").trim().toLowerCase();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const pic = String(pictureUrl || "").trim();
    if (!pic) return false;
    const keys = [];
    if (cleanId) keys.push(`AVATAR_${cleanId}`);
    if (cleanEmail && cleanEmail.includes("@")) keys.push(`AVATAR_EMAIL_${cleanEmail}`);
    for (const avatarId of keys) {
        const payloadJson = JSON.stringify({ userId: cleanId, email: cleanEmail, picture: pic, updatedAt: new Date().toISOString() });
        try {
            const existing = await getQuestionSetById(avatarId);
            if (existing) {
                if (isSupabase) {
                    await supabase.from("question_sets").update({ questions_json: payloadJson }).eq("id", existing.id);
                } else {
                    sqliteDb.prepare("UPDATE question_sets SET questions_json = ? WHERE id = ?").run(payloadJson, existing.id);
                }
            } else {
                await createQuestionSet({
                    id: avatarId,
                    title: `Avatar (${avatarId})`,
                    subject: "System",
                    duration: 0,
                    status: "hidden",
                    questionsJson: payloadJson
                });
            }
        } catch (_) {}
    }
    return true;
}

async function getCandidateAvatar(userId, email) {
    const cleanId = String(userId || "").trim().toLowerCase();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const keys = [];
    if (cleanId) keys.push(`AVATAR_${cleanId}`);
    if (cleanEmail && cleanEmail.includes("@")) keys.push(`AVATAR_EMAIL_${cleanEmail}`);
    for (const key of keys) {
        try {
            const row = await getQuestionSetById(key);
            if (!row || !row.questions_json) continue;
            const parsed = typeof row.questions_json === "string"
                ? JSON.parse(row.questions_json)
                : row.questions_json;
            const pic = String((parsed && parsed.picture) || "").trim();
            if (pic) return pic;
        } catch (_) {}
    }
    return "";
}

let sqliteDb = null;
if (!isSupabase) {
    try {
        sqliteDb = require("./database");
    } catch (e) {
        console.warn("SQLite fallback unavailable:", e.message);
    }
}

let supabase = null;
if (isSupabase) {
    supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false }
    });
    console.log("🌐 Connected to Supabase Cloud PostgreSQL (" + supabaseUrl + ")");
} else {
    console.log("💾 Running on local SQLite database (Backend/candidates.sqlite)");
}

// -------------------------------------------------------------
// CANDIDATES (ADMIN & STUDENTS)
// -------------------------------------------------------------

let cachedHasPhone = null;
async function checkSupabaseHasPhone() {
    if (cachedHasPhone !== null) return cachedHasPhone;
    if (!isSupabase) {
        cachedHasPhone = true;
        return true;
    }
    try {
        const { error } = await supabase.from("candidates").select("phone").limit(1);
        cachedHasPhone = !error;
    } catch {
        cachedHasPhone = false;
    }
    return cachedHasPhone;
}

let cachedHasExamCombo = null;
async function checkSupabaseHasExamCombo() {
    if (cachedHasExamCombo !== null) return cachedHasExamCombo;
    if (!isSupabase) {
        cachedHasExamCombo = true;
        return true;
    }
    try {
        const { error } = await supabase.from("candidates").select("exam_combination").limit(1);
        cachedHasExamCombo = !error;
    } catch {
        cachedHasExamCombo = false;
    }
    return cachedHasExamCombo;
}

function normalizeCandidate(candidate) {
    if (!candidate) return null;
    let phone = candidate.phone || null;
    let email = candidate.email || null;
    let examCombination = candidate.exam_combination || candidate.examCombination || null;

    if (email) {
        if (email.includes("|combo:")) {
            const parts = email.split("|combo:");
            email = parts[0] || null;
            const comboPart = parts[1] || "";
            if (comboPart.includes("|tel:")) {
                const subParts = comboPart.split("|tel:");
                examCombination = subParts[0] || examCombination;
                if (!phone) phone = subParts[1] || null;
            } else {
                examCombination = comboPart || examCombination;
            }
        }
        if (email && email.includes("|tel:")) {
            const parts = email.split("|tel:");
            email = parts[0] || null;
            const telPart = parts[1] || "";
            if (telPart.includes("|combo:")) {
                const subParts = telPart.split("|combo:");
                if (!phone) phone = subParts[0] || null;
                examCombination = subParts[1] || examCombination;
            } else {
                if (!phone) phone = telPart || null;
            }
        }
    }

    if (examCombination && examCombination.includes("|tel:")) {
        const parts = examCombination.split("|tel:");
        examCombination = parts[0] || examCombination;
        if (!phone) phone = parts[1] || null;
    }

    return {
        ...candidate,
        email,
        phone,
        examCombination: examCombination || "Paper 1 - General Paper"
    };
}

function escapePostgrestIlike(val) {
    const escapedLiteral = String(val || "").replace(/[\\%_]/g, "\\$&");
    return `"${escapedLiteral.replace(/"/g, '\\"')}"`;
}

async function findCandidateByUserId(userId) {
    const cleanId = String(userId || "").trim();
    if (!cleanId) return null;
    const phoneDigits = cleanId.replace(/[^0-9]/g, "");

    if (isSupabase) {
        let data = null;
        let error = null;

        if (cleanId.includes("@")) {
            const exactFilter = escapePostgrestIlike(cleanId);
            const prefixFilter = `"${String(cleanId).replace(/[\\%_"]/g, "\\$&")}|%"`;
            const res = await supabase
                .from("candidates")
                .select("*")
                .or(`user_id.ilike.${exactFilter},email.ilike.${exactFilter},email.ilike.${prefixFilter}`)
                .limit(1);
            error = res.error;
            if (res.data && res.data.length > 0) data = res.data[0];
        } else {
            const res = await supabase
                .from("candidates")
                .select("*")
                .ilike("user_id", cleanId)
                .maybeSingle();
            error = res.error;
            data = res.data;
        }

        if (!data && phoneDigits.length >= 10) {
            const hasPhone = await checkSupabaseHasPhone();
            if (hasPhone) {
                const res = await supabase
                    .from("candidates")
                    .select("*")
                    .ilike("phone", `%${phoneDigits.slice(-10)}%`)
                    .limit(1);
                if (res.data && res.data.length > 0) data = res.data[0];
            } else {
                const res = await supabase
                    .from("candidates")
                    .select("*")
                    .ilike("email", `%|tel:%${phoneDigits.slice(-10)}%`)
                    .limit(1);
                if (res.data && res.data.length > 0) data = res.data[0];
            }
        }

        if (error) console.error("Supabase findCandidate error:", error.message);
        return normalizeCandidate(data);
    } else {
        let row = sqliteDb.prepare("SELECT * FROM candidates WHERE LOWER(TRIM(user_id)) = LOWER(TRIM(?))").get(cleanId);
        if (!row && cleanId.includes("@")) {
            row = sqliteDb.prepare("SELECT * FROM candidates WHERE LOWER(TRIM(email)) = LOWER(TRIM(?)) OR LOWER(TRIM(email)) LIKE LOWER(TRIM(?))").get(cleanId, `${cleanId}|%`);
        }
        if (!row && phoneDigits.length >= 10) {
            row = sqliteDb.prepare("SELECT * FROM candidates WHERE phone LIKE ?").get(`%${phoneDigits.slice(-10)}%`);
        }
        return normalizeCandidate(row);
    }
}

async function findCandidateByEmail(email) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) return null;

    if (isSupabase) {
        const exactFilter = escapePostgrestIlike(cleanEmail);
        const prefixFilter = `"${String(cleanEmail).replace(/[\\%_"]/g, "\\$&")}|%"`;
        const { data, error } = await supabase
            .from("candidates")
            .select("*")
            .or(`email.ilike.${exactFilter},email.ilike.${prefixFilter}`)
            .limit(1);
        if (error) console.error("Supabase findCandidateByEmail error:", error.message);
        return normalizeCandidate(data && data.length > 0 ? data[0] : null);
    } else {
        const row = sqliteDb.prepare(
            "SELECT * FROM candidates WHERE LOWER(TRIM(email)) = LOWER(TRIM(?)) OR LOWER(TRIM(email)) LIKE LOWER(TRIM(?))"
        ).get(cleanEmail, `${cleanEmail}|%`);
        return normalizeCandidate(row);
    }
}

async function createCandidate({ userId, passwordHash, candidateName, email, phone, examCombination, role = "Student" }) {
    const cleanUserId = String(userId || "").trim();
    const cleanName = candidateName ? String(candidateName).trim() : cleanUserId;
    const cleanEmail = email ? String(email).trim() : "";
    const cleanPhone = phone ? String(phone).trim() : "";
    const cleanCombo = examCombination ? String(examCombination).trim() : "Paper 1 - General Paper";

    if (isSupabase) {
        const [hasPhone, hasCombo] = await Promise.all([
            checkSupabaseHasPhone(),
            checkSupabaseHasExamCombo()
        ]);
        let insertObj = {
            user_id: cleanUserId,
            password_hash: passwordHash,
            candidate_name: cleanName,
            role: role,
            active: 1
        };

        let encodedEmail = cleanEmail;
        if (hasCombo) {
            insertObj.exam_combination = cleanCombo;
        } else if (cleanCombo) {
            encodedEmail = `${encodedEmail}|combo:${cleanCombo}`;
        }

        if (hasPhone) {
            insertObj.email = encodedEmail || null;
            insertObj.phone = cleanPhone || null;
        } else {
            // Encode phone fallback in email if native column is not yet added in Supabase
            insertObj.email = cleanPhone ? `${encodedEmail}|tel:${cleanPhone}` : (encodedEmail || null);
        }

        const { data, error } = await supabase
            .from("candidates")
            .insert([insertObj])
            .select()
            .single();
        if (error) throw new Error(error.message);
        return normalizeCandidate(data);
    } else {
        const info = sqliteDb.prepare(`
            INSERT INTO candidates (user_id, password_hash, candidate_name, email, phone, exam_combination, role, active)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        `).run(cleanUserId, passwordHash, cleanName, cleanEmail || null, cleanPhone || null, cleanCombo, role);
        return {
            id: info.lastInsertRowid,
            user_id: cleanUserId,
            candidate_name: cleanName,
            email: cleanEmail || null,
            phone: cleanPhone || null,
            examCombination: cleanCombo,
            role: role,
            active: 1
        };
    }
}

// -------------------------------------------------------------
// QUESTION SETS & EXAMS
// -------------------------------------------------------------

async function listQuestionSets() {
    if (isSupabase) {
        const { data, error } = await supabase
            .from("question_sets")
            .select("id, title, subject, file_name, file_type, questions_count, duration, status, created_at")
            .order("id", { ascending: true });
        if (error) console.error("Supabase listQuestionSets error:", error.message);
        return (data || []).filter(row => {
            const upperId = String(row.id || "").toUpperCase();
            return !upperId.startsWith("NOTE_") && !upperId.startsWith("PUSH_") && !upperId.startsWith("PROFILE_LOCK_") && !upperId.startsWith("COLONY_STATS_") && !upperId.startsWith("AVATAR_") && !upperId.startsWith("ACTIVITY_");
        });
    } else {
        return sqliteDb.prepare(`
            SELECT id, title, subject, file_name, file_type, questions_count, duration, status, created_at
            FROM question_sets
            WHERE UPPER(id) NOT LIKE 'NOTE_%' AND UPPER(id) NOT LIKE 'PUSH_%' AND UPPER(id) NOT LIKE 'PROFILE_LOCK_%' AND UPPER(id) NOT LIKE 'COLONY_STATS_%' AND UPPER(id) NOT LIKE 'AVATAR_%' AND UPPER(id) NOT LIKE 'ACTIVITY_%'
            ORDER BY id ASC
        `).all() || [];
    }
}

async function listStudyNotes() {
    if (isSupabase) {
        const { data, error } = await supabase
            .from("question_sets")
            .select("id, title, subject, file_name, file_type, questions_count, duration, status, created_at")
            .ilike("id", "NOTE_%")
            .order("created_at", { ascending: false });
        if (error) console.error("Supabase listStudyNotes error:", error.message);
        return data || [];
    } else {
        return sqliteDb.prepare(`
            SELECT id, title, subject, file_name, file_type, questions_count, duration, status, created_at
            FROM question_sets
            WHERE UPPER(id) LIKE 'NOTE_%'
            ORDER BY created_at DESC
        `).all() || [];
    }
}

async function getStudyNoteById(id) {
    return getQuestionSetById(id);
}

async function createStudyNote({ id, title, paper, unit, fileName, fileType, fileSize, status = "note:available", notePayload }) {
    return createQuestionSet({
        id,
        title,
        subject: `${paper} | Unit ${unit}`,
        fileName,
        fileType,
        questionsCount: Number(unit) || 1,
        duration: Number(fileSize) || 0,
        status,
        questionsJson: notePayload
    });
}

async function deleteStudyNote(id) {
    return deleteQuestionSet(id);
}

async function getQuestionSetById(id) {
    const cleanId = String(id || "").trim();
    let row = null;
    if (isSupabase) {
        const { data, error } = await supabase
            .from("question_sets")
            .select("*")
            .ilike("id", cleanId)
            .maybeSingle();
        if (error) console.error("Supabase getQuestionSet error:", error.message);
        row = data || null;
    } else {
        row = sqliteDb.prepare("SELECT * FROM question_sets WHERE UPPER(id) = ?").get(cleanId.toUpperCase()) || null;
    }
    if (!row) return null;
    const r2Key = extractR2Pointer(row.questions_json);
    if (r2Key && r2Client) {
        row.questions_json = await getQuestionSetFromR2(r2Key);
    }
    return row;
}

async function createQuestionSet({ id, title, subject, fileName, fileType, questionsCount, duration, status = "available", questionsJson }) {
    const jsonVal = typeof questionsJson === "string" ? JSON.parse(questionsJson) : questionsJson;
    let storedJsonVal = jsonVal;
    if (r2Client && !isInternalRecordId(id)) {
        const r2Key = await putQuestionSetToR2(id, jsonVal);
        storedJsonVal = { r2Key };
    }
    if (isSupabase) {
        const { data, error } = await supabase
            .from("question_sets")
            .insert([{
                id: id,
                title: title,
                subject: subject,
                file_name: fileName,
                file_type: fileType,
                questions_count: questionsCount,
                duration: duration,
                status: status,
                questions_json: storedJsonVal
            }])
            .select()
            .single();
        if (error) throw new Error(error.message);
        return data;
    } else {
        sqliteDb.prepare(`
            INSERT INTO question_sets (id, title, subject, file_name, file_type, questions_count, duration, status, questions_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            id,
            title,
            subject,
            fileName,
            fileType,
            questionsCount,
            duration,
            status,
            JSON.stringify(storedJsonVal)
        );
        return { id };
    }
}

async function deleteQuestionSet(id) {
    const cleanId = String(id || "").trim();
    if (r2Client && !isInternalRecordId(cleanId)) {
        try {
            let existing = null;
            if (isSupabase) {
                const { data } = await supabase
                    .from("question_sets")
                    .select("questions_json")
                    .ilike("id", cleanId)
                    .maybeSingle();
                existing = data || null;
            } else {
                existing = sqliteDb.prepare("SELECT questions_json FROM question_sets WHERE UPPER(id) = ?").get(cleanId.toUpperCase()) || null;
            }
            const r2Key = extractR2Pointer(existing && existing.questions_json);
            if (r2Key) {
                await deleteQuestionSetFromR2(r2Key);
            }
        } catch (err) {
            console.warn("R2 question set delete notice:", err.message);
        }
    }
    if (isSupabase) {
        const { error } = await supabase.from("question_sets").delete().ilike("id", cleanId);
        if (error) throw new Error(error.message);
        return true;
    } else {
        const res = sqliteDb.prepare("DELETE FROM question_sets WHERE UPPER(id) = ?").run(cleanId.toUpperCase());
        return res.changes > 0;
    }
}

async function updateQuestionSetQuestions(id, questionsJson, count) {
    const cleanId = String(id || "").trim();
    const jsonVal = typeof questionsJson === "string" ? JSON.parse(questionsJson) : questionsJson;
    let storedJsonVal = jsonVal;
    if (r2Client && !isInternalRecordId(cleanId)) {
        const r2Key = await putQuestionSetToR2(cleanId, jsonVal);
        storedJsonVal = { r2Key };
    }
    if (isSupabase) {
        const { error } = await supabase
            .from("question_sets")
            .update({
                questions_json: storedJsonVal,
                questions_count: count
            })
            .ilike("id", cleanId);
        if (error) throw new Error(error.message);
        return true;
    } else {
        sqliteDb.prepare("UPDATE question_sets SET questions_json = ?, questions_count = ? WHERE UPPER(id) = ?")
            .run(JSON.stringify(storedJsonVal), count, cleanId.toUpperCase());
        return true;
    }
}

async function updateQuestionSetDetails(id, { title, subject, duration, status }) {
    const cleanId = String(id || "").trim();
    const updatePayload = {};
    if (title !== undefined && title !== null) updatePayload.title = String(title).trim();
    if (subject !== undefined && subject !== null) updatePayload.subject = String(subject).trim();
    if (duration !== undefined && duration !== null) updatePayload.duration = parseInt(duration, 10) || 180;
    if (status !== undefined && status !== null) updatePayload.status = String(status).trim();

    if (isSupabase) {
        const { data, error } = await supabase
            .from("question_sets")
            .update(updatePayload)
            .ilike("id", cleanId)
            .select()
            .single();
        if (error) throw new Error(error.message);
        return data;
    } else {
        const setClauses = [];
        const params = [];
        if (updatePayload.title !== undefined) {
            setClauses.push("title = ?");
            params.push(updatePayload.title);
        }
        if (updatePayload.subject !== undefined) {
            setClauses.push("subject = ?");
            params.push(updatePayload.subject);
        }
        if (updatePayload.duration !== undefined) {
            setClauses.push("duration = ?");
            params.push(updatePayload.duration);
        }
        if (updatePayload.status !== undefined) {
            setClauses.push("status = ?");
            params.push(updatePayload.status);
        }
        if (setClauses.length > 0) {
            params.push(cleanId.toUpperCase());
            sqliteDb.prepare(`UPDATE question_sets SET ${setClauses.join(", ")} WHERE UPPER(id) = ?`).run(...params);
        }
        return getQuestionSetById(cleanId);
    }
}


// -------------------------------------------------------------
// SESSIONS (PERSISTENT LOGIN STORE)
// -------------------------------------------------------------

async function getSession(sid) {
    if (isSupabase) {
        const { data } = await supabase
            .from("sessions")
            .select("sess, expire")
            .eq("sid", sid)
            .maybeSingle();
        if (!data) return null;
        if (data.expire && Number(data.expire) < Date.now()) {
            await supabase.from("sessions").delete().eq("sid", sid);
            return null;
        }
        return typeof data.sess === "string" ? JSON.parse(data.sess) : data.sess;
    } else {
        const row = sqliteDb.prepare("SELECT sess, expire FROM sessions WHERE sid = ?").get(sid);
        if (!row) return null;
        if (row.expire && row.expire < Date.now()) {
            sqliteDb.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
            return null;
        }
        return JSON.parse(row.sess);
    }
}

let lastSessionPurgeAt = 0;

async function purgeExpiredSessions() {
    const now = Date.now();
    if (now - lastSessionPurgeAt < 15 * 60 * 1000) return;
    lastSessionPurgeAt = now;
    try {
        if (isSupabase) {
            await supabase.from("sessions").delete().lt("expire", now);
        } else {
            sqliteDb.prepare("DELETE FROM sessions WHERE expire < ?").run(now);
        }
    } catch (e) {
        console.warn("Expired session purge notice:", e.message);
    }
}

async function setSession(sid, sess, expire) {
    if (isSupabase) {
        await supabase.from("sessions").upsert({
            sid: sid,
            sess: sess,
            expire: expire
        });
    } else {
        sqliteDb.prepare(`
            INSERT INTO sessions (sid, sess, expire) VALUES (?, ?, ?)
            ON CONFLICT(sid) DO UPDATE SET sess = excluded.sess, expire = excluded.expire
        `).run(sid, JSON.stringify(sess), expire);
    }
    purgeExpiredSessions();
}

async function destroySession(sid) {
    if (isSupabase) {
        await supabase.from("sessions").delete().eq("sid", sid);
    } else {
        sqliteDb.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
    }
}

async function touchSession(sid, expire) {
    if (isSupabase) {
        await supabase.from("sessions").update({ expire }).eq("sid", sid);
    } else {
        sqliteDb.prepare("UPDATE sessions SET expire = ? WHERE sid = ?").run(expire, sid);
    }
}

// -------------------------------------------------------------
// EXAM ATTEMPTS & LEADERBOARD
// -------------------------------------------------------------

async function saveExamAttempt(attempt) {
    if (isSupabase) {
        try {
            const { data, error } = await supabase
                .from("exam_attempts")
                .insert([{
                    candidate_user_id: attempt.candidateUserId,
                    candidate_name: attempt.candidateName,
                    test_id: attempt.testId,
                    test_title: attempt.testTitle,
                    subject: attempt.subject,
                    total_questions: attempt.totalQuestions,
                    attempted: attempt.attempted,
                    correct: attempt.correct,
                    wrong: attempt.wrong,
                    unanswered: attempt.unanswered,
                    marks_per_question: attempt.marksPerQuestion,
                    total_marks: attempt.totalMarks,
                    obtained_marks: attempt.obtainedMarks,
                    percentage: attempt.percentage,
                    time_taken_seconds: attempt.timeTakenSeconds || 0,
                    answers_json: attempt.answers || {},
                    submitted_at: attempt.submittedAt || new Date().toISOString()
                }])
                .select()
                .single();
            if (error) {
                console.warn("Supabase saveExamAttempt notice:", error.message);
                return null;
            }
            return data;
        } catch (err) {
            console.warn("Supabase saveExamAttempt error:", err.message);
            return null;
        }
    } else {
        const info = sqliteDb.prepare(`
            INSERT INTO exam_attempts (
                candidate_user_id, candidate_name, test_id, test_title, subject,
                total_questions, attempted, correct, wrong, unanswered,
                marks_per_question, total_marks, obtained_marks, percentage,
                time_taken_seconds, answers_json, submitted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            attempt.candidateUserId,
            attempt.candidateName,
            attempt.testId,
            attempt.testTitle,
            attempt.subject,
            attempt.totalQuestions,
            attempt.attempted,
            attempt.correct,
            attempt.wrong,
            attempt.unanswered,
            attempt.marksPerQuestion,
            attempt.totalMarks,
            attempt.obtainedMarks,
            attempt.percentage,
            attempt.timeTakenSeconds || 0,
            JSON.stringify(attempt.answers || {}),
            attempt.submittedAt || new Date().toISOString()
        );
        return { id: info.lastInsertRowid };
    }
}

async function getLatestExamAttemptByUser(userId) {
    const cleanId = String(userId || "").trim();
    if (!cleanId) return null;
    if (isSupabase) {
        try {
            const { data, error } = await supabase
                .from("exam_attempts")
                .select("*")
                .ilike("candidate_user_id", cleanId)
                .order("submitted_at", { ascending: false })
                .limit(1);
            if (error) {
                console.warn("Supabase getLatestExamAttemptByUser notice:", error.message);
                return null;
            }
            return data && data.length > 0 ? data[0] : null;
        } catch {
            return null;
        }
    } else {
        return sqliteDb.prepare(
            "SELECT * FROM exam_attempts WHERE LOWER(candidate_user_id) = LOWER(?) ORDER BY datetime(submitted_at) DESC, id DESC LIMIT 1"
        ).get(cleanId) || null;
    }
}

async function hasAttemptForTest(userId, testId) {
    const cleanUser = String(userId || "").trim();
    const cleanTest = String(testId || "").trim().toUpperCase();
    if (!cleanUser || !cleanTest) return false;
    if (isSupabase) {
        try {
            const { data } = await supabase
                .from("exam_attempts")
                .select("id")
                .ilike("candidate_user_id", cleanUser)
                .ilike("test_id", cleanTest)
                .limit(1);
            return Boolean(data && data.length > 0);
        } catch {
            return false;
        }
    } else {
        const row = sqliteDb.prepare(
            "SELECT id FROM exam_attempts WHERE LOWER(candidate_user_id) = LOWER(?) AND UPPER(test_id) = ? LIMIT 1"
        ).get(cleanUser, cleanTest);
        return Boolean(row);
    }
}

function deduplicateLeaderboardRows(rows, safeLimit) {
    const seen = new Set();
    const unique = [];
    for (const row of rows || []) {
        const key = String(row.candidate_user_id || "").trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        unique.push(row);
        if (unique.length >= safeLimit) break;
    }
    return unique;
}

async function getLeaderboardStandings(limit = 20) {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 20));
    const fetchLimit = Math.max(safeLimit * 5, 100);
    if (isSupabase) {
        try {
            const { data, error } = await supabase
                .from("exam_attempts")
                .select("candidate_user_id, candidate_name, test_id, test_title, obtained_marks, total_marks, percentage, time_taken_seconds, submitted_at")
                .order("percentage", { ascending: false })
                .order("obtained_marks", { ascending: false })
                .order("time_taken_seconds", { ascending: true })
                .limit(fetchLimit);
            if (error) {
                console.warn("Supabase getLeaderboardStandings notice:", error.message);
                return [];
            }
            return deduplicateLeaderboardRows(data, safeLimit);
        } catch {
            return [];
        }
    } else {
        const rows = sqliteDb.prepare(`
            SELECT candidate_user_id, candidate_name, test_id, test_title, obtained_marks, total_marks, percentage, time_taken_seconds, submitted_at
            FROM exam_attempts
            ORDER BY percentage DESC, obtained_marks DESC, time_taken_seconds ASC, datetime(submitted_at) DESC
            LIMIT ?
        `).all(fetchLimit) || [];
        return deduplicateLeaderboardRows(rows, safeLimit);
    }
}

async function updateCandidatePassword(userId, passwordHash) {
    const cleanUserId = String(userId || "").trim();
    if (!cleanUserId || !passwordHash) return false;

    if (isSupabase) {
        const { data, error } = await supabase
            .from("candidates")
            .update({ password_hash: passwordHash })
            .ilike("user_id", cleanUserId)
            .select("id, user_id")
            .limit(1);
        if (error) throw new Error(error.message);
        return Boolean(data && data.length > 0);
    } else {
        const res = sqliteDb.prepare(
            "UPDATE candidates SET password_hash = ? WHERE LOWER(TRIM(user_id)) = LOWER(TRIM(?))"
        ).run(passwordHash, cleanUserId);
        return res.changes > 0;
    }
}

async function listRegisteredStudents() {
    let rows = [];
    if (isSupabase) {
        const hasPhone = await checkSupabaseHasPhone();
        const hasCombo = await checkSupabaseHasExamCombo();
        const cols = ["id", "user_id", "candidate_name", "email", "role", "active", "created_at"];
        if (hasPhone) cols.push("phone");
        if (hasCombo) cols.push("exam_combination");
        const { data, error } = await supabase
            .from("candidates")
            .select(cols.join(", "))
            .order("id", { ascending: false });
        if (error) throw new Error(error.message);
        rows = data || [];
    } else {
        rows = sqliteDb.prepare(`
            SELECT id, user_id, candidate_name, email, phone, exam_combination, role, active, created_at
            FROM candidates
            ORDER BY id DESC
        `).all() || [];
    }
    return rows
        .map(normalizeCandidate)
        .filter(r => {
            const role = String((r && r.role) || "Student").trim().toLowerCase();
            return !role.includes("admin");
        })
        .map((r, idx) => ({
            sno: idx + 1,
            userId: r.user_id,
            name: r.candidate_name,
            email: r.email || "",
            phone: r.phone || "",
            examCombination: r.examCombination || "Paper 1 - General Paper",
            active: Number(r.active) === 1,
            createdAt: r.created_at || null
        }));
}

async function listSubAdmins() {
    let rows = [];
    if (isSupabase) {
        const [hasPhone, hasCombo] = await Promise.all([
            checkSupabaseHasPhone(),
            checkSupabaseHasExamCombo()
        ]);
        const cols = ["id", "user_id", "candidate_name", "email", "role", "active", "created_at"];
        if (hasPhone) cols.push("phone");
        if (hasCombo) cols.push("exam_combination");
        const { data, error } = await supabase
            .from("candidates")
            .select(cols.join(", "))
            .order("id", { ascending: false });
        if (error) throw new Error(error.message);
        rows = data || [];
    } else {
        rows = sqliteDb.prepare(`
            SELECT id, user_id, candidate_name, email, phone, exam_combination, role, active, created_at
            FROM candidates
            ORDER BY id DESC
        `).all() || [];
    }
    return rows
        .map(normalizeCandidate)
        .filter(r => r && String(r.role || "").trim().toLowerCase() === "sub-admin")
        .map((r, idx) => {
            const combo = r.examCombination || "Paper 1 - General Paper";
            const paperKey = /tamil|paper\s*2|paper2/i.test(combo) ? "paper2" : "paper1";
            return {
                sno: idx + 1,
                userId: r.user_id,
                name: r.candidate_name,
                email: r.email || "",
                phone: r.phone || "",
                examCombination: combo,
                paperKey,
                active: Number(r.active) === 1,
                createdAt: r.created_at || null
            };
        });
}

async function updateSubAdminPaper(userId, examCombination) {
    const cleanId = String(userId || "").trim();
    const cleanCombo = String(examCombination || "").trim() || "Paper 1 - General Paper";
    if (!cleanId) throw new Error("Sub-admin userId is required.");
    const existing = await findCandidateByUserId(cleanId);
    if (!existing || String(existing.role || "").trim().toLowerCase() !== "sub-admin") {
        throw new Error("Sub-admin account not found.");
    }
    if (isSupabase) {
        const [hasPhone, hasCombo] = await Promise.all([
            checkSupabaseHasPhone(),
            checkSupabaseHasExamCombo()
        ]);
        const updatePayload = {};
        if (hasCombo) {
            updatePayload.exam_combination = cleanCombo;
        } else {
            let encodedEmail = String(existing.email || "").trim();
            encodedEmail = `${encodedEmail}|combo:${cleanCombo}`;
            if (!hasPhone && existing.phone) {
                encodedEmail = `${encodedEmail}|tel:${existing.phone}`;
            }
            updatePayload.email = encodedEmail;
        }
        const { error } = await supabase
            .from("candidates")
            .update(updatePayload)
            .eq("user_id", existing.user_id);
        if (error) throw new Error(error.message);
    } else {
        sqliteDb.prepare("UPDATE candidates SET exam_combination = ? WHERE user_id = ?")
            .run(cleanCombo, existing.user_id);
    }
    return true;
}

async function deleteSubAdmin(userId) {
    const cleanId = String(userId || "").trim();
    if (!cleanId) throw new Error("Sub-admin userId is required.");
    const existing = await findCandidateByUserId(cleanId);
    if (!existing || String(existing.role || "").trim().toLowerCase() !== "sub-admin") {
        throw new Error("Sub-admin account not found.");
    }
    const cleanLower = existing.user_id.toLowerCase();
    const lockKey = `PROFILE_LOCK_${cleanLower}`;
    if (isSupabase) {
        const { error } = await supabase
            .from("candidates")
            .delete()
            .eq("user_id", existing.user_id);
        if (error) throw new Error(error.message);
        await supabase.from("question_sets").delete().in("id", [lockKey, `AVATAR_${cleanLower}`]);
    } else {
        sqliteDb.prepare("DELETE FROM candidates WHERE user_id = ?").run(existing.user_id);
        sqliteDb.prepare("DELETE FROM question_sets WHERE id IN (?, ?)").run(lockKey, `AVATAR_${cleanLower}`);
    }
    return true;
}

async function deleteRegisteredStudent(userId) {
    const cleanId = String(userId || "").trim();
    if (!cleanId) throw new Error("Student userId is required.");
    const cleanLower = cleanId.toLowerCase();
    const colonyKey = `COLONY_STATS_${cleanLower}`;
    const lockKey = `PROFILE_LOCK_${cleanLower}`;

    if (isSupabase) {
        const { error } = await supabase
            .from("candidates")
            .delete()
            .eq("user_id", cleanId)
            .neq("role", "Admin");
        if (error) throw new Error(error.message);

        await supabase.from("question_sets").delete().in("id", [colonyKey, lockKey]);
        try {
            await supabase.from("submissions").delete().eq("candidate_user_id", cleanId);
        } catch (_) {}
    } else {
        sqliteDb.prepare(`
            DELETE FROM candidates
            WHERE user_id = ? AND lower(coalesce(role, 'student')) != 'admin'
        `).run(cleanId);
        sqliteDb.prepare(`
            DELETE FROM question_sets
            WHERE lower(id) IN (?, ?)
        `).run(colonyKey.toLowerCase(), lockKey.toLowerCase());
        try {
            sqliteDb.prepare(`
                DELETE FROM submissions
                WHERE lower(candidate_user_id) = ?
            `).run(cleanLower);
        } catch (_) {}
    }
    return true;
}

async function isProfileLocked(userId) {
    const cleanId = String(userId || "").trim().toLowerCase();
    if (!cleanId) return true;
    const row = await getQuestionSetById(`PROFILE_LOCK_${cleanId}`);
    return Boolean(row);
}

async function lockAndSaveProfile(userId, { name, email, phone }) {
    const cleanId = String(userId || "").trim();
    const lockKey = `PROFILE_LOCK_${cleanId.toLowerCase()}`;
    if (isSupabase) {
        const [hasPhone, hasCombo] = await Promise.all([
            checkSupabaseHasPhone(),
            checkSupabaseHasExamCombo()
        ]);
        let encodedEmail = String(email || "").trim();
        if (!hasCombo) {
            const existing = await findCandidateByUserId(cleanId);
            if (existing && existing.examCombination) {
                encodedEmail = `${encodedEmail}|combo:${existing.examCombination}`;
            }
        }
        const updatePayload = { candidate_name: name };
        if (hasPhone) {
            updatePayload.phone = phone;
            updatePayload.email = encodedEmail;
        } else {
            updatePayload.email = phone ? `${encodedEmail}|tel:${phone}` : encodedEmail;
        }
        const { error } = await supabase
            .from("candidates")
            .update(updatePayload)
            .eq("user_id", cleanId);
        if (error) throw new Error(error.message);
    } else {
        sqliteDb.prepare(`
            UPDATE candidates SET candidate_name = ?, email = ?, phone = ? WHERE user_id = ?
        `).run(name, email, phone, cleanId);
    }
    try {
        await createQuestionSet({
            id: lockKey,
            title: `Profile Lock (${cleanId})`,
            subject: "System",
            duration: 0,
            status: "hidden",
            questionsJson: JSON.stringify({ locked: true, lockedAt: new Date().toISOString(), name, email, phone })
        });
    } catch (_) {}
    try {
        const statsKey = `COLONY_STATS_${cleanId.toLowerCase()}`;
        const existingStats = await getQuestionSetById(statsKey);
        if (existingStats && existingStats.questions_json) {
            const parsedStats = typeof existingStats.questions_json === "string"
                ? JSON.parse(existingStats.questions_json)
                : existingStats.questions_json;
            if (parsedStats && typeof parsedStats === "object") {
                parsedStats.name = name;
                const updatedJson = JSON.stringify(parsedStats);
                if (isSupabase) {
                    await supabase.from("question_sets").update({ questions_json: updatedJson }).eq("id", existingStats.id);
                } else {
                    sqliteDb.prepare("UPDATE question_sets SET questions_json = ? WHERE id = ?").run(updatedJson, existingStats.id);
                }
            }
        }
    } catch (_) {}
    return true;
}

async function recordColonyAttempt({ userId, userName, examId, paperId, strikeData }) {
    const cleanUid = String(userId || "").trim();
    const cleanPaper = paperId === "paper2" ? "paper2" : "paper1";
    const cleanExam = String(examId || "").trim().toUpperCase();
    if (!cleanUid || !cleanExam) return { isFirstAttempt: false, stats: null };

    const docId = `COLONY_STATS_${cleanUid}`;
    let payload = { userId: cleanUid, name: userName || cleanUid, attempts: {}, paper1: null, paper2: null };
    const existing = await getQuestionSetById(docId);
    if (existing && existing.questions_json) {
        try {
            const parsed = typeof existing.questions_json === "string"
                ? JSON.parse(existing.questions_json)
                : existing.questions_json;
            if (parsed && typeof parsed === "object") {
                payload = {
                    userId: cleanUid,
                    name: userName || parsed.name || cleanUid,
                    attempts: parsed.attempts || {},
                    paper1: parsed.paper1 || null,
                    paper2: parsed.paper2 || null
                };
            }
        } catch (_) {}
    }

    const attemptKey = `${cleanExam}::${cleanPaper}`;
    if (payload.attempts[attemptKey]) {
        return {
            isFirstAttempt: false,
            stats: payload[cleanPaper] || { totalStrikes: 0, examsCompleted: 0, avgStrike: 0, totalCorrect: 0, totalRemainingSec: 0 }
        };
    }

    const prev = payload[cleanPaper] || { totalStrikes: 0, examsCompleted: 0, avgStrike: 0, totalCorrect: 0, totalRemainingSec: 0 };
    const nextExams = (Number(prev.examsCompleted) || 0) + 1;
    const nextStrikes = Number(((Number(prev.totalStrikes) || 0) + (Number(strikeData.exactStrike) || 0)).toFixed(4));
    const nextCorrect = (Number(prev.totalCorrect) || 0) + (Number(strikeData.correct) || 0);
    const nextRemaining = (Number(prev.totalRemainingSec) || 0) + (Number(strikeData.remainingSec) || 0);
    const nextAvg = Number((nextStrikes / nextExams).toFixed(4));

    payload[cleanPaper] = {
        totalStrikes: nextStrikes,
        examsCompleted: nextExams,
        avgStrike: nextAvg,
        totalCorrect: nextCorrect,
        totalRemainingSec: nextRemaining
    };
    payload.attempts[attemptKey] = {
        ...strikeData,
        isFirstAttempt: true,
        submittedAt: Date.now()
    };

    if (existing) {
        if (isSupabase) {
            const { error } = await supabase
                .from("question_sets")
                .update({ questions_json: payload })
                .eq("id", existing.id);
            if (error) throw new Error(error.message);
        } else {
            sqliteDb.prepare("UPDATE question_sets SET questions_json = ? WHERE id = ?")
                .run(JSON.stringify(payload), existing.id);
        }
    } else {
        await createQuestionSet({
            id: docId,
            title: `Colony Stats (${cleanUid})`,
            subject: "System",
            duration: 0,
            status: "hidden",
            questionsJson: JSON.stringify(payload)
        });
    }

    return { isFirstAttempt: true, stats: payload[cleanPaper] };
}

async function listColonyLeaderboard(paperId) {
    const cleanPaper = paperId === "paper2" ? "paper2" : "paper1";
    let rows = [];
    const emailByUserId = new Map();
    const avatarByUserId = new Map();
    const avatarByEmail = new Map();
    if (isSupabase) {
        const [{ data, error }, { data: candRows }, { data: avatarRows }] = await Promise.all([
            supabase.from("question_sets").select("id, questions_json").ilike("id", "COLONY_STATS_%"),
            supabase.from("candidates").select("user_id, email"),
            supabase.from("question_sets").select("id, questions_json").ilike("id", "AVATAR_%")
        ]);
        if (!error && Array.isArray(data)) rows = data;
        if (Array.isArray(candRows)) {
            for (const c of candRows) {
                if (c && c.user_id) emailByUserId.set(String(c.user_id).trim().toLowerCase(), c.email || "");
            }
        }
        if (Array.isArray(avatarRows)) {
            for (const a of avatarRows) {
                try {
                    const p = typeof a.questions_json === "string" ? JSON.parse(a.questions_json) : a.questions_json;
                    const pic = String((p && p.picture) || "").trim();
                    if (!pic) continue;
                    const uid = String((p && p.userId) || "").trim().toLowerCase();
                    const em = String((p && p.email) || (String(a.id).toUpperCase().startsWith("AVATAR_EMAIL_") ? String(a.id).slice(13) : "")).trim().toLowerCase();
                    if (uid) avatarByUserId.set(uid, pic);
                    if (em) avatarByEmail.set(em, pic);
                } catch (_) {}
            }
        }
    } else {
        rows = sqliteDb.prepare(
            "SELECT id, questions_json FROM question_sets WHERE UPPER(id) LIKE 'COLONY_STATS_%'"
        ).all() || [];
        try {
            const candRows = sqliteDb.prepare("SELECT user_id, email FROM candidates").all() || [];
            for (const c of candRows) {
                if (c && c.user_id) emailByUserId.set(String(c.user_id).trim().toLowerCase(), c.email || "");
            }
        } catch (_) {}
        try {
            const avatarRows = sqliteDb.prepare(
                "SELECT id, questions_json FROM question_sets WHERE UPPER(id) LIKE 'AVATAR_%'"
            ).all() || [];
            for (const a of avatarRows) {
                try {
                    const p = typeof a.questions_json === "string" ? JSON.parse(a.questions_json) : a.questions_json;
                    const pic = String((p && p.picture) || "").trim();
                    if (!pic) continue;
                    const uid = String((p && p.userId) || "").trim().toLowerCase();
                    const em = String((p && p.email) || (String(a.id).toUpperCase().startsWith("AVATAR_EMAIL_") ? String(a.id).slice(13) : "")).trim().toLowerCase();
                    if (uid) avatarByUserId.set(uid, pic);
                    if (em) avatarByEmail.set(em, pic);
                } catch (_) {}
            }
        } catch (_) {}
    }

    const students = [];
    for (const row of rows) {
        try {
            const parsed = typeof row.questions_json === "string"
                ? JSON.parse(row.questions_json)
                : row.questions_json;
            const stats = parsed && parsed[cleanPaper];
            if (stats && Number(stats.examsCompleted) > 0) {
                const uid = parsed.userId || String(row.id).replace(/^COLONY_STATS_/i, "");
                const uidLower = String(uid).trim().toLowerCase();
                const email = String(emailByUserId.get(uidLower) || parsed.email || "").trim();
                const storedPic = avatarByUserId.get(uidLower) || avatarByEmail.get(email.toLowerCase()) || parsed.picture || "";
                students.push({
                    userId: uid,
                    name: parsed.name || parsed.userId || "Student",
                    picture: getEmailAvatarUrl(email, storedPic),
                    totalStrikes: Number(stats.totalStrikes) || 0,
                    examsCompleted: Number(stats.examsCompleted) || 0,
                    avgStrike: Number(stats.avgStrike) || 0,
                    totalCorrect: Number(stats.totalCorrect) || 0,
                    totalRemainingSec: Number(stats.totalRemainingSec) || 0
                });
            }
        } catch (_) {}
    }
    return students;
}

async function getPushAlertSubscribers(setId) {
    const pushId = `PUSH_${String(setId || "").trim()}`;
    const row = await getQuestionSetById(pushId);
    if (!row || !row.questions_json) return [];
    try {
        const parsed = typeof row.questions_json === "string"
            ? JSON.parse(row.questions_json)
            : row.questions_json;
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

async function savePushAlertSubscriber(setId, subscription, userId = "") {
    const cleanSetId = String(setId || "").trim();
    if (!cleanSetId || !subscription || !subscription.endpoint) return [];
    const pushId = `PUSH_${cleanSetId}`;
    const existing = await getPushAlertSubscribers(cleanSetId);
    const filtered = existing.filter(item => item && item.endpoint !== subscription.endpoint);
    filtered.push({
        endpoint: subscription.endpoint,
        keys: subscription.keys || {},
        userId: String(userId || ""),
        subscribedAt: new Date().toISOString()
    });
    const row = await getQuestionSetById(pushId);
    if (row) {
        await updateQuestionSetQuestions(pushId, filtered, filtered.length);
    } else {
        await createQuestionSet({
            id: pushId,
            title: `Push Alerts for ${cleanSetId}`,
            subject: "Push",
            fileName: "push.json",
            fileType: "json",
            questionsCount: filtered.length,
            duration: 0,
            status: "internal:push",
            questionsJson: filtered
        });
    }
    return filtered;
}

async function removePushAlertSubscriber(setId, endpoint) {
    const cleanSetId = String(setId || "").trim();
    if (!cleanSetId || !endpoint) return;
    const pushId = `PUSH_${cleanSetId}`;
    const existing = await getPushAlertSubscribers(cleanSetId);
    const remaining = existing.filter(item => item && item.endpoint !== endpoint);
    if (remaining.length === 0) {
        await deleteQuestionSet(pushId).catch(() => {});
    } else {
        await updateQuestionSetQuestions(pushId, remaining, remaining.length);
    }
}

async function clearPushAlertSubscribers(setId) {
    const pushId = `PUSH_${String(setId || "").trim()}`;
    await deleteQuestionSet(pushId).catch(() => {});
}

function classifyPaperStream(raw) {
    const s = String(raw || "").toLowerCase();
    return /paper\s*2|tamil/i.test(s) ? "paper2" : "paper1";
}

function isRealStudentCandidate(row) {
    const role = String(row.role || "Student").trim().toLowerCase();
    const uid = String(row.user_id || row.userId || "").trim().toLowerCase();
    const email = String(row.email || "").trim().toLowerCase();
    if (role === "admin" || role === "master admin" || role === "check") return false;
    if (uid === "check" || email.startsWith("trail@gmail.com")) return false;
    return true;
}

function toIstDateKey(tsMs) {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const d = new Date(tsMs + istOffsetMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function formatShortDateLabel(dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[(m - 1) % 12]} ${d}`;
}

function calcPctDelta(curr, prev) {
    if (prev > 0) return Number((((curr - prev) / prev) * 100).toFixed(1));
    if (curr > 0) return 100.0;
    return 0.0;
}

let analyticsRawCache = null;
let analyticsRawCacheAt = 0;
let analyticsSnapshotPromise = null;
const ANALYTICS_CACHE_TTL_MS = 45 * 1000;

const STUDENT_ACTIVITY_DOC_ID = "ACTIVITY_STUDENT_LOGINS";

async function getStudentLoginActivities() {
    try {
        const row = await getQuestionSetById(STUDENT_ACTIVITY_DOC_ID);
        if (!row || !row.questions_json) return [];
        const parsed = typeof row.questions_json === "string"
            ? JSON.parse(row.questions_json)
            : row.questions_json;
        return Array.isArray(parsed && parsed.events) ? parsed.events : [];
    } catch (_) {
        return [];
    }
}

const LOGIN_ACTIVITY_COOLDOWN_MS = 15 * 60 * 1000;
const recentLoginActivityCache = new Map();

async function recordStudentLoginActivity({ userId, examCombination } = {}) {
    const cleanUid = String(userId || "").trim().toLowerCase();
    if (!cleanUid) return false;
    const now = Date.now();
    const lastCached = recentLoginActivityCache.get(cleanUid) || 0;
    if (now - lastCached < LOGIN_ACTIVITY_COOLDOWN_MS) return false;
    recentLoginActivityCache.set(cleanUid, now);
    const stream = classifyPaperStream(examCombination);
    try {
        const existing = await getQuestionSetById(STUDENT_ACTIVITY_DOC_ID);
        let events = [];
        if (existing && existing.questions_json) {
            const parsed = typeof existing.questions_json === "string"
                ? JSON.parse(existing.questions_json)
                : existing.questions_json;
            if (Array.isArray(parsed && parsed.events)) events = parsed.events;
        }
        const cutoffMs = now - 120 * 24 * 60 * 60 * 1000;
        events = events.filter(e => e && Number(e.ts) >= cutoffMs);
        const hasRecentPersisted = events.some(
            e => e && String(e.userId || "").trim().toLowerCase() === cleanUid && (now - Number(e.ts || 0)) < LOGIN_ACTIVITY_COOLDOWN_MS
        );
        if (hasRecentPersisted) return false;
        events.push({ userId: cleanUid, stream, ts: now });
        if (events.length > 5000) events = events.slice(-5000);
        const payload = { events, updatedAt: now };

        if (existing) {
            if (isSupabase) {
                await supabase
                    .from("question_sets")
                    .update({ questions_json: payload })
                    .eq("id", existing.id);
            } else {
                sqliteDb.prepare("UPDATE question_sets SET questions_json = ? WHERE id = ?")
                    .run(JSON.stringify(payload), existing.id);
            }
        } else {
            await createQuestionSet({
                id: STUDENT_ACTIVITY_DOC_ID,
                title: "Student Login Activity Log",
                subject: "System",
                duration: 0,
                status: "hidden",
                questionsJson: payload
            });
        }
        analyticsRawCache = null;
        return true;
    } catch (_) {
        return false;
    }
}

const EXAM_ENTRIES_DOC_ID = "ACTIVITY_EXAM_ENTRIES";
const EXAM_ENTRY_COOLDOWN_MS = 2 * 60 * 1000;
const recentExamEntryCache = new Map();

async function getStudentExamEntries() {
    try {
        const row = await getQuestionSetById(EXAM_ENTRIES_DOC_ID);
        if (!row || !row.questions_json) return [];
        const parsed = typeof row.questions_json === "string"
            ? JSON.parse(row.questions_json)
            : row.questions_json;
        return Array.isArray(parsed && parsed.events) ? parsed.events : [];
    } catch (_) {
        return [];
    }
}

async function recordStudentExamEntry({ userId, testId, subject, examCombination } = {}) {
    const cleanUid = String(userId || "").trim().toLowerCase();
    const cleanTid = String(testId || "").trim().toUpperCase();
    if (!cleanUid || !cleanTid) return false;
    const now = Date.now();
    const cacheKey = `${cleanUid}::${cleanTid}`;
    const lastCached = recentExamEntryCache.get(cacheKey) || 0;
    if (now - lastCached < EXAM_ENTRY_COOLDOWN_MS) return false;
    recentExamEntryCache.set(cacheKey, now);
    const stream = subject ? classifyPaperStream(subject) : classifyPaperStream(examCombination);
    try {
        const existing = await getQuestionSetById(EXAM_ENTRIES_DOC_ID);
        let events = [];
        if (existing && existing.questions_json) {
            const parsed = typeof existing.questions_json === "string"
                ? JSON.parse(existing.questions_json)
                : existing.questions_json;
            if (Array.isArray(parsed && parsed.events)) events = parsed.events;
        }
        const cutoffMs = now - 120 * 24 * 60 * 60 * 1000;
        events = events.filter(e => e && Number(e.ts) >= cutoffMs);
        const hasRecentPersisted = events.some(
            e => e
                && String(e.userId || "").trim().toLowerCase() === cleanUid
                && String(e.testId || "").trim().toUpperCase() === cleanTid
                && (now - Number(e.ts || 0)) < EXAM_ENTRY_COOLDOWN_MS
        );
        if (hasRecentPersisted) return false;
        events.push({ userId: cleanUid, testId: cleanTid, stream, ts: now });
        if (events.length > 5000) events = events.slice(-5000);
        const payload = { events, updatedAt: now };

        if (existing) {
            if (isSupabase) {
                await supabase
                    .from("question_sets")
                    .update({ questions_json: payload })
                    .eq("id", existing.id);
            } else {
                sqliteDb.prepare("UPDATE question_sets SET questions_json = ? WHERE id = ?")
                    .run(JSON.stringify(payload), existing.id);
            }
        } else {
            await createQuestionSet({
                id: EXAM_ENTRIES_DOC_ID,
                title: "Student Exam Entries Log",
                subject: "System",
                duration: 0,
                status: "hidden",
                questionsJson: payload
            });
        }
        analyticsRawCache = null;
        return true;
    } catch (_) {
        return false;
    }
}

async function loadAnalyticsSnapshot(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && analyticsRawCache && (now - analyticsRawCacheAt) < ANALYTICS_CACHE_TTL_MS) {
        return analyticsRawCache;
    }
    if (!forceRefresh && analyticsSnapshotPromise) {
        return analyticsSnapshotPromise;
    }

    analyticsSnapshotPromise = (async () => {
        const [registeredStudents, allSets, rawAttempts, colonyRows, loginEvents, examEntryEvents] = await Promise.all([
            listRegisteredStudents(),
            listQuestionSets(),
            (async () => {
                if (isSupabase) {
                    try {
                        const { data: attData, error: attErr } = await supabase
                            .from("exam_attempts")
                            .select("*");
                        return !attErr && Array.isArray(attData) ? attData : [];
                    } catch (_) {
                        return [];
                    }
                }
                try {
                    return sqliteDb.prepare("SELECT * FROM exam_attempts").all() || [];
                } catch (_) {
                    return [];
                }
            })(),
            (async () => {
                if (isSupabase) {
                    try {
                        const { data: cData, error: cErr } = await supabase
                            .from("question_sets")
                            .select("id, questions_json, created_at")
                            .ilike("id", "COLONY_STATS_%");
                        return !cErr && Array.isArray(cData) ? cData : [];
                    } catch (_) {
                        return [];
                    }
                }
                try {
                    return sqliteDb.prepare("SELECT id, questions_json, created_at FROM question_sets WHERE UPPER(id) LIKE 'COLONY_STATS_%'").all() || [];
                } catch (_) {
                    return [];
                }
            })(),
            getStudentLoginActivities(),
            getStudentExamEntries()
        ]);

        const validSets = (allSets || []).filter(s => {
            const id = String(s.id || "");
            const st = String(s.status || "").toLowerCase();
            return !id.startsWith("COLONY_") && !id.startsWith("PROFILE_LOCK_") && !id.startsWith("PUSH_") && st !== "hidden";
        }).sort((a, b) => String(a.id || "").localeCompare(String(b.id || ""), undefined, { numeric: true, sensitivity: "base" }));

        const setSubjectMap = new Map(validSets.map(s => [String(s.id || "").toUpperCase(), s.subject || "General Paper"]));

        const allStudents = (registeredStudents || [])
            .filter(s => {
                const uid = String(s.userId || "").trim().toLowerCase();
                const email = String(s.email || "").trim().toLowerCase();
                if (uid === "check" || email.startsWith("trail@gmail.com")) return false;
                return true;
            })
            .map(s => {
                const createdMs = Date.parse(s.createdAt || "") || 0;
                const stream = classifyPaperStream(s.examCombination);
                return {
                    userId: String(s.userId || "").trim(),
                    stream,
                    createdMs,
                    dateKey: createdMs ? toIstDateKey(createdMs) : ""
                };
            });

        const studentMap = new Map(allStudents.map(s => [s.userId.toLowerCase(), s]));
        const attemptSeenKeys = new Set();
        const allStudentAttempts = [];

        rawAttempts.forEach(a => {
            const uid = String(a.candidate_user_id || "").trim().toLowerCase();
            const cand = studentMap.get(uid);
            if (!cand) return;
            const tid = String(a.test_id || "").trim().toUpperCase();
            const subMs = Date.parse(a.submitted_at || "") || 0;
            const subjStr = a.subject || setSubjectMap.get(tid) || "";
            const attStream = subjStr ? classifyPaperStream(subjStr) : cand.stream;
            attemptSeenKeys.add(`${uid}::${tid}`);
            allStudentAttempts.push({
                userId: uid,
                testId: tid,
                stream: attStream,
                subMs,
                dateKey: subMs ? toIstDateKey(subMs) : ""
            });
        });

        // Parse COLONY_STATS_ attempts (stored as payload.attempts = { "SET02::paper1": { submittedAt, ... } })
        (colonyRows || []).forEach(cs => {
            try {
                let payload = cs.questions_json;
                if (typeof payload === "string") payload = JSON.parse(payload);
                if (payload && typeof payload === "object" && !Array.isArray(payload) && !payload.attempts && payload["0"] !== undefined) {
                    const joined = Object.keys(payload).filter(k => /^\d+$/.test(k)).sort((a, b) => Number(a) - Number(b)).map(k => payload[k]).join("");
                    payload = JSON.parse(joined);
                }
                if (!payload || typeof payload !== "object" || Array.isArray(payload)) return;
                const uid = String(payload.userId || String(cs.id || "").replace(/^COLONY_STATS_/i, "")).trim().toLowerCase();
                const cand = studentMap.get(uid);
                if (!cand) return;

                const attemptsObj = payload.attempts && typeof payload.attempts === "object" ? payload.attempts : null;
                if (attemptsObj) {
                    Object.entries(attemptsObj).forEach(([attemptKey, meta]) => {
                        const [rawTid, rawPaper] = String(attemptKey || "").split("::");
                        const tid = String(rawTid || "").trim().toUpperCase();
                        if (!tid) return;
                        if (attemptSeenKeys.has(`${uid}::${tid}`)) return;
                        attemptSeenKeys.add(`${uid}::${tid}`);
                        const subMs = Number(meta && meta.submittedAt) || Date.parse(payload.updatedAt || cs.created_at || "") || 0;
                        const subjStr = setSubjectMap.get(tid) || "";
                        const attStream = (rawPaper === "paper1" || rawPaper === "paper2")
                            ? rawPaper
                            : (subjStr ? classifyPaperStream(subjStr) : cand.stream);
                        allStudentAttempts.push({
                            userId: uid,
                            testId: tid,
                            stream: attStream,
                            subMs,
                            dateKey: subMs ? toIstDateKey(subMs) : ""
                        });
                    });
                }

                const seenTests = Array.isArray(payload.attemptedTests) ? payload.attemptedTests : [];
                const fallbackMs = Date.parse(payload.updatedAt || cs.created_at || "") || 0;
                seenTests.forEach(tidRaw => {
                    const tid = String(tidRaw || "").trim().toUpperCase();
                    if (!tid || attemptSeenKeys.has(`${uid}::${tid}`)) return;
                    attemptSeenKeys.add(`${uid}::${tid}`);
                    const subjStr = setSubjectMap.get(tid) || "";
                    const attStream = subjStr ? classifyPaperStream(subjStr) : cand.stream;
                    allStudentAttempts.push({
                        userId: uid,
                        testId: tid,
                        stream: attStream,
                        subMs: fallbackMs,
                        dateKey: fallbackMs ? toIstDateKey(fallbackMs) : ""
                    });
                });
            } catch (_) {}
        });

        const loginActivities = (loginEvents || []).map(ev => {
            const ts = Number(ev && ev.ts) || 0;
            const uid = String((ev && ev.userId) || "").trim().toLowerCase();
            const cand = studentMap.get(uid);
            const stream = (ev && (ev.stream === "paper1" || ev.stream === "paper2"))
                ? ev.stream
                : (cand ? cand.stream : "paper1");
            return {
                userId: uid,
                stream,
                ts,
                dateKey: ts ? toIstDateKey(ts) : ""
            };
        }).filter(ev => ev.ts > 0);

        const allExamEntries = (examEntryEvents || []).map(ev => {
            const ts = Number(ev && ev.ts) || 0;
            const uid = String((ev && ev.userId) || "").trim().toLowerCase();
            const tid = String((ev && ev.testId) || "").trim().toUpperCase();
            const cand = studentMap.get(uid);
            if (!cand || !tid || !ts) return null;
            const subjStr = setSubjectMap.get(tid) || "";
            const stream = (ev && (ev.stream === "paper1" || ev.stream === "paper2"))
                ? ev.stream
                : (subjStr ? classifyPaperStream(subjStr) : cand.stream);
            return {
                userId: uid,
                testId: tid,
                stream,
                ts,
                dateKey: toIstDateKey(ts)
            };
        }).filter(Boolean);

        const snapshot = { validSets, allStudents, allStudentAttempts, allExamEntries, loginActivities };
        analyticsRawCache = snapshot;
        analyticsRawCacheAt = Date.now();
        return snapshot;
    })();

    try {
        return await analyticsSnapshotPromise;
    } finally {
        analyticsSnapshotPromise = null;
    }
}

async function getAnalyticsData({ rangeDays = "all", paper = "all", partPaper = "paper1", testId = "all", forceRefresh = false } = {}) {
    const allowedRanges = [1, 7, 30, 90];
    const normalizedRange = String(rangeDays).toLowerCase() === "today" ? 1 : rangeDays;
    const isAllTime = String(normalizedRange).toLowerCase() === "all" || !allowedRanges.includes(Number(normalizedRange));
    const N = isAllTime ? "all" : Number(normalizedRange);
    const paperFilter = ["paper1", "paper2"].includes(String(paper).toLowerCase())
        ? String(paper).toLowerCase()
        : "all";
    const partPaperFilter = ["paper1", "paper2"].includes(String(partPaper).toLowerCase())
        ? String(partPaper).toLowerCase()
        : "paper1";
    const testFilter = String(testId || "all").trim();
    const testFilterUpper = testFilter.toUpperCase();

    const { validSets, allStudents, allStudentAttempts, allExamEntries = [], loginActivities = [] } = await loadAnalyticsSnapshot(forceRefresh);

    const filteredStudents = paperFilter === "all"
        ? allStudents
        : allStudents.filter(s => s.stream === paperFilter);

    const filteredAttempts = paperFilter === "all"
        ? allStudentAttempts
        : allStudentAttempts.filter(a => a.stream === paperFilter);

    const filteredEntries = paperFilter === "all"
        ? allExamEntries
        : allExamEntries.filter(e => e.stream === paperFilter);

    // Build exact N-day Current vs Previous windows (or full All-Time span) in IST
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const todayKey = toIstDateKey(nowMs);
    const yesterdayKey = toIstDateKey(nowMs - dayMs);

    const currentKeys = [];
    const previousKeys = [];
    if (isAllTime) {
        const allTimestamps = [
            ...allStudents.map(s => s.createdMs).filter(Boolean),
            ...allStudentAttempts.map(a => a.subMs).filter(Boolean)
        ];
        const earliestMs = allTimestamps.length ? Math.min(...allTimestamps) : (nowMs - 13 * dayMs);
        const spanDays = Math.min(365, Math.max(14, Math.ceil((nowMs - earliestMs) / dayMs) + 1));
        for (let i = spanDays - 1; i >= 0; i--) {
            currentKeys.push(toIstDateKey(nowMs - i * dayMs));
        }
    } else {
        for (let i = N - 1; i >= 0; i--) {
            currentKeys.push(toIstDateKey(nowMs - i * dayMs));
            previousKeys.push(toIstDateKey(nowMs - (i + N) * dayMs));
        }
    }
    const currentSet = new Set(currentKeys);
    const previousSet = new Set(previousKeys);
    const inRange = (dk) => (isAllTime ? Boolean(dk) : Boolean(dk && currentSet.has(dk)));
    const last7Keys = currentKeys.slice(-7);
    const last30Keys = [];
    for (let i = 29; i >= 0; i--) last30Keys.push(toIstDateKey(nowMs - i * dayMs));

    // Count registrations per dayKey
    const regByDayAll = new Map();
    const regByDayFiltered = new Map();
    const regByDayP1 = new Map();
    const regByDayP2 = new Map();
    allStudents.forEach(s => {
        if (!s.dateKey) return;
        regByDayAll.set(s.dateKey, (regByDayAll.get(s.dateKey) || 0) + 1);
        if (s.stream === "paper1") regByDayP1.set(s.dateKey, (regByDayP1.get(s.dateKey) || 0) + 1);
        else regByDayP2.set(s.dateKey, (regByDayP2.get(s.dateKey) || 0) + 1);
    });
    filteredStudents.forEach(s => {
        if (!s.dateKey) return;
        regByDayFiltered.set(s.dateKey, (regByDayFiltered.get(s.dateKey) || 0) + 1);
    });

    const sumKeys = (map, keys) => keys.reduce((acc, k) => acc + (map.get(k) || 0), 0);

    const currentSeries = currentKeys.map(k => regByDayFiltered.get(k) || 0);
    const previousSeries = isAllTime ? [] : previousKeys.map(k => regByDayFiltered.get(k) || 0);

    const rangeStudents = isAllTime ? filteredStudents : filteredStudents.filter(s => inRange(s.dateKey));
    const rangeAttempts = isAllTime ? filteredAttempts : filteredAttempts.filter(a => inRange(a.dateKey));

    const currRegTotal = isAllTime ? rangeStudents.length : sumKeys(regByDayFiltered, currentKeys);
    const prevRegTotal = isAllTime ? 0 : sumKeys(regByDayFiltered, previousKeys);

    const todayNew = regByDayFiltered.get(todayKey) || 0;
    const yesterdayNew = regByDayFiltered.get(yesterdayKey) || 0;

    const p1All = allStudents.filter(s => s.stream === "paper1").length;
    const p2All = allStudents.filter(s => s.stream === "paper2").length;
    const p1Curr = isAllTime ? p1All : sumKeys(regByDayP1, currentKeys);
    const p1Prev = isAllTime ? 0 : sumKeys(regByDayP1, previousKeys);
    const p2Curr = isAllTime ? p2All : sumKeys(regByDayP2, currentKeys);
    const p2Prev = isAllTime ? 0 : sumKeys(regByDayP2, previousKeys);

    // Attempts (entered OR completed) & Completed (submitted) in Current vs Previous window
    const completedCurrUsers = new Set();
    const completedPrevUsers = new Set();
    const attCurrUsers = new Set();
    const attPrevUsers = new Set();
    const attUsersByDay = new Map();

    filteredAttempts.forEach(a => {
        if (inRange(a.dateKey)) {
            completedCurrUsers.add(a.userId);
            attCurrUsers.add(a.userId);
        } else if (!isAllTime && previousSet.has(a.dateKey)) {
            completedPrevUsers.add(a.userId);
            attPrevUsers.add(a.userId);
        }
        if (a.dateKey) {
            if (!attUsersByDay.has(a.dateKey)) attUsersByDay.set(a.dateKey, new Set());
            attUsersByDay.get(a.dateKey).add(a.userId);
        }
    });

    filteredEntries.forEach(e => {
        if (inRange(e.dateKey)) attCurrUsers.add(e.userId);
        else if (!isAllTime && previousSet.has(e.dateKey)) attPrevUsers.add(e.userId);
        if (e.dateKey) {
            if (!attUsersByDay.has(e.dateKey)) attUsersByDay.set(e.dateKey, new Set());
            attUsersByDay.get(e.dateKey).add(e.userId);
        }
    });

    // Active Students = registered students who entered/attended at least one question set in the selected period
    const activeCurrUsers = new Set(attCurrUsers);
    const activePrevUsers = new Set(attPrevUsers);

    const sparkKeys = currentKeys.slice(-14);
    const sparkTotal = sparkKeys.map(k => regByDayFiltered.get(k) || 0);
    const sparkToday = last7Keys.map(k => regByDayFiltered.get(k) || 0);
    const sparkP1 = sparkKeys.map(k => regByDayP1.get(k) || 0);
    const sparkP2 = sparkKeys.map(k => regByDayP2.get(k) || 0);
    const sparkAttempts = sparkKeys.map(k => (attUsersByDay.get(k) ? attUsersByDay.get(k).size : 0));
    const sparkActive = sparkKeys.map(k => (attUsersByDay.get(k) ? attUsersByDay.get(k).size : 0));

    // Paper-wise & Mock Test Participation Breakdown scoped to selected time period & testFilter
    const p1RangeStudents = allStudents.filter(s => s.stream === "paper1" && (isAllTime || inRange(s.dateKey)));
    const p2RangeStudents = allStudents.filter(s => s.stream === "paper2" && (isAllTime || inRange(s.dateKey)));
    const p1AttemptUsers = new Set();
    const p2AttemptUsers = new Set();
    const p1CompletedUsers = new Set();
    const p2CompletedUsers = new Set();
    const partAttemptUsers = new Set();
    const partCompletedUsers = new Set();

    if (testFilter === "all") {
        // For "All Tests", count only students who attempted/completed ALL live exams in their paper stream
        const p1SetIds = new Set();
        const p2SetIds = new Set();
        validSets.forEach(s => {
            const st = String(s.status || "").toLowerCase();
            if (st === "testing" || st === "scheduled" || st === "hidden") return;
            const tid = String(s.id || "").trim().toUpperCase();
            if (!tid) return;
            const subj = String(s.subject || "").trim().toLowerCase();
            if (!subj || subj === "all" || subj.includes("all")) {
                p1SetIds.add(tid);
                p2SetIds.add(tid);
            } else if (classifyPaperStream(subj) === "paper2") {
                p2SetIds.add(tid);
            } else {
                p1SetIds.add(tid);
            }
        });

        const userAttemptedSets = new Map();
        const userCompletedSets = new Map();
        allStudentAttempts
            .filter(a => isAllTime || inRange(a.dateKey))
            .forEach(a => {
                if (!userCompletedSets.has(a.userId)) userCompletedSets.set(a.userId, new Set());
                userCompletedSets.get(a.userId).add(a.testId);
                if (!userAttemptedSets.has(a.userId)) userAttemptedSets.set(a.userId, new Set());
                userAttemptedSets.get(a.userId).add(a.testId);
            });
        allExamEntries
            .filter(e => isAllTime || inRange(e.dateKey))
            .forEach(e => {
                if (!userAttemptedSets.has(e.userId)) userAttemptedSets.set(e.userId, new Set());
                userAttemptedSets.get(e.userId).add(e.testId);
            });

        const hasAllSets = (uid, requiredSetIds, map) => {
            if (!requiredSetIds.size) return false;
            const got = map.get(uid);
            if (!got || got.size < requiredSetIds.size) return false;
            for (const tid of requiredSetIds) {
                if (!got.has(tid)) return false;
            }
            return true;
        };

        p1RangeStudents.forEach(s => {
            const uid = s.userId.toLowerCase();
            if (hasAllSets(uid, p1SetIds, userAttemptedSets)) p1AttemptUsers.add(uid);
            if (hasAllSets(uid, p1SetIds, userCompletedSets)) p1CompletedUsers.add(uid);
        });
        p2RangeStudents.forEach(s => {
            const uid = s.userId.toLowerCase();
            if (hasAllSets(uid, p2SetIds, userAttemptedSets)) p2AttemptUsers.add(uid);
            if (hasAllSets(uid, p2SetIds, userCompletedSets)) p2CompletedUsers.add(uid);
        });
        const partStudents = partPaperFilter === "paper2" ? p2RangeStudents : p1RangeStudents;
        const partReqSets = partPaperFilter === "paper2" ? p2SetIds : p1SetIds;
        partStudents.forEach(s => {
            const uid = s.userId.toLowerCase();
            if (hasAllSets(uid, partReqSets, userAttemptedSets)) partAttemptUsers.add(uid);
            if (hasAllSets(uid, partReqSets, userCompletedSets)) partCompletedUsers.add(uid);
        });
    } else {
        allStudentAttempts
            .filter(a => (isAllTime || inRange(a.dateKey)) && a.testId === testFilterUpper)
            .forEach(a => {
                if (a.stream === "paper1") {
                    p1CompletedUsers.add(a.userId);
                    p1AttemptUsers.add(a.userId);
                } else {
                    p2CompletedUsers.add(a.userId);
                    p2AttemptUsers.add(a.userId);
                }
                if (a.stream === partPaperFilter) {
                    partCompletedUsers.add(a.userId);
                    partAttemptUsers.add(a.userId);
                }
            });
        allExamEntries
            .filter(e => (isAllTime || inRange(e.dateKey)) && e.testId === testFilterUpper)
            .forEach(e => {
                if (e.stream === "paper1") p1AttemptUsers.add(e.userId);
                else p2AttemptUsers.add(e.userId);
                if (e.stream === partPaperFilter) partAttemptUsers.add(e.userId);
            });
    }

    const p1NotAttempted = p1RangeStudents.filter(s => !p1AttemptUsers.has(s.userId.toLowerCase())).length;
    const p2NotAttempted = p2RangeStudents.filter(s => !p2AttemptUsers.has(s.userId.toLowerCase())).length;

    const totalRangeStudents = rangeStudents.length;
    const attemptsUnique = attCurrUsers.size;
    const completedUnique = completedCurrUsers.size;
    const notAttemptedCount = rangeStudents.filter(s => !attCurrUsers.has(s.userId.toLowerCase())).length;
    const attemptedRangeStudents = Math.max(0, totalRangeStudents - notAttemptedCount);
    const participationRatePct = totalRangeStudents > 0
        ? Number(((attemptedRangeStudents / totalRangeStudents) * 100).toFixed(1))
        : 0.0;

    const partRangeStudents = partPaperFilter === "paper2" ? p2RangeStudents : p1RangeStudents;
    const partTotalRegistered = partRangeStudents.length;
    const partAttemptsUnique = partAttemptUsers.size;
    const partCompletedUnique = partCompletedUsers.size;
    const partNotAttemptedCount = partRangeStudents.filter(s => !partAttemptUsers.has(s.userId.toLowerCase())).length;
    const partAttemptedRangeStudents = Math.max(0, partTotalRegistered - partNotAttemptedCount);
    const partParticipationRatePct = partTotalRegistered > 0
        ? Number(((partAttemptedRangeStudents / partTotalRegistered) * 100).toFixed(1))
        : 0.0;

    // Advanced Analytics: Hourly Registrations (24h IST), Day-wise Registrations (Mon - Sun), Active Days (last 14 days)
    const hourlyBuckets = Array.from({ length: 24 }, (_, h) => {
        const label = h === 0 ? "12AM" : h === 12 ? "12PM" : h > 12 ? `${h - 12}PM` : `${h}AM`;
        return { hour: h, label, count: 0 };
    });
    const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const dayWiseBuckets = dayLabels.map(label => ({ label, count: 0 }));

    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    rangeStudents.forEach(s => {
        if (!s.createdMs) return;
        const d = new Date(s.createdMs + istOffsetMs);
        const hr = d.getUTCHours();
        if (hr >= 0 && hr <= 23) {
            hourlyBuckets[hr].count++;
        }
        const dow = (d.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
        dayWiseBuckets[dow].count++;
    });

    const activeDaysBuckets = currentKeys.map(k => ({
        label: formatShortDateLabel(k),
        count: regByDayFiltered.get(k) || 0
    }));

    const showP1 = paperFilter === "all" || paperFilter === "paper1";
    const showP2 = paperFilter === "all" || paperFilter === "paper2";
    const splitBaseTotal = totalRangeStudents;
    const p1SplitCount = showP1 ? p1Curr : 0;
    const p2SplitCount = showP2 ? p2Curr : 0;
    const p1Pct = splitBaseTotal > 0 ? Number(((p1SplitCount / splitBaseTotal) * 100).toFixed(1)) : 0;
    const p2Pct = splitBaseTotal > 0 ? Number(((p2SplitCount / splitBaseTotal) * 100).toFixed(1)) : 0;

    const filteredTestOptions = validSets
        .map((s, idx) => ({
            id: s.id,
            title: s.title,
            subject: s.subject || "General Paper",
            stream: classifyPaperStream(s.subject),
            isAllSubject: /^all$/i.test(String(s.subject || "").trim()),
            seqNum: idx + 1
        }))
        .filter(t => t.isAllSubject || t.stream === partPaperFilter);

    const actHourlyBuckets = Array.from({ length: 24 }, (_, h) => {
        const label = h === 0 ? "12AM" : h === 12 ? "12PM" : h > 12 ? `${h - 12}PM` : `${h}AM`;
        return { hour: h, label, count: 0 };
    });
    // Group login events per (userId, dateKey): multiple logins by the same student
    // on the same day count once, placed at their rounded average IST hour for that day.
    const actUserDayMap = new Map();
    const filteredLoginEvents = (loginActivities || []).filter(ev => {
        if (paperFilter !== "all" && ev.stream !== paperFilter) return false;
        return isAllTime ? Boolean(ev.dateKey) : inRange(ev.dateKey);
    });
    filteredLoginEvents.forEach(ev => {
        if (!ev.userId || !ev.dateKey) return;
        const d = new Date(ev.ts + istOffsetMs);
        const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
        const key = `${ev.userId}::${ev.dateKey}`;
        if (!actUserDayMap.has(key)) {
            actUserDayMap.set(key, { dateKey: ev.dateKey, sumMins: 0, count: 0 });
        }
        const entry = actUserDayMap.get(key);
        entry.sumMins += mins;
        entry.count++;
    });

    const actByDayMap = new Map();
    actUserDayMap.forEach(({ dateKey, sumMins, count }) => {
        const avgHour = Math.min(23, Math.max(0, Math.round((sumMins / count) / 60)));
        actHourlyBuckets[avgHour].count++;
        actByDayMap.set(dateKey, (actByDayMap.get(dateKey) || 0) + 1);
    });
    const actDailyBuckets = currentKeys.map(k => ({
        label: formatShortDateLabel(k),
        count: actByDayMap.get(k) || 0
    }));

    return {
        rangeDays: N,
        isAllTime,
        paper: paperFilter,
        partPaper: partPaperFilter,
        testId: testFilter,
        kpis: {
            totalRegistered: { value: totalRangeStudents, delta: isAllTime ? null : calcPctDelta(currRegTotal, prevRegTotal), sparkline: sparkTotal },
            todayRegistrations: { value: todayNew, delta: isAllTime ? null : calcPctDelta(todayNew, yesterdayNew), sparkline: sparkToday },
            paper1Registrations: { value: showP1 ? p1Curr : 0, delta: isAllTime ? null : (showP1 ? calcPctDelta(p1Curr, p1Prev) : 0), sparkline: showP1 ? sparkP1 : [0, 0], hidden: !showP1 },
            paper2Registrations: { value: showP2 ? p2Curr : 0, delta: isAllTime ? null : (showP2 ? calcPctDelta(p2Curr, p2Prev) : 0), sparkline: showP2 ? sparkP2 : [0, 0], hidden: !showP2 },
            studentsAttempted: { value: attemptsUnique, delta: isAllTime ? null : calcPctDelta(attCurrUsers.size, attPrevUsers.size), sparkline: sparkAttempts },
            activeStudents: { value: activeCurrUsers.size, delta: isAllTime ? null : calcPctDelta(activeCurrUsers.size, activePrevUsers.size), sparkline: sparkActive }
        },
        registrationTrend: {
            rangeDays: N,
            isAllTime,
            labels: currentKeys.map(formatShortDateLabel),
            rawKeys: currentKeys,
            currentSeries,
            previousSeries
        },
        paperSplit: {
            total: splitBaseTotal,
            paper1: {
                visible: showP1,
                total: p1SplitCount,
                pct: p1Pct,
                daily: showP1 ? (regByDayP1.get(todayKey) || 0) : 0,
                weekly: showP1 ? sumKeys(regByDayP1, last7Keys) : 0,
                monthly: showP1 ? sumKeys(regByDayP1, last30Keys) : 0
            },
            paper2: {
                visible: showP2,
                total: p2SplitCount,
                pct: p2Pct,
                daily: showP2 ? (regByDayP2.get(todayKey) || 0) : 0,
                weekly: showP2 ? sumKeys(regByDayP2, last7Keys) : 0,
                monthly: showP2 ? sumKeys(regByDayP2, last30Keys) : 0
            }
        },
        participation: {
            registered: partTotalRegistered,
            attempts: partAttemptsUnique,
            completed: partCompletedUnique,
            notAttempted: partNotAttemptedCount,
            ratePct: partParticipationRatePct,
            paper1: {
                visible: partPaperFilter === "paper1",
                registrations: partPaperFilter === "paper1" ? p1RangeStudents.length : 0,
                attempts: partPaperFilter === "paper1" ? p1AttemptUsers.size : 0,
                completed: partPaperFilter === "paper1" ? p1CompletedUsers.size : 0,
                notAttempted: partPaperFilter === "paper1" ? p1NotAttempted : 0
            },
            paper2: {
                visible: partPaperFilter === "paper2",
                registrations: partPaperFilter === "paper2" ? p2RangeStudents.length : 0,
                attempts: partPaperFilter === "paper2" ? p2AttemptUsers.size : 0,
                completed: partPaperFilter === "paper2" ? p2CompletedUsers.size : 0,
                notAttempted: partPaperFilter === "paper2" ? p2NotAttempted : 0
            }
        },
        advanced: {
            hourly: hourlyBuckets,
            dayWise: dayWiseBuckets,
            activeDays: activeDaysBuckets
        },
        studentActivity: {
            hourly: actHourlyBuckets,
            daily: actDailyBuckets,
            totalEntries: actUserDayMap.size
        },
        insights: {
            isAllTime,
            totalRegistrations: totalRangeStudents,
            growthPct: isAllTime ? null : calcPctDelta(currRegTotal, prevRegTotal),
            participationRatePct,
            conversionRatePct: participationRatePct
        },
        testOptions: filteredTestOptions
    };
}

module.exports = {
    isSupabase,
    supabase,
    findCandidateByUserId,
    findCandidateByEmail,
    createCandidate,
    updateCandidatePassword,
    listRegisteredStudents,
    listSubAdmins,
    updateSubAdminPaper,
    deleteSubAdmin,
    deleteRegisteredStudent,
    isProfileLocked,
    lockAndSaveProfile,
    saveCandidateAvatar,
    getCandidateAvatar,
    recordColonyAttempt,
    listColonyLeaderboard,
    listQuestionSets,
    getQuestionSetById,
    createQuestionSet,
    deleteQuestionSet,
    updateQuestionSetQuestions,
    updateQuestionSetDetails,
    listStudyNotes,
    getStudyNoteById,
    createStudyNote,
    deleteStudyNote,
    getPushAlertSubscribers,
    savePushAlertSubscriber,
    removePushAlertSubscriber,
    clearPushAlertSubscribers,
    getSession,
    setSession,
    destroySession,
    touchSession,
    saveExamAttempt,
    getLatestExamAttemptByUser,
    hasAttemptForTest,
    getLeaderboardStandings,
    getAnalyticsData,
    recordStudentLoginActivity,
    recordStudentExamEntry,
    escapePostgrestIlike,
    deduplicateLeaderboardRows,
    normalizeCandidate
};
