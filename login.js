"use strict";

// If opened via VS Code Live Server (port 5500/5501/etc.), auto-redirect to the Express server on port 3000
if (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") {
    if (window.location.port === "5500" || window.location.port === "5501" || window.location.port === "5502") {
        window.location.replace(`http://localhost:3000${window.location.pathname}${window.location.search}`);
    }
}

// Auto-login for returning students with an active persistent session
(function autoResumeStudentSession() {
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("logout") === "1") return;
        if (localStorage.getItem("slogon_logged_in_hint") !== "1") return;
        fetch("/api/me", { method: "GET", credentials: "same-origin", cache: "no-store" })
            .then(r => r.ok ? r.json() : null)
            .then(data => {
                if (!data || !data.success || !data.authenticated || !data.candidate) return;
                const role = String(data.candidate.role || "Student").toLowerCase();
                if (role === "admin" || role === "master admin" || role === "sub-admin") return;
                sessionStorage.setItem("slogon_tab_session", "verified_" + Date.now());
                sessionStorage.setItem("slogon_cached_candidate", JSON.stringify(data.candidate));
                const reqPage = params.get("redirect");
                const allowed = ["tests", "tests.html", "profile", "profile.html", "notes", "notes.html"];
                redirectStudentToPortal(reqPage, allowed, "tests");
            })
            .catch(() => {});
    } catch (_) {}
})();

// -------------------------------------------------------------
// DOM ELEMENTS
// -------------------------------------------------------------

function redirectStudentToPortal(reqPage, allowed, fallbackPage) {
    const cleanTarget = reqPage ? reqPage.replace(/\.html$/, "") : "";
    const targetPage = cleanTarget && cleanTarget !== "admin" && (allowed.includes(cleanTarget) || allowed.includes(reqPage))
        ? cleanTarget
        : fallbackPage;
    sessionStorage.removeItem("slogon_student_tests_cache");
    sessionStorage.removeItem("slogon_published_notes_cache");
    sessionStorage.setItem("slogonShowMobileIntro", "1");
    sessionStorage.removeItem("slogonMobileIntroDismissed");
    if (window.SLOGONLoader) window.SLOGONLoader.show("Opening your portal...");
    window.location.replace(targetPage);
}

// Slider Elements
const authSwitchBg = document.getElementById("authSwitchBg");
const tabLoginBtn = document.getElementById("tabLoginBtn");
const tabRegisterBtn = document.getElementById("tabRegisterBtn");
const loginSlide = document.getElementById("loginSlide");
const registerSlide = document.getElementById("registerSlide");
const authCard = document.getElementById("authCard");
const linkToRegister = document.getElementById("linkToRegister");
const linkToLogin = document.getElementById("linkToLogin");

// Login Elements
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const message = document.getElementById("message");
const passwordInput = document.getElementById("password");
const togglePasswordButton = document.getElementById("togglePassword");
const eyeOpenIcon = document.getElementById("eyeOpenIcon");
const eyeClosedIcon = document.getElementById("eyeClosedIcon");
const googleLoginBtn = document.getElementById("googleLoginBtn");

// Register Elements
const registerForm = document.getElementById("registerForm");
const registerButton = document.getElementById("registerButton");
const regMessage = document.getElementById("regMessage");
const regName = document.getElementById("regName");
const regEmail = document.getElementById("regEmail");
const regPhone = document.getElementById("regPhone");
const regExamCombination = document.getElementById("regExamCombination");
const regUserId = document.getElementById("regUserId");
const regPassword = document.getElementById("regPassword");
const regConfirmPassword = document.getElementById("regConfirmPassword");
const toggleRegPassword = document.getElementById("toggleRegPassword");
const eyeOpenRegIcon = document.getElementById("eyeOpenRegIcon");
const eyeClosedRegIcon = document.getElementById("eyeClosedRegIcon");
const toggleRegConfirmPassword = document.getElementById("toggleRegConfirmPassword");
const eyeOpenRegConfirmIcon = document.getElementById("eyeOpenRegConfirmIcon");
const eyeClosedRegConfirmIcon = document.getElementById("eyeClosedRegConfirmIcon");
const googleRegisterBtn = document.getElementById("googleRegisterBtn");
const topbarHelpLink = document.getElementById("topbarHelpLink");

// Google Setup Elements (Password Creation)
const googleSetupSlide = document.getElementById("googleSetupSlide");
const googleSetupForm = document.getElementById("googleSetupForm");
const gSetupToken = document.getElementById("gSetupToken");
const gSetupPhone = document.getElementById("gSetupPhone");
const gSetupExamCombination = document.getElementById("gSetupExamCombination");
const gSetupUserId = document.getElementById("gSetupUserId");
const gSetupPassword = document.getElementById("gSetupPassword");
const gSetupConfirmPassword = document.getElementById("gSetupConfirmPassword");
const gSetupSubmitBtn = document.getElementById("gSetupSubmitBtn");
const gSetupMessage = document.getElementById("gSetupMessage");
const gVerifiedName = document.getElementById("gVerifiedName");
const gVerifiedEmail = document.getElementById("gVerifiedEmail");
const toggleGSetupPassword = document.getElementById("toggleGSetupPassword");
const eyeOpenGSetupIcon = document.getElementById("eyeOpenGSetupIcon");
const eyeClosedGSetupIcon = document.getElementById("eyeClosedGSetupIcon");
const linkBackFromGSetup = document.getElementById("linkBackFromGSetup");
const authSwitchWrapper = document.querySelector(".auth-switch-wrapper");

