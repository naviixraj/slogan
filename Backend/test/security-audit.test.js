const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

// Prevent server.js from auto-listening on PORT when imported for testing
process.env.VERCEL = "1";
const app = require("../server.js");
const { renderNeatQuestion } = require("../../questionFormatter.js");

let server;
let baseUrl;

test.before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => {
        server.listen(0, "127.0.0.1", () => {
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}`;
            resolve();
        });
    });
});

test.after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
});

test("Unauthenticated requests to admin endpoints are rejected with 401", async () => {
    for (const [method, path] of [
        ["GET", "/api/admin/analytics"],
        ["GET", "/api/admin/students"],
        ["GET", "/api/admin/sets"],
        ["POST", "/api/admin/sets/upload"],
        ["DELETE", "/api/admin/sets/SET01"]
    ]) {
        const res = await fetch(`${baseUrl}${path}`, { method });
        assert.equal(res.status, 401, `${method} ${path} should return 401`);
    }
});

test("Unauthenticated requests to study notes, push, review, and colony endpoints are rejected with 401", async () => {
    for (const [method, path] of [
        ["GET", "/api/notes"],
        ["GET", "/api/notes/NOTE_1"],
        ["GET", "/api/notes/NOTE_1/view"],
        ["GET", "/api/notes/NOTE_1/download"],
        ["POST", "/api/push/subscribe"],
        ["POST", "/api/push/unsubscribe"],
        ["GET", "/api/exams/MOCK01/review"],
        ["POST", "/api/colony/record-attempt"],
        ["GET", "/api/student/tests"],
        ["GET", "/api/student/results/latest"]
    ]) {
        const res = await fetch(`${baseUrl}${path}`, {
            method,
            headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
            body: method === "POST" ? "{}" : undefined
        });
        assert.equal(res.status, 401, `${method} ${path} should return 401`);
    }
});

test("Private configuration and backend files return 404", async () => {
    for (const path of ["/.env", "/package.json", "/vercel.json", "/Backend/server.js", "/Backend/db.js"]) {
        const res = await fetch(`${baseUrl}${path}`);
        assert.equal(res.status, 404, `${path} should be blocked with 404`);
    }
});

test("Public /api/health hides internal database and question count metadata", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, "ok");
    assert.equal(data.database, undefined);
    assert.equal(data.supabaseConnected, undefined);
    assert.equal(data.questionSetsCount, undefined);
});

test("Cross-origin state-changing API requests are blocked with 403", async () => {
    const res = await fetch(`${baseUrl}/api/logout`, {
        method: "POST",
        headers: {
            Origin: "https://evil.example"
        }
    });
    assert.equal(res.status, 403);
});

test("renderNeatQuestion sanitizes raw HTML tables and preserves horizontal scroll wrapper", () => {
    const dirty = '<p>Data:</p><table><tr><td onclick="alert(1)"><a href="javascript:alert(2)">10</a><script>alert(3)</script></td></tr></table>';
    const out = renderNeatQuestion(dirty);
    assert.equal(out.includes("neat-table-scroll-wrapper"), true);
    assert.equal(out.includes("<script"), false);
    assert.equal(out.includes("onclick="), false);
    assert.equal(out.includes("javascript:"), false);
});

test("renderNeatQuestion formats Reason-first Tamil Assertion-Reason questions in order", () => {
    const q = "காரணம் (கா): தேம்பாவணி 3 காண்டங்களைக் கொண்டது.\nஉறுதிக்கூற்று (உ): முதன்மைத் தலைவன் இயேசு ஆவார்.\n\nகீழே தரப்பெற்றுள்ள விருப்பங்களிலிருந்து சரியான பதிலத்தைத் தேர்ந்தெடுக்க:";
    const out = renderNeatQuestion(q);
    assert.equal(out.includes("neat-ar-wrapper"), true);
    assert.ok(out.indexOf("neat-ar-reason") < out.indexOf("neat-ar-assertion"));
});
