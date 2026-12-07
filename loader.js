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

    window.SLOGONLoader = {
        show: show,
        hide: hide,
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
                ".slogon-upd-backdrop{position:fixed;inset:0;z-index:100020;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(24,4,9,0.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:slogonUpdFade .22s ease;}",
                "@keyframes slogonUpdFade{from{opacity:0}to{opacity:1}}",
                "@keyframes slogonUpdPop{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}",
                ".slogon-upd-card{width:100%;max-width:360px;background:linear-gradient(170deg,#FFFFFF 0%,#FDF7F0 100%);border:1.5px solid #DFB786;border-radius:22px;overflow:hidden;box-shadow:0 26px 64px rgba(24,2,8,0.38),0 0 0 1px rgba(255,255,255,0.5) inset;font-family:Inter,Arial,sans-serif;color:#3A010D;animation:slogonUpdPop .26s cubic-bezier(.22,1,.36,1);}",
                ".slogon-upd-head{position:relative;background:radial-gradient(circle at 18% 0%,rgba(232,192,136,0.16) 0%,transparent 58%),linear-gradient(135deg,#731429 0%,#4B0A1A 100%);padding:16px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:1.5px solid rgba(232,192,136,0.5);}",
                ".slogon-upd-brand{display:flex;align-items:center;gap:11px;}",
                ".slogon-upd-logo{width:36px;height:36px;border-radius:50%;background:#FFFFFF;padding:2px;border:1.5px solid #E8C088;object-fit:contain;box-shadow:0 4px 12px rgba(0,0,0,0.24);}",
                ".slogon-upd-kicker{font-size:9.5px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:#E8C088;}",
                ".slogon-upd-name{font-size:13.5px;font-weight:800;color:#FFFFFF;letter-spacing:.35px;margin-top:1px;}",
                ".slogon-upd-ver{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.12);border:1px solid rgba(232,192,136,0.65);color:#FDF4EE;font-size:10.5px;font-weight:700;white-space:nowrap;}",
                ".slogon-upd-dot{width:6px;height:6px;border-radius:50%;background:#4ADE80;box-shadow:0 0 6px rgba(74,222,128,0.8);}",
                ".slogon-upd-body{padding:18px 18px 16px;}",
                ".slogon-upd-title{margin:0 0 6px;font-size:18px;font-weight:800;letter-spacing:-.02em;color:#2E050E;line-height:1.25;}",
                ".slogon-upd-desc{margin:0 0 14px;font-size:13px;line-height:1.55;color:#5D3A3E;}",
                ".slogon-upd-list{display:flex;flex-direction:column;gap:8px;padding:11px 12px;border-radius:14px;background:#F7EBDD;border:1px solid rgba(226,184,135,0.7);margin-bottom:16px;}",
                ".slogon-upd-item{display:flex;align-items:center;gap:9px;font-size:12px;font-weight:600;color:#4B0A1A;line-height:1.35;}",
                ".slogon-upd-chk{width:18px;height:18px;border-radius:50%;background:rgba(124,27,52,0.11);color:#731429;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}",
                ".slogon-upd-actions{display:flex;flex-direction:column;gap:8px;}",
                ".slogon-upd-now{width:100%;height:44px;padding:0 18px;border-radius:999px;border:1.5px solid rgba(232,192,136,0.9);background:linear-gradient(105deg,#7C1B34 0%,#54081B 100%);color:#FDF4EE;font-size:13.5px;font-weight:800;letter-spacing:.25px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 8px 20px rgba(58,1,13,0.28),inset 0 1px 0 rgba(255,255,255,0.22);transition:filter .16s ease,transform .16s ease,box-shadow .16s ease;}",
                ".slogon-upd-now:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-1px);box-shadow:0 10px 24px rgba(58,1,13,0.34);}",
                ".slogon-upd-now:active:not(:disabled){transform:scale(0.985);}",
                ".slogon-upd-now:disabled{opacity:.75;cursor:wait;}",
                ".slogon-upd-note{text-align:center;font-size:11px;font-weight:500;color:#7E5A5E;margin:0;}"
            ].join("");
            document.head.appendChild(style);
        }

        function showUpdateModal(info) {
            if (modalShown || !document.body) return;
            modalShown = true;
            injectUpdateStyles();

            var ver = String(info && info.version ? info.version : "New");
            var titleText = String(info && info.title ? info.title : "Update Ready");
            var msgText = String(info && info.message ? info.message : "A newer version of SLOGON Academy is ready with the latest improvements.");

            var backdrop = document.createElement("div");
            backdrop.className = "slogon-upd-backdrop";
            backdrop.setAttribute("role", "dialog");
            backdrop.setAttribute("aria-modal", "true");
            backdrop.setAttribute("aria-labelledby", "slogonUpdTitle");

            backdrop.innerHTML = [
                '<div class="slogon-upd-card">',
                '  <div class="slogon-upd-head">',
                '    <div class="slogon-upd-brand">',
                '      <img class="slogon-upd-logo" src="/assets/images/favicon.png?v=5" alt="SLOGON">',
                '      <div>',
                '        <div class="slogon-upd-kicker">App Update</div>',
                '        <div class="slogon-upd-name">SLOGON ACADEMY</div>',
                '      </div>',
                '    </div>',
                '    <span class="slogon-upd-ver"><span class="slogon-upd-dot"></span><span>v' + ver.replace(/</g, "&lt;") + '</span></span>',
                '  </div>',
                '  <div class="slogon-upd-body">',
                '    <h2 class="slogon-upd-title" id="slogonUpdTitle">' + titleText.replace(/</g, "&lt;") + '</h2>',
                '    <p class="slogon-upd-desc">' + msgText.replace(/</g, "&lt;") + '</p>',
                '    <div class="slogon-upd-list">',
                '      <div class="slogon-upd-item"><span class="slogon-upd-chk"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span><span>Latest features &amp; interface polish</span></div>',
                '      <div class="slogon-upd-item"><span class="slogon-upd-chk"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span><span>Faster loading &amp; stability improvements</span></div>',
                '    </div>',
                '    <div class="slogon-upd-actions">',
                '      <button type="button" class="slogon-upd-now" id="slogonUpdNowBtn">',
                '        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
                '        <span>Update Now</span>',
                '      </button>',
                '      <p class="slogon-upd-note">Takes a moment &bull; Your account stays signed in</p>',
                '    </div>',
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

        function checkForUpdate() {
            var now = Date.now();
            if (now - lastCheckAt < 180000) return;
            lastCheckAt = now;

            fetch("/version.json?t=" + now, { method: "GET", cache: "no-store" })
                .then(function (res) { return res.ok ? res.json() : null; })
                .then(function (data) {
                    if (!data || !data.version) return;
                    var serverVer = String(data.version).trim();
                    var localVer = null;
                    var dismissedVer = null;
                    try {
                        localVer = localStorage.getItem(VERSION_KEY);
                        dismissedVer = sessionStorage.getItem(DISMISS_KEY);
                    } catch (e) {}

                    if (!localVer) {
                        try { localStorage.setItem(VERSION_KEY, serverVer); } catch (e) {}
                        return;
                    }

                    if (localVer !== serverVer && dismissedVer !== serverVer) {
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

        window.addEventListener("load", function () {
            setTimeout(checkForUpdate, 1200);
        }, { once: true });

        document.addEventListener("visibilitychange", function () {
            if (document.visibilityState === "visible") {
                checkForUpdate();
            }
        });
    })();
})();