// Destination Navigation
const params = new URLSearchParams(window.location.search);
const requestedPage = params.get("next");
const allowedPages = ["exam", "tests", "admin", "instructions", "result", "exam.html", "tests.html", "admin.html"];
const redirectPage = "tests";

// -------------------------------------------------------------
// SLIDING TAB SWITCH CONTROLLER
// -------------------------------------------------------------

let currentTab = "register"; // "register" (default exact mockup) or "login"

function switchToLogin() {
    currentTab = "login";
    if (authSwitchBg) authSwitchBg.style.transform = "translateX(0%)";

    if (tabLoginBtn) {
        tabLoginBtn.classList.add("active");
        tabLoginBtn.setAttribute("aria-selected", "true");
    }
    if (tabRegisterBtn) {
        tabRegisterBtn.classList.remove("active");
        tabRegisterBtn.setAttribute("aria-selected", "false");
    }

    const _fSlide = document.getElementById("forgotSlide");
    const _rSlide = document.getElementById("resetPwdSlide");
    if (_fSlide) { _fSlide.classList.remove("active", "slide-in-right", "slide-in-left"); _fSlide.style.display = ""; }
    if (_rSlide) { _rSlide.classList.remove("active", "slide-in-right", "slide-in-left"); _rSlide.style.display = ""; }

    if (googleSetupSlide) {
        googleSetupSlide.classList.remove("active", "slide-in-right", "slide-in-left");
        googleSetupSlide.style.display = "";
    }
    if (registerSlide) {
        registerSlide.classList.remove("active", "slide-in-right", "slide-in-left");
        registerSlide.style.display = "";
    }
    if (loginSlide) {
        loginSlide.classList.remove("slide-in-right");
        loginSlide.style.display = "";
        loginSlide.classList.add("active", "slide-in-left");
    }

    if (authSwitchWrapper) {
        authSwitchWrapper.style.display = "flex";
    }

    if (authCard) authCard.scrollTop = 0;
    if (regMessage) regMessage.textContent = "";
}

function switchToRegister() {
    currentTab = "register";
    if (authSwitchBg) authSwitchBg.style.transform = "translateX(100%)";

    if (tabRegisterBtn) {
        tabRegisterBtn.classList.add("active");
        tabRegisterBtn.setAttribute("aria-selected", "true");
    }
    if (tabLoginBtn) {
        tabLoginBtn.classList.remove("active");
        tabLoginBtn.setAttribute("aria-selected", "false");
    }

    const _fSlide = document.getElementById("forgotSlide");
    const _rSlide = document.getElementById("resetPwdSlide");
    if (_fSlide) { _fSlide.classList.remove("active", "slide-in-right", "slide-in-left"); _fSlide.style.display = ""; }
    if (_rSlide) { _rSlide.classList.remove("active", "slide-in-right", "slide-in-left"); _rSlide.style.display = ""; }

    if (googleSetupSlide) {
        googleSetupSlide.classList.remove("active", "slide-in-right", "slide-in-left");
        googleSetupSlide.style.display = "";
    }
    if (loginSlide) {
        loginSlide.classList.remove("active", "slide-in-right", "slide-in-left");
        loginSlide.style.display = "";
    }
    if (registerSlide) {
        registerSlide.classList.remove("slide-in-left");
        registerSlide.style.display = "";
        registerSlide.classList.add("active", "slide-in-right");
    }

    if (authSwitchWrapper) {
        authSwitchWrapper.style.display = "flex";
    }

    if (authCard) authCard.scrollTop = 0;
    if (message) message.textContent = "";
    if (regName && !regName.value) {
        setTimeout(() => regName.focus({ preventScroll: true }), 100);
    }
}

// Forward mouse wheel events on right panel directly to the scrollable card
const authRightPanel = document.querySelector(".auth-right-panel");
if (authRightPanel && authCard) {
    authRightPanel.addEventListener("wheel", (e) => {
        if (e.target !== authCard && !authCard.contains(e.target)) {
            authCard.scrollTop += e.deltaY;
        }
    }, { passive: true });
}

if (tabLoginBtn) tabLoginBtn.addEventListener("click", switchToLogin);
if (tabRegisterBtn) tabRegisterBtn.addEventListener("click", switchToRegister);

if (linkToRegister) {
    linkToRegister.addEventListener("click", (e) => {
        e.preventDefault();
        switchToRegister();
    });
}

if (linkToLogin) {
    linkToLogin.addEventListener("click", (e) => {
        e.preventDefault();
        switchToLogin();
    });
}

// Check URL param: ?tab=login or ?login=1 (registerSlide is already active in HTML by default)
if (params.get("tab") === "login" || params.get("login") === "1") {
    switchToLogin();
}

// -------------------------------------------------------------
// TOUCH SWIPE GESTURE SUPPORT (MOBILE)
// -------------------------------------------------------------

let touchStartX = 0;
let touchStartY = 0;
let touchEndX = 0;
let touchEndY = 0;

