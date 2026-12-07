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
    if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("/sw.js").catch(function () {});
        }, { once: true });
    }
})();
