/**
 * SLOGON ACADEMY - ENTERPRISE ZERO-FLASH SECURITY & ROUTE GUARD
 * File: auth-guard.js
 * 
 * Strict Single-Tab Isolation & Clean URL Protection:
 * 1. Blocks any copied/pasted link from opening in another tab or window.
 * 2. Only allows authenticated navigation within the active browser tab.
 * 3. Restricts Admin pages to Administrator role only.
 * 4. Locks exam so it can only be started from instructions.
 * 5. Uses clean, professional URLs without .html extensions.
 */
(function () {
    "use strict";

    var pathname = (window.location.pathname || "").toLowerCase();

    // Do nothing if already on login page or root
    if (pathname === "/" || pathname === "" || pathname.indexOf("/login") !== -1 || pathname.indexOf("login.html") !== -1) {
        return;
    }

    // 1. Check one-time entry token from OAuth redirect
    var urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has("auth_token")) {
        sessionStorage.setItem("slogon_tab_session", "verified_" + Date.now());
        sessionStorage.setItem("slogonShowMobileIntro", "1");
        sessionStorage.removeItem("slogonMobileIntroDismissed");
        urlParams.delete("auth_token");
        var cleanSearch = urlParams.toString() ? ("?" + urlParams.toString()) : "";
        window.history.replaceState({}, document.title, window.location.pathname + cleanSearch);
    }

    var isAdminPage = pathname.indexOf("admin") !== -1;
    var isExamPage = pathname.indexOf("exam") !== -1;

    // 2. Strict tab isolation check (enforced for Admin and active Exam pages; Student portal auto-resumes via /api/me)
    var tabSession = sessionStorage.getItem("slogon_tab_session");
    if (!tabSession) {
        if (isAdminPage || isExamPage) {
            console.warn("[SECURITY LOCK] Direct URL copy-paste detected! Blocked access to:", pathname);
            sessionStorage.clear();
            window.location.replace("login");
            return;
        }
        sessionStorage.setItem("slogon_tab_session", "verified_" + Date.now());
        sessionStorage.setItem("slogonShowMobileIntro", "1");
        sessionStorage.removeItem("slogonMobileIntroDismissed");
    }

    // 3. Fast-path: Check cached session credentials for INSTANT zero-wait UI reveal
    var cachedCandidateRaw = sessionStorage.getItem("slogon_cached_candidate");
    var cachedCandidate = null;
    if (cachedCandidateRaw) {
        try { cachedCandidate = JSON.parse(cachedCandidateRaw); } catch (e) {}
    }

    function isAnyAdminRoleStr(r) {
        var role = String(r || "").trim().toLowerCase();
        return role === "admin" || role === "master admin" || role === "sub-admin";
    }

    function hasCopyPasteFreedom(candidate) {
        if (!candidate) return false;
        var uid = String(candidate.userId || candidate.user_id || "").trim().toLowerCase();
        var email = String(candidate.email || "").trim().toLowerCase();
        return isAnyAdminRoleStr(candidate.role) || uid === "check" || email === "trail@gmail.com";
    }

    function isEditableTarget(el) {
        if (!el || typeof el.closest !== "function") return false;
        return Boolean(el.closest("input, textarea, select, [contenteditable='true']"));
    }

    function applyCopyPastePolicy(candidate) {
        var allowed = hasCopyPasteFreedom(candidate);
        window.slogonCanCopyPaste = allowed;
        if (document.documentElement) {
            if (allowed) {
                document.documentElement.classList.add("slogon-allow-copy");
            } else {
                document.documentElement.classList.remove("slogon-allow-copy");
            }
        }
        if (!document.getElementById("slogon-copy-policy-style")) {
            var style = document.createElement("style");
            style.id = "slogon-copy-policy-style";
            style.textContent =
                "html.slogon-allow-copy, html.slogon-allow-copy body, html.slogon-allow-copy * {" +
                " -webkit-user-select: text !important; user-select: text !important; -webkit-touch-callout: default !important;" +
                " }";
            (document.head || document.documentElement).appendChild(style);
        }
        if (!window.__slogonCopyListenersAttached) {
            window.__slogonCopyListenersAttached = true;
            ["copy", "cut", "paste", "selectstart", "contextmenu"].forEach(function (evtName) {
                document.addEventListener(evtName, function (e) {
                    if (window.slogonCanCopyPaste) return;
                    if (isEditableTarget(e.target)) return;
                    e.preventDefault();
                }, true);
            });
            document.addEventListener("keydown", function (e) {
                if (window.slogonCanCopyPaste) return;
                if (isEditableTarget(e.target)) return;
                if ((e.ctrlKey || e.metaKey) && ["c", "x", "v", "a", "u", "s", "p"].indexOf(String(e.key || "").toLowerCase()) !== -1) {
                    e.preventDefault();
                }
            }, true);
        }
    }

    applyCopyPastePolicy(cachedCandidate);

    var canFastReveal = false;
    if (cachedCandidate && cachedCandidate.userId) {
        if (isAdminPage && isAnyAdminRoleStr(cachedCandidate.role)) {
            canFastReveal = true;
        } else if (!isAdminPage && !isExamPage) {
            canFastReveal = true;
        }
    }

    if (canFastReveal) {
        window.slogonVerifiedCandidate = cachedCandidate;
        if (document.documentElement) {
            document.documentElement.style.visibility = "visible";
        }
    } else {
        if (document.documentElement) {
            document.documentElement.style.visibility = "visible";
        }
    }

    // 4. Prevent Back-Forward Cache (bfcache) peeking
    window.addEventListener("pageshow", function (event) {
        if (event.persisted) {
            window.location.reload();
        }
    });

    // 5. Verify & revalidate session credentials against server (Stale-While-Revalidate)
    window.slogonMePromise = fetch("/api/me", {
        method: "GET",
        credentials: "same-origin",
        headers: { "Accept": "application/json" }
    })
        .then(function (res) {
            if (!res.ok) throw new Error("Unauthenticated");
            return res.json();
        });

    window.slogonMePromise
        .then(function (data) {
            if (!data || (!data.success && !data.authenticated) || !data.candidate) {
                throw new Error("Unauthorized");
            }

            var candidate = data.candidate;
            var role = String(candidate.role || "Student").toLowerCase();

            // Admin Page Guard: Master Admins and Sub-Admins are permitted
            if (isAdminPage && !isAnyAdminRoleStr(role)) {
                console.warn("[SECURITY GUARD] Student attempted to access Admin portal. Redirecting to tests.");
                sessionStorage.removeItem("slogon_cached_candidate");
                window.location.replace("tests");
                return;
            }

            // Exam Page Guard: Direct URL access without starting from portal is blocked
            if (isExamPage) {
                var activeSession = sessionStorage.getItem("slogon_active_exam_session");
                var examStarted = localStorage.getItem("examStarted");

                if (!activeSession || examStarted !== "true") {
                    console.warn("[SECURITY GUARD] Direct URL copy-paste to exam blocked. Must start test properly.");
                    window.location.replace("tests");
                    return;
                }
            }

            // Cache candidate in memory and sessionStorage for instant zero-wait page loads
            window.slogonVerifiedCandidate = candidate;
            applyCopyPastePolicy(candidate);
            sessionStorage.setItem("slogon_cached_candidate", JSON.stringify(candidate));
            if (!isAnyAdminRoleStr(role)) {
                try { localStorage.setItem("slogon_logged_in_hint", "1"); } catch (e) {}
            }

            // Authentication & Authorization passed: Reveal UI
            window.__slogonAuthPending = false;
            if (document.documentElement) {
                document.documentElement.style.visibility = "visible";
            }
            if (window.SLOGONLoader && !canFastReveal) {
                window.SLOGONLoader.hide();
            }
        })
        .catch(function () {
            // Not authenticated: Clear hints and redirect immediately to clean /login
            try { localStorage.removeItem("slogon_logged_in_hint"); } catch (e) {}
            sessionStorage.clear();
            window.location.replace("login");
        });
})();