if (authCard) {
    authCard.addEventListener("touchstart", (e) => {
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    authCard.addEventListener("touchend", (e) => {
        touchEndX = e.changedTouches[0].screenX;
        touchEndY = e.changedTouches[0].screenY;
        handleGesture();
    }, { passive: true });
}

function handleGesture() {
    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;

    if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
        if (deltaX < 0 && currentTab === "login") {
            switchToRegister();
        } else if (deltaX > 0 && currentTab === "register") {
            switchToLogin();
        }
    }
}

// -------------------------------------------------------------
// PASSWORD VISIBILITY TOGGLES
// -------------------------------------------------------------

if (togglePasswordButton && passwordInput) {
    togglePasswordButton.addEventListener("click", () => {
        const isPassword = passwordInput.type === "password";
        passwordInput.type = isPassword ? "text" : "password";

        if (eyeOpenIcon && eyeClosedIcon) {
            eyeOpenIcon.style.display = isPassword ? "none" : "block";
            eyeClosedIcon.style.display = isPassword ? "block" : "none";
        }

        const label = isPassword ? "Hide password" : "Show password";
        togglePasswordButton.setAttribute("aria-label", label);
        togglePasswordButton.setAttribute("title", label);
        passwordInput.focus({ preventScroll: true });
    });
}

if (toggleRegPassword && regPassword) {
    toggleRegPassword.addEventListener("click", () => {
        const isPassword = regPassword.type === "password";
        regPassword.type = isPassword ? "text" : "password";

        if (eyeOpenRegIcon && eyeClosedRegIcon) {
            eyeOpenRegIcon.style.display = isPassword ? "none" : "block";
            eyeClosedRegIcon.style.display = isPassword ? "block" : "none";
        }

        const label = isPassword ? "Hide password" : "Show password";
        toggleRegPassword.setAttribute("aria-label", label);
        toggleRegPassword.setAttribute("title", label);
        regPassword.focus({ preventScroll: true });
    });
}

if (toggleRegConfirmPassword && regConfirmPassword) {
    toggleRegConfirmPassword.addEventListener("click", () => {
        const isPassword = regConfirmPassword.type === "password";
        regConfirmPassword.type = isPassword ? "text" : "password";

        if (eyeOpenRegConfirmIcon && eyeClosedRegConfirmIcon) {
            eyeOpenRegConfirmIcon.style.display = isPassword ? "none" : "block";
            eyeClosedRegConfirmIcon.style.display = isPassword ? "block" : "none";
        }

        const label = isPassword ? "Hide password" : "Show password";
        toggleRegConfirmPassword.setAttribute("aria-label", label);
        toggleRegConfirmPassword.setAttribute("title", label);
        regConfirmPassword.focus({ preventScroll: true });
    });
}

// Help Link: opens official SLOGON Academy support email
if (topbarHelpLink) {
    topbarHelpLink.addEventListener("click", (e) => {
        e.preventDefault();
        window.location.href = "mailto:contactslogonacademy@gmail.com?subject=SLOGON%20Academy%20Support";
    });
}

// -------------------------------------------------------------
// GOOGLE IDENTITY SERVICES (GIS) AUTHENTICATION
// -------------------------------------------------------------

let googleClientId = null;

async function checkGoogleConfig() {
    try {
        const cachedClientId = sessionStorage.getItem("slogon_google_client_id");
        if (cachedClientId) {
            googleClientId = cachedClientId;
            initGoogleClient();
            return;
        }
        const res = await fetch("/api/auth/google/config");
        if (res.ok) {
            const data = await res.json();
            if (data.success && data.clientId) {
                googleClientId = data.clientId;
                try { sessionStorage.setItem("slogon_google_client_id", data.clientId); } catch (e) {}
                initGoogleClient();
            }
        }
    } catch (e) {
        console.log("Google config lookup skipped:", e);
    }
}

function initGoogleClient() {
    if (!googleClientId) return;
    if (typeof google === "undefined" || !google.accounts || !google.accounts.id) {
        setTimeout(initGoogleClient, 200);
        return;
    }

    try {
        google.accounts.id.initialize({
            client_id: googleClientId,
            callback: handleGoogleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: true
        });
        console.log("Google Identity Services initialized successfully.");
    } catch (e) {
        console.error("GIS init error:", e);
    }
}

async function handleGoogleCredentialResponse(response) {
    const token = response && response.credential;
    if (!token) return;

    const activeMsg = currentTab === "register" ? regMessage : message;
    if (activeMsg) {
        activeMsg.style.color = "#176B52";
        activeMsg.textContent = "Verifying your Google account...";
    }
    if (window.SLOGONLoader) {
        window.SLOGONLoader.show("Signing in...");
    }

    try {
        const res = await fetch("/api/auth/google", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ credential: token })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Google verification failed.");
        }

        // If new student, transition to Create SLOGON Password screen
        if (data.isNew && data.needsPasswordSetup) {
            if (window.SLOGONLoader) window.SLOGONLoader.hide();
            showGoogleSetupSlide({
                token: data.token,
                email: data.email,
                name: data.name
            });
            return;
        }

        // Existing student: redirect immediately to test portal
        if (activeMsg) {
            activeMsg.style.color = "#16A34A";
            activeMsg.textContent = "✓ " + (data.message || "Google verification successful! Redirecting...");
        }

        // Secure Tab Isolation: Authorize only this browser tab
        sessionStorage.setItem("slogon_tab_session", "verified_" + Date.now());
        if (data && data.candidate) {
            sessionStorage.setItem("slogon_cached_candidate", JSON.stringify(data.candidate));
        }

        const userRole = String((data.candidate && data.candidate.role) || "Student").trim().toLowerCase();
        if (userRole === "admin" || userRole === "master admin" || userRole === "sub-admin") {
            if (window.SLOGONLoader) window.SLOGONLoader.show("Opening Admin Console...");
            window.location.replace("admin");
        } else {
            redirectStudentToPortal(requestedPage, allowedPages, redirectPage);
        }

    } catch (err) {
        if (window.SLOGONLoader) window.SLOGONLoader.hide();
        console.error("Google Auth verification error:", err);
        if (activeMsg) {
            activeMsg.style.color = "#DC2626";
            activeMsg.textContent = err.message || "Failed to authenticate with Google.";
        }
    }
}

