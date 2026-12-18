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

test("parseMcqText extracts bottom A-D or Word <ol> (i)-(iv) options instead of A-F statement items", () => {
    const app = require("../server");
    const parseMcqText = app._parseMcqText;

    const plainDoc = `Question 18.
Which of the following are useful in overcoming the communication barriers in a classroom?
A. Identifying the level of redundancy
B. Use of unfamiliar words
C. Ignoring the students' vocabulary
D. Fragmented sentences
E. Voice inflection
F. Contextualizing the speech
Choose the correct answer from the options given below:
A. Only A, B and C.
B. Only B, C and D.
C. Only C, D and F.
D. Only A, E and F.
Correct Answer: D. Only A, E and F.
SOLUTION / EXPLANATION:
Step 1: Identify helpful classroom practices.`;

    const res1 = parseMcqText(plainDoc);
    assert.equal(res1.length, 1);
    assert.equal(res1[0].options.A, "Only A, B and C.");
    assert.equal(res1[0].options.D, "Only A, E and F.");
    assert.equal(res1[0].correctAnswer, "D");
    assert.ok(res1[0].question.includes("E. Voice inflection"));
    assert.ok(res1[0].question.includes("F. Contextualizing the speech"));
    assert.ok(res1[0].question.includes("Choose the correct answer from the options given below:"));

    const olConvertedDoc = plainDoc
        .replace("A. Only A, B and C.", "(i) Only A, B and C.")
        .replace("B. Only B, C and D.", "(ii) Only B, C and D.")
        .replace("C. Only C, D and F.", "(iii) Only C, D and F.")
        .replace("D. Only A, E and F.", "(iv) Only A, E and F.");

    const res2 = parseMcqText(olConvertedDoc);
    assert.equal(res2.length, 1);
    assert.equal(res2[0].options.A, "Only A, B and C.");
    assert.equal(res2[0].options.D, "Only A, E and F.");
    assert.equal(res2[0].correctAnswer, "D");
    assert.ok(res2[0].question.includes("F. Contextualizing the speech"));
});

test("parseMcqText extracts தடயவியல் பகுப்பாய்வு as Tamil explanation", () => {
    const app = require("../server");
    const parseMcqText = app._parseMcqText;

    const doc = `Question 150.
தமிழ்ப் படங்களை அவற்றின் வெளியீட்டு கால வரிசையில் முறைப்படுத்துக:
(அ) முள்ளும் மலரும் -> தியாக பூமி -> காளிதாஸ் -> விக்ரம்
(ஆ) காளிதாஸ் -> தியாக பூமி -> முள்ளும் மலரும் -> விக்ரம்
(இ) விக்ரம் -> காளிதாஸ் -> தியாக பூமி -> முள்ளும் மலரும்
(ஈ) தியாக பூமி -> விக்ரம் -> முள்ளும் மலரும் -> காளிதாஸ்
சரியான விடை: (ஆ)
தடயவியல் பகுப்பாய்வு: காளிதாஸ் (1931) -> தியாக பூமி (1939) -> முள்ளும் மலரும் (1978) -> விக்ரம் (1986).`;

    const res = parseMcqText(doc);
    assert.equal(res.length, 1);
    assert.equal(res[0].correctAnswer, "B");
    assert.ok(res[0].explanation.includes("காளிதாஸ் (1931)"));
    assert.ok(!res[0].options.D.includes("தடயவியல்"));
});

test("parseMcqText does not split math equations like 100(4 + x) inside Solution into a new question", () => {
    const app = require("../server");
    const parseMcqText = app._parseMcqText;

    const doc = `Question 34.
Percentage - milk and water mixture
A mixture of 40 l of milk and water contains 10% water. How much water should be added?
A. 5 l
B. 4 l
C. 6.5 l
D. 7.5 l
Correct Answer: 5 litres (Option A)
Solution
Total mixture = 40 litres. Water = 10% of 40 = 4 litres; milk = 36 litres.
100(4 + x) = 20(40 + x) -> 400 + 100x = 800 + 20x.
80x = 400, so x = 5 litres.
Final answer: 5 litres (Option A).`;

    const res = parseMcqText(doc);
    assert.equal(res.length, 1);
    assert.equal(res[0].number, 34);
    assert.equal(res[0].correctAnswer, "A");
    assert.ok(res[0].explanation.includes("100(4 + x) = 20(40 + x)"));
    assert.ok(res[0].explanation.includes("Final answer: 5 litres (Option A)."));
});

test("parseMcqText and renderNeatQuestion handle Syllogism Statements + Conclusions + [Option D]", () => {
    const app = require("../server");
    const parseMcqText = app._parseMcqText;
    const { renderNeatQuestion } = require("../../questionFormatter");

    const doc = `Question 23.
Statements:
All poets are inspiring.
All artists are inspiring.
Conclusions:
I. All artists are poets.
II. Some inspiring persons are not artists.
Choose the correct answer according to the directions for Questions 191-195.
Options:
A. Only conclusion I follows.
B. Only conclusion II follows.
C. Both conclusions I and II follow.
D. Neither conclusion I nor II follows.
CORRECT ANSWER: Neither conclusion I nor II follows [Option D]`;

    const res = parseMcqText(doc);
    assert.equal(res.length, 1);
    assert.equal(res[0].correctAnswer, "D");
    assert.equal(res[0].options.A, "Only conclusion I follows.");
    assert.equal(res[0].options.D, "Neither conclusion I nor II follows.");
    assert.ok(!res[0].question.includes("Options:"));

    const html = renderNeatQuestion(res[0].question);
    assert.ok(html.includes("Statement 1"));
    assert.ok(html.includes("Statement 2"));
    assert.ok(html.includes("Conclusion I"));
    assert.ok(html.includes("Conclusion II"));
    assert.ok(html.includes("Choose the correct answer according to the directions"));
});

test("getAnalyticsData returns structured KPIs, 7D trend comparison, paper split, and insights", async () => {
    const { getAnalyticsData } = require("../db");
    const data = await getAnalyticsData({ rangeDays: 7, paper: "all", testId: "all" });
    assert.equal(data.rangeDays, 7);
    assert.equal(data.registrationTrend.labels.length, 7);
    assert.equal(data.registrationTrend.currentSeries.length, 7);
    assert.equal(data.registrationTrend.previousSeries.length, 7);
    assert.ok(typeof data.kpis.totalRegistered.value === "number");
    assert.ok(typeof data.kpis.todayRegistrations.delta === "number");
    assert.ok(Array.isArray(data.advanced.hourly));
    assert.equal(data.advanced.hourly.length, 24);
    assert.equal(data.advanced.dayWise.length, 7);
});
