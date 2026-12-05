(function () {
    "use strict";

    async function renderResultStrikeCard() {
        const host = document.querySelector(".result-performance-card") || document.querySelector(".result-metrics-section") || document.querySelector("main");
        if (!host) return;

        let result = null;
        try {
            const raw = localStorage.getItem("examResult");
            if (raw) result = JSON.parse(raw);
        } catch (_) {}
        if (!result) return;

        const totalQ = Number(result.totalQuestions) || (Array.isArray(result.questions) ? result.questions.length : 50);
        const correct = Number(result.correct) || 0;
        const remainingSec = Number(result.remainingSec || result.remainingSeconds) || 0;
        const examId = String(result.testId || localStorage.getItem("selectedMockTest") || "MOCK01").trim();
        const paperId = totalQ > 60 ? "paper2" : "paper1";

        try {
            const res = await fetch("/api/colony/record-attempt", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ examId, paperId, correct, totalQuestions: totalQ, remainingSec })
            });
            if (!res.ok) return;
            const data = await res.json();
            if (!data || !data.success) return;

            const strike = data.strike || {};
            const totalStrike = (Number(strike.exactStrike) || 0).toFixed(2);
            const accStrike = (Number(strike.accuracyStrike) || 0).toFixed(2);
            const spdBonus = (Number(strike.speedBonus) || 0).toFixed(2);
            const statusText = data.isFirstAttempt ? "Ranked First Attempt" : "Practice Retake — Unranked";
            const rankText = data.colonyRank ? `#${data.colonyRank} in ${data.colonyLabel}` : data.colonyLabel;

            const card = document.createElement("div");
            card.id = "resultStrikeCard";
            card.style.cssText = "margin-top:16px;background:linear-gradient(135deg,#5c1322 0%,#4a0e1b 100%);border:1.5px solid rgba(245,215,142,0.45);border-radius:18px;padding:16px 18px;color:#fff;box-shadow:0 10px 24px rgba(58,1,13,0.2);";
            card.innerHTML = `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                    <div>
                        <div style="font-size:10.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#f5d78e;">Strike Rating Earned</div>
                        <div style="font-size:24px;font-weight:900;color:#ffffff;margin-top:2px;">&#9889; ${totalStrike} Strikes</div>
                    </div>
                    <span style="font-size:11px;font-weight:800;padding:5px 11px;border-radius:999px;background:rgba(245,215,142,0.16);border:1px solid rgba(245,215,142,0.45);color:#f5d78e;">${statusText}</span>
                </div>
                <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.14);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:12.5px;color:rgba(255,255,255,0.88);">
                    <span>Accuracy Strike: <strong>${accStrike}</strong> + Speed Bonus: <strong>${spdBonus}</strong></span>
                    <span style="color:#f5d78e;font-weight:800;">Colony Rank: ${rankText}</span>
                </div>
            `;
            host.appendChild(card);
        } catch (_) {}
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", renderResultStrikeCard);
    } else {
        renderResultStrikeCard();
    }
})();