function triggerGoogleAuth() {
    const activeMsg = currentTab === "register" ? regMessage : message;

    if (googleClientId) {
        // Direct to Google's official Account Chooser screen
        // Opens the standard Google account selection UI on both mobile and desktop
        sessionStorage.setItem("slogonShowMobileIntro", "1");
        sessionStorage.removeItem("slogonMobileIntroDismissed");
        if (window.SLOGONLoader) window.SLOGONLoader.show("Connecting to Google...");
        window.location.href = "/api/auth/google/start";
    } else {
        // Graceful inline notice if Google credentials are being configured in .env / Vercel
        if (activeMsg) {
            activeMsg.style.color = "#D97706";
            activeMsg.textContent = "Google Sign-In is initializing. Please sign in or register with your User ID & Password below.";
        }
    }
}

// -------------------------------------------------------------
// GOOGLE SETUP SLIDE CONTROLLER (PASSWORD & PHONE CREATION)
// -------------------------------------------------------------

function showGoogleSetupSlide(data) {
    if (!googleSetupSlide) return;

    if (loginSlide) {
        loginSlide.classList.remove("active", "slide-in-right", "slide-in-left");
        loginSlide.style.display = "none";
    }
    if (registerSlide) {
        registerSlide.classList.remove("active", "slide-in-right", "slide-in-left");
        registerSlide.style.display = "none";
    }

    if (authSwitchWrapper) {
        authSwitchWrapper.style.display = "none";
    }

    if (gSetupToken) gSetupToken.value = data.token || "";
    if (gVerifiedName) gVerifiedName.textContent = data.name || "Google Candidate";
    if (gVerifiedEmail) gVerifiedEmail.textContent = data.email || "";

    // Prepopulate suggested User ID from email prefix
    if (gSetupUserId && !gSetupUserId.value && data.email) {
        const base = data.email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "");
        gSetupUserId.value = base.slice(0, 20);
    }

    googleSetupSlide.style.display = "";
    googleSetupSlide.classList.add("active", "slide-in-right");

    if (gSetupPhone) {
        setTimeout(() => gSetupPhone.focus({ preventScroll: true }), 150);
    }
}

function hideGoogleSetupSlide() {
    if (googleSetupSlide) {
        googleSetupSlide.classList.remove("active", "slide-in-right", "slide-in-left");
        googleSetupSlide.style.display = "";
    }

    if (loginSlide) {
        loginSlide.style.display = "";
    }
    if (registerSlide) {
        registerSlide.style.display = "";
    }

    if (authSwitchWrapper) {
        authSwitchWrapper.style.display = "flex";
    }

    switchToLogin();
}

if (linkBackFromGSetup) {
    linkBackFromGSetup.addEventListener("click", (e) => {
        e.preventDefault();
        hideGoogleSetupSlide();
    });
}

// Password visibility toggle for Google setup
if (toggleGSetupPassword && gSetupPassword) {
    toggleGSetupPassword.addEventListener("click", () => {
        const isPassword = gSetupPassword.type === "password";
        gSetupPassword.type = isPassword ? "text" : "password";
        if (eyeOpenGSetupIcon && eyeClosedGSetupIcon) {
            eyeOpenGSetupIcon.style.display = isPassword ? "none" : "block";
            eyeClosedGSetupIcon.style.display = isPassword ? "block" : "none";
        }
    });
}

