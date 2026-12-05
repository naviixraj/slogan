(function () {
    "use strict";

    let activeColony = "paper1";

    function esc(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function initials(name) {
        return String(name || "ST")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(p => (p[0] || "").toUpperCase())
            .join("") || "ST";
    }

    async function loadColonyLeaderboard(colony) {
        activeColony = colony === "paper2" ? "paper2" : "paper1";
        const wrap = document.getElementById("colonyTabsWrap");
        if (wrap) {
            wrap.querySelectorAll("[data-colony-tab]").forEach(btn => {
                const isAct = btn.getAttribute("data-colony-tab") === activeColony;
                btn.style.background = isAct ? "linear-gradient(135deg,#5c1322 0%,#4a0e1b 100%)" : "#faf6f0";
                btn.style.color = isAct ? "#f5d78e" : "#4a0e1b";
                btn.style.borderColor = isAct ? "#5c1322" : "#e2b887";
            });
        }

        try {
            const res = await fetch(`/api/colony/leaderboard?colony=${encodeURIComponent(activeColony)}`, {
                credentials: "same-origin",
                cache: "no-store"
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error("Failed");
            renderIntoExistingLeaderboard(data.entries || []);
        } catch (_) {
            renderIntoExistingLeaderboard([]);
        }
    }

    function renderIntoExistingLeaderboard(entries) {
        // 1. Populate existing 3D Podium (#lbPodium)
        const podium = document.getElementById("lbPodium");
        if (podium) {
            const slots = [
                { idx: 0, slotSelector: ".lb-podium-slot.first, .podium-1, [data-rank='1']" },
                { idx: 1, slotSelector: ".lb-podium-slot.second, .podium-2, [data-rank='2']" },
                { idx: 2, slotSelector: ".lb-podium-slot.third, .podium-3, [data-rank='3']" }
            ];
            const slotEls = podium.children;
            const orderMap = [1, 0, 2]; // 2nd, 1st, 3rd in DOM
            for (let domIdx = 0; domIdx < Math.min(3, slotEls.length); domIdx++) {
                const rankIdx = orderMap[domIdx];
                const entry = entries[rankIdx];
                const el = slotEls[domIdx];
                if (!el) continue;
                const avatar = el.querySelector(".lb-podium-avatar, .podium-avatar, [class*='avatar']");
                const nameEl = el.querySelector(".lb-podium-name, .podium-name, [class*='name']");
                const scoreEl = el.querySelector(".lb-podium-score, .podium-score, [class*='score'], [class*='meta']");
                const pillEl = el.querySelector(".lb-podium-pill, .podium-pill, [class*='pill'], [class*='badge']");
                if (entry) {
                    if (avatar) avatar.textContent = initials(entry.name);
                    if (nameEl) nameEl.textContent = entry.name;
                    if (scoreEl) scoreEl.textContent = `${(Number(entry.totalStrikes) || 0).toFixed(2)} Strikes`;
                    if (pillEl) pillEl.textContent = `${entry.examsCompleted} ${entry.examsCompleted === 1 ? "Exam" : "Exams"}`;
                } else {
                    if (avatar) avatar.textContent = "—";
                    if (nameEl) nameEl.textContent = "—";
                    if (scoreEl) scoreEl.textContent = "No attempt yet";
                    if (pillEl) pillEl.textContent = "—";
                }
            }
        }

        // 2. Populate existing All Candidate Standings (#lbContainer)
        const container = document.getElementById("lbContainer");
        if (container) {
            if (!entries.length) {
                container.innerHTML = '<div style="padding:28px;text-align:center;color:#6E4A4E;font-size:13.5px;font-weight:600;">No ranked attempts in this colony yet. Complete an exam to earn Strikes!</div>';
                return;
            }
            container.innerHTML = entries.map(e => {
                const hl = e.isCurrentUser
                    ? "background:linear-gradient(90deg,rgba(92,19,34,0.1) 0%,rgba(245,215,142,0.18) 100%);border-color:#7C1B34;"
                    : "background:#ffffff;border-color:#e9ddd1;";
                return `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1.5px solid;border-radius:14px;margin-bottom:8px;${hl}">
                        <div style="display:flex;align-items:center;gap:12px;min-width:0;">
                            <div style="min-width:28px;font-size:15px;font-weight:900;color:#5c1322;text-align:center;">#${e.rank}</div>
                            <div style="width:36px;height:36px;border-radius:50%;background:#5c1322;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;flex-shrink:0;">${esc(initials(e.name))}</div>
                            <div style="min-width:0;">
                                <div style="font-size:14px;font-weight:700;color:#2E1416;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(e.name)}${e.isCurrentUser ? ' <span style="font-size:10.5px;color:#7C1B34;font-weight:800;">(You)</span>' : ""}</div>
                                <div style="font-size:12.5px;font-weight:800;color:#7C1B34;">${(Number(e.totalStrikes) || 0).toFixed(2)} Strikes</div>
                            </div>
                        </div>
                        <div style="text-align:right;font-size:11.5px;color:#6E4A4E;flex-shrink:0;">
                            <div><strong>${(Number(e.avgStrike) || 0).toFixed(2)}</strong> Avg</div>
                            <div>${e.examsCompleted} ${e.examsCompleted === 1 ? "Exam" : "Exams"}</div>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    function initColonyLeaderboard() {
        const section = document.getElementById("leaderboardSection");
        if (!section || document.getElementById("colonyTabsWrap")) return;

        const wrap = document.createElement("div");
        wrap.id = "colonyTabsWrap";
        wrap.style.cssText = "display:flex;gap:8px;margin-bottom:14px;background:#faf6f0;border:1.5px solid #e2b887;border-radius:16px;padding:8px;";
        wrap.innerHTML = `
            <button type="button" data-colony-tab="paper1" style="flex:1;padding:10px 12px;border-radius:12px;border:1.5px solid #5c1322;font-size:13px;font-weight:800;cursor:pointer;">Paper 1 Colony</button>
            <button type="button" data-colony-tab="paper2" style="flex:1;padding:10px 12px;border-radius:12px;border:1.5px solid #e2b887;font-size:13px;font-weight:800;cursor:pointer;">Paper 2 Colony</button>
        `;
        section.prepend(wrap);

        wrap.querySelectorAll("[data-colony-tab]").forEach(btn => {
            btn.addEventListener("click", () => loadColonyLeaderboard(btn.getAttribute("data-colony-tab")));
        });

        // Override/hook rank nav clicks so colony standings refresh
        ["leaderboardNav", "tabLeaderboardBtn"].forEach(id => {
            const nav = document.getElementById(id);
            if (nav) nav.addEventListener("click", () => setTimeout(() => loadColonyLeaderboard(activeColony), 120));
        });

        loadColonyLeaderboard("paper1");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initColonyLeaderboard);
    } else {
        initColonyLeaderboard();
    }
})();
