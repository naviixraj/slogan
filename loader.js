/**
 * SLOGON ACADEMY - Shared Page Loader & Skeleton Helper
 */
(function () {
    "use strict";

    var LOADER_ID = "slogonPageLoader";
    var STYLE_ID = "slogonLoaderStyles";

    function ensureBaseStyles() {
        if (document.getElementById(STYLE_ID)) return;
        var style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = [
            ".slogon-page-loader{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(250,240,230,0.96);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:1;transition:opacity .22s ease,visibility .22s ease;visibility:visible;}",
            ".slogon-page-loader.is-hiding{opacity:0;visibility:hidden;pointer-events:none;}",
            ".slogon-loader-ring-wrap{position:relative;width:68px;height:68px;display:flex;align-items:center;justify-content:center;}",
            ".slogon-loader-ring{position:absolute;inset:0;border-radius:50%;border:2.5px solid rgba(120,25,49,0.14);border-top-color:#781931;border-right-color:#C59B43;animation:slogonSpin .85s linear infinite;}",
            ".slogon-loader-logo{width:40px;height:40px;object-fit:contain;border-radius:50%;}",
            ".slogon-loader-text{font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:13px;font-weight:600;letter-spacing:0.01em;color:#5B0F23;}",
            ".slogon-action-lock{position:fixed;inset:0;z-index:99995;display:flex;align-items:center;justify-content:center;background:rgba(250,240,230,0.36);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);cursor:progress;pointer-events:all;animation:slogonLockFade .14s ease;}",
            "@keyframes slogonLockFade{from{opacity:0}to{opacity:1}}",
            ".slogon-action-lock-pill{display:inline-flex;align-items:center;gap:10px;padding:10px 18px;border-radius:999px;background:rgba(58,1,13,0.92);border:1px solid rgba(232,192,136,0.65);color:#FDF4EE;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;font-size:13px;font-weight:700;box-shadow:0 10px 28px rgba(58,1,13,0.28);pointer-events:none;}",
            ".slogon-action-lock-spin{width:16px;height:16px;border-radius:50%;border:2px solid rgba(253,244,238,0.28);border-top-color:#F7D47A;animation:slogonSpin .75s linear infinite;flex-shrink:0;}",
            "@keyframes slogonSpin{to{transform:rotate(360deg);}}",
            ".slogon-skeleton{position:relative;overflow:hidden;background:#EFE3D5;border-radius:8px;display:block;}",
            ".slogon-skeleton::after{content:'';position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent);animation:slogonShimmer 1.45s ease-in-out infinite;}",
            "@keyframes slogonShimmer{100%{transform:translateX(100%);}}",
            ".slogon-skeleton-card{background:rgba(255,252,248,0.92);border:1px solid rgba(120,25,49,0.1);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:12px;}",
            ".slogon-skeleton-row{background:rgba(255,252,248,0.92);border:1px solid rgba(120,25,49,0.1);border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:14px;}",
            ".slogon-skeleton-question{display:flex;flex-direction:column;gap:14px;padding:8px 0;}",
            ".slogon-sk-col{flex:1;display:flex;flex-direction:column;gap:8px;}",
            ".slogon-sk-avatar{width:40px;height:40px;border-radius:50%;flex-shrink:0;}",
            ".slogon-sk-title{width:68%;height:20px;}",
            ".slogon-sk-sub{width:44%;height:14px;}",
            ".slogon-sk-meta{width:56%;height:14px;}",
            ".slogon-sk-btn{width:100%;height:40px;border-radius:10px;margin-top:6px;}",
            ".slogon-sk-line-lg{width:82%;height:16px;}",
            ".slogon-sk-line-md{width:60%;height:14px;}",
            ".slogon-sk-line-sm{width:42%;height:12px;}",
            ".slogon-sk-pill{width:72px;height:28px;border-radius:999px;flex-shrink:0;}",
            ".slogon-sk-option{width:100%;height:46px;border-radius:10px;}",
            "@media (prefers-reduced-motion:reduce){.slogon-loader-ring{animation:none;border-top-color:#781931;}.slogon-skeleton::after{animation:none;}}"
        ].join("");
        (document.head || document.documentElement).appendChild(style);
    }

    ensureBaseStyles();

    function show(message) {
        ensureBaseStyles();
        var text = message || "Loading...";
        var existing = document.getElementById(LOADER_ID);
        if (existing) {
            existing.classList.remove("is-hiding");
            var label = existing.querySelector(".slogon-loader-text");
            if (label) label.textContent = text;
            return existing;
        }

        var overlay = document.createElement("div");
        overlay.id = LOADER_ID;
        overlay.className = "slogon-page-loader";
        overlay.setAttribute("role", "status");
        overlay.setAttribute("aria-live", "polite");

        var ringWrap = document.createElement("div");
        ringWrap.className = "slogon-loader-ring-wrap";

        var ring = document.createElement("div");
        ring.className = "slogon-loader-ring";

        var img = document.createElement("img");
        img.className = "slogon-loader-logo";
        img.src = "/assets/images/Logoicon.png";
        img.alt = "SLOGON";

        var labelEl = document.createElement("div");
        labelEl.className = "slogon-loader-text";
        labelEl.textContent = text;

        ringWrap.appendChild(ring);
        ringWrap.appendChild(img);
        overlay.appendChild(ringWrap);
        overlay.appendChild(labelEl);

        (document.body || document.documentElement).appendChild(overlay);
        return overlay;
    }

    function hide() {
        var el = document.getElementById(LOADER_ID);
        if (!el) return;
        el.classList.add("is-hiding");
        setTimeout(function () {
            if (el && el.parentNode) el.parentNode.removeChild(el);
        }, 240);
    }

    function skeletons(type, count) {
        var n = Math.max(1, Number(count) || 3);
        var items = [];
        for (var i = 0; i < n; i++) {
            if (type === "card") {
                items.push(
                    '<div class="slogon-skeleton-card">' +
                        '<div class="slogon-skeleton slogon-sk-title"></div>' +
                        '<div class="slogon-skeleton slogon-sk-sub"></div>' +
                        '<div class="slogon-skeleton slogon-sk-meta"></div>' +
                        '<div class="slogon-skeleton slogon-sk-btn"></div>' +
                    "</div>"
                );
            } else if (type === "row") {
                items.push(
                    '<div class="slogon-skeleton-row">' +
                        '<div class="slogon-skeleton slogon-sk-avatar"></div>' +
                        '<div class="slogon-sk-col">' +
                            '<div class="slogon-skeleton slogon-sk-line-lg"></div>' +
                            '<div class="slogon-skeleton slogon-sk-line-sm"></div>' +
                        "</div>" +
                        '<div class="slogon-skeleton slogon-sk-pill"></div>' +
                    "</div>"
                );
            } else if (type === "question") {
                items.push(
                    '<div class="slogon-skeleton-question">' +
                        '<div class="slogon-skeleton slogon-sk-line-lg"></div>' +
                        '<div class="slogon-skeleton slogon-sk-line-md"></div>' +
                        '<div class="slogon-skeleton slogon-sk-option"></div>' +
                        '<div class="slogon-skeleton slogon-sk-option"></div>' +
                        '<div class="slogon-skeleton slogon-sk-option"></div>' +
                        '<div class="slogon-skeleton slogon-sk-option"></div>' +
                    "</div>"
                );
            } else if (type === "review") {
                items.push(
                    '<div class="slogon-skeleton-card">' +
                        '<div class="slogon-skeleton slogon-sk-line-lg"></div>' +
                        '<div class="slogon-skeleton slogon-sk-line-md"></div>' +
                        '<div class="slogon-skeleton slogon-sk-option"></div>' +
                        '<div class="slogon-skeleton slogon-sk-option"></div>' +
                    "</div>"
                );
            }
        }
        return items.join("");
    }

    var ACTION_LOCK_ID = "slogonActionLock";
    var actionLockCount = 0;
    var actionLockSafetyTimer = null;

    function lock(message) {
        ensureBaseStyles();
        actionLockCount++;
        if (document.documentElement) {
            document.documentElement.classList.add("slogon-is-locked");
        }
        try {
            if (document.activeElement && typeof document.activeElement.blur === "function") {
                document.activeElement.blur();
            }
        } catch (e) {}

        if (actionLockSafetyTimer) clearTimeout(actionLockSafetyTimer);
        actionLockSafetyTimer = setTimeout(function () {
            actionLockCount = 0;
            var el = document.getElementById(ACTION_LOCK_ID);
            if (el && el.parentNode) el.parentNode.removeChild(el);
            if (document.documentElement) {
                document.documentElement.classList.remove("slogon-is-locked");
            }
        }, 45000);

        if (document.getElementById(LOADER_ID)) {
            return null;
        }
        var existing = document.getElementById(ACTION_LOCK_ID);
        var labelText = message || "Processing...";
        if (existing) {
            var span = existing.querySelector(".slogon-action-lock-text");
            if (span) span.textContent = labelText;
            return existing;
        }

        var shield = document.createElement("div");
        shield.id = ACTION_LOCK_ID;
        shield.className = "slogon-action-lock";
        shield.setAttribute("role", "status");
        shield.setAttribute("aria-live", "polite");
        shield.setAttribute("aria-busy", "true");

        var pill = document.createElement("div");
        pill.className = "slogon-action-lock-pill";

        var spin = document.createElement("span");
        spin.className = "slogon-action-lock-spin";

        var textEl = document.createElement("span");
        textEl.className = "slogon-action-lock-text";
        textEl.textContent = labelText;

        pill.appendChild(spin);
        pill.appendChild(textEl);
        shield.appendChild(pill);
        (document.body || document.documentElement).appendChild(shield);
        return shield;
    }

    function unlock() {
        actionLockCount = Math.max(0, actionLockCount - 1);
        if (actionLockCount > 0) return;
        if (actionLockSafetyTimer) {
            clearTimeout(actionLockSafetyTimer);
            actionLockSafetyTimer = null;
        }
        var el = document.getElementById(ACTION_LOCK_ID);
        if (el && el.parentNode) el.parentNode.removeChild(el);
        if (document.documentElement) {
            document.documentElement.classList.remove("slogon-is-locked");
        }
    }

    function isLocked() {
        return actionLockCount > 0;
    }

    // Block accidental clicks, form submits, and keyboard activations while locked
    ["click", "submit"].forEach(function (evtName) {
        document.addEventListener(evtName, function (e) {
            if (actionLockCount <= 0) return;
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        }, true);
    });
    document.addEventListener("keydown", function (e) {
        if (actionLockCount <= 0) return;
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        }
    }, true);

    function inferActionLabel(urlStr) {
        var u = String(urlStr || "").toLowerCase();
        if (u.indexOf("/api/login") !== -1) return "Signing in...";
        if (u.indexOf("/api/register/send-otp") !== -1) return "Sending verification code...";
        if (u.indexOf("/api/register") !== -1) return "Creating account...";
        if (u.indexOf("/api/auth/google") !== -1) return "Completing sign-in...";
        if (u.indexOf("send-otp") !== -1) return "Sending verification code...";
        if (u.indexOf("password") !== -1) return "Updating password...";
        if (u.indexOf("/submit") !== -1) return "Submitting examination...";
        if (u.indexOf("/api/admin/sets/upload") !== -1) return "Uploading question set...";
        if (u.indexOf("/api/admin/notes/upload") !== -1) return "Uploading study note...";
        if (u.indexOf("/publish") !== -1) return "Publishing...";
        if (u.indexOf("/api/logout") !== -1) return "Signing out...";
        return "Processing...";
    }

    function shouldLockFetch(input, init) {
        var urlStr = typeof input === "string" ? input : (input && input.url ? input.url : "");
        var method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
        if (method !== "POST" && method !== "PUT" && method !== "PATCH" && method !== "DELETE") {
            return false;
        }
        if (init && init.keepalive) return false;
        if (urlStr.indexOf("/api/") === -1) return false;
        if (/\/questions\/reorder|\/api\/colony\/record-attempt|\/api\/push\//i.test(urlStr)) {
            return false;
        }
        if (init && init.headers) {
            try {
                if (typeof init.headers.get === "function" && init.headers.get("X-No-UI-Lock")) return false;
                if (init.headers["X-No-UI-Lock"] || init.headers["x-no-ui-lock"]) return false;
            } catch (e) {}
        }
        return true;
    }

    if (typeof window.fetch === "function" && !window.__slogonFetchWrapped) {
        window.__slogonFetchWrapped = true;
        var origFetch = window.fetch.bind(window);
        window.fetch = function (input, init) {
            if (!shouldLockFetch(input, init)) {
                return origFetch(input, init);
            }
            var urlStr = typeof input === "string" ? input : (input && input.url ? input.url : "");
            lock(inferActionLabel(urlStr));
            try {
                return Promise.resolve(origFetch(input, init)).finally(function () {
                    unlock();
                });
            } catch (err) {
                unlock();
                throw err;
            }
        };
    }

    window.SLOGONLoader = {
        show: show,
        hide: hide,
        lock: lock,
        unlock: unlock,
        isLocked: isLocked,
        skeletons: skeletons
    };

    function isPageReload() {
        try {
            if (window.performance && typeof window.performance.getEntriesByType === "function") {
                var navEntries = window.performance.getEntriesByType("navigation");
                if (navEntries && navEntries.length > 0) {
                    return navEntries[0].type === "reload";
                }
            }
            if (window.performance && window.performance.navigation) {
                return window.performance.navigation.type === 1;
            }
        } catch (e) {}
        return false;
    }

    if (isPageReload()) {
        var shownAt = Date.now();
        show("Loading...");
        var dismissReloadLoader = function () {
            if (window.__slogonAuthPending) return;
            var elapsed = Date.now() - shownAt;
            var remaining = Math.max(0, 350 - elapsed);
            setTimeout(hide, remaining);
        };
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", dismissReloadLoader, { once: true });
        } else {
            dismissReloadLoader();
        }
    }
    var swRegPromise = null;
    if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
            swRegPromise = navigator.serviceWorker.register("/sw.js").catch(function () { return null; });
        }, { once: true });
    }

    // Automatic App Update Detector & Professional Update Modal
    (function initAppUpdater() {
        var path = (window.location.pathname || "").toLowerCase();
        if (path.indexOf("/exam") !== -1 || path.indexOf("exam.html") !== -1) return;

        var VERSION_KEY = "slogon_app_version";
        var DISMISS_KEY = "slogon_update_dismissed";
        var lastCheckAt = 0;
        var modalShown = false;

        function injectUpdateStyles() {
            if (document.getElementById("slogon-update-styles")) return;
            var style = document.createElement("style");
            style.id = "slogon-update-styles";
            style.textContent = [
                ".slogon-upd-backdrop{position:fixed;inset:0;z-index:100020;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(20,3,8,0.66);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:slogonUpdFade .22s ease;}",
                "@keyframes slogonUpdFade{from{opacity:0}to{opacity:1}}",
                "@keyframes slogonUpdPop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}",
                ".slogon-upd-card{width:100%;max-width:356px;background:radial-gradient(ellipse at 50% 0%,rgba(124,27,52,0.085) 0%,transparent 58%),linear-gradient(180deg,#FFFFFF 0%,#FCF7F1 100%);border:1.5px solid rgba(218,176,112,0.65);border-radius:26px;overflow:hidden;box-shadow:0 28px 70px rgba(20,2,8,0.44),0 0 0 1px rgba(255,255,255,0.75) inset;font-family:Inter,Arial,sans-serif;color:#2E050E;animation:slogonUpdPop .28s cubic-bezier(.22,1,.36,1);padding:24px 20px 20px;text-align:center;}",
                ".slogon-upd-emblem-wrap{display:flex;flex-direction:column;align-items:center;gap:10px;margin-bottom:14px;}",
                ".slogon-upd-logo-ring{width:62px;height:62px;border-radius:50%;padding:3px;background:linear-gradient(135deg,#E8C088 0%,#B98932 100%);box-shadow:0 8px 22px rgba(124,27,52,0.18);display:flex;align-items:center;justify-content:center;}",
                ".slogon-upd-logo{width:100%;height:100%;border-radius:50%;background:#FFFFFF;object-fit:contain;display:block;}",
                ".slogon-upd-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;background:rgba(124,27,52,0.08);border:1px solid rgba(124,27,52,0.16);color:#6E1226;font-size:10.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;}",
                ".slogon-upd-dot{width:6px;height:6px;border-radius:50%;background:#16A34A;box-shadow:0 0 0 2px rgba(22,163,74,0.22);}",
                ".slogon-upd-title{margin:0 0 6px;font-size:20px;font-weight:800;letter-spacing:-.025em;color:#2A040C;line-height:1.2;}",
                ".slogon-upd-desc{margin:0 0 16px;font-size:13px;line-height:1.5;color:#624448;}",
                ".slogon-upd-whatsnew{text-align:left;background:#F7EFE5;border:1px solid rgba(218,176,112,0.55);border-radius:16px;padding:12px 13px;margin-bottom:18px;}",
                ".slogon-upd-wn-label{font-size:10px;font-weight:800;letter-spacing:1.1px;text-transform:uppercase;color:#8A5A44;margin-bottom:9px;}",
                ".slogon-upd-list{display:flex;flex-direction:column;gap:8px;}",
                ".slogon-upd-item{display:flex;align-items:center;gap:9px;font-size:12.2px;font-weight:600;color:#3F0B17;line-height:1.35;}",
                ".slogon-upd-ico{width:22px;height:22px;border-radius:7px;background:#FFFFFF;border:1px solid rgba(218,176,112,0.55);color:#731429;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 1px 3px rgba(58,1,13,0.06);}",
                ".slogon-upd-actions{display:flex;flex-direction:column;gap:9px;}",
                ".slogon-upd-now{width:100%;height:46px;padding:0 20px;border-radius:999px;border:1.5px solid rgba(232,192,136,0.92);background:linear-gradient(105deg,#7C1B34 0%,#4E091A 100%);color:#FDF4EE;font-size:14px;font-weight:800;letter-spacing:.2px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 10px 24px rgba(58,1,13,0.28),inset 0 1px 0 rgba(255,255,255,0.22);transition:filter .16s ease,transform .16s ease,box-shadow .16s ease;}",
                ".slogon-upd-now:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-1px);box-shadow:0 12px 28px rgba(58,1,13,0.34);}",
                ".slogon-upd-now:active:not(:disabled){transform:scale(0.985);}",
                ".slogon-upd-now:disabled{opacity:.75;cursor:wait;}",
                ".slogon-upd-note{text-align:center;font-size:11px;font-weight:500;color:#826266;margin:0;}"
            ].join("");
            document.head.appendChild(style);
        }

        function showUpdateModal(info) {
            if (modalShown || !document.body) return;
            modalShown = true;
            injectUpdateStyles();

            var ver = String(info && info.version ? info.version : "New");
            var titleText = String(info && info.title ? info.title : "New Update Available");
            var msgText = String(info && info.message ? info.message : "A newer version of SLOGON Academy is ready with the latest improvements.");

            var backdrop = document.createElement("div");
            backdrop.className = "slogon-upd-backdrop";
            backdrop.setAttribute("role", "dialog");
            backdrop.setAttribute("aria-modal", "true");
            backdrop.setAttribute("aria-labelledby", "slogonUpdTitle");

            backdrop.innerHTML = [
                '<div class="slogon-upd-card">',
                '  <div class="slogon-upd-emblem-wrap">',
                '    <div class="slogon-upd-logo-ring"><img class="slogon-upd-logo" src="/assets/images/favicon.png?v=5" alt="SLOGON Academy"></div>',
                '    <span class="slogon-upd-badge"><span class="slogon-upd-dot"></span><span>New Release &bull; v' + ver.replace(/</g, "&lt;") + '</span></span>',
                '  </div>',
                '  <h2 class="slogon-upd-title" id="slogonUpdTitle">' + titleText.replace(/</g, "&lt;") + '</h2>',
                '  <p class="slogon-upd-desc">' + msgText.replace(/</g, "&lt;") + '</p>',
                '  <div class="slogon-upd-whatsnew">',
                '    <div class="slogon-upd-wn-label">What&rsquo;s Included</div>',
                '    <div class="slogon-upd-list">',
                '      <div class="slogon-upd-item"><span class="slogon-upd-ico"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></span><span>Faster loading &amp; smoother mobile scroll</span></div>',
                '      <div class="slogon-upd-item"><span class="slogon-upd-ico"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></span><span>Upgraded PDF Study Notes viewer</span></div>',
                '      <div class="slogon-upd-item"><span class="slogon-upd-ico"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span><span>Latest UI polish &amp; stability fixes</span></div>',
                '    </div>',
                '  </div>',
                '  <div class="slogon-upd-actions">',
                '    <button type="button" class="slogon-upd-now" id="slogonUpdNowBtn">',
                '      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
                '      <span>Update &amp; Relaunch</span>',
                '    </button>',
                '    <p class="slogon-upd-note">Your account remains signed in &bull; Takes a moment</p>',
                '  </div>',
                '</div>'
            ].join("");

            document.body.appendChild(backdrop);

            var nowBtn = document.getElementById("slogonUpdNowBtn");

            if (nowBtn) {
                nowBtn.addEventListener("click", async function () {
                    nowBtn.disabled = true;
                    var span = nowBtn.querySelector("span");
                    if (span) span.textContent = "Updating...";
                    try {
                        localStorage.setItem(VERSION_KEY, ver);
                        sessionStorage.setItem("slogon_upd_shown_session", "1");
                        sessionStorage.removeItem(DISMISS_KEY);
                    } catch (e) {}

                    try {
                        if ("caches" in window) {
                            var keys = await caches.keys();
                            await Promise.all(keys.map(function (k) { return caches.delete(k); }));
                        }
                    } catch (e) {}

                    try {
                        if ("serviceWorker" in navigator) {
                            var reg = (swRegPromise ? await swRegPromise : await navigator.serviceWorker.getRegistration("/sw.js"));
                            if (reg && typeof reg.update === "function") {
                                await reg.update();
                            }
                        }
                    } catch (e) {}

                    window.location.reload();
                });
            }
        }

        function checkForUpdate(forceFresh) {
            var now = Date.now();
            if (!forceFresh && now - lastCheckAt < 180000) return;
            lastCheckAt = now;

            fetch("/version.json?t=" + now, { method: "GET", cache: "no-store" })
                .then(function (res) { return res.ok ? res.json() : null; })
                .then(function (data) {
                    if (!data || !data.version) return;
                    var serverVer = String(data.version).trim();
                    var localVer = null;
                    try {
                        localVer = localStorage.getItem(VERSION_KEY);
                    } catch (e) {}

                    if (!localVer) {
                        try { localStorage.setItem(VERSION_KEY, serverVer); } catch (e) {}
                        return;
                    }

                    if (localVer !== serverVer) {
                        if (document.readyState === "loading") {
                            document.addEventListener("DOMContentLoaded", function () {
                                showUpdateModal(data);
                            }, { once: true });
                        } else {
                            showUpdateModal(data);
                        }
                    }
                })
                .catch(function () {});
        }

        // Check immediately on fresh app/tab entry, only show modal when new update is pushed
        var isFreshLaunch = false;
        try {
            if (!sessionStorage.getItem("slogon_upd_tab_checked")) {
                sessionStorage.setItem("slogon_upd_tab_checked", "1");
                isFreshLaunch = true;
            }
        } catch (e) {}

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", function () {
                checkForUpdate(isFreshLaunch);
            }, { once: true });
        } else {
            checkForUpdate(isFreshLaunch);
        }

        document.addEventListener("visibilitychange", function () {
            if (document.visibilityState === "visible") {
                checkForUpdate(false);
            }
        });
    })();
})();