// Handle Google Setup Form Submission (Finish Registration & Set Password)
if (googleSetupForm) {
    googleSetupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (gSetupMessage) gSetupMessage.textContent = "";

        const token = gSetupToken ? gSetupToken.value : "";
        const phone = gSetupPhone ? gSetupPhone.value.trim() : "";
        const examCombination = gSetupExamCombination ? gSetupExamCombination.value.trim() : "";
        const userId = gSetupUserId ? gSetupUserId.value.trim() : "";
        const password = gSetupPassword ? gSetupPassword.value : "";
        const confirmPassword = gSetupConfirmPassword ? gSetupConfirmPassword.value : "";

        const cleanPhone = phone.replace(/[^0-9]/g, "");
        if (cleanPhone.length < 10) {
            if (gSetupMessage) {
                gSetupMessage.style.color = "#DC2626";
                gSetupMessage.textContent = "Please enter a valid 10-digit mobile phone number.";
            }
            if (gSetupPhone) gSetupPhone.focus({ preventScroll: true });
            return;
        }

        if (!examCombination) {
            if (gSetupMessage) {
                gSetupMessage.style.color = "#DC2626";
                gSetupMessage.textContent = "Please choose your Exam Combination.";
            }
            if (gSetupExamCombination) gSetupExamCombination.focus({ preventScroll: true });
            return;
        }

        if (!userId || userId.length < 3) {
            if (gSetupMessage) {
                gSetupMessage.style.color = "#DC2626";
                gSetupMessage.textContent = "Please choose a User ID with at least 3 characters.";
            }
            if (gSetupUserId) gSetupUserId.focus({ preventScroll: true });
            return;
        }

        if (!password || password.length < 6) {
            if (gSetupMessage) {
                gSetupMessage.style.color = "#DC2626";
                gSetupMessage.textContent = "Password must be at least 6 characters long.";
            }
            if (gSetupPassword) gSetupPassword.focus({ preventScroll: true });
            return;
        }

        if (password !== confirmPassword) {
            if (gSetupMessage) {
                gSetupMessage.style.color = "#DC2626";
                gSetupMessage.textContent = "Passwords do not match. Please re-enter.";
            }
            if (gSetupConfirmPassword) gSetupConfirmPassword.focus({ preventScroll: true });
            return;
        }

        if (gSetupSubmitBtn) {
            gSetupSubmitBtn.disabled = true;
            gSetupSubmitBtn.textContent = "FINISHING REGISTRATION...";
        }

        try {
            const res = await fetch("/api/auth/google/complete-registration", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ token, phone, examCombination, userId, password, confirmPassword })
            });

            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || "Registration failed. Please try again.");
            }

            // Secure Tab Isolation: Authorize only this browser tab
            sessionStorage.setItem("slogon_tab_session", "verified_" + Date.now());
            if (data && data.candidate) {
                sessionStorage.setItem("slogon_cached_candidate", JSON.stringify(data.candidate));
            }

            if (gSetupMessage) {
                gSetupMessage.style.color = "#16A34A";
                gSetupMessage.textContent = "✓ " + (data.message || "Account created! Entering test portal...");
            }

            redirectStudentToPortal(requestedPage, allowedPages, redirectPage);

        } catch (err) {
            console.error("Complete registration error:", err);
            if (gSetupMessage) {
                gSetupMessage.style.color = "#DC2626";
                gSetupMessage.textContent = err.message;
            }
            if (gSetupSubmitBtn) {
                gSetupSubmitBtn.disabled = false;
                gSetupSubmitBtn.textContent = "FINISH REGISTRATION & START";
            }
        }
    });
}

if (googleLoginBtn) {
    googleLoginBtn.addEventListener("click", triggerGoogleAuth);
}

if (googleRegisterBtn) {
    googleRegisterBtn.addEventListener("click", triggerGoogleAuth);
}

// Check URL query parameters for Google OAuth return or errors
if (params.get("complete_reg") === "1" && params.get("token")) {
    showGoogleSetupSlide({
        token: params.get("token"),
        email: params.get("email") || "",
        name: params.get("name") || ""
    });
} else if (params.get("error") === "google_not_configured") {
    if (message) {
        message.style.color = "#D97706";
        message.textContent = "Google Sign-In is initializing. Please sign in with your User ID & Password.";
    }
} else if (params.get("error") === "google_denied") {
    if (message) {
        message.style.color = "#D97706";
        message.textContent = "Google account selection was cancelled.";
    }
}

// Check Google config on page load
checkGoogleConfig();

// -------------------------------------------------------------
// LOGIN FORM SUBMISSION
// -------------------------------------------------------------

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const userId = document.getElementById("userId").value.trim();
        const password = document.getElementById("password").value;

        if (message) {
            message.textContent = "";
            message.style.color = "";
        }

        loginButton.disabled = true;
        loginButton.textContent = "VERIFYING...";

        try {
            const response = await fetch("/api/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ userId, password })
            });

            const rawResponse = await response.text();

            if (!rawResponse) {
                throw new Error(`Server returned an empty response (HTTP ${response.status}).`);
            }

            let result;
            try {
                result = JSON.parse(rawResponse);
            } catch {
                throw new Error("Server returned invalid JSON response.");
            }

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Invalid User ID or password.");
            }

            let candidate = result.candidate;
            if (!candidate) {
                const sessionResponse = await fetch("/api/me", {
                    method: "GET",
                    credentials: "same-origin"
                });
                const sessionData = await sessionResponse.json();
                if (!sessionResponse.ok || !sessionData.success) {
                    throw new Error("Login succeeded, but candidate session verification failed.");
                }
                candidate = sessionData.candidate;
            }

            if (message) {
                message.style.color = "#16A34A";
                message.textContent = "✓ Login successful! Entering portal...";
            }

            // Secure Tab Isolation: Authorize only this browser tab
            sessionStorage.setItem("slogon_tab_session", "verified_" + Date.now());
            if (candidate) {
                sessionStorage.setItem("slogon_cached_candidate", JSON.stringify(candidate));
            }

            const userRole = String((candidate && candidate.role) || "Student").trim().toLowerCase();
            if (userRole === "admin" || userRole === "master admin" || userRole === "sub-admin") {
                if (window.SLOGONLoader) window.SLOGONLoader.show("Opening Admin Console...");
                window.location.replace("admin");
            } else {
                redirectStudentToPortal(requestedPage, allowedPages, redirectPage);
            }

        } catch (error) {
            console.error("Login error:", error);
            if (message) {
                message.style.color = "#C0392B";
                message.textContent = error.message;
            }
            loginButton.disabled = false;
            loginButton.textContent = "Sign In →";
        }
    });
}

