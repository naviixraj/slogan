const test = require("node:test");
const assert = require("node:assert/strict");
const {
    escapePostgrestIlike,
    deduplicateLeaderboardRows,
    normalizeCandidate
} = require("../db");

test("escapePostgrestIlike quotes and escapes PostgREST wildcards and quotes", () => {
    assert.equal(escapePostgrestIlike("user@example.com"), '"user@example.com"');
    assert.equal(escapePostgrestIlike('a,b%c_d"e\\f'), '"a,b\\%c\\_d\\"e\\\\f"');
});

test("deduplicateLeaderboardRows keeps only each candidate's highest-ranked row", () => {
    const rows = [
        { candidate_user_id: "STU01", percentage: 95 },
        { candidate_user_id: "stu01", percentage: 80 },
        { candidate_user_id: "STU02", percentage: 90 },
        { candidate_user_id: "STU03", percentage: 85 }
    ];
    const result = deduplicateLeaderboardRows(rows, 2);
    assert.equal(result.length, 2);
    assert.deepEqual(
        result.map(r => r.candidate_user_id),
        ["STU01", "STU02"]
    );
});

test("normalizeCandidate unpacks legacy |combo: and |tel: email metadata", () => {
    const normalized = normalizeCandidate({
        user_id: "STU99",
        email: "student@example.com|combo:Paper 2 - Tamil|tel:9876543210"
    });
    assert.equal(normalized.email, "student@example.com");
    assert.equal(normalized.examCombination, "Paper 2 - Tamil");
    assert.equal(normalized.phone, "9876543210");
});
