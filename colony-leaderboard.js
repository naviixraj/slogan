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
        const wrap = document.getElementById("colonyLeaderboardWrap");
        if (!wrap) return;

        wrap.querySelectorAll("[data-colony-tab]").forEach(btn => {
            const isAct = btn.getAttribute("data-colony-tab") === activeColony;
            btn.style.background = isAct ? "linear-gradient(135deg,#5c1322 0%,#4a0e1b 100%)" : "#faf6f0";
            btn.style.color = isAct ? "#f5d78e" : "#4a0e1b";
            btn.style.borderColor = isAct ? "#5c1322" : "#e2b887";
        });

        const body = document.getElementById("colonyLeaderboardBody");
        if (body) {
            body.innerHTML = '<div style="padding:24px;text-align:center;color:#6E4A4E;font-size:13px;font-weight:600;">Loading colony standings...</div>';
        }

        try {
            const res = await fetch(`/api/colony/leaderboard?colony=${encodeURIComponent(activeColony)}`, {
                credentials: "same-origin",
                cache: "no-store"
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error("Failed to load");
            renderEntries(data.entries || []);
        } catch (_) {
            if (body) {
                body.innerHTML = '<div style="padding:24px;text-align:center;color:#6E4A4E;font-size:13px;">No ranked attempts in this colony yet.</div>';
            }
        }
    }

    function renderEntries(entries) {
        const body = document.getElementById("colonyLeaderboardBody");
        if (!body) return;
        if (!entries.length) {
            body.innerHTML = '<div style="padding:28px;text-align:center;color:#6E4A4E;font-size:13.5px;font-weight:600;">No ranked attempts in this colony yet. Complete an exam to earn Strikes!</div>';
            return;
        }

        const top3 = [entries[1], entries[0], entries[2]];
        const podiumHtml = `
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;align-items:end;margin-bottom:18px;">
                ${top3.map((e, slot) => {
                    if (!e) return '<div></div>';
                    const isFirst = slot === 1;
                    const bg = isFirst ? "linear-gradient(160deg,#5c1322 0%,#4a0e1b 100%)" : "#faf6f0";
                    const fg = isFirst ? "#ffffff" : "#2E1416";
                    const subFg = isFirst ? "#f5d78e" : "#7C1B34";
                    const pad = isFirst ? "20px 10px 16px" : "14px 8px";
                    return `
                        <div style="background:${bg};border:1.5px solid ${isFirst ? "#f5d78e" : "#e2b887"};border-radius:18px;padding:${pad};text-align:center;color:${fg};box-shadow:0 8px 20px rgba(58,1,13,0.12);">
                            <div style="width:42px;height:42px;margin:0 auto 8px;border-radius:50%;background:${isFirst ? "#f5d78e" : "#5c1322"};color:${isFirst ? "#4a0e1b" : "#fff"};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;">${esc(initials(e.name))}</div>
                            <div style="font-size:18px;font-weight:900;color:${subFg};">#${e.rank}</div>
                            <div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">${esc(e.name)}</div>
                            <div style="font-size:12.5px;font-weight:800;color:${subFg};margin-top:4px;">${(Number(e.totalStrikes) || 0).toFixed(2)} Strikes</div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;

        const rowsHtml = entries.map(e => {
            const hl = e.isCurrentUser ? "background:linear-gradient(90deg,rgba(92,19,34,0.1) 0%,rgba(245,215,142,0.18) 100%);border-color:#7C1B34;" : "background:#ffffff;border-color:#e9ddd1;";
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

        body.innerHTML = podiumHtml + rowsHtml;
    }

    function initColonyLeaderboard() {
        const section = document.getElementById("leaderboardSection");
        if (!section || document.getElementById("colonyLeaderboardWrap")) return;

        const wrap = document.createElement("div");
        wrap.id = "colonyLeaderboardWrap";
        wrap.style.cssText = "margin-bottom:20px;background:#faf6f0;border:1.5px solid #e2b887;border-radius:20px;padding:18px;";
        wrap.innerHTML = `
            <div style="display:flex;gap:8px;margin-bottom:16px;">
                <button type="button" data-colony-tab="paper1" style="flex:1;padding:10px 12px;border-radius:12px;border:1.5px solid #5c1322;font-size:13px;font-weight:800;cursor:pointer;">Paper 1 Colony</button>
                <button type="button" data-colony-tab="paper2" style="flex:1;padding:10px 12px;border-radius:12px;border:1.5px solid #e2b887;font-size:13px;font-weight:800;cursor:pointer;">Paper 2 Colony</button>
            </div>
            <div id="colonyLeaderboardBody"></div>
        `;
        section.prepend(wrap);

        wrap.querySelectorAll("[data-colony-tab]").forEach(btn => {
            btn.addEventListener("click", () => loadColonyLeaderboard(btn.getAttribute("data-colony-tab")));
        });

        loadColonyLeaderboard("paper1");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initColonyLeaderboard);
    } else {
        initColonyLeaderboard();
    }
})();