// -------------------------------------------------------------
// REGISTRATION FORM SUBMISSION
// -------------------------------------------------------------

const regEmailError = document.getElementById("regEmailError");
const regOtpGroup = document.getElementById("regOtpGroup");
const regOtpInput = document.getElementById("regOtpInput");
const sendRegOtpBtn = document.getElementById("sendRegOtpBtn");
const regOtpHint = document.getElementById("regOtpHint");
let regOtpToken = "";
let regOtpCooldownTimer = null;

function isValidRegisterEmail(email) {
    const clean = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(clean)) return false;
    const domain = clean.split("@")[1] || "";
    const typoDomains = ["gmial.com", "gmal.com", "gamil.com", "gnail.com", "yaho.com", "yahooo.com", "outlok.com", "hotmal.com"];
    return !typoDomains.includes(domain);
}

function updateInlineRegEmailError() {
    if (!regEmail || !regEmailError) return true;
    const val = regEmail.value.trim();
    if (!val) {
        regEmailError.style.display = "none";
        return false;
    }
    const ok = isValidRegisterEmail(val);
    regEmailError.style.display = ok ? "none" : "block";
    return ok;
}

if (regEmail) {
    regEmail.addEventListener("input", () => {
        regOtpToken = "";
        if (regOtpHint) regOtpHint.style.display = "none";
        if (regEmailError && regEmailError.style.display === "block") {
            updateInlineRegEmailError();
        }
    });
    regEmail.addEventListener("blur", updateInlineRegEmailError);
}

if (sendRegOtpBtn) {
    sendRegOtpBtn.addEventListener("click", async () => {
        const email = regEmail ? regEmail.value.trim().toLowerCase() : "";
        const candidateName = regName ? regName.value.trim() : "";
        if (!isValidRegisterEmail(email)) {
            if (regEmailError) regEmailError.style.display = "block";
            if (regEmail) regEmail.focus({ preventScroll: true });
            return;
        }
        if (regEmailError) regEmailError.style.display = "none";
        if (regMessage) { regMessage.textContent = ""; regMessage.style.color = ""; }

        sendRegOtpBtn.disabled = true;
        sendRegOtpBtn.textContent = "Sending...";
        try {
            const res = await fetch("/api/register/send-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ email, candidateName })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                if (data && data.smtpNotConfigured) {
                    if (regOtpGroup) regOtpGroup.style.display = "none";
                    if (regMessage) {
                        regMessage.style.color = "#D97706";
                        regMessage.textContent = data.message;
                    }
                    return;
                }
                throw new Error((data && data.message) || "Failed to send verification code.");
            }
            regOtpToken = data.otpToken || "";
            if (regOtpHint) {
                regOtpHint.style.display = "block";
                regOtpHint.style.color = "#15803D";
                regOtpHint.textContent = "✓ " + (data.message || "6-digit code sent to your email.");
            }
            if (regOtpInput) regOtpInput.focus({ preventScroll: true });

            let secs = 30;
            sendRegOtpBtn.textContent = `Resend (${secs}s)`;
            if (regOtpCooldownTimer) clearInterval(regOtpCooldownTimer);
            regOtpCooldownTimer = setInterval(() => {
                secs--;
                if (secs <= 0) {
                    clearInterval(regOtpCooldownTimer);
                    sendRegOtpBtn.disabled = false;
                    sendRegOtpBtn.textContent = "Resend OTP";
                } else {
                    sendRegOtpBtn.textContent = `Resend (${secs}s)`;
                }
            }, 1000);
        } catch (err) {
            if (regOtpHint) {
                regOtpHint.style.display = "block";
                regOtpHint.style.color = "#DC2626";
                regOtpHint.textContent = err.message || "Unable to send OTP.";
            }
            sendRegOtpBtn.disabled = false;
            sendRegOtpBtn.textContent = "Send OTP";
        }
    });
}

