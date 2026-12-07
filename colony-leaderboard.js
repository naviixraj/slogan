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

    function updateColonyTabStyles(wrap, allowedColonies) {
        if (!wrap) return;
        if (Array.isArray(allowedColonies)) {
            wrap.style.display = allowedColonies.length > 1 ? "flex" : "none";
        }
        wrap.querySelectorAll("[data-colony-tab]").forEach(btn => {
            const tabColony = btn.getAttribute("data-colony-tab");
            if (Array.isArray(allowedColonies)) {
                btn.style.display = allowedColonies.includes(tabColony) ? "" : "none";
            }
            const isAct = tabColony === activeColony;
            btn.style.background = isAct ? "linear-gradient(135deg,#5c1322 0%,#4a0e1b 100%)" : "#faf6f0";
            btn.style.color = isAct ? "#f5d78e" : "#4a0e1b";
            btn.style.borderColor = isAct ? "#5c1322" : "#e2b887";
        });
    }

    const colonyCache = { paper1: null, paper2: null };
    let colonyReqSeq = 0;

    async function loadColonyLeaderboard(colony) {
        activeColony = colony === "paper2" ? "paper2" : "paper1";
        const wrap = document.getElementById("colonyTabsWrap");
        updateColonyTabStyles(wrap, null);

        if (Array.isArray(colonyCache[activeColony])) {
            renderIntoExistingLeaderboard(colonyCache[activeColony]);
        }

        const seq = ++colonyReqSeq;
        try {
            const res = await fetch(`/api/colony/leaderboard?colony=${encodeURIComponent(activeColony)}`, {
                credentials: "same-origin",
                cache: "no-store"
            });
            const data = await res.json();
            if (seq !== colonyReqSeq) return;
            if (!res.ok || !data.success) throw new Error("Failed");
            if (data.colony === "paper1" || data.colony === "paper2") {
                activeColony = data.colony;
            }
            if (Array.isArray(data.allowedColonies)) {
                updateColonyTabStyles(wrap, data.allowedColonies);
            }
            const entries = data.entries || [];
            colonyCache[activeColony] = entries;
            renderIntoExistingLeaderboard(entries);

            if (data.isAdmin) {
                const other = activeColony === "paper1" ? "paper2" : "paper1";
                if (!Array.isArray(colonyCache[other])) {
                    fetch(`/api/colony/leaderboard?colony=${encodeURIComponent(other)}`, {
                        credentials: "same-origin",
                        cache: "no-store"
                    }).then(r => r.json()).then(d => {
                        if (d && d.success && Array.isArray(d.entries)) {
                            colonyCache[other] = d.entries;
                        }
                    }).catch(() => {});
                }
            }
        } catch (_) {
            if (seq === colonyReqSeq && !Array.isArray(colonyCache[activeColony])) {
                renderIntoExistingLeaderboard([]);
            }
        }
    }

    function renderIntoExistingLeaderboard(entries) {
        // 1. Populate existing 3D Podium (podiumAvatar1..3, podiumName1..3, podiumTest1..3, podiumScore1..3)
        for (let rankNum = 1; rankNum <= 3; rankNum++) {
            const entry = entries[rankNum - 1];
            const avatar = document.getElementById(`podiumAvatar${rankNum}`);
            const nameEl = document.getElementById(`podiumName${rankNum}`);
            const testEl = document.getElementById(`podiumTest${rankNum}`);
            const scoreEl = document.getElementById(`podiumScore${rankNum}`);
            if (entry) {
                if (avatar) {
                    if (entry.picture) {
                        const inits = initials(entry.name);
                        avatar.innerHTML = `<img src="${esc(entry.picture)}" alt="${esc(entry.name || "Student")}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;" onerror="this.parentNode.textContent='${esc(inits)}'">`;
                    } else {
                        avatar.textContent = initials(entry.name);
                    }
                }
                if (nameEl) nameEl.textContent = entry.name;
                if (testEl) testEl.textContent = `${entry.examsCompleted} ${entry.examsCompleted === 1 ? "Exam" : "Exams"}`;
                if (scoreEl) scoreEl.innerHTML = `${(Number(entry.totalStrikes) || 0).toFixed(2)} <span class="score-pct">Strikes</span>`;
            } else {
                if (avatar) avatar.textContent = "—";
                if (nameEl) nameEl.textContent = "—";
                if (testEl) testEl.textContent = "No attempt yet";
                if (scoreEl) scoreEl.innerHTML = `0.00 <span class="score-pct">Strikes</span>`;
            }
        }

        // 2. Populate existing All Candidate Standings (#leaderboardItemsContainer)
        const container = document.getElementById("leaderboardItemsContainer");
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
                            <div style="width:36px;height:36px;border-radius:50%;background:#5c1322;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;flex-shrink:0;overflow:hidden;">${e.picture ? `<img src="${esc(e.picture)}" alt="${esc(e.name || "Student")}" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.parentNode.textContent='${esc(initials(e.name))}'">` : esc(initials(e.name))}</div>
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
        const banner = section.querySelector(".mobile-leaderboard-banner");
        if (banner && banner.parentNode === section) {
            section.insertBefore(wrap, banner);
        } else {
            section.prepend(wrap);
        }

        const sub = section.querySelector(".leaderboard-list-header .list-subtitle");
        if (sub) sub.textContent = "Ranked by cumulative Strikes";

        wrap.querySelectorAll("[data-colony-tab]").forEach(btn => {
            btn.addEventListener("click", () => loadColonyLeaderboard(btn.getAttribute("data-colony-tab")));
        });

        window.__SLOGON_COLONY_LEADERBOARD__ = () => loadColonyLeaderboard(activeColony);
        loadColonyLeaderboard("paper1");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initColonyLeaderboard);
    } else {
        initColonyLeaderboard();
    }
})();
