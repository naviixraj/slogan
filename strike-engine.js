(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.SLOGONStrike = factory();
    }
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    const PAPER_SPECS = {
        paper1: {
            id: "paper1",
            label: "Paper 1 Colony",
            totalQuestions: 50,
            totalDurationSeconds: 3600
        },
        paper2: {
            id: "paper2",
            label: "Paper 2 Colony",
            totalQuestions: 150,
            totalDurationSeconds: 10800
        }
    };

    function round4(val) {
        return Number((Number(val) || 0).toFixed(4));
    }

    function computeExamStrike({ correct, totalQuestions, remainingSeconds, totalDurationSeconds }) {
        const safeTotalQ = Math.max(1, Number(totalQuestions) || 50);
        const safeTotalDur = Math.max(1, Number(totalDurationSeconds) || 3600);
        const clampedCorrect = Math.min(safeTotalQ, Math.max(0, Number(correct) || 0));
        const clampedRemaining = Math.min(safeTotalDur, Math.max(0, Number(remainingSeconds) || 0));

        const accuracyRatio = clampedCorrect / safeTotalQ;
        const accuracyStrike = round4(accuracyRatio * 9.0);
        const speedBonus = accuracyRatio < 0.40
            ? 0
            : round4((clampedRemaining / safeTotalDur) * 1.0);
        const exactStrike = round4(accuracyStrike + speedBonus);

        return {
            correct: clampedCorrect,
            totalQuestions: safeTotalQ,
            remainingSec: clampedRemaining,
            totalDurationSeconds: safeTotalDur,
            accuracyStrike,
            speedBonus,
            exactStrike
        };
    }

    function rankColonyStudents(students) {
        const list = Array.isArray(students) ? students.slice() : [];
        list.sort((a, b) => {
            const sA = Number(a.totalStrikes) || 0;
            const sB = Number(b.totalStrikes) || 0;
            if (sB !== sA) return sB - sA;

            const avgA = Number(a.avgStrike) || 0;
            const avgB = Number(b.avgStrike) || 0;
            if (avgB !== avgA) return avgB - avgA;

            const cA = Number(a.totalCorrect) || 0;
            const cB = Number(b.totalCorrect) || 0;
            if (cB !== cA) return cB - cA;

            const rA = Number(a.totalRemainingSec) || 0;
            const rB = Number(b.totalRemainingSec) || 0;
            return rB - rA;
        });

        let currentRank = 1;
        return list.map((student, idx) => {
            if (idx > 0) {
                const prev = list[idx - 1];
                const tied =
                    round4(student.totalStrikes) === round4(prev.totalStrikes) &&
                    round4(student.avgStrike) === round4(prev.avgStrike) &&
                    (Number(student.totalCorrect) || 0) === (Number(prev.totalCorrect) || 0) &&
                    (Number(student.totalRemainingSec) || 0) === (Number(prev.totalRemainingSec) || 0);
                if (!tied) {
                    currentRank = idx + 1;
                }
            }
            return {
                ...student,
                rank: currentRank
            };
        });
    }

    return {
        PAPER_SPECS,
        computeExamStrike,
        rankColonyStudents
    };
});