if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const candidateName = regName ? regName.value.trim() : "";
        const email = regEmail ? regEmail.value.trim().toLowerCase() : "";
        const phone = regPhone ? regPhone.value.trim() : "";
        const userId = regUserId ? regUserId.value.trim().toLowerCase() : "";
        const password = regPassword ? regPassword.value : "";
        const confirmPassword = regConfirmPassword ? regConfirmPassword.value : "";

        if (regMessage) {
            regMessage.textContent = "";
            regMessage.style.color = "";
        }

        // Client-side validations
        if (!candidateName || candidateName.length < 2) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Please enter your full name (minimum 2 characters).";
            }
            if (regName) regName.focus({ preventScroll: true });
            return;
        }

        if (!isValidRegisterEmail(email)) {
            if (regEmailError) regEmailError.style.display = "block";
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Please enter a valid email address.";
            }
            if (regEmail) regEmail.focus({ preventScroll: true });
            return;
        }
        if (regEmailError) regEmailError.style.display = "none";

        const cleanPhone = phone.replace(/[\s\-\(\)]/g, "");
        if (!phone || cleanPhone.length < 10) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Please enter a valid 10-digit mobile phone number.";
            }
            if (regPhone) regPhone.focus({ preventScroll: true });
            return;
        }

        const examCombination = regExamCombination ? regExamCombination.value.trim() : "";
        if (!examCombination) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Please choose your Exam Combination.";
            }
            if (regExamCombination) regExamCombination.focus({ preventScroll: true });
            return;
        }

        if (!password || password.length < 6) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Please create a password (minimum 6 characters).";
            }
            if (regPassword) regPassword.focus({ preventScroll: true });
            return;
        }

        if (!confirmPassword) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Please confirm your password.";
            }
            if (regConfirmPassword) regConfirmPassword.focus({ preventScroll: true });
            return;
        }

        if (password !== confirmPassword) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Passwords do not match. Please re-enter your password.";
            }
            if (regConfirmPassword) regConfirmPassword.focus({ preventScroll: true });
            return;
        }

        const cleanPhoneDigits = cleanPhone.replace(/[\s\-\(\)\+]/g, "");
        const finalUserId = (userId || cleanPhoneDigits || email.split("@")[0].replace(/[^a-zA-Z0-9_\-\.]/g, "")).toLowerCase();
        const finalPassword = password;
        const finalConfirm = confirmPassword;

        if (userId && (userId.length < 3 || userId.length > 30)) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "Account User ID must be between 3 and 30 characters.";
            }
            if (regUserId) regUserId.focus({ preventScroll: true });
            return;
        }

        if (userId && !/^[a-zA-Z0-9_\-\.]+$/.test(userId)) {
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = "User ID may only contain letters, numbers, underscores, and dots (no spaces).";
            }
            if (regUserId) regUserId.focus({ preventScroll: true });
            return;
        }

        registerButton.disabled = true;
        registerButton.textContent = "CREATING ACCOUNT...";

        try {
            const response = await fetch("/api/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({
                    candidateName,
                    email,
                    phone,
                    examCombination,
                    userId: finalUserId,
                    password: finalPassword,
                    confirmPassword: finalConfirm,
                    otp: regOtpInput ? regOtpInput.value.trim() : "",
                    otpToken: regOtpToken
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to create account. Please try again.");
            }

            if (regMessage) {
                regMessage.style.color = "#16A34A";
                regMessage.textContent = "✓ Account created! Entering portal...";
            }

            const candidateObj = data.candidate || {
                name: candidateName,
                userId: finalUserId,
                email: email,
                role: "Student",
                examCombination: examCombination || "Paper 1"
            };

            // Secure Tab Isolation: Authorize only this browser tab
            sessionStorage.setItem("slogon_tab_session", "verified_" + Date.now());
            sessionStorage.setItem("slogon_cached_candidate", JSON.stringify(candidateObj));

            // Cache candidate info for immediate seamless load on tests.html
            localStorage.setItem("candidateInfo", JSON.stringify({
                name: candidateObj.name || candidateName,
                registerNumber: candidateObj.userId || finalUserId,
                email: candidateObj.email || email,
                role: candidateObj.role || "Student",
                examCombination: candidateObj.examCombination || examCombination || "Paper 1"
            }));

            redirectStudentToPortal(requestedPage, allowedPages, redirectPage);

        } catch (error) {
            console.error("Register error:", error);
            if (regMessage) {
                regMessage.style.color = "#DC2626";
                regMessage.textContent = error.message;
            }
            registerButton.disabled = false;
            registerButton.textContent = "Register Now →";
        }
    });
}

// -------------------------------------------------------------
// FORGOT PASSWORD & EMAIL RESET LINK FLOW
// -------------------------------------------------------------

