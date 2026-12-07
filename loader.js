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
                ".slogon-upd-backdrop{position:fixed;inset:0;z-index:100020;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(28,4,10,0.58);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);animation:slogonUpdFade .22s ease;}",
                "@keyframes slogonUpdFade{from{opacity:0}to{opacity:1}}",
                "@keyframes slogonUpdPop{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}",
                ".slogon-upd-card{width:100%;max-width:410px;background:linear-gradient(165deg,#FFFDF9 0%,#FAF0E6 100%);border:1.5px solid #E2B887;border-radius:24px;overflow:hidden;box-shadow:0 24px 60px rgba(32,2,10,0.34);font-family:Inter,Arial,sans-serif;color:#3A010D;animation:slogonUpdPop .26s cubic-bezier(.22,1,.36,1);}",
                ".slogon-upd-head{background:linear-gradient(135deg,#6E1226 0%,#4E0C1D 100%);padding:18px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1.5px solid rgba(232,192,136,0.45);}",
                ".slogon-upd-brand{display:flex;align-items:center;gap:11px;}",
                ".slogon-upd-logo{width:38px;height:38px;border-radius:11px;background:#FDF4EE;padding:4px;border:1.25px solid #E8C088;object-fit:contain;box-shadow:0 4px 10px rgba(0,0,0,0.22);}",
                ".slogon-upd-kicker{font-size:10px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#FBDEC7;opacity:.92;}",
                ".slogon-upd-name{font-size:14px;font-weight:800;color:#FFFFFF;letter-spacing:.3px;margin-top:1px;}",
                ".slogon-upd-ver{padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.14);border:1px solid rgba(232,192,136,0.65);color:#FBDEC7;font-size:11px;font-weight:700;white-space:nowrap;}",
                ".slogon-upd-body{padding:20px 20px 18px;}",
                ".slogon-upd-title{margin:0 0 8px;font-size:18px;font-weight:800;color:#3A010D;line-height:1.25;}",
                ".slogon-upd-desc{margin:0 0 14px;font-size:13.5px;line-height:1.55;color:#5D3A3E;}",
                ".slogon-upd-pill{display:flex;align-items:center;gap:9px;padding:10px 12px;border-radius:12px;background:#F5E6D6;border:1px solid rgba(226,184,135,0.65);font-size:12.5px;font-weight:600;color:#4E0C1D;margin-bottom:18px;}",
                ".slogon-upd-pill svg{flex-shrink:0;color:#7C1B34;}",
                ".slogon-upd-actions{display:flex;align-items:center;gap:10px;}",
                ".slogon-upd-later{flex:0 0 auto;height:42px;padding:0 16px;border-radius:999px;border:1.25px solid #D9C3B0;background:#FFFFFF;color:#5D3A3E;font-size:13px;font-weight:700;cursor:pointer;transition:background-color .16s ease,border-color .16s ease;}",
                ".slogon-upd-later:hover{background:#FAF0E6;border-color:#BD8B7F;}",
                ".slogon-upd-now{flex:1;height:42px;padding:0 18px;border-radius:999px;border:1.5px solid rgba(232,192,136,0.85);background:linear-gradient(105deg,#7C1B34 0%,#570215 100%);color:#FDF4EE;font-size:13.5px;font-weight:800;letter-spacing:.2px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 6px 16px rgba(58,1,13,0.25);transition:filter .16s ease,transform .16s ease;}",
                ".slogon-upd-now:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-1px);}",
                ".slogon-upd-now:disabled{opacity:.72;cursor:wait;}",
                "@media (max-width:520px){.slogon-upd-backdrop{align-items:flex-end;padding:12px 12px calc(14px + env(safe-area-inset-bottom,0px));}.slogon-upd-card{border-radius:22px;}}"
            ].join("");
            document.head.appendChild(style);
        }

        function showUpdateModal(info) {
            if (modalShown || !document.body) return;
            modalShown = true;
            injectUpdateStyles();

            var ver = String(info && info.version ? info.version : "New");
            var titleText = String(info && info.title ? info.title : "New Update Available");
            var msgText = String(info && info.message ? info.message : "A newer version of SLOGON Academy is ready with the latest features and improvements.");

            var backdrop = document.createElement("div");
            backdrop.className = "slogon-upd-backdrop";
            backdrop.setAttribute("role", "dialog");
            backdrop.setAttribute("aria-modal", "true");
            backdrop.setAttribute("aria-labelledby", "slogonUpdTitle");

            backdrop.innerHTML = [
                '<div class="slogon-upd-card">',
                '  <div class="slogon-upd-head">',
                '    <div class="slogon-upd-brand">',
                '      <img class="slogon-upd-logo" src="/assets/images/favicon.png?v=3" alt="SLOGON">',
                '      <div>',
                '        <div class="slogon-upd-kicker">Update Available</div>',
                '        <div class="slogon-upd-name">SLOGON ACADEMY</div>',
                '      </div>',
                '    </div>',
                '    <span class="slogon-upd-ver">v' + ver.replace(/</g, "&lt;") + '</span>',
                '  </div>',
                '  <div class="slogon-upd-body">',
                '    <h2 class="slogon-upd-title" id="slogonUpdTitle">' + titleText.replace(/</g, "&lt;") + '</h2>',
                '    <p class="slogon-upd-desc">' + msgText.replace(/</g, "&lt;") + '</p>',
                '    <div class="slogon-upd-pill">',
                '      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></svg>',
                '      <span>Includes latest UI refinements, features &amp; stability fixes</span>',
                '    </div>',
                '    <div class="slogon-upd-actions">',
                '      <button type="button" class="slogon-upd-later" id="slogonUpdLaterBtn">Later</button>',
                '      <button type="button" class="slogon-upd-now" id="slogonUpdNowBtn">',
                '        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
                '        <span>Update Now</span>',
                '      </button>',
                '    </div>',
                '  </div>',
                '</div>'
            ].join("");

            document.body.appendChild(backdrop);

            var laterBtn = document.getElementById("slogonUpdLaterBtn");
            var nowBtn = document.getElementById("slogonUpdNowBtn");

            if (laterBtn) {
                laterBtn.addEventListener("click", function () {
                    try { sessionStorage.setItem(DISMISS_KEY, ver); } catch (e) {}
                    backdrop.remove();
                    modalShown = false;
                });
            }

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