(function initForgotAndResetPassword() {
    const forgotSlide = document.getElementById("forgotSlide");
    const resetPwdSlide = document.getElementById("resetPwdSlide");
    const linkToForgotPwd = document.getElementById("linkToForgotPwd");
    const linkBackFromForgot = document.getElementById("linkBackFromForgot");
    const linkBackFromResetPwd = document.getElementById("linkBackFromResetPwd");
    const forgotPwdForm = document.getElementById("forgotPwdForm");
    const forgotIdentifier = document.getElementById("forgotIdentifier");
    const forgotSubmitBtn = document.getElementById("forgotSubmitBtn");
    const forgotMessage = document.getElementById("forgotMessage");

    const resetPwdForm = document.getElementById("resetPwdForm");
    const resetTokenInput = document.getElementById("resetTokenInput");
    const resetNewPassword = document.getElementById("resetNewPassword");
    const resetConfirmPassword = document.getElementById("resetConfirmPassword");
    const toggleResetNewPwd = document.getElementById("toggleResetNewPwd");
    const toggleResetConfirmPwd = document.getElementById("toggleResetConfirmPwd");
    const resetPwdSubmitBtn = document.getElementById("resetPwdSubmitBtn");
    const resetPwdMessage = document.getElementById("resetPwdMessage");

    function showExclusiveSlide(targetSlide) {
        [loginSlide, registerSlide, googleSetupSlide, forgotSlide, resetPwdSlide].forEach(s => {
            if (!s) return;
            s.classList.remove("active", "slide-in-right", "slide-in-left");
            s.style.display = s === targetSlide ? "" : "none";
        });
        if (authSwitchWrapper) authSwitchWrapper.style.display = "none";
        if (targetSlide) {
            targetSlide.style.display = "";
            targetSlide.classList.add("active", "slide-in-right");
        }
        if (authCard) authCard.scrollTop = 0;
    }

    if (linkToForgotPwd) {
        linkToForgotPwd.addEventListener("click", (e) => {
            e.preventDefault();
            if (forgotMessage) { forgotMessage.textContent = ""; forgotMessage.style.color = ""; }
            const loginUserIdEl = document.getElementById("userId");
            if (forgotIdentifier && loginUserIdEl && loginUserIdEl.value.trim()) {
                forgotIdentifier.value = loginUserIdEl.value.trim();
            }
            showExclusiveSlide(forgotSlide);
            if (forgotIdentifier) setTimeout(() => forgotIdentifier.focus({ preventScroll: true }), 100);
        });
    }

    if (linkBackFromForgot) {
        linkBackFromForgot.addEventListener("click", (e) => {
            e.preventDefault();
            switchToLogin();
        });
    }

    if (linkBackFromResetPwd) {
        linkBackFromResetPwd.addEventListener("click", (e) => {
            e.preventDefault();
            if (window.history && window.history.replaceState) {
                window.history.replaceState({}, document.title, "/login?tab=login");
            }
            switchToLogin();
        });
    }

    if (toggleResetNewPwd && resetNewPassword) {
        toggleResetNewPwd.addEventListener("click", () => {
            resetNewPassword.type = resetNewPassword.type === "password" ? "text" : "password";
        });
    }
    if (toggleResetConfirmPwd && resetConfirmPassword) {
        toggleResetConfirmPwd.addEventListener("click", () => {
            resetConfirmPassword.type = resetConfirmPassword.type === "password" ? "text" : "password";
        });
    }

    if (forgotPwdForm) {
        forgotPwdForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const identifier = forgotIdentifier ? forgotIdentifier.value.trim() : "";
            if (!identifier) return;

            if (forgotMessage) { forgotMessage.textContent = ""; forgotMessage.style.color = ""; }
            if (forgotSubmitBtn) {
                forgotSubmitBtn.disabled = true;
                forgotSubmitBtn.textContent = "SENDING LINK...";
            }

            try {
                const res = await fetch("/api/account/forgot-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ identifier })
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    throw new Error(data.message || "Unable to send password reset email.");
                }
                if (forgotMessage) {
                    forgotMessage.style.color = "#4ADE80";
                    forgotMessage.textContent = "✓ " + (data.message || "Reset link sent! Please check your email.");
                }
            } catch (err) {
                if (forgotMessage) {
                    forgotMessage.style.color = "#FCA5A5";
                    forgotMessage.textContent = err.message || "Failed to send reset link.";
                }
            } finally {
                if (forgotSubmitBtn) {
                    forgotSubmitBtn.disabled = false;
                    forgotSubmitBtn.textContent = "Send Reset Link →";
                }
            }
        });
    }

    if (resetPwdForm) {
        resetPwdForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const token = resetTokenInput ? resetTokenInput.value : "";
            const newPassword = resetNewPassword ? resetNewPassword.value : "";
            const confirmPassword = resetConfirmPassword ? resetConfirmPassword.value : "";

            if (resetPwdMessage) { resetPwdMessage.textContent = ""; resetPwdMessage.style.color = ""; }

            if (!newPassword || newPassword.length < 6) {
                if (resetPwdMessage) {
                    resetPwdMessage.style.color = "#FCA5A5";
                    resetPwdMessage.textContent = "Password must be at least 6 characters long.";
                }
                return;
            }
            if (newPassword !== confirmPassword) {
                if (resetPwdMessage) {
                    resetPwdMessage.style.color = "#FCA5A5";
                    resetPwdMessage.textContent = "Passwords do not match. Please re-enter.";
                }
                return;
            }

            if (resetPwdSubmitBtn) {
                resetPwdSubmitBtn.disabled = true;
                resetPwdSubmitBtn.textContent = "UPDATING...";
            }

            try {
                const res = await fetch("/api/auth/reset-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ token, newPassword, confirmPassword })
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    throw new Error(data.message || "Reset link invalid or expired.");
                }
                if (resetPwdMessage) {
                    resetPwdMessage.style.color = "#4ADE80";
                    resetPwdMessage.textContent = "✓ " + (data.message || "Password updated! Redirecting to Sign In...");
                }
                setTimeout(() => {
                    if (window.history && window.history.replaceState) {
                        window.history.replaceState({}, document.title, "/login?tab=login");
                    }
                    switchToLogin();
                }, 1300);
            } catch (err) {
                if (resetPwdMessage) {
                    resetPwdMessage.style.color = "#FCA5A5";
                    resetPwdMessage.textContent = err.message || "Unable to update password.";
                }
            } finally {
                if (resetPwdSubmitBtn) {
                    resetPwdSubmitBtn.disabled = false;
                    resetPwdSubmitBtn.textContent = "Submit →";
                }
            }
        });
    }

    // Auto-open Reset Password slide if ?reset_token=... is in URL
    const resetTokenParam = params.get("reset_token");
    if (resetTokenParam && resetPwdSlide) {
        if (resetTokenInput) resetTokenInput.value = resetTokenParam;
        showExclusiveSlide(resetPwdSlide);
        if (resetNewPassword) setTimeout(() => resetNewPassword.focus({ preventScroll: true }), 120);
    }
})();
