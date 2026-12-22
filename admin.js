"use strict";

// If opened via VS Code Live Server (port 5500/5501/etc.), auto-redirect to the Express server on port 3000
if (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") {
    if (window.location.port === "5500" || window.location.port === "5501" || window.location.port === "5502") {
        window.location.replace(`http://localhost:3000${window.location.pathname}${window.location.search}`);
    }
}

/* =====================================================
   SLOGON ACADEMY - MASTER ADMINISTRATOR PORTAL
   File: admin.js
   Architecture: Exact Match to Student Portal (tests.js)
   ===================================================== */

// Active State
let activeSets = [];

// -----------------------------------------------------
// DOM ELEMENTS
// -----------------------------------------------------

// Sidebar Nav
const questionsNav = document.getElementById("questionsNav");
const helpNav = document.getElementById("helpNav");

// Workspaces
const examSection = document.getElementById("examSection");
const helpSection = document.getElementById("helpSection");

// Sets Directory vs Question Inspector
const setsDirectoryView = document.getElementById("setsDirectoryView");
const questionsInspectorView = document.getElementById("questionsInspectorView");
const backToSetsButton = document.getElementById("backToSetsButton");
const inspectorQuestionsContainer = document.getElementById("inspectorQuestionsContainer");
const inspectorMetaBadge = document.getElementById("inspectorMetaBadge");

// Bulk Delete In-Place Topbar Controls & Selection State
const bulkDeleteBinButton = document.getElementById("bulkDeleteBinButton");
const bulkBinCountBadge = document.getElementById("bulkBinCountBadge");
const bulkCancelButton = document.getElementById("bulkCancelButton");

let currentInspectedSetId = null;
let currentInspectedQuestions = [];
let selectedQuestionNumbers = new Set();
let didLongPress = false;
let touchTimer = null;
let touchStartX = 0;
let touchStartY = 0;

// Reorder & Drag State
let draggedCard = null;
let isDraggingQuestion = false;
let isGroupDrag = false;
let reorderToastTimer = null;
let touchDragActive = false;
let autoScrollRaf = null;
let autoScrollSpeed = 0;

// Headings
const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");

// Catalog Toolbar
const testGrid = document.getElementById("testGrid");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const resultCount = document.getElementById("resultCount");
const viewToggleButton = document.getElementById("viewToggleButton");

// Upload Modal
const openUploadModalButton = document.getElementById("openUploadModalButton");
const uploadModal = document.getElementById("uploadModal");
const closeUploadModalButton = document.getElementById("closeUploadModalButton");
const cancelUploadButton = document.getElementById("cancelUploadButton");
const submitUploadButton = document.getElementById("submitUploadButton");
const setFileInput = document.getElementById("setFileInput");
const dropBoxArea = document.getElementById("dropBoxArea");
const uploadExamTitle = document.getElementById("uploadExamTitle");
const uploadSubject = document.getElementById("uploadSubject");
const uploadDuration = document.getElementById("uploadDuration");

// Rich Selected File Card
const selectedFileCard = document.getElementById("selectedFileCard");
const fileTypeBadge = document.getElementById("fileTypeBadge");
const fileCardName = document.getElementById("fileCardName");
const fileCardSize = document.getElementById("fileCardSize");
const changeFileBtn = document.getElementById("changeFileBtn");


// Edit Question Set Modal
const editSetModal = document.getElementById("editSetModal");
const closeEditSetModalButton = document.getElementById("closeEditSetModalButton");
const cancelEditSetButton = document.getElementById("cancelEditSetButton");
const saveSetDetailsButton = document.getElementById("saveSetDetailsButton");
const editSetId = document.getElementById("editSetId");
const editSetTitle = document.getElementById("editSetTitle");
const editSetSubject = document.getElementById("editSetSubject");
const editSetDuration = document.getElementById("editSetDuration");
const editSetFromInspectorButton = document.getElementById("editSetFromInspectorButton");

// Edit Single Question Modal
const editQuestionModal = document.getElementById("editQuestionModal");
const closeEditQuestionModalButton = document.getElementById("closeEditQuestionModalButton");
const cancelEditQuestionButton = document.getElementById("cancelEditQuestionButton");
const saveQuestionButton = document.getElementById("saveQuestionButton");
const editQuestionModalTitle = document.getElementById("editQuestionModalTitle");
const editQuestionSetId = document.getElementById("editQuestionSetId");
const editQuestionNum = document.getElementById("editQuestionNum");
const editQuestionStatement = document.getElementById("editQuestionStatement");
const editOptA = document.getElementById("editOptA");
const editOptB = document.getElementById("editOptB");
const editOptC = document.getElementById("editOptC");
const editOptD = document.getElementById("editOptD");
const editCorrectAnswer = document.getElementById("editCorrectAnswer");
const editExplanation = document.getElementById("editExplanation");

// Topbar Profile & Logout
const topAvatarButton = document.getElementById("topAvatarButton");
const profileDropdownWrapper = document.getElementById("profileDropdownWrapper");
const dropdownLogoutButton = document.getElementById("dropdownLogoutButton");
const logoutConfirmModal = document.getElementById("logoutConfirmModal");
const cancelLogoutButton = document.getElementById("cancelLogoutButton");
const confirmLogoutButton = document.getElementById("confirmLogoutButton");
const logoutCloseIconButton = document.getElementById("logoutCloseIconButton");

// Profile tags
const sidebarName = document.getElementById("sidebarName");
const sidebarAvatar = document.getElementById("sidebarAvatar");
const topAvatar = document.getElementById("topAvatar");
const dropdownAvatar = document.getElementById("dropdownAvatar");
const dropdownCandidateName = document.getElementById("dropdownCandidateName");
const dropdownUserId = document.getElementById("dropdownUserId");
const dropdownRole = document.getElementById("dropdownRole");
const dropdownEmail = document.getElementById("dropdownEmail");

// -----------------------------------------------------
// NAVIGATION WORKSPACES
// -----------------------------------------------------

function hideAllAdminSections() {
    const examSectionEl = document.getElementById("examSection");
    const helpSectionEl = document.getElementById("helpSection");
    const notesSectionEl = document.getElementById("adminNotesSection");
    const addQuestionSectionEl = document.getElementById("adminAddQuestionSection");
    const ranksSectionEl = document.getElementById("adminRanksSection");
    const profileSectionEl = document.getElementById("adminProfileSection");
    const studentsSectionEl = document.getElementById("adminStudentsSection");
    const subAdminsSectionEl = document.getElementById("adminSubAdminsSection");
    const analyticsSectionEl = document.getElementById("analyticsSection");

    if (examSectionEl) examSectionEl.style.display = "none";
    if (helpSectionEl) helpSectionEl.style.display = "none";
    if (notesSectionEl) notesSectionEl.style.display = "none";
    if (addQuestionSectionEl) addQuestionSectionEl.style.display = "none";
    if (ranksSectionEl) ranksSectionEl.style.display = "none";
    if (profileSectionEl) profileSectionEl.style.display = "none";
    if (studentsSectionEl) studentsSectionEl.style.display = "none";
    if (subAdminsSectionEl) subAdminsSectionEl.style.display = "none";
    if (analyticsSectionEl) analyticsSectionEl.style.display = "none";
    document.body.classList.remove("in-profile-tab");
}

function setActiveNav(activeBtn) {
    const desktopAnalyticsNav = document.getElementById("desktopAnalyticsNav");
    const desktopAddQuestionNav = document.getElementById("desktopAddQuestionNav");
    const desktopNotesNav = document.getElementById("desktopNotesNav");
    const desktopStudentsNav = document.getElementById("desktopStudentsNav");
    const desktopAdminsNav = document.getElementById("desktopAdminsNav");
    const desktopRanksNav = document.getElementById("desktopRanksNav");
    const desktopProfileNav = document.getElementById("desktopProfileNav");
    [questionsNav, desktopAnalyticsNav, desktopAddQuestionNav, desktopNotesNav, desktopStudentsNav, desktopAdminsNav, desktopRanksNav, desktopProfileNav, helpNav].forEach(btn => {
        if (btn) btn.classList.remove("active");
    });
    if (activeBtn) {
        activeBtn.classList.add("active");
        if (typeof activeBtn.blur === "function") {
            activeBtn.blur();
        }
    }
}

/**
 * Universal Search Bar Reset Standard
 * Erases query string and restores full unfiltered dataset.
 * @param {HTMLInputElement} inputEl 
 * @param {Function} renderFn 
 */
function resetSearchBar(inputEl, renderFn) {
    if (inputEl) {
        const hadValue = inputEl.value !== "";
        inputEl.value = "";
        if (hadValue && typeof renderFn === "function") {
            renderFn();
        }
    }
}

window.__slogonAdminHandlingPopstate = false;
function pushAdminHistory(view, extra = {}) {
    if (window.__slogonAdminHandlingPopstate) return;
    try {
        const cur = window.history.state || {};
        if (cur.slogonAdminView === view && cur.setId === extra.setId) return;
        window.history.pushState({ slogonAdminView: view, ...extra }, "");
    } catch (_) {}
}
try {
    if (!window.history.state || !window.history.state.slogonAdminView) {
        window.history.replaceState({ slogonAdminView: "questions" }, "");
    }
} catch (_) {}

window.addEventListener("popstate", (event) => {
    const openModal = document.querySelector(".modal.open");
    if (openModal) {
        const closeBtn = openModal.querySelector(".modal-close-icon-btn, [id*='Close'], [id*='close']");
        if (closeBtn) closeBtn.click();
        else openModal.classList.remove("open");
    }

    const st = (event && event.state && event.state.slogonAdminView) ? event.state : { slogonAdminView: "questions" };
    window.__slogonAdminHandlingPopstate = true;
    try {
        if (st.slogonAdminView === "inspector" && st.setId) {
            inspectSet(st.setId);
        } else if (st.slogonAdminView === "analytics") {
            if (typeof showAnalyticsSection === "function") showAnalyticsSection();
        } else if (st.slogonAdminView === "upload") {
            showAddQuestionSection();
        } else if (st.slogonAdminView === "notes") {
            showNotesSection();
        } else if (st.slogonAdminView === "help") {
            showHelpSection();
        } else if (st.slogonAdminView === "students") {
            document.getElementById("desktopStudentsNav")?.click();
        } else if (st.slogonAdminView === "ranks") {
            document.getElementById("desktopRanksNav")?.click();
        } else if (st.slogonAdminView === "profile") {
            document.getElementById("desktopProfileNav")?.click();
        } else {
            showQuestionsSection();
        }
    } finally {
        window.__slogonAdminHandlingPopstate = false;
    }
});

function showQuestionsSection() {
    setActiveNav(questionsNav);
    resetSearchBar(searchInput, renderSets);
    hideAllAdminSections();
    if (examSection) examSection.style.display = "block";
    if (pageTitle) pageTitle.textContent = "Examinations";
    if (pageSubtitle) pageSubtitle.textContent = "Browse your available question sets and split question banks.";
    const tabHomeBtn = document.getElementById("tabHomeBtn");
    if (tabHomeBtn) {
        document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.toggle("active", b === tabHomeBtn));
    }
    backToSets();
    pushAdminHistory("questions");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showAddQuestionSection() {
    const desktopAddQuestionNav = document.getElementById("desktopAddQuestionNav");
    const tabAddQuestionBtn = document.getElementById("tabAddQuestionBtn");
    setActiveNav(desktopAddQuestionNav);
    if (tabAddQuestionBtn) {
        document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.toggle("active", b === tabAddQuestionBtn));
    }
    hideAllAdminSections();
    const addQSec = document.getElementById("adminAddQuestionSection");
    if (addQSec) addQSec.style.display = "block";
    if (pageTitle) pageTitle.textContent = "Upload Question Set";
    if (pageSubtitle) pageSubtitle.textContent = "Publish and schedule examination question banks with automated formatting.";
    pushAdminHistory("upload");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showNotesSection() {
    const desktopNotesNav = document.getElementById("desktopNotesNav");
    const tabNotesBtn = document.getElementById("tabNotesBtn");
    setActiveNav(desktopNotesNav);
    if (tabNotesBtn) {
        document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.toggle("active", b === tabNotesBtn));
    }
    hideAllAdminSections();
    const notesSec = document.getElementById("adminNotesSection");
    if (notesSec) notesSec.style.display = "block";
    if (pageTitle) pageTitle.textContent = "Study Notes Studio";
    if (pageSubtitle) pageSubtitle.textContent = "Curate, publish, and distribute high-yield lecture notes and syllabus units.";
    const addPanel = document.getElementById("adminAddNotePanel");
    const listPanel = document.getElementById("adminManageNotesPanel");
    const addTab = document.getElementById("adminNoteTabAddBtn");
    const listTab = document.getElementById("adminNoteTabListBtn");
    if (addPanel) addPanel.style.display = "";
    if (listPanel) listPanel.style.display = "none";
    if (addTab) addTab.classList.add("active");
    if (listTab) listTab.classList.remove("active");
    if (typeof window.loadAdminUploadedNotes === "function") window.loadAdminUploadedNotes();
    pushAdminHistory("notes");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showHelpSection() {
    setActiveNav(helpNav);
    resetSearchBar(searchInput, renderSets);
    hideAllAdminSections();
    if (helpSection) helpSection.style.display = "block";
    if (pageTitle) pageTitle.textContent = "Administrator Help";
    if (pageSubtitle) pageSubtitle.textContent = "Guidance on Excel question formats, auto-splitting, and paper stream assignments.";
    pushAdminHistory("help");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// -----------------------------------------------------
// PROFILE DROPDOWN & LOGOUT
// -----------------------------------------------------

function toggleProfileDropdown(e) {
    if (e) e.stopPropagation();
    if (profileDropdownWrapper) {
        profileDropdownWrapper.classList.toggle("open");
    }
}

function openLogoutModal() {
    if (profileDropdownWrapper) profileDropdownWrapper.classList.remove("open");
    if (logoutConfirmModal) logoutConfirmModal.classList.add("open");
}

function closeLogoutModal() {
    if (logoutConfirmModal) logoutConfirmModal.classList.remove("open");
}

async function confirmLogout() {
    try {
        await fetch("/api/logout", { method: "POST", credentials: "same-origin" });
    } catch (e) {}
    window.location.replace("login");
}

// -----------------------------------------------------
// DASHBOARD VIEW TOGGLE (GRID / LIST)
// -----------------------------------------------------

function setDashboardView(isList) {
    if (!testGrid || !viewToggleButton) return;
    testGrid.classList.toggle("list-view", isList);
    viewToggleButton.classList.toggle("is-list", isList);
    const label = isList ? "Switch to Grid view" : "Switch to List view";
    viewToggleButton.title = label;
    viewToggleButton.setAttribute("aria-label", label);
    try { localStorage.setItem("adminViewMode", isList ? "list" : "grid"); } catch (e) {}
}

function toggleDashboardView() {
    if (!testGrid) return;
    const isCurrentlyList = testGrid.classList.contains("list-view");
    setDashboardView(!isCurrentlyList);
}

// -----------------------------------------------------
// MODAL CONTROLS
// -----------------------------------------------------

function openModal(modalEl) {
    if (modalEl) modalEl.classList.add("open");
}

function closeModal(modalEl) {
    if (modalEl) modalEl.classList.remove("open");
}

let activePublishTestingSet = null;
let activePublishTestingMode = "immediate";

function formatLocalDatetimeInput(dateObj) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
}

function setPublishTestingMode(mode) {
    activePublishTestingMode = mode === "scheduled" ? "scheduled" : (mode === "immediate" ? "immediate" : "none");
    const nowBtn = document.getElementById("publishTestingNowBtn");
    const schedBtn = document.getElementById("publishTestingScheduleBtn");
    const dtWrap = document.getElementById("publishTestingDatetimeWrap");
    const dtInput = document.getElementById("publishTestingReleaseAt");
    const confirmBtn = document.getElementById("confirmPublishTestingBtn");

    if (nowBtn) nowBtn.classList.toggle("active", activePublishTestingMode === "immediate");
    if (schedBtn) schedBtn.classList.toggle("active", activePublishTestingMode === "scheduled");
    if (dtWrap) dtWrap.style.display = activePublishTestingMode === "scheduled" ? "block" : "none";
    if (confirmBtn) {
        confirmBtn.disabled = activePublishTestingMode === "none";
        confirmBtn.textContent = "Confirm Release";
    }

    if (activePublishTestingMode === "scheduled" && dtInput) {
        dtInput.min = formatLocalDatetimeInput(new Date());
        if (!dtInput.value) {
            dtInput.value = formatLocalDatetimeInput(new Date(Date.now() + 60 * 60 * 1000));
        }
    }
}

function openPublishTestingModal(set) {
    const modal = document.getElementById("publishTestingModal");
    if (!modal || !set) return;
    activePublishTestingSet = set;
    const titleEl = document.getElementById("publishTestingSetTitle");
    if (titleEl) titleEl.textContent = set.title || set.id;
    const dtInput = document.getElementById("publishTestingReleaseAt");
    if (dtInput) dtInput.value = "";
    const nowBtn = document.getElementById("publishTestingNowBtn");
    const schedBtn = document.getElementById("publishTestingScheduleBtn");
    if (nowBtn) nowBtn.disabled = false;
    if (schedBtn) schedBtn.disabled = false;
    setPublishTestingMode("none");
    openModal(modal);
}

(function initPublishTestingModal() {
    const modal = document.getElementById("publishTestingModal");
    if (!modal) return;
    const closeBtn = document.getElementById("closePublishTestingModalBtn");
    const cancelBtn = document.getElementById("cancelPublishTestingBtn");
    const nowBtn = document.getElementById("publishTestingNowBtn");
    const schedBtn = document.getElementById("publishTestingScheduleBtn");
    const confirmBtn = document.getElementById("confirmPublishTestingBtn");

    async function submitPublishTesting() {
        if (!activePublishTestingSet) return;
        if (activePublishTestingMode !== "immediate" && activePublishTestingMode !== "scheduled") {
            alert("Please select Immediate Release or Scheduled Release.");
            return;
        }
        const mode = activePublishTestingMode;
        const payload = { releaseMode: mode };
        if (mode === "scheduled") {
            const dtInput = document.getElementById("publishTestingReleaseAt");
            const rawDt = dtInput ? dtInput.value : "";
            const parsedMs = Date.parse(rawDt);
            if (!rawDt || Number.isNaN(parsedMs) || parsedMs <= Date.now()) {
                alert("Please select a future date and time to schedule.");
                return;
            }
            payload.releaseAt = new Date(parsedMs).toISOString();
        }

        if (nowBtn) nowBtn.disabled = true;
        if (schedBtn) schedBtn.disabled = true;
        if (confirmBtn) {
            confirmBtn.disabled = true;
            confirmBtn.textContent = mode === "scheduled" ? "Scheduling..." : "Publishing...";
        }

        try {
            const res = await fetch(`/api/admin/sets/${encodeURIComponent(activePublishTestingSet.id)}/publish`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(payload)
            });
            const data = await parseJsonResponseSafe(res, "Failed to publish.");
            if (!res.ok || !data.success) throw new Error(data.message || "Failed to publish.");
            closeModal(modal);
            alert(data.message);
            if (typeof fetchSets === "function") await fetchSets();
            else window.location.reload();
        } catch (err) {
            alert(err.message || "Failed to publish.");
        } finally {
            if (nowBtn) nowBtn.disabled = false;
            if (schedBtn) schedBtn.disabled = false;
            setPublishTestingMode(activePublishTestingMode);
        }
    }

    if (closeBtn) closeBtn.addEventListener("click", () => closeModal(modal));
    if (cancelBtn) cancelBtn.addEventListener("click", () => closeModal(modal));
    modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
    });
    if (nowBtn) nowBtn.addEventListener("click", () => setPublishTestingMode("immediate"));
    if (schedBtn) schedBtn.addEventListener("click", () => setPublishTestingMode("scheduled"));
    if (confirmBtn) confirmBtn.addEventListener("click", submitPublishTesting);
})();

// -----------------------------------------------------
// RENDER QUESTION SETS
// -----------------------------------------------------

function renderSets() {
    const availableExamsSection = document.getElementById("availableExamsSection");
    const availableCarouselTrack = document.getElementById("availableCarouselTrack");
    const availableCountBadge = document.getElementById("availableCountBadge");
    const availableCarouselControls = document.getElementById("availableCarouselControls");
    const availableCarouselDots = document.getElementById("availableCarouselDots");
    const availablePrevBtn = document.getElementById("availablePrevBtn");
    const availableNextBtn = document.getElementById("availableNextBtn");

    const upcomingExamsSection = document.getElementById("upcomingExamsSection");
    const upcomingCarouselTrack = document.getElementById("upcomingCarouselTrack");
    const upcomingCountBadge = document.getElementById("upcomingCountBadge");
    const upcomingCarouselControls = document.getElementById("upcomingCarouselControls");
    const upcomingCarouselDots = document.getElementById("upcomingCarouselDots");
    const upcomingPrevBtn = document.getElementById("upcomingPrevBtn");
    const upcomingNextBtn = document.getElementById("upcomingNextBtn");

    const emptySetsState = document.getElementById("emptySetsState");

    if (!availableCarouselTrack && !testGrid) return;

    const term = searchInput ? searchInput.value.trim().toLowerCase() : "";
    const filter = statusFilter ? statusFilter.value : "all";
    const paperFilterEl = document.getElementById("adminPaperFilter");
    if (paperFilterEl && !paperFilterEl._bound) {
        paperFilterEl._bound = true;
        paperFilterEl.addEventListener("change", renderSets);
    }
    const paperFilter = paperFilterEl ? paperFilterEl.value : "all";

    const matches = activeSets.filter(s => {
        const titleStr = (s.title || "").toLowerCase();
        const idStr = (s.id || "").toLowerCase();
        const subjStr = (s.subject || "").toLowerCase();
        const matchesSearch = titleStr.includes(term) || idStr.includes(term) || subjStr.includes(term);
        const fileType = (s.file_type || s.fileType || "").toLowerCase();
        const matchesFilter = filter === "all" || fileType === filter || (filter === "excel" && (fileType === "xlsx" || fileType === "xls"));
        const matchesPaper = paperFilter === "all"
            || (paperFilter === "paper1" && subjStr.includes("paper 1"))
            || (paperFilter === "paper2" && subjStr.includes("paper 2"));
        return matchesSearch && matchesFilter && matchesPaper;
    });

    const orderedAll = [...activeSets].sort((a, b) => {
        const idA = String(a.id || "").trim();
        const idB = String(b.id || "").trim();
        return idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
    });
    orderedAll.forEach((s, i) => { s._seqNum = i + 1; });

    // Sort question sets in sequential order (SET01, SET02, SET03, ...)
    matches.sort((a, b) => {
        const idA = String(a.id || "").trim();
        const idB = String(b.id || "").trim();
        return idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
    });

    if (resultCount) {
        resultCount.textContent = `Showing ${matches.length} of ${activeSets.length} question sets`;
    }
    const adminHeroSetCount = document.getElementById("adminHeroSetCount");
    const adminHeroQCount = document.getElementById("adminHeroQCount");
    if (adminHeroSetCount) adminHeroSetCount.textContent = String(activeSets.length);
    if (adminHeroQCount) {
        const totalQs = activeSets.reduce((sum, s) => {
            const c = s.questions_count !== undefined ? s.questions_count : (s.questionsCount || (s.questions ? s.questions.length : 0));
            return sum + (Number(c) || 0);
        }, 0);
        adminHeroQCount.textContent = String(totalQs);
    }

    const isSetAvailable = (s) => {
        const relVal = s.releaseAt || s.release_at || null;
        const relMs = relVal ? Date.parse(relVal) : NaN;
        const isScheduledFuture = !Number.isNaN(relMs) && relMs > Date.now();
        return s.status !== "coming" && !isScheduledFuture;
    };

    const availableList = matches.filter(isSetAvailable);
    const upcomingList = matches.filter(s => !isSetAvailable(s));

    if (availableCountBadge) {
        availableCountBadge.textContent = `${availableList.length} ${availableList.length === 1 ? "EXAM" : "EXAMS"}`;
    }
    if (upcomingCountBadge) {
        upcomingCountBadge.textContent = `${upcomingList.length} ${upcomingList.length === 1 ? "EXAM" : "EXAMS"}`;
    }
    if (emptySetsState) {
        emptySetsState.style.display = matches.length === 0 ? "block" : "none";
    }
    if (availableExamsSection) {
        availableExamsSection.style.display = availableList.length > 0 ? "block" : "none";
    }
    if (upcomingExamsSection) {
        upcomingExamsSection.style.display = upcomingList.length > 0 ? "block" : "none";
    }

    const buildAdminActionButtons = (set) => {
        const row = document.createElement("div");
        row.className = "admin-card-footer-row";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "admin-card-icon-btn";
        editBtn.title = `Edit details for "${set.title}"`;
        editBtn.setAttribute("aria-label", `Edit details for "${set.title}"`);
        editBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
        editBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            openEditSetModal(set);
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "admin-card-icon-btn is-delete";
        delBtn.title = `Delete Question Set "${set.title}"`;
        delBtn.setAttribute("aria-label", `Delete Question Set "${set.title}"`);
        delBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`;
        delBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const seqLabel = set._seqNum ? `EXAM SET${String(set._seqNum).padStart(2, "0")}` : set.id;
            deleteSet(set.id, seqLabel, set.title);
        });

        row.append(editBtn, delBtn);
        return row;
    };

    const buildAvailableCard = (set, idx) => {
        const qCount = set.questions_count !== undefined ? set.questions_count : (set.questionsCount || (set.questions ? set.questions.length : 0));
        const dur = set.duration || 180;
        const subj = set.subject || "All";
        const seqNum = set._seqNum || (idx + 1);
        const codeLabel = `EXAM SET${String(seqNum).padStart(2, "0")}`;
        const isTesting = String(set.status || "").toLowerCase() === "testing";

        const card = document.createElement("article");
        card.className = isTesting ? "avail-exam-card is-testing-card" : "avail-exam-card";
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("title", `Inspect questions in "${set.title}"`);

        card.innerHTML = `
            <svg class="avail-card-watermark" viewBox="0 0 96 96" fill="none" aria-hidden="true">
                <rect x="16" y="16" width="52" height="64" rx="7" fill="none" stroke="#6E1226" stroke-width="5"/>
                <path d="M31 16v-2a4 4 0 0 1 4-4h2a6 6 0 0 1 10 0h2a4 4 0 0 1 4 4v2a3 3 0 0 1-3 3H34a3 3 0 0 1-3-3Z" fill="#FDF7F1" stroke="#6E1226" stroke-width="4.5" stroke-linejoin="round"/>
                <path d="M26 32l3.5 3.5 5.5-6" stroke="#6E1226" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M26 43l3.5 3.5 5.5-6" stroke="#6E1226" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M26 54l3.5 3.5 5.5-6" stroke="#6E1226" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M26 65l3.5 3.5 5.5-6" stroke="#6E1226" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M40 33h17M40 44h17M40 55h17M40 66h12" stroke="#6E1226" stroke-width="4.2" stroke-linecap="round"/>
                <circle cx="67" cy="69" r="19" fill="#FDF7F1"/>
                <circle cx="67" cy="69" r="15.5" fill="#FDF7F1" stroke="#6E1226" stroke-width="4.8"/>
                <path d="M60.5 69.5l4.5 4.5 8.5-9" stroke="#6E1226" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;

        const top = document.createElement("div");
        top.className = "avail-card-top";

        const codePill = document.createElement("span");
        codePill.className = "avail-code-pill";
        codePill.textContent = codeLabel;

        const statusPill = document.createElement("span");
        statusPill.className = "avail-status-pill";
        const dot = document.createElement("span");
        dot.className = "avail-status-dot";
        if (isTesting) {
            statusPill.style.cssText = "background:#fef3c7;color:#92400e;border:1px solid #f59e0b;";
            dot.style.background = "#d97706";
            statusPill.append(dot, document.createTextNode("TESTING"));
        } else {
            statusPill.append(dot, document.createTextNode("AVAILABLE"));
        }

        top.append(codePill, statusPill);

        const body = document.createElement("div");
        body.className = "avail-card-body";

        const title = document.createElement("h3");
        title.className = "avail-card-title";
        title.textContent = set.title;

        const desc = document.createElement("p");
        desc.className = "avail-card-desc";
        desc.textContent = isTesting
            ? "Testing Phase (visible only to Admin & Check). Inspect and click Publish Live when ready."
            : "Published and live for students. Inspect or manage questions below.";

        body.append(title, desc);

        const inner = document.createElement("div");
        inner.className = "avail-inner-panel";

        const metricsGrid = document.createElement("div");
        metricsGrid.className = "avail-metrics-grid";

        const m1 = document.createElement("div");
        m1.className = "avail-metric-item";
        m1.innerHTML = `<svg class="avail-metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h6"/></svg>`;
        const m1Text = document.createElement("div");
        m1Text.className = "avail-metric-text";
        const m1Strong = document.createElement("strong");
        m1Strong.textContent = String(qCount);
        const m1Sub = document.createElement("span");
        m1Sub.textContent = "Questions";
        m1Text.append(m1Strong, m1Sub);
        m1.appendChild(m1Text);

        const m2 = document.createElement("div");
        m2.className = "avail-metric-item";
        m2.innerHTML = `<svg class="avail-metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;
        const m2Text = document.createElement("div");
        m2Text.className = "avail-metric-text";
        const m2Strong = document.createElement("strong");
        m2Strong.textContent = String(dur);
        const m2Sub = document.createElement("span");
        m2Sub.textContent = "Minutes";
        m2Text.append(m2Strong, m2Sub);
        m2.appendChild(m2Text);

        const m3 = document.createElement("div");
        m3.className = "avail-metric-item";
        m3.innerHTML = `<svg class="avail-metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`;
        const m3Text = document.createElement("div");
        m3Text.className = "avail-metric-text is-subject";
        const m3Strong = document.createElement("strong");
        m3Strong.textContent = subj;
        m3Text.appendChild(m3Strong);
        m3.appendChild(m3Text);

        metricsGrid.append(m1, m2, m3);

        const primaryBtn = document.createElement("button");
        primaryBtn.type = "button";
        if (isTesting) {
            primaryBtn.className = "avail-start-btn is-publish-btn";
            primaryBtn.innerHTML = `<span>PUBLISH LIVE</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>`;
            primaryBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                openPublishTestingModal(set);
            });
        } else {
            primaryBtn.className = "avail-start-btn";
            primaryBtn.innerHTML = `<span>INSPECT QUESTIONS</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>`;
            primaryBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                inspectSet(set.id);
            });
        }

        inner.append(metricsGrid, primaryBtn);
        card.append(top, body, inner, buildAdminActionButtons(set));

        card.addEventListener("click", (e) => {
            if (e.target.closest(".admin-card-icon-btn, .is-publish-btn")) return;
            inspectSet(set.id);
        });
        card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inspectSet(set.id);
            }
        });
        return card;
    };

    const buildUpcomingCard = (set, idx) => {
        const qCount = set.questions_count !== undefined ? set.questions_count : (set.questionsCount || (set.questions ? set.questions.length : 0));
        const dur = set.duration || 180;
        const subj = set.subject || "All";
        const seqNum = set._seqNum || (idx + 1);
        const codeLabel = `EXAM SET${String(seqNum).padStart(2, "0")}`;
        const indexLabel = String(idx + 1).padStart(2, "0");

        const card = document.createElement("article");
        card.className = "upcoming-exam-card";
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("title", `Inspect upcoming questions in "${set.title}"`);

        const top = document.createElement("div");
        top.className = "upcoming-card-top";

        const badges = document.createElement("div");
        badges.className = "upcoming-badges";

        const codePill = document.createElement("span");
        codePill.className = "upcoming-code-pill";
        codePill.textContent = codeLabel;

        const soonPill = document.createElement("span");
        soonPill.className = "upcoming-soon-pill";
        soonPill.innerHTML = `<svg class="hourglass-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h12M6 22h12"/><path d="M7 2v5.5a5 5 0 0 0 2.2 4.15L12 13.5l2.8-1.85A5 5 0 0 0 17 7.5V2"/><path d="M7 22v-5.5a5 5 0 0 1 2.2-4.15L12 10.5l2.8 1.85A5 5 0 0 1 17 16.5V22"/><path d="M9.2 6h5.6L12 9.5 9.2 6Z" fill="#570215" stroke="none"/><path d="M9.2 19h5.6L12 15.5 9.2 19Z" fill="#570215" stroke="none"/></svg><span>COMING SOON</span>`;

        badges.append(codePill, soonPill);

        const idxSpan = document.createElement("span");
        idxSpan.className = "upcoming-index-num";
        idxSpan.textContent = indexLabel;

        top.append(badges, idxSpan);

        const title = document.createElement("h3");
        title.className = "upcoming-card-title";
        title.textContent = set.title;

        const desc = document.createElement("p");
        desc.className = "upcoming-card-desc";
        const relVal = set.releaseAt || set.release_at;
        if (relVal) {
            const relDate = new Date(relVal);
            const relLabel = Number.isNaN(relDate.getTime())
                ? ""
                : relDate.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
            desc.textContent = relLabel
                ? `Scheduled release: ${relLabel}. Inspect or edit questions before launch.`
                : "Scheduled for upcoming release. Inspect or edit questions before launch.";
        } else {
            desc.textContent = "Scheduled for upcoming release. Inspect or edit questions before launch.";
        }

        const statBoxes = document.createElement("div");
        statBoxes.className = "upcoming-stat-boxes";

        const specs = [
            {
                icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>`,
                label: "ITEMS",
                val: String(qCount),
                sub: "Questions"
            },
            {
                icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
                label: "DURATION",
                val: String(dur),
                sub: "Minutes"
            },
            {
                icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
                label: "STREAM",
                val: subj,
                sub: "Mandatory"
            }
        ];

        specs.forEach(sp => {
            const box = document.createElement("div");
            box.className = "upcoming-stat-box";
            const head = document.createElement("div");
            head.className = "upcoming-stat-head";
            head.innerHTML = sp.icon;
            const headLbl = document.createElement("span");
            headLbl.textContent = sp.label;
            head.appendChild(headLbl);

            const val = document.createElement("strong");
            val.className = "upcoming-stat-val";
            val.textContent = sp.val;

            const sub = document.createElement("span");
            sub.className = "upcoming-stat-sub";
            sub.textContent = sp.sub;

            box.append(head, val, sub);
            statBoxes.appendChild(box);
        });

        const inspectBtn = document.createElement("button");
        inspectBtn.type = "button";
        inspectBtn.className = "avail-start-btn";
        inspectBtn.innerHTML = `<span>INSPECT QUESTIONS</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>`;
        inspectBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            inspectSet(set.id);
        });

        card.append(top, title, desc, statBoxes, inspectBtn, buildAdminActionButtons(set));

        card.addEventListener("click", (e) => {
            if (e.target.closest(".admin-card-icon-btn")) return;
            inspectSet(set.id);
        });
        card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inspectSet(set.id);
            }
        });
        return card;
    };

    function setupCarousel(trackEl, items, builderFn, dotsEl, prevBtn, nextBtn, controlsEl) {
        if (!trackEl) return;
        trackEl.innerHTML = "";
        items.forEach((item, i) => trackEl.appendChild(builderFn(item, i)));

        if (dotsEl) dotsEl.innerHTML = "";
        if (controlsEl) {
            controlsEl.style.display = items.length > 1 ? "flex" : "none";
        }
        if (items.length <= 1 || !dotsEl) return;

        const dots = items.map((_, i) => {
            const dot = document.createElement("button");
            dot.type = "button";
            dot.className = i === 0 ? "carousel-dot active" : "carousel-dot";
            dot.setAttribute("aria-label", `Go to slide ${i + 1}`);
            dot.addEventListener("click", () => {
                const targetCard = trackEl.children[i];
                if (targetCard) {
                    trackEl.scrollTo({ left: targetCard.offsetLeft - trackEl.offsetLeft, behavior: "smooth" });
                }
            });
            dotsEl.appendChild(dot);
            return dot;
        });

        const getCurrentIndex = () => {
            let bestIdx = 0;
            let bestDist = Infinity;
            const left = trackEl.scrollLeft + trackEl.offsetLeft;
            Array.from(trackEl.children).forEach((child, i) => {
                const dist = Math.abs(child.offsetLeft - left);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = i;
                }
            });
            return bestIdx;
        };

        const getStep = () => {
            if (trackEl.children.length >= 2) {
                const diff = trackEl.children[1].offsetLeft - trackEl.children[0].offsetLeft;
                if (diff > 0) return diff;
            }
            return Math.max(280, Math.round(trackEl.clientWidth * 0.8));
        };

        const syncControls = () => {
            const maxScroll = Math.max(0, trackEl.scrollWidth - trackEl.clientWidth);
            const atStart = trackEl.scrollLeft <= 2;
            const atEnd = maxScroll <= 2 || trackEl.scrollLeft >= maxScroll - 2;
            const idx = atEnd ? Math.max(0, items.length - 1) : getCurrentIndex();
            dots.forEach((d, i) => d.classList.toggle("active", i === idx));
            if (prevBtn) prevBtn.disabled = atStart;
            if (nextBtn) nextBtn.disabled = atEnd;
        };

        trackEl.onscroll = syncControls;

        if (prevBtn) {
            prevBtn.onclick = () => {
                trackEl.scrollBy({ left: -getStep(), behavior: "smooth" });
            };
        }
        if (nextBtn) {
            nextBtn.onclick = () => {
                trackEl.scrollBy({ left: getStep(), behavior: "smooth" });
            };
        }

        syncControls();
    }

    setupCarousel(
        availableCarouselTrack,
        availableList,
        buildAvailableCard,
        availableCarouselDots,
        availablePrevBtn,
        availableNextBtn,
        availableCarouselControls
    );

    setupCarousel(
        upcomingCarouselTrack,
        upcomingList,
        buildUpcomingCard,
        upcomingCarouselDots,
        upcomingPrevBtn,
        upcomingNextBtn,
        upcomingCarouselControls
    );
}

// -----------------------------------------------------
// INSPECT SPLIT QUESTIONS
// -----------------------------------------------------

let currentInspectedSetMeta = null;

function buildInspectorQuestionCardHtml(q, idx, setId) {
    const esc = (v) => String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    const qNum = esc(q.number || q.id || (idx + 1));
    const setIdSafe = esc(setId);
    const qText = q.question || q.text || "";
    const optA = esc(q.options?.A || "");
    const optB = esc(q.options?.B || "");
    const optC = esc(q.options?.C || "");
    const optD = esc(q.options?.D || "");
    const correct = String(q.correctAnswer || q.answer || "A").trim().toUpperCase();
    const exp = esc(q.explanation || "No solution explanation provided.");
    const sectionSafe = esc(q.section || "Paper 1");
    const isSelected = selectedQuestionNumbers.has(Number(q.number || q.id || (idx + 1)));

    const labelA = esc(q.optionLabels?.A || "A");
    const labelB = esc(q.optionLabels?.B || "B");
    const labelC = esc(q.optionLabels?.C || "C");
    const labelD = esc(q.optionLabels?.D || "D");

    return `
        <div class="question-card ${isSelected ? 'is-selected' : ''}" data-qnum="${qNum}" data-original-qnum="${qNum}" data-setid="${setIdSafe}" draggable="true">
            <div class="q-header">
                <div class="q-header-left">
                    <div class="q-drag-handle" title="Hold and drag to reorder questions" aria-label="Hold and drag to reorder">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <circle cx="9" cy="5" r="2"></circle>
                            <circle cx="15" cy="5" r="2"></circle>
                            <circle cx="9" cy="12" r="2"></circle>
                            <circle cx="15" cy="12" r="2"></circle>
                            <circle cx="9" cy="19" r="2"></circle>
                            <circle cx="15" cy="19" r="2"></circle>
                        </svg>
                    </div>
                    <div class="q-select-indicator" title="Click to select for bulk deletion">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <span class="q-badge" title="Question ${qNum}">
                        <span class="q-badge-prefix">Question </span><span class="q-badge-num">${qNum}</span>
                    </span>
                </div>
                <span class="q-section-tag"><span class="q-section-full">Single Split Question • </span>${sectionSafe}</span>
            </div>
            <div class="q-title">${typeof window.renderNeatQuestion === "function" ? window.renderNeatQuestion(qText, q.options || { A: q.options?.A || "", B: q.options?.B || "", C: q.options?.C || "", D: q.options?.D || "" }) : esc(qText)}</div>
            <div class="options-grid">
                <div class="option-box ${correct === 'A' ? 'is-correct' : ''}">
                    <span class="opt-circle">${labelA}</span>
                    <span class="opt-text">${optA}</span>
                    ${correct === 'A' ? '<strong class="correct-badge-tag">(Correct Answer ✓)</strong>' : ''}
                </div>
                <div class="option-box ${correct === 'B' ? 'is-correct' : ''}">
                    <span class="opt-circle">${labelB}</span>
                    <span class="opt-text">${optB}</span>
                    ${correct === 'B' ? '<strong class="correct-badge-tag">(Correct Answer ✓)</strong>' : ''}
                </div>
                <div class="option-box ${correct === 'C' ? 'is-correct' : ''}">
                    <span class="opt-circle">${labelC}</span>
                    <span class="opt-text">${optC}</span>
                    ${correct === 'C' ? '<strong class="correct-badge-tag">(Correct Answer ✓)</strong>' : ''}
                </div>
                <div class="option-box ${correct === 'D' ? 'is-correct' : ''}">
                    <span class="opt-circle">${labelD}</span>
                    <span class="opt-text">${optD}</span>
                    ${correct === 'D' ? '<strong class="correct-badge-tag">(Correct Answer ✓)</strong>' : ''}
                </div>
            </div>
            <div class="q-explanation">
                <strong>💡 Solution Explanation:</strong>
                ${window.renderNeatExplanation && q.explanation ? window.renderNeatExplanation(q.explanation) : exp}
            </div>
            <div class="q-footer">
                <button type="button" class="btn-edit-single-q" data-setid="${setIdSafe}" data-qnum="${qNum}" title="Edit Question ${qNum}" aria-label="Edit Question ${qNum}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                </button>
                <button type="button" class="bin-btn btn-delete-single-q" data-setid="${setIdSafe}" data-qnum="${qNum}" title="Delete Question ${qNum}" aria-label="Delete Question ${qNum}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18"></path>
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                    </svg>
                </button>
            </div>
        </div>
    `;
}

function updateInspectorMetaInPlace(count) {
    const setMeta = currentInspectedSetMeta || {};
    const fName = setMeta.file_name || setMeta.fileName || "mock01.json";
    const badge = (setMeta.file_type || setMeta.fileType || "JSON").toUpperCase();
    if (pageSubtitle) {
        pageSubtitle.textContent = `File: ${fName} • ${count} single split questions. (Click to select for bulk delete, or hold & drag to reorder)`;
    }
    if (inspectorMetaBadge) {
        inspectorMetaBadge.textContent = `${badge} • Duration: ${setMeta.duration || 180} Mins • Total ${count} Questions`;
    }
    if (currentInspectedSetId) {
        const setEntry = activeSets.find(s => String(s.id).toUpperCase() === String(currentInspectedSetId).toUpperCase());
        if (setEntry) {
            setEntry.questions_count = count;
            setEntry.questionsCount = count;
        }
    }
}

function reindexInspectorCardsInPlace() {
    currentInspectedQuestions.forEach((q, idx) => {
        q.id = idx + 1;
        q.number = idx + 1;
    });
    if (!inspectorQuestionsContainer) return;
    const cards = inspectorQuestionsContainer.querySelectorAll(".question-card");
    cards.forEach((card, idx) => {
        const newNum = String(idx + 1);
        card.setAttribute("data-qnum", newNum);
        card.setAttribute("data-original-qnum", newNum);
        const badge = card.querySelector(".q-badge");
        if (badge) badge.setAttribute("title", `Question ${newNum}`);
        const badgeNum = card.querySelector(".q-badge-num");
        if (badgeNum) badgeNum.textContent = newNum;
        const editBtn = card.querySelector(".btn-edit-single-q");
        if (editBtn) {
            editBtn.setAttribute("data-qnum", newNum);
            editBtn.setAttribute("title", `Edit Question ${newNum}`);
            editBtn.setAttribute("aria-label", `Edit Question ${newNum}`);
        }
        const delBtn = card.querySelector(".btn-delete-single-q");
        if (delBtn) {
            delBtn.setAttribute("data-qnum", newNum);
            delBtn.setAttribute("title", `Delete Question ${newNum}`);
            delBtn.setAttribute("aria-label", `Delete Question ${newNum}`);
        }
    });
}

async function inspectSet(setId, options = {}) {
    try {
        currentInspectedSetId = setId;
        clearSelection();

        if (setsDirectoryView) setsDirectoryView.style.display = "none";
        if (questionsInspectorView) questionsInspectorView.style.display = "block";
        if (!options.skipSkeleton) {
            pushAdminHistory("inspector", { setId });
        }

        let set = activeSets.find(s => s.id === setId);

        if (pageTitle) pageTitle.textContent = (set && set.title) || "Examination Questions";
        if (pageSubtitle) pageSubtitle.textContent = "";
        if (inspectorQuestionsContainer && !options.skipSkeleton) {
            inspectorQuestionsContainer.innerHTML = window.SLOGONLoader
                ? window.SLOGONLoader.skeletons("question", 3)
                : '<div style="padding: 40px; text-align: center; color: var(--muted); font-size: 13px;">Loading questions...</div>';
        }

        try {
            const res = await fetch(`/api/admin/sets/${setId}`, { credentials: "same-origin" });
            if (res.ok) {
                const data = await res.json();
                if (data.success && data.set) {
                    set = data.set;
                }
            } else if (res.status === 401 || res.status === 403) {
                alert("Session expired. Please log in as Master Administrator.");
                window.location.replace("login?next=admin");
                return;
            } else {
                const res2 = await fetch(`/api/mock-tests/${setId}/questions`, { credentials: "same-origin" });
                if (res2.ok) {
                    const data2 = await res2.json();
                    if (data2.success && Array.isArray(data2.questions)) {
                        set = {
                            id: setId,
                            title: data2.testTitle || (set && set.title) || "UGC NET Full-Length Mock Test 01",
                            fileName: "mock01.json",
                            fileType: "json",
                            questionsCount: data2.questions.length,
                            duration: 180,
                            questions: data2.questions
                        };
                    }
                }
            }
        } catch (e) {
            console.log("Error loading questions:", e);
        }

        if (!set) return;

        currentInspectedSetMeta = set;
        const qList = set.questions || [];
        currentInspectedQuestions = qList;

        if (pageTitle) pageTitle.textContent = set.title;
        updateInspectorMetaInPlace(qList.length);

        if (inspectorQuestionsContainer) {
            if (qList.length === 0) {
                inspectorQuestionsContainer.innerHTML = '<div style="padding: 30px; text-align: center; color: var(--muted);">No split questions found in this set.</div>';
            } else {
                inspectorQuestionsContainer.innerHTML = qList.map((q, idx) => buildInspectorQuestionCardHtml(q, idx, set.id)).join("");
            }
        }

        if (options && (options.focusQNum !== undefined || options.focusIndex !== undefined) && inspectorQuestionsContainer) {
            requestAnimationFrame(() => {
                const cards = inspectorQuestionsContainer.querySelectorAll(".question-card");
                if (!cards.length) return;
                let targetCard = null;
                if (options.focusQNum !== undefined && options.focusQNum !== null) {
                    targetCard = inspectorQuestionsContainer.querySelector(`.question-card[data-qnum="${options.focusQNum}"]`);
                }
                if (!targetCard && typeof options.focusIndex === "number" && !Number.isNaN(options.focusIndex)) {
                    const clampedIdx = Math.max(0, Math.min(options.focusIndex, cards.length - 1));
                    targetCard = cards[clampedIdx];
                }
                if (targetCard) {
                    targetCard.scrollIntoView({ behavior: "auto", block: "center" });
                }
            });
        } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    } catch (err) {
        alert("Could not load questions: " + err.message);
        backToSets();
    }
}

function backToSets() {
    stopAutoScroll();
    isDraggingQuestion = false;
    draggedCard = null;
    clearSelection();
    currentInspectedSetId = null;
    currentInspectedQuestions = [];
    resetSearchBar(searchInput, renderSets);
    if (questionsInspectorView) questionsInspectorView.style.display = "none";
    if (setsDirectoryView) setsDirectoryView.style.display = "block";
    if (pageTitle) pageTitle.textContent = "Examinations";
    if (pageSubtitle) pageSubtitle.textContent = "Browse your available question sets and split question banks.";
    pushAdminHistory("questions");
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// -----------------------------------------------------
// BULK QUESTION SELECTION & DELETION LOGIC
// -----------------------------------------------------

function updateBulkActionBar() {
    const count = selectedQuestionNumbers.size;
    const inspectorTopbar = document.querySelector("#questionsInspectorView .inspector-topbar");
    if (inspectorTopbar) inspectorTopbar.classList.toggle("is-bulk-active", count > 0);

    if (count > 0) {
        // Bulk Delete Mode active:
        // Left (black circle): Back to Sets is hidden, Bin button is shown with count badge
        if (backToSetsButton) backToSetsButton.style.display = "none";
        if (bulkDeleteBinButton) bulkDeleteBinButton.style.display = "inline-flex";
        if (bulkBinCountBadge) bulkBinCountBadge.textContent = String(count);

        // Right (red circle): Edit Details is hidden, Cancel button is shown
        if (editSetFromInspectorButton) editSetFromInspectorButton.style.display = "none";
        if (bulkCancelButton) bulkCancelButton.style.display = "inline-flex";
    } else {
        // Normal Mode:
        // Left: Back to Sets is restored, Bin button is hidden
        if (backToSetsButton) backToSetsButton.style.display = "inline-flex";
        if (bulkDeleteBinButton) bulkDeleteBinButton.style.display = "none";

        // Right: Edit Details is restored, Cancel button is hidden
        if (editSetFromInspectorButton) editSetFromInspectorButton.style.display = "inline-flex";
        if (bulkCancelButton) bulkCancelButton.style.display = "none";
    }
}

function clearSelection() {
    selectedQuestionNumbers.clear();
    if (inspectorQuestionsContainer) {
        const cards = inspectorQuestionsContainer.querySelectorAll(".question-card");
        cards.forEach(card => card.classList.remove("is-selected"));
    }
    updateBulkActionBar();
}

function isClickOnInteractiveControl(target) {
    if (!target) return false;

    // Active modal dialogs and their controls
    if (target.closest(".modal")) return true;

    // Topbar bulk action buttons (Bin button & Cancel button)
    if (target.closest("#bulkDeleteBinButton") || target.closest("#bulkCancelButton")) return true;

    // Topbar inspector navigation & edit details buttons
    if (target.closest("#backToSetsButton") || target.closest("#editSetFromInspectorButton")) return true;

    // Card-level action buttons (single delete, single edit, drag handle)
    if (target.closest(".btn-delete-single-q") || 
        target.closest(".btn-edit-single-q") || 
        target.closest(".bin-btn") || 
        target.closest(".q-drag-handle")) {
        return true;
    }

    // Profile dropdown
    if (target.closest("#profileDropdownWrapper")) return true;

    // Form inputs, textareas, selects, or modal submit buttons
    if (target.closest("input, textarea, select, button[type='submit']")) return true;

    // Mobile drawer controls and sidebar
    if (target.closest("#mobileMenuButton, #sidebarCloseBtn, #sidebarBackdrop, #sidebar")) return true;

    return false;
}

function handleUniversalOpenSpaceDeselect(e) {
    if (!selectedQuestionNumbers || selectedQuestionNumbers.size === 0) return;

    // Don't deselect if clicking interactive action controls
    if (isClickOnInteractiveControl(e.target)) return;

    // Don't deselect if clicking inside a question card (card handles its own toggle)
    if (e.target.closest(".question-card")) return;

    // Clicking ANY open space on the screen (page background, body, main, content,
    // topbar title/empty area, inspector empty canvas, sidebar, margins, headers):
    clearSelection();
}

function toggleQuestionSelection(qNum, cardEl) {
    const num = Number(qNum);
    if (!num) return;

    if (selectedQuestionNumbers.has(num)) {
        selectedQuestionNumbers.delete(num);
        if (cardEl) cardEl.classList.remove("is-selected");
    } else {
        selectedQuestionNumbers.add(num);
        if (cardEl) cardEl.classList.add("is-selected");
    }
    updateBulkActionBar();
}

async function deleteSelectedQuestions() {
    const count = selectedQuestionNumbers.size;
    if (count === 0 || !currentInspectedSetId) {
        alert("Please select at least one question to delete.");
        return;
    }

    const confirmed = confirm(`Are you sure you want to delete the ${count} selected question${count > 1 ? "s" : ""} from this set? This cannot be undone.`);
    if (!confirmed) return;

    if (bulkDeleteBinButton) {
        bulkDeleteBinButton.disabled = true;
        bulkDeleteBinButton.style.opacity = "0.5";
    }

    const minDeletedIdx = currentInspectedQuestions.reduce((minIdx, q, idx) => {
        const num = Number(q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1));
        if (selectedQuestionNumbers.has(num) && idx < minIdx) return idx;
        return minIdx;
    }, currentInspectedQuestions.length);

    const deleteSet = new Set(Array.from(selectedQuestionNumbers).map(n => Number(n)));
    const deletedNums = Array.from(deleteSet);

    // Optimistic in-place DOM removal for instant feedback
    currentInspectedQuestions = currentInspectedQuestions.filter((q, idx) => {
        const currentNum = Number(q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1));
        return !deleteSet.has(currentNum) && !deleteSet.has(idx + 1);
    });
    if (inspectorQuestionsContainer) {
        const cards = inspectorQuestionsContainer.querySelectorAll(".question-card");
        cards.forEach((card, idx) => {
            const cNum = Number(card.getAttribute("data-qnum") || (idx + 1));
            if (deleteSet.has(cNum) || deleteSet.has(idx + 1)) {
                card.remove();
            }
        });
        if (currentInspectedQuestions.length === 0) {
            inspectorQuestionsContainer.innerHTML = '<div style="padding: 30px; text-align: center; color: var(--muted);">No split questions found in this set.</div>';
        } else {
            reindexInspectorCardsInPlace();
        }
    }
    selectedQuestionNumbers.clear();
    updateBulkActionBar();
    updateInspectorMetaInPlace(currentInspectedQuestions.length);

    if (inspectorQuestionsContainer && currentInspectedQuestions.length > 0) {
        const remainingCards = inspectorQuestionsContainer.querySelectorAll(".question-card");
        if (remainingCards.length) {
            const targetIdx = Math.max(0, Math.min(Number.isFinite(minDeletedIdx) ? minDeletedIdx : 0, remainingCards.length - 1));
            remainingCards[targetIdx].scrollIntoView({ behavior: "auto", block: "center" });
        }
    }

    try {
        const res = await fetch(`/api/admin/sets/${encodeURIComponent(currentInspectedSetId)}/questions/bulk-delete`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ questionNumbers: deletedNums })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Failed to bulk delete questions.");
        }

        showReorderToast(`Deleted ${deletedNums.length} question${deletedNums.length > 1 ? "s" : ""} ✓`);
        fetchSets().catch(() => {});
    } catch (err) {
        alert("Bulk delete failed: " + err.message);
        await inspectSet(currentInspectedSetId, { skipSkeleton: true, focusIndex: Number.isFinite(minDeletedIdx) ? minDeletedIdx : 0 });
    } finally {
        if (bulkDeleteBinButton) {
            bulkDeleteBinButton.disabled = false;
            bulkDeleteBinButton.style.opacity = "1";
        }
    }
}

// -----------------------------------------------------
// DRAG & DROP QUESTION REORDERING LOGIC
// -----------------------------------------------------

function showReorderToast(msg = "Question order saved") {
    const toast = document.getElementById("reorderToast");
    if (!toast) return;
    const span = toast.querySelector("span");
    if (span) span.textContent = msg;
    toast.classList.add("show");
    if (reorderToastTimer) clearTimeout(reorderToastTimer);
    reorderToastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2200);
}

function updateCardNumbersInDom() {
    if (!inspectorQuestionsContainer) return;
    const cards = inspectorQuestionsContainer.querySelectorAll(".question-card");
    cards.forEach((card, idx) => {
        const newNum = idx + 1;
        card.setAttribute("data-qnum", String(newNum));
        const numEl = card.querySelector(".q-badge-num");
        if (numEl) {
            numEl.textContent = String(newNum);
        } else {
            const badge = card.querySelector(".q-badge");
            if (badge) badge.textContent = `Question ${newNum}`;
        }
        const delBtn = card.querySelector(".btn-delete-single-q");
        if (delBtn) {
            delBtn.setAttribute("data-qnum", String(newNum));
            delBtn.setAttribute("title", `Delete Question ${newNum}`);
            delBtn.setAttribute("aria-label", `Delete Question ${newNum}`);
        }
        const editBtn = card.querySelector(".btn-edit-single-q");
        if (editBtn) {
            editBtn.setAttribute("data-qnum", String(newNum));
            editBtn.setAttribute("title", `Edit Question ${newNum}`);
            editBtn.setAttribute("aria-label", `Edit Question ${newNum}`);
        }
    });
}

async function saveQuestionOrder() {
    if (!currentInspectedSetId || !inspectorQuestionsContainer) return;
    const cards = inspectorQuestionsContainer.querySelectorAll(".question-card");
    if (cards.length === 0) return;

    // Read the current DOM sequence using original question numbers
    const orderedQuestionNumbers = Array.from(cards).map(card => {
        return Number(card.getAttribute("data-original-qnum") || card.getAttribute("data-qnum"));
    });

    // Re-index UI numbers immediately to 1, 2, 3...
    updateCardNumbersInDom();

    try {
        const res = await fetch(`/api/admin/sets/${encodeURIComponent(currentInspectedSetId)}/questions/reorder`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ orderedQuestionNumbers })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Failed to save reordered questions.");
        }

        if (Array.isArray(data.questions)) {
            currentInspectedQuestions = data.questions;
            // Update data-original-qnum to reflect the saved reindexed order
            const updatedCards = inspectorQuestionsContainer.querySelectorAll(".question-card");
            updatedCards.forEach((c, idx) => {
                c.setAttribute("data-original-qnum", String(idx + 1));
                c.setAttribute("data-qnum", String(idx + 1));
            });
        }

        showReorderToast("Question sequence saved ✓");
    } catch (err) {
        console.error("Save question order failed:", err);
        showReorderToast("Failed to save order: " + err.message);
    }
}

// -----------------------------------------------------
// AUTO-SCROLL DURING DRAG & DROP (EDGE SCROLLING)
// -----------------------------------------------------

function handleDragAutoScroll(clientY) {
    if (!isDraggingQuestion) {
        stopAutoScroll();
        return;
    }

    const viewportHeight = window.innerHeight;
    const threshold = 140; // 140px zone from top or bottom of viewport

    if (clientY < threshold) {
        // Dragging near top edge -> scroll page up
        const distance = Math.max(0, threshold - clientY);
        const intensity = Math.min(1, distance / threshold);
        // Scaled speed: -6px up to -28px per animation frame
        autoScrollSpeed = -Math.round(6 + intensity * 22);
    } else if (clientY > viewportHeight - threshold) {
        // Dragging near bottom edge -> scroll page down
        const distance = Math.max(0, clientY - (viewportHeight - threshold));
        const intensity = Math.min(1, distance / threshold);
        // Scaled speed: +6px up to +28px per animation frame
        autoScrollSpeed = Math.round(6 + intensity * 22);
    } else {
        autoScrollSpeed = 0;
    }

    if (autoScrollSpeed !== 0) {
        if (!autoScrollRaf) {
            autoScrollStep();
        }
    } else {
        stopAutoScroll();
    }
}

function autoScrollStep() {
    if (autoScrollSpeed !== 0 && isDraggingQuestion) {
        window.scrollBy(0, autoScrollSpeed);
        autoScrollRaf = requestAnimationFrame(autoScrollStep);
    } else {
        stopAutoScroll();
    }
}

function stopAutoScroll() {
    autoScrollSpeed = 0;
    if (autoScrollRaf) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = null;
    }
}


function handleFileSelected() {
    if (!setFileInput || !setFileInput.files || setFileInput.files.length === 0) {
        resetFileInputUI();
        return;
    }

    const file = setFileInput.files[0];
    const fileName = file.name;
    const parts = fileName.split(".");
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : "txt";

    // Format file size
    let formattedSize = "";
    if (file.size < 1024) {
        formattedSize = `${file.size} B`;
    } else if (file.size < 1024 * 1024) {
        formattedSize = `${(file.size / 1024).toFixed(1)} KB`;
    } else {
        formattedSize = `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
    }

    // Determine badge text and class
    let badgeText = ext.toUpperCase().slice(0, 5);
    let badgeClass = `badge-${ext}`;

    if (ext === "docx" || ext === "doc") {
        badgeText = "DOCX";
        badgeClass = "badge-docx";
    } else if (ext === "xlsx" || ext === "xls") {
        badgeText = "XLSX";
        badgeClass = "badge-xlsx";
    } else if (ext === "csv" || ext === "tsv") {
        badgeText = "CSV";
        badgeClass = "badge-csv";
    } else if (ext === "pdf") {
        badgeText = "PDF";
        badgeClass = "badge-pdf";
    } else if (ext === "json") {
        badgeText = "JSON";
        badgeClass = "badge-json";
    } else if (ext === "txt" || ext === "text" || ext === "md" || ext === "rtf") {
        badgeText = "TXT";
        badgeClass = "badge-txt";
    }

    if (fileTypeBadge) {
        fileTypeBadge.textContent = badgeText;
        fileTypeBadge.className = `file-type-badge ${badgeClass}`;
    }

    if (fileCardName) {
        fileCardName.textContent = fileName;
        fileCardName.title = fileName;
    }

    if (fileCardSize) {
        fileCardSize.textContent = formattedSize;
    }

    if (dropBoxArea) dropBoxArea.style.display = "none";
    if (selectedFileCard) selectedFileCard.style.display = "flex";
}

function resetFileInputUI() {
    if (setFileInput) setFileInput.value = "";
    if (selectedFileCard) selectedFileCard.style.display = "none";
    if (dropBoxArea) dropBoxArea.style.display = "block";
}


// -----------------------------------------------------
// SAVE QUESTION SET (FILE UPLOAD)
// -----------------------------------------------------

async function parseJsonResponseSafe(res, fallbackMsg) {
    const rawText = await res.text();
    try {
        return JSON.parse(rawText);
    } catch (e) {
        if (res.status === 413) {
            throw new Error("The uploaded file exceeds the server payload limit (4.5 MB). Please try again or upload a smaller file.");
        }
        if (res.status === 401 || res.status === 403) {
            throw new Error("Your session has expired. Please refresh the page and log in again.");
        }
        throw new Error(fallbackMsg || `Server returned unexpected response (${res.status}).`);
    }
}

function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const sliceSize = 0x8000;
    let binary = "";
    for (let i = 0; i < bytes.length; i += sliceSize) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + sliceSize));
    }
    return btoa(binary);
}

async function uploadQuestionSetPayload({ file, title, subject, duration, releaseMode, releaseAt, onProgress }) {
    const DIRECT_LIMIT_BYTES = 3 * 1024 * 1024; // Keep safely under Vercel's 4.5 MB serverless body limit
    if (file.size <= DIRECT_LIMIT_BYTES) {
        const formData = new FormData();
        formData.append("title", title);
        formData.append("subject", subject || "All");
        formData.append("duration", duration || "180");
        formData.append("releaseMode", releaseMode || "immediate");
        if (releaseAt) formData.append("releaseAt", releaseAt);
        formData.append("file", file);

        const res = await fetch("/api/admin/sets/upload", {
            method: "POST",
            body: formData,
            credentials: "same-origin"
        });
        const data = await parseJsonResponseSafe(res, "Failed to upload question set.");
        if (!res.ok || !data.success) {
            throw new Error((data && data.message) || "Failed to upload question set.");
        }
        return data;
    }

    const CHUNK_BYTES = 1.5 * 1024 * 1024; // ~2 MB base64 JSON per request
    const buffer = await file.arrayBuffer();
    const totalChunks = Math.ceil(buffer.byteLength / CHUNK_BYTES);
    const uploadId = `qset_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    for (let i = 0; i < totalChunks; i++) {
        if (typeof onProgress === "function") onProgress(i + 1, totalChunks, false);
        const slice = buffer.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
        const chunkRes = await fetch("/api/admin/sets/upload-chunk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
                uploadId,
                chunkIndex: i,
                totalChunks,
                chunkBase64: arrayBufferToBase64(slice)
            })
        });
        const chunkData = await parseJsonResponseSafe(chunkRes, `Failed uploading chunk ${i + 1} of ${totalChunks}.`);
        if (!chunkRes.ok || !chunkData.success) {
            throw new Error((chunkData && chunkData.message) || `Failed uploading chunk ${i + 1}.`);
        }
    }

    if (typeof onProgress === "function") onProgress(totalChunks, totalChunks, true);
    const completeRes = await fetch("/api/admin/sets/upload-complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
            uploadId,
            totalChunks,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            title,
            subject: subject || "All",
            duration: duration || "180",
            releaseMode: releaseMode || "immediate",
            releaseAt: releaseAt || null
        })
    });
    const completeData = await parseJsonResponseSafe(completeRes, "Failed to finalize question set upload.");
    if (!completeRes.ok || !completeData.success) {
        throw new Error((completeData && completeData.message) || "Failed to upload question set.");
    }
    return completeData;
}

async function handleUploadSetSubmit() {
    const title = uploadExamTitle ? uploadExamTitle.value.trim() : "";
    const subject = uploadSubject ? uploadSubject.value.trim() : "All";
    const duration = uploadDuration ? uploadDuration.value.trim() : "180";

    if (!title) {
        alert("Please enter the Examination Display Title (how students will see it).");
        return;
    }

    const prevText = submitUploadButton ? submitUploadButton.textContent : "";

    if (!setFileInput || !setFileInput.files || setFileInput.files.length === 0) {
        alert("Please select a question file (Word, PDF, Excel, CSV, TXT, or JSON) to upload.");
        return;
    }

    const releaseScheduleBtn = document.getElementById("releaseScheduleBtn");
    const uploadReleaseAt = document.getElementById("uploadReleaseAt");
    const isScheduled = releaseScheduleBtn && releaseScheduleBtn.classList.contains("active");
    let releaseMode = "immediate";
    let releaseAt = null;
    if (isScheduled) {
        const rawDt = uploadReleaseAt ? uploadReleaseAt.value : "";
        const parsedMs = Date.parse(rawDt);
        if (!rawDt || Number.isNaN(parsedMs) || parsedMs <= Date.now()) {
            alert("Please select a future date and time for the scheduled release timer.");
            return;
        }
        releaseMode = "scheduled";
        releaseAt = new Date(parsedMs).toISOString();
    }

    if (submitUploadButton) {
        submitUploadButton.disabled = true;
        submitUploadButton.textContent = "Parsing & Splitting...";
    }

    try {
        const data = await uploadQuestionSetPayload({
            file: setFileInput.files[0],
            title,
            subject: subject || "All",
            duration: duration || "180",
            releaseMode,
            releaseAt,
            onProgress: (idx, total, finalizing) => {
                if (submitUploadButton) {
                    submitUploadButton.textContent = finalizing
                        ? "Parsing & Splitting..."
                        : `Uploading (${idx}/${total})...`;
                }
            }
        });

        closeModal(uploadModal);
        alert(`🎉 ${data.message}\nThis set is now immediately active and visible in the student portal!`);
        resetFileInputUI();
        await fetchSets();
    } catch (err) {
        alert("Upload failed: " + err.message);
    } finally {
        if (submitUploadButton) {
            submitUploadButton.disabled = false;
            submitUploadButton.textContent = prevText;
        }
    }
}

async function deleteSet(setId, displayLabel, setTitle) {
    const label = displayLabel || setId;
    const titlePart = setTitle ? ` (${setTitle})` : "";
    if (!confirm(`Are you sure you want to delete Question Set "${label}"${titlePart}? This will remove all its split questions.`)) {
        return;
    }

    try {
        const res = await fetch(`/api/admin/sets/${setId}`, {
            method: "DELETE",
            credentials: "same-origin"
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Failed to delete set.");
        }
        await fetchSets();
    } catch (err) {
        activeSets = activeSets.filter(s => s.id !== setId);
        renderSets();
    }
}

async function deleteSingleQuestion(setId, qNum) {
    if (!confirm(`Are you sure you want to delete Question ${String(qNum).padStart(2, '0')}?`)) {
        return;
    }

    const deletedIdx = currentInspectedQuestions.findIndex((q, idx) => {
        const num = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
        return Number(num) === Number(qNum) || idx + 1 === Number(qNum);
    });

    // Optimistic in-place DOM removal for instant feedback
    const targetNum = Number(qNum);
    currentInspectedQuestions = currentInspectedQuestions.filter((q, idx) => {
        const currentNum = Number(q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1));
        return currentNum !== targetNum && (idx + 1) !== targetNum;
    });
    if (inspectorQuestionsContainer) {
        const card = inspectorQuestionsContainer.querySelector(`.question-card[data-qnum="${targetNum}"]`)
            || (deletedIdx >= 0 ? inspectorQuestionsContainer.querySelectorAll(".question-card")[deletedIdx] : null);
        if (card) card.remove();
        if (currentInspectedQuestions.length === 0) {
            inspectorQuestionsContainer.innerHTML = '<div style="padding: 30px; text-align: center; color: var(--muted);">No split questions found in this set.</div>';
        } else {
            reindexInspectorCardsInPlace();
        }
    }
    selectedQuestionNumbers.delete(targetNum);
    updateBulkActionBar();
    updateInspectorMetaInPlace(currentInspectedQuestions.length);

    if (inspectorQuestionsContainer && currentInspectedQuestions.length > 0) {
        const remainingCards = inspectorQuestionsContainer.querySelectorAll(".question-card");
        if (remainingCards.length) {
            const targetIdx = Math.max(0, Math.min(deletedIdx >= 0 ? deletedIdx : 0, remainingCards.length - 1));
            remainingCards[targetIdx].scrollIntoView({ behavior: "auto", block: "center" });
        }
    }

    try {
        const res = await fetch(`/api/admin/sets/${encodeURIComponent(setId)}/questions/${qNum}`, {
            method: "DELETE",
            credentials: "same-origin"
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Failed to delete question.");
        }

        showReorderToast(`Question ${targetNum} deleted ✓`);
        fetchSets().catch(() => {});
    } catch (err) {
        alert("Failed to delete question: " + err.message);
        await inspectSet(setId, { skipSkeleton: true, focusIndex: deletedIdx >= 0 ? deletedIdx : 0 });
    }
}


// -----------------------------------------------------
// SERVER SYNC
// -----------------------------------------------------

function applyAdminProfile(candidate) {
    if (!candidate) return;
    const name = candidate.name || "Master Administrator";
    const id = candidate.userId || "admin";
    const role = candidate.role || "Admin";
    const email = candidate.email || "admin@slogon.edu";

    if (sidebarName) sidebarName.textContent = name;
    if (dropdownCandidateName) dropdownCandidateName.textContent = name;
    if (dropdownUserId) dropdownUserId.textContent = id;
    if (dropdownRole) dropdownRole.textContent = role;
    if (dropdownEmail) dropdownEmail.textContent = email;

    const inits = name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) || "MA";
    const picture = candidate.picture || "";

    function renderAvatar(elem, pic, text) {
        if (!elem) return;
        elem.textContent = "";
        if (pic && typeof pic === "string" && /^https?:\/\//i.test(pic)) {
            const img = document.createElement("img");
            img.src = pic;
            img.alt = "Profile";
            img.style.cssText = "width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block;";
            img.addEventListener("error", () => {
                elem.textContent = text;
            }, { once: true });
            elem.appendChild(img);
            elem.style.padding = "0";
            elem.style.overflow = "hidden";
        } else {
            elem.textContent = text;
        }
    }

    renderAvatar(sidebarAvatar, picture, inits);
    renderAvatar(topAvatar, picture, inits);
    renderAvatar(dropdownAvatar, picture, inits);
    renderAvatar(document.getElementById("desktopTopAvatar"), picture, inits);

    const desktopTopAvatarBtn = document.getElementById("desktopTopAvatarBtn");
    if (desktopTopAvatarBtn && !desktopTopAvatarBtn.dataset.bound) {
        desktopTopAvatarBtn.dataset.bound = "1";
        desktopTopAvatarBtn.addEventListener("click", () => {
            const pNav = document.getElementById("desktopProfileNav");
            if (pNav) pNav.click();
        });
    }

    const adminMobileName = document.getElementById("adminMobileName");
    const adminMobileEmail = document.getElementById("adminMobileEmail");
    const adminMobileId = document.getElementById("adminMobileId");
    const adminMobileRole = document.getElementById("adminMobileRole");
    const adminMobileAvatar = document.getElementById("adminMobileAvatar");
    if (adminMobileName) adminMobileName.textContent = name;
    if (adminMobileEmail) adminMobileEmail.textContent = email;
    if (adminMobileId) adminMobileId.textContent = id;
    if (adminMobileRole) adminMobileRole.textContent = role;
    renderAvatar(adminMobileAvatar, picture, inits);
}

function isAnyAdminRoleClient(c) {
    const r = String((c && c.role) || "").trim().toLowerCase();
    return r === "admin" || r === "master admin" || r === "sub-admin";
}

function lockSelectToPaper(selectEl, paperKey, isNotesSelect) {
    if (!selectEl) return;
    const isP2 = paperKey === "paper2";
    Array.from(selectEl.options || []).forEach(opt => {
        const val = String(opt.value || "").trim().toLowerCase();
        const isAllOpt = val === "all" || val.includes("all");
        const optIsP2 = val.includes("paper 2") || val.includes("paper2") || val.includes("tamil");
        const optIsP1 = val.includes("paper 1") || val.includes("paper1") || val.includes("general");
        const keep = !isAllOpt && (isP2 ? optIsP2 : optIsP1);
        opt.hidden = !keep;
        opt.disabled = !keep;
        if (keep) opt.selected = true;
    });
    const matchingOpt = Array.from(selectEl.options || []).find(opt => !opt.disabled);
    if (matchingOpt) {
        selectEl.value = matchingOpt.value;
    } else if (isNotesSelect) {
        selectEl.value = isP2 ? "Paper 2" : "Paper 1";
    }
}

function applySubAdminPermissions(meData) {
    const candidate = meData && meData.candidate;
    const roleLower = String((candidate && candidate.role) || "").trim().toLowerCase();
    const isSub = Boolean((meData && meData.isSubAdmin) || roleLower === "sub-admin");
    const isMaster = !isSub && (Boolean(meData && meData.isMasterAdmin) || roleLower === "admin" || roleLower === "master admin");
    const combo = String((candidate && candidate.examCombination) || "").toLowerCase();
    const assignedPaper = (meData && meData.assignedPaper) || (combo.includes("tamil") || combo.includes("paper 2") || combo.includes("paper2") ? "paper2" : "paper1");
    window.adminAccessInfo = { isMasterAdmin: isMaster, isSubAdmin: isSub, assignedPaper };

    const desktopAdminsNav = document.getElementById("desktopAdminsNav");
    const mobileAdminsBtn = document.getElementById("adminMobileAdminsBtn");
    const desktopAnalyticsNav = document.getElementById("desktopAnalyticsNav");
    const mobileAnalyticsBtn = document.getElementById("adminMobileAnalyticsBtn");

    if (desktopAdminsNav) desktopAdminsNav.style.display = isMaster ? "" : "none";
    if (mobileAdminsBtn) mobileAdminsBtn.style.display = isMaster ? "" : "none";
    if (desktopAnalyticsNav) desktopAnalyticsNav.style.display = isMaster ? "" : "none";
    if (mobileAnalyticsBtn) mobileAnalyticsBtn.style.display = isMaster ? "" : "none";
    document.querySelectorAll(".admin-menu-admins-btn").forEach(b => { b.style.display = isMaster ? "flex" : "none"; });
    document.querySelectorAll(".admin-menu-analytics-btn").forEach(b => { b.style.display = isMaster ? "flex" : "none"; });
    document.querySelectorAll(".admin-menu-master-divider").forEach(d => { d.style.display = isMaster ? "" : "none"; });

    const mobileRoleEl = document.getElementById("adminMobileRole");
    if (mobileRoleEl) {
        mobileRoleEl.textContent = isSub
            ? `Sub-Admin (${assignedPaper === "paper2" ? "Paper 2" : "Paper 1"})`
            : "Master Admin";
    }
    const profileBadgeEl = document.getElementById("adminProfileBadge");
    if (profileBadgeEl) {
        profileBadgeEl.textContent = isSub
            ? `SLOGON ACADEMY \u2022 SUB-ADMIN (${assignedPaper === "paper2" ? "PAPER 2" : "PAPER 1"})`
            : "SLOGON ACADEMY \u2022 MASTER ADMIN";
    }

    if (isSub) {
        lockSelectToPaper(document.getElementById("notePaperSelect"), assignedPaper, true);
        lockSelectToPaper(document.getElementById("pageUploadSubject"), assignedPaper, false);
        lockSelectToPaper(document.getElementById("uploadSubject"), assignedPaper, false);
        lockSelectToPaper(document.getElementById("editSetSubject"), assignedPaper, false);
        lockSelectToPaper(document.getElementById("adminPaperFilter"), assignedPaper, false);

        const filterBtn = document.getElementById("adminStudentsFilterBtn");
        if (filterBtn) filterBtn.style.display = "none";
        const comboFilter = document.getElementById("adminStudentsComboFilter");
        if (comboFilter) {
            comboFilter.value = assignedPaper === "paper2" ? "Paper 2 - Tamil Paper" : "Paper 1 - General Paper";
        }

        const colonyWrap = document.getElementById("adminColonyTabsWrap");
        if (colonyWrap) colonyWrap.style.display = "none";
        const p1Tab = document.querySelector('#adminColonyTabsWrap [data-admin-colony-tab="paper1"]');
        const p2Tab = document.querySelector('#adminColonyTabsWrap [data-admin-colony-tab="paper2"]');
        if (p1Tab) p1Tab.style.display = assignedPaper === "paper1" ? "" : "none";
        if (p2Tab) p2Tab.style.display = assignedPaper === "paper2" ? "" : "none";
        const activeTab = assignedPaper === "paper2" ? p2Tab : p1Tab;
        if (activeTab) activeTab.click();
    }
}

async function loadAdminProfile() {
    // Fast path: use already verified candidate immediately (prevents Analytics/Admins flash)
    if (window.slogonVerifiedCandidate) {
        applyAdminProfile(window.slogonVerifiedCandidate);
        applySubAdminPermissions({ candidate: window.slogonVerifiedCandidate });
    } else {
        const raw = sessionStorage.getItem("slogon_cached_candidate");
        if (raw) {
            try {
                const c = JSON.parse(raw);
                if (isAnyAdminRoleClient(c)) {
                    applyAdminProfile(c);
                    applySubAdminPermissions({ candidate: c });
                }
            } catch (e) {}
        }
    }

    try {
        let data = null;
        if (window.slogonMePromise) {
            data = await window.slogonMePromise;
        } else {
            const res = await fetch("/api/me", { credentials: "same-origin" });
            if (!res.ok) {
                window.location.replace("login?next=admin");
                return;
            }
            data = await res.json();
        }
        if (!data || !data.success || !data.candidate) {
            window.location.replace("login?next=admin");
            return;
        }

        if (!isAnyAdminRoleClient(data.candidate)) {
            alert("Access restricted: You are currently signed in as a student candidate. Redirecting to Candidate Examination Dashboard.");
            window.location.replace("tests");
            return;
        }

        applyAdminProfile(data.candidate);
        applySubAdminPermissions(data);
    } catch (e) {
        console.log("Profile verification error:", e);
    }
}

async function fetchSets() {
    // Fast path: instant render from session cache
    const cachedSetsRaw = sessionStorage.getItem("slogon_admin_sets_cache");
    if (cachedSetsRaw && (!activeSets || activeSets.length === 0)) {
        try {
            const cached = JSON.parse(cachedSetsRaw);
            if (Array.isArray(cached) && cached.length > 0) {
                activeSets = cached;
                renderSets();
            }
        } catch (e) {}
    }

    if ((!activeSets || activeSets.length === 0) && window.SLOGONLoader) {
        const trackEl = document.getElementById("availableCarouselTrack");
        if (trackEl && trackEl.children.length === 0) {
            trackEl.innerHTML = window.SLOGONLoader.skeletons("card", 1);
        }
    }

    try {
        const res = await fetch("/api/admin/sets", { credentials: "same-origin", cache: "no-store" });
        if (res.ok) {
            const data = await res.json();
            if (data.success && Array.isArray(data.sets)) {
                activeSets = data.sets;
                sessionStorage.setItem("slogon_admin_sets_cache", JSON.stringify(data.sets));
                renderSets();
            }
        }
    } catch (e) {
        console.log("Sets offline");
    }
}


// -----------------------------------------------------
// EDIT QUESTION SET DETAILS
// -----------------------------------------------------

function openEditSetModal(setOrId) {
    let setObj = null;
    if (typeof setOrId === "object" && setOrId !== null) {
        setObj = setOrId;
    } else if (typeof setOrId === "string") {
        setObj = activeSets.find(s => String(s.id).toUpperCase() === String(setOrId).toUpperCase());
    }

    if (!setObj && currentInspectedSetId) {
        setObj = activeSets.find(s => String(s.id).toUpperCase() === String(currentInspectedSetId).toUpperCase());
    }

    if (!setObj) {
        alert("Unable to locate question set details.");
        return;
    }

    if (editSetId) editSetId.value = setObj.id;
    if (editSetTitle) editSetTitle.value = setObj.title || "";
    if (editSetSubject) {
        editSetSubject.value = setObj.subject || "All";
        if (!editSetSubject.value) editSetSubject.value = "All";
    }
    if (editSetDuration) editSetDuration.value = setObj.duration || 180;

    openModal(editSetModal);
}

function closeEditSetModal() {
    closeModal(editSetModal);
}

async function handleSaveSetDetails() {
    const setId = editSetId ? editSetId.value.trim() : "";
    const newTitle = editSetTitle ? editSetTitle.value.trim() : "";
    const newSubject = editSetSubject ? editSetSubject.value.trim() : "All";
    const newDuration = editSetDuration ? parseInt(editSetDuration.value, 10) : 180;

    if (!setId) {
        alert("Missing question set identifier.");
        return;
    }

    if (!newTitle) {
        alert("Examination title cannot be empty.");
        if (editSetTitle) editSetTitle.focus();
        return;
    }

    if (isNaN(newDuration) || newDuration <= 0) {
        alert("Please specify a valid time duration in minutes (e.g. 60).");
        if (editSetDuration) editSetDuration.focus();
        return;
    }

    const prevBtnText = saveSetDetailsButton ? saveSetDetailsButton.textContent : "Save Changes";
    if (saveSetDetailsButton) {
        saveSetDetailsButton.disabled = true;
        saveSetDetailsButton.textContent = "Saving...";
    }

    try {
        const res = await fetch(`/api/admin/sets/${encodeURIComponent(setId)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
                title: newTitle,
                subject: newSubject || "All",
                duration: newDuration
            })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Failed to update question set details.");
        }

        // Update local dataset
        const targetSet = activeSets.find(s => String(s.id).toUpperCase() === String(setId).toUpperCase());
        if (targetSet) {
            targetSet.title = newTitle;
            targetSet.subject = newSubject || "All";
            targetSet.duration = newDuration;
        }

        // If currently in inspector view for this set, update page titles and metadata
        if (currentInspectedSetId && String(currentInspectedSetId).toUpperCase() === String(setId).toUpperCase()) {
            if (pageTitle) pageTitle.textContent = newTitle;
            if (pageSubtitle) {
                const count = currentInspectedQuestions ? currentInspectedQuestions.length : 0;
                pageSubtitle.textContent = `Set ${setId} • ${count} Questions • ${newDuration} Mins • ${newSubject || "General Paper"}`;
            }
        }

        closeEditSetModal();
        renderSets();
        showReorderToast("Examination details updated successfully ✓");
    } catch (err) {
        alert("Failed to save changes: " + err.message);
    } finally {
        if (saveSetDetailsButton) {
            saveSetDetailsButton.disabled = false;
            saveSetDetailsButton.textContent = prevBtnText;
        }
    }
}

// -----------------------------------------------------
// EDIT INDIVIDUAL QUESTION
// -----------------------------------------------------

function openEditQuestionModal(setId, qNum) {
    const targetQNum = Number(qNum);
    const qObj = currentInspectedQuestions.find((q, idx) => {
        const num = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
        return Number(num) === targetQNum || idx + 1 === targetQNum;
    });

    if (!qObj) {
        alert(`Question ${targetQNum} not found.`);
        return;
    }

    if (editQuestionSetId) editQuestionSetId.value = setId;
    if (editQuestionNum) editQuestionNum.value = String(targetQNum);
    if (editQuestionModalTitle) editQuestionModalTitle.textContent = `Edit Question ${String(targetQNum).padStart(2, "0")}`;

    if (editQuestionStatement) editQuestionStatement.value = qObj.question || "";
    if (editOptA) editOptA.value = qObj.options?.A || "";
    if (editOptB) editOptB.value = qObj.options?.B || "";
    if (editOptC) editOptC.value = qObj.options?.C || "";
    if (editOptD) editOptD.value = qObj.options?.D || "";

    const correct = String(qObj.correctAnswer || qObj.answer || "A").trim().toUpperCase();
    if (editCorrectAnswer) editCorrectAnswer.value = ["A", "B", "C", "D"].includes(correct) ? correct : "A";

    if (editExplanation) editExplanation.value = qObj.explanation || "";

    openModal(editQuestionModal);
}

function closeEditQuestionModal() {
    closeModal(editQuestionModal);
}

async function handleSaveQuestion() {
    const setId = editQuestionSetId ? editQuestionSetId.value.trim() : currentInspectedSetId;
    const qNum = editQuestionNum ? Number(editQuestionNum.value) : 0;
    const qStatement = editQuestionStatement ? editQuestionStatement.value.trim() : "";
    const optA = editOptA ? editOptA.value.trim() : "";
    const optB = editOptB ? editOptB.value.trim() : "";
    const optC = editOptC ? editOptC.value.trim() : "";
    const optD = editOptD ? editOptD.value.trim() : "";
    const correctAns = editCorrectAnswer ? editCorrectAnswer.value : "A";
    const explanation = editExplanation ? editExplanation.value.trim() : "";

    if (!setId || !qNum) {
        alert("Missing question identifier.");
        return;
    }

    if (!qStatement) {
        alert("Question statement cannot be empty.");
        if (editQuestionStatement) editQuestionStatement.focus();
        return;
    }

    const prevBtnText = saveQuestionButton ? saveQuestionButton.textContent : "Save Question";
    if (saveQuestionButton) {
        saveQuestionButton.disabled = true;
        saveQuestionButton.textContent = "Saving...";
    }

    try {
        const res = await fetch(`/api/admin/sets/${encodeURIComponent(setId)}/questions/${encodeURIComponent(qNum)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
                question: qStatement,
                options: { A: optA, B: optB, C: optC, D: optD },
                correctAnswer: correctAns,
                explanation: explanation
            })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || "Failed to update question.");
        }

        // Update local object in currentInspectedQuestions
        const qIndex = currentInspectedQuestions.findIndex((q, idx) => {
            const num = q.number !== undefined ? q.number : (q.id !== undefined ? q.id : idx + 1);
            return Number(num) === qNum || idx + 1 === qNum;
        });

        if (qIndex !== -1 && data.question) {
            currentInspectedQuestions[qIndex] = data.question;
        }

        closeEditQuestionModal();

        let replacedInPlace = false;
        if (inspectorQuestionsContainer && data.question) {
            const existingCard = inspectorQuestionsContainer.querySelector(`.question-card[data-qnum="${qNum}"]`)
                || (qIndex !== -1 ? inspectorQuestionsContainer.querySelectorAll(".question-card")[qIndex] : null);
            if (existingCard) {
                const wrapper = document.createElement("div");
                wrapper.innerHTML = buildInspectorQuestionCardHtml(data.question, qIndex >= 0 ? qIndex : 0, setId).trim();
                const newCard = wrapper.firstElementChild;
                if (newCard) {
                    existingCard.replaceWith(newCard);
                    newCard.scrollIntoView({ behavior: "auto", block: "center" });
                    replacedInPlace = true;
                }
            }
        }
        if (!replacedInPlace) {
            await inspectSet(setId, {
                skipSkeleton: true,
                focusQNum: qNum,
                focusIndex: qIndex >= 0 ? qIndex : undefined
            });
        }
        showReorderToast(`Question ${qNum} updated successfully ✓`);
    } catch (err) {
        alert("Failed to save question: " + err.message);
    } finally {
        if (saveQuestionButton) {
            saveQuestionButton.disabled = false;
            saveQuestionButton.textContent = prevBtnText;
        }
    }
}

// -----------------------------------------------------
// EVENT LISTENERS BINDING
// -----------------------------------------------------

function bindEventListeners() {
    // Navigation
    if (questionsNav) questionsNav.addEventListener("click", showQuestionsSection);
    if (helpNav) helpNav.addEventListener("click", showHelpSection);

    const desktopAddQuestionNav = document.getElementById("desktopAddQuestionNav");
    const desktopNotesNav = document.getElementById("desktopNotesNav");
    const toolbarUploadBtn = document.getElementById("toolbarUploadBtn");
    const toolbarNotesBtn = document.getElementById("toolbarNotesBtn");
    const questionBackToExamsBtn = document.getElementById("questionBackToExamsBtn");
    const notesBackToExamsBtn = document.getElementById("notesBackToExamsBtn");

    if (desktopAddQuestionNav) desktopAddQuestionNav.addEventListener("click", showAddQuestionSection);
    if (desktopNotesNav) desktopNotesNav.addEventListener("click", showNotesSection);
    if (toolbarUploadBtn) toolbarUploadBtn.addEventListener("click", showAddQuestionSection);
    if (toolbarNotesBtn) toolbarNotesBtn.addEventListener("click", showNotesSection);
    if (questionBackToExamsBtn) questionBackToExamsBtn.addEventListener("click", showQuestionsSection);
    if (notesBackToExamsBtn) notesBackToExamsBtn.addEventListener("click", showQuestionsSection);

    // Inspector & Bulk Actions
    if (backToSetsButton) backToSetsButton.addEventListener("click", backToSets);

    if (bulkDeleteBinButton) bulkDeleteBinButton.addEventListener("click", deleteSelectedQuestions);
    if (bulkCancelButton) bulkCancelButton.addEventListener("click", clearSelection);

    if (inspectorQuestionsContainer) {
        // Desktop left-click selection & single delete
        inspectorQuestionsContainer.addEventListener("click", (e) => {
            // Ignore click if user was dragging
            if (isDraggingQuestion) {
                return;
            }

            const deleteBtn = e.target.closest(".btn-delete-single-q");
            if (deleteBtn) {
                const qNum = Number(deleteBtn.getAttribute("data-qnum"));
                const setId = deleteBtn.getAttribute("data-setid");
                if (setId && qNum) {
                    deleteSingleQuestion(setId, qNum);
                }
                return;
            }

            // Single question edit
            const editBtn = e.target.closest(".btn-edit-single-q");
            if (editBtn) {
                const qNum = Number(editBtn.getAttribute("data-qnum"));
                const setId = editBtn.getAttribute("data-setid") || currentInspectedSetId;
                if (setId && qNum) {
                    openEditQuestionModal(setId, qNum);
                }
                return;
            }

            // Ignore drag handle clicks
            if (e.target.closest(".q-drag-handle")) {
                return;
            }

            if (didLongPress) {
                didLongPress = false;
                return;
            }

            const card = e.target.closest(".question-card");
            if (card) {
                const qNum = Number(card.getAttribute("data-qnum"));
                if (qNum) {
                    toggleQuestionSelection(qNum, card);
                }
            } else {
                // Clicked in the open space / blank area outside question cards: unselect all
                if (selectedQuestionNumbers.size > 0) {
                    clearSelection();
                }
            }
        });

        // -----------------------------------------------------
        // DESKTOP HTML5 DRAG & DROP REORDERING
        // -----------------------------------------------------

        inspectorQuestionsContainer.addEventListener("dragstart", (e) => {
            const card = e.target.closest(".question-card");
            if (!card) return;

            // Don't drag if initiated on action buttons
            if (e.target.closest(".btn-delete-single-q") || e.target.closest(".btn-edit-single-q") || e.target.closest(".bin-btn")) {
                e.preventDefault();
                return;
            }

            draggedCard = card;
            isDraggingQuestion = true;

            const qNum = Number(card.getAttribute("data-qnum"));
            // Check if user is dragging a card that is part of a selected multi-question group
            if (card.classList.contains("is-selected") || selectedQuestionNumbers.has(qNum)) {
                if (selectedQuestionNumbers.size > 1) {
                    isGroupDrag = true;
                } else {
                    isGroupDrag = false;
                }
            } else {
                isGroupDrag = false;
            }

            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", card.getAttribute("data-qnum") || "");

            setTimeout(() => {
                if (isGroupDrag) {
                    const selectedCards = inspectorQuestionsContainer.querySelectorAll(".question-card.is-selected");
                    selectedCards.forEach(c => c.classList.add("is-dragging"));
                } else if (draggedCard) {
                    draggedCard.classList.add("is-dragging");
                }
            }, 0);
        });

        inspectorQuestionsContainer.addEventListener("dragover", (e) => {
            if (!draggedCard) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";

            // Trigger smooth auto-scroll when near top or bottom viewport edges
            handleDragAutoScroll(e.clientY);

            const targetCard = e.target.closest(".question-card");
            if (!targetCard || targetCard === draggedCard) return;

            // If group dragging, don't show insertion lines over other selected cards
            if (isGroupDrag && targetCard.classList.contains("is-selected")) return;

            // Clear previous hover indicators on other cards
            const allCards = inspectorQuestionsContainer.querySelectorAll(".question-card");
            allCards.forEach(c => {
                if (c !== targetCard) {
                    c.classList.remove("drag-over-above", "drag-over-below");
                }
            });

            const rect = targetCard.getBoundingClientRect();
            const mid = rect.top + rect.height / 2;
            if (e.clientY < mid) {
                targetCard.classList.add("drag-over-above");
                targetCard.classList.remove("drag-over-below");
            } else {
                targetCard.classList.add("drag-over-below");
                targetCard.classList.remove("drag-over-above");
            }
        });

        inspectorQuestionsContainer.addEventListener("dragleave", (e) => {
            const targetCard = e.target.closest(".question-card");
            if (targetCard) {
                targetCard.classList.remove("drag-over-above", "drag-over-below");
            }
        });

        inspectorQuestionsContainer.addEventListener("drop", (e) => {
            if (!draggedCard) return;
            e.preventDefault();
            stopAutoScroll();

            const targetCard = e.target.closest(".question-card");
            if (targetCard && targetCard !== draggedCard) {
                const rect = targetCard.getBoundingClientRect();
                const mid = rect.top + rect.height / 2;
                const isAbove = e.clientY < mid;

                if (isGroupDrag) {
                    // Move entire selected group together in their current relative order
                    const selectedCards = Array.from(inspectorQuestionsContainer.querySelectorAll(".question-card.is-selected"));
                    if (!selectedCards.includes(targetCard)) {
                        const insertRef = isAbove ? targetCard : targetCard.nextSibling;
                        selectedCards.forEach(c => {
                            inspectorQuestionsContainer.insertBefore(c, insertRef);
                        });
                        saveQuestionOrder();
                    }
                } else {
                    // Single card drop
                    if (isAbove) {
                        inspectorQuestionsContainer.insertBefore(draggedCard, targetCard);
                    } else {
                        inspectorQuestionsContainer.insertBefore(draggedCard, targetCard.nextSibling);
                    }
                    saveQuestionOrder();
                }
            }

            const allCards = inspectorQuestionsContainer.querySelectorAll(".question-card");
            allCards.forEach(c => c.classList.remove("drag-over-above", "drag-over-below", "is-dragging"));

            setTimeout(() => {
                isDraggingQuestion = false;
                isGroupDrag = false;
                draggedCard = null;
            }, 100);
        });

        inspectorQuestionsContainer.addEventListener("dragend", () => {
            stopAutoScroll();
            const allCards = inspectorQuestionsContainer.querySelectorAll(".question-card");
            allCards.forEach(c => c.classList.remove("drag-over-above", "drag-over-below", "is-dragging"));

            setTimeout(() => {
                isDraggingQuestion = false;
                isGroupDrag = false;
                draggedCard = null;
            }, 100);
        });

        // Global window drag listeners to ensure smooth scrolling anywhere in the viewport
        window.addEventListener("dragover", (e) => {
            if (isDraggingQuestion) {
                handleDragAutoScroll(e.clientY);
            }
        });

        window.addEventListener("dragend", () => {
            stopAutoScroll();
        });

        // -----------------------------------------------------
        // TOUCH & MOBILE: HOLD & MOVE REORDERING + 500ms SELECTION
        // -----------------------------------------------------

        inspectorQuestionsContainer.addEventListener("touchstart", (e) => {
            // Check if user specifically touched the drag handle
            const handle = e.target.closest(".q-drag-handle");
            if (handle) {
                const card = handle.closest(".question-card");
                if (card) {
                    touchDragActive = true;
                    isDraggingQuestion = true;
                    draggedCard = card;
                    card.classList.add("is-dragging");
                    if (navigator.vibrate) {
                        try { navigator.vibrate(40); } catch (_) {}
                    }
                }
                return;
            }

            const card = e.target.closest(".question-card");
            if (!card) {
                if (selectedQuestionNumbers.size > 0 && !isClickOnInteractiveControl(e.target)) {
                    clearSelection();
                }
                return;
            }
            if (e.target.closest(".btn-delete-single-q") || e.target.closest(".btn-edit-single-q")) return;

            didLongPress = false;
            const touch = e.touches[0];
            touchStartX = touch.clientX;
            touchStartY = touch.clientY;

            if (touchTimer) clearTimeout(touchTimer);
            touchTimer = setTimeout(() => {
                didLongPress = true;
                const qNum = Number(card.getAttribute("data-qnum"));
                if (qNum) {
                    toggleQuestionSelection(qNum, card);
                    if (navigator.vibrate) {
                        try { navigator.vibrate(50); } catch (_) {}
                    }
                }
            }, 500);
        }, { passive: false });

        inspectorQuestionsContainer.addEventListener("touchmove", (e) => {
            if (touchDragActive && draggedCard) {
                e.preventDefault(); // Prevent native scroll while reordering
                const touch = e.touches[0];
                handleDragAutoScroll(touch.clientY);
                const elem = document.elementFromPoint(touch.clientX, touch.clientY);
                const targetCard = elem ? elem.closest(".question-card") : null;
                if (targetCard && targetCard !== draggedCard) {
                    const rect = targetCard.getBoundingClientRect();
                    const mid = rect.top + rect.height / 2;
                    if (touch.clientY < mid) {
                        inspectorQuestionsContainer.insertBefore(draggedCard, targetCard);
                    } else {
                        inspectorQuestionsContainer.insertBefore(draggedCard, targetCard.nextSibling);
                    }
                }
                return;
            }

            if (!touchTimer) return;
            const touch = e.touches[0];
            if (Math.abs(touch.clientX - touchStartX) > 10 || Math.abs(touch.clientY - touchStartY) > 10) {
                clearTimeout(touchTimer);
                touchTimer = null;
            }
        }, { passive: false });

        inspectorQuestionsContainer.addEventListener("touchend", () => {
            stopAutoScroll();
            if (touchDragActive && draggedCard) {
                touchDragActive = false;
                draggedCard.classList.remove("is-dragging");
                saveQuestionOrder();
                setTimeout(() => {
                    isDraggingQuestion = false;
                    draggedCard = null;
                }, 100);
                return;
            }

            if (touchTimer) {
                clearTimeout(touchTimer);
                touchTimer = null;
            }
        }, { passive: true });

        inspectorQuestionsContainer.addEventListener("touchcancel", () => {
            stopAutoScroll();
            if (touchDragActive && draggedCard) {
                touchDragActive = false;
                draggedCard.classList.remove("is-dragging");
                setTimeout(() => {
                    isDraggingQuestion = false;
                    draggedCard = null;
                }, 100);
            }
            if (touchTimer) {
                clearTimeout(touchTimer);
                touchTimer = null;
            }
        }, { passive: true });
    }

    // Toolbar
    if (searchInput) {
        searchInput.addEventListener("input", renderSets);
        searchInput.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                resetSearchBar(searchInput, renderSets);
            }
        });
    }
    if (statusFilter) statusFilter.addEventListener("change", renderSets);
    if (viewToggleButton) viewToggleButton.addEventListener("click", toggleDashboardView);

    // Upload Modal
    if (openUploadModalButton) openUploadModalButton.addEventListener("click", () => openModal(uploadModal));
    if (closeUploadModalButton) closeUploadModalButton.addEventListener("click", () => {
        closeModal(uploadModal);
        resetFileInputUI();
    });
    if (cancelUploadButton) cancelUploadButton.addEventListener("click", () => {
        closeModal(uploadModal);
        resetFileInputUI();
    });
    if (submitUploadButton) submitUploadButton.addEventListener("click", handleUploadSetSubmit);

    // File Selector, Drop Box & Rich Selected Card
    if (dropBoxArea && setFileInput) {
        dropBoxArea.addEventListener("click", () => setFileInput.click());

        // Professional Drag & Drop Support
        dropBoxArea.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropBoxArea.classList.add("drag-active");
        });

        dropBoxArea.addEventListener("dragleave", (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropBoxArea.classList.remove("drag-active");
        });

        dropBoxArea.addEventListener("drop", (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropBoxArea.classList.remove("drag-active");

            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                setFileInput.files = e.dataTransfer.files;
                handleFileSelected();
            }
        });
    }

    // Quick Duration Preset Buttons
    document.querySelectorAll(".duration-preset-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            const min = btn.getAttribute("data-min");
            if (min && uploadDuration) {
                uploadDuration.value = min;
            }
        });
    });

    if (setFileInput) {
        setFileInput.addEventListener("change", handleFileSelected);
    }
    if (changeFileBtn && setFileInput) {
        changeFileBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            setFileInput.click();
        });
    }


    // Edit Question Set Modal
    if (editSetFromInspectorButton) editSetFromInspectorButton.addEventListener("click", () => openEditSetModal(currentInspectedSetId));
    if (closeEditSetModalButton) closeEditSetModalButton.addEventListener("click", closeEditSetModal);
    if (cancelEditSetButton) cancelEditSetButton.addEventListener("click", closeEditSetModal);
    if (saveSetDetailsButton) saveSetDetailsButton.addEventListener("click", handleSaveSetDetails);

    // Edit Question Modal
    if (closeEditQuestionModalButton) closeEditQuestionModalButton.addEventListener("click", closeEditQuestionModal);
    if (cancelEditQuestionButton) cancelEditQuestionButton.addEventListener("click", closeEditQuestionModal);
    if (saveQuestionButton) saveQuestionButton.addEventListener("click", handleSaveQuestion);

    // Profile & Logout
    if (topAvatarButton) topAvatarButton.addEventListener("click", toggleProfileDropdown);
    if (dropdownLogoutButton) dropdownLogoutButton.addEventListener("click", openLogoutModal);
    if (cancelLogoutButton) cancelLogoutButton.addEventListener("click", closeLogoutModal);
    if (logoutCloseIconButton) logoutCloseIconButton.addEventListener("click", closeLogoutModal);
    if (confirmLogoutButton) confirmLogoutButton.addEventListener("click", confirmLogout);

    // Universal Open-Space Deselection across all canvas/viewport areas
    let globalTouchMoved = false;
    let globalTouchStartX = 0;
    let globalTouchStartY = 0;

    document.addEventListener("touchstart", (e) => {
        if (e.touches && e.touches.length === 1) {
            globalTouchStartX = e.touches[0].clientX;
            globalTouchStartY = e.touches[0].clientY;
            globalTouchMoved = false;
        }
    }, { passive: true });

    document.addEventListener("touchmove", (e) => {
        if (e.touches && e.touches.length === 1) {
            const dx = Math.abs(e.touches[0].clientX - globalTouchStartX);
            const dy = Math.abs(e.touches[0].clientY - globalTouchStartY);
            if (dx > 8 || dy > 8) {
                globalTouchMoved = true;
            }
        }
    }, { passive: true });

    document.addEventListener("touchend", (e) => {
        if (globalTouchMoved) return; // User was scrolling/swiping
        handleUniversalOpenSpaceDeselect(e);
    }, { passive: true });

    document.addEventListener("click", (e) => {
        if (profileDropdownWrapper && !profileDropdownWrapper.contains(e.target)) {
            profileDropdownWrapper.classList.remove("open");
        }
        handleUniversalOpenSpaceDeselect(e);
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && selectedQuestionNumbers && selectedQuestionNumbers.size > 0) {
            clearSelection();
        }
    });

    // Restore view mode preference
    try {
        const saved = localStorage.getItem("adminViewMode");
        if (saved === "list") setDashboardView(true);
    } catch (e) {}

    // Mobile Navigation Drawer (Option A)
    const mobileMenuButton = document.getElementById("mobileMenuButton");
    const sidebarBackdrop = document.getElementById("sidebarBackdrop");
    const sidebarCloseBtn = document.getElementById("sidebarCloseBtn");
    const mobileSidebarEl = document.getElementById("sidebar") || document.querySelector(".sidebar");

    function openMobileDrawer() {
        if (mobileSidebarEl) mobileSidebarEl.classList.add("open");
        if (sidebarBackdrop) sidebarBackdrop.classList.add("active");
        document.body.style.overflow = "hidden";
    }

    function closeMobileDrawer() {
        if (mobileSidebarEl) mobileSidebarEl.classList.remove("open");
        if (sidebarBackdrop) sidebarBackdrop.classList.remove("active");
        document.body.style.overflow = "";
    }

    if (mobileMenuButton) mobileMenuButton.addEventListener("click", openMobileDrawer);
    if (sidebarCloseBtn) sidebarCloseBtn.addEventListener("click", closeMobileDrawer);
    if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", closeMobileDrawer);

    document.querySelectorAll(".sidebar .nav-link").forEach(link => {
        link.addEventListener("click", () => {
            if (window.innerWidth <= 900) {
                closeMobileDrawer();
            }
        });
    });

    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && mobileSidebarEl && mobileSidebarEl.classList.contains("open")) {
            closeMobileDrawer();
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 900 && mobileSidebarEl && mobileSidebarEl.classList.contains("open")) {
            closeMobileDrawer();
        }
    });
}

// -----------------------------------------------------
// MOBILE 5-TAB NAVIGATION, NOTES & STUDENT RANKS
// -----------------------------------------------------

const adminNotesCatalog = [
    {
        code: "P1 NOTE 01",
        title: "Paper 1 — Teaching & Research Aptitude",
        desc: "Core concepts of learner characteristics, teaching methods, research ethics, and hypothesis design.",
        units: "Unit 1–2",
        paper: "Paper 1",
        topics: [
            "Levels of Teaching: Memory, Understanding & Reflective",
            "Research Types, Positivism & Post-Positivistic Approaches",
            "Sampling Techniques & Research Ethics Guidelines"
        ]
    },
    {
        code: "P1 NOTE 02",
        title: "Paper 1 — Reasoning, DI & Logical Fallacies",
        desc: "High-yield shortcuts for Data Interpretation, percentage tables, syllogisms, and Indian Logic.",
        units: "Unit 5–7",
        paper: "Paper 1",
        topics: [
            "Ratio, Average & Percentage Speed Tables for DI",
            "Classical Square of Opposition & Mood/Figure",
            "Indian Logic: Pramanas & Hetvabhasa Summary"
        ]
    },
    {
        code: "P1 NOTE 03",
        title: "Paper 1 — ICT, Environment & Higher Education",
        desc: "Digital initiatives, networking protocols, environmental treaties, and NEP 2020 highlights.",
        units: "Unit 8–10",
        paper: "Paper 1",
        topics: [
            "ICT Abbreviations, Memory Hierarchy & Cyber Security",
            "Kyoto Protocol, Paris Agreement & SDG Goals",
            "Ancient Indian Universities & NEP 2020 Framework"
        ]
    },
    {
        code: "P2 NOTE 01",
        title: "Paper 2 — Classical Sangam Literature",
        desc: "Comprehensive unit-wise reference covering Ettuthogai, Pathuppattu, and Sangam poetic conventions.",
        units: "Unit 1–3",
        paper: "Paper 2",
        topics: [
            "Akam & Puram Thinai Classification & Uripporul",
            "Ettuthogai Anthologies & Key Poets",
            "Pathuppattu Long Poems & Historical Context"
        ]
    },
    {
        code: "P2 NOTE 02",
        title: "Paper 2 — Tolkappiyam & Nannool Grammar",
        desc: "Structured grammar notes for Ezhuthu, Sol, Porul, Yappu, and Ani Ilakkanam rules.",
        units: "Unit 4–6",
        paper: "Paper 2",
        topics: [
            "Tolkappiyam Ezhuthathikaram & Sollathikaram Essentials",
            "Porulathikaram Meiypaadu & Uvamai",
            "Yapparunkalakkarikai & Dandi Alankaram Rules"
        ]
    },
    {
        code: "P2 NOTE 03",
        title: "Paper 2 — Bhakti, Epics & Modern Tamil",
        desc: "Revision notes on Twin Epics, Panniru Thirumurai, Nalayira Divya Prabandham, and Modern Prose.",
        units: "Unit 7–10",
        paper: "Paper 2",
        topics: [
            "Silappathikaram, Manimekalai & Kambaramayanam",
            "Saiva & Vaishnava Bhakti Literature Milestones",
            "Modern Tamil Poetry, Short Stories & Literary Criticism"
        ]
    }
];

let activeAdminColony = "paper1";
const adminColonyCache = { paper1: null, paper2: null };
let adminColonyReqSeq = 0;

function renderAdminLeaderboardRows(rows, colony) {
    const itemsEl = document.getElementById("adminLeaderboardItems");
    if (!itemsEl) return;

    for (let r = 1; r <= 3; r++) {
        const entry = rows[r - 1];
        const av = document.getElementById(`adminPodiumAvatar${r}`);
        const nm = document.getElementById(`adminPodiumName${r}`);
        const sc = document.getElementById(`adminPodiumScore${r}`);
        if (entry) {
            const name = entry.name || entry.userId || "Student";
            const inits = name.trim().split(/\s+/).map(w => w[0]).join("").toUpperCase().slice(0, 2) || "ST";
            if (av) {
                if (entry.picture) {
                    av.innerHTML = `<img src="${String(entry.picture).replace(/"/g, "&quot;")}" alt="${name.replace(/"/g, "&quot;")}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;" onerror="this.parentNode.textContent='${inits.replace(/'/g, "")}'">`;
                } else {
                    av.textContent = inits;
                }
            }
            if (nm) nm.textContent = name;
            if (sc) sc.textContent = `${Number(entry.totalStrikes || 0).toFixed(2)} Strikes`;
        } else {
            if (av) av.textContent = "—";
            if (nm) nm.textContent = "—";
            if (sc) sc.textContent = "0.00 Strikes";
        }
    }

    if (!rows.length) {
        itemsEl.innerHTML = `<div class="leader-card"><span style="font-size:13px; color:#5C3A3E;">No ${colony === "paper2" ? "Paper 2" : "Paper 1"} colony strikes yet.</span></div>`;
        return;
    }

    itemsEl.innerHTML = rows.map((entry, idx) => {
        const name = entry.name || entry.userId || "Student";
        const inits = name.trim().split(/\s+/).map(w => w[0]).join("").toUpperCase().slice(0, 2) || "ST";
        const exams = Number(entry.examsCompleted || 0);
        const avg = Number(entry.avgStrike || 0).toFixed(2);
        const strikes = Number(entry.totalStrikes || 0).toFixed(2);
        const avatarHtml = entry.picture
            ? `<img src="${String(entry.picture).replace(/"/g, "&quot;")}" alt="${name.replace(/"/g, "&quot;")}" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.parentNode.textContent='${inits.replace(/'/g, "")}'">`
            : inits;
        return `
            <div class="leader-card">
                <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                    <div style="width:36px;height:36px;border-radius:50%;background:#5c1322;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;flex-shrink:0;overflow:hidden;">${avatarHtml}</div>
                    <div style="min-width:0;">
                        <strong style="display:block; font-size:13.5px; color:#3A010D;">#${entry.rank || idx + 1} &bull; ${name}</strong>
                        <span style="font-size:11.5px; color:#6E4A4E;">${exams} Exam${exams === 1 ? "" : "s"} &bull; ${avg} Avg</span>
                    </div>
                </div>
                <strong style="font-size:13px; color:#5B1024;">${strikes} Strikes</strong>
            </div>
        `;
    }).join("");
}

async function loadAdminLeaderboard(colony) {
    if (colony === "paper1" || colony === "paper2") {
        activeAdminColony = colony;
    }
    const tabsWrap = document.getElementById("adminColonyTabsWrap");
    if (tabsWrap) {
        tabsWrap.querySelectorAll("[data-admin-colony-tab]").forEach(btn => {
            const isAct = btn.getAttribute("data-admin-colony-tab") === activeAdminColony;
            btn.style.background = isAct ? "linear-gradient(135deg,#5c1322 0%,#4a0e1b 100%)" : "#faf6f0";
            btn.style.color = isAct ? "#f5d78e" : "#4a0e1b";
            btn.style.borderColor = isAct ? "#5c1322" : "#e2b887";
        });
    }

    const itemsEl = document.getElementById("adminLeaderboardItems");
    if (!itemsEl) return;

    if (Array.isArray(adminColonyCache[activeAdminColony])) {
        renderAdminLeaderboardRows(adminColonyCache[activeAdminColony], activeAdminColony);
    } else if (itemsEl.children.length === 0 && window.SLOGONLoader) {
        itemsEl.innerHTML = window.SLOGONLoader.skeletons("row", 5);
    }

    const seq = ++adminColonyReqSeq;
    const targetColony = activeAdminColony;
    try {
        const res = await fetch(`/api/colony/leaderboard?colony=${encodeURIComponent(targetColony)}`, {
            credentials: "same-origin",
            cache: "no-store"
        });
        const data = await res.json();
        if (seq !== adminColonyReqSeq) return;
        const rows = (data && data.success && Array.isArray(data.entries)) ? data.entries : [];
        adminColonyCache[targetColony] = rows;
        renderAdminLeaderboardRows(rows, targetColony);

        const other = targetColony === "paper1" ? "paper2" : "paper1";
        if (!Array.isArray(adminColonyCache[other])) {
            fetch(`/api/colony/leaderboard?colony=${encodeURIComponent(other)}`, {
                credentials: "same-origin",
                cache: "no-store"
            }).then(r => r.json()).then(d => {
                if (d && d.success && Array.isArray(d.entries)) {
                    adminColonyCache[other] = d.entries;
                }
            }).catch(() => {});
        }
    } catch {
        if (seq === adminColonyReqSeq && !Array.isArray(adminColonyCache[targetColony])) {
            itemsEl.innerHTML = `<div class="leader-card"><span style="font-size:13px; color:#5C3A3E;">Unable to load student standings right now.</span></div>`;
        }
    }
}

(function initAdminDesktopRanks() {
    const tabsWrap = document.getElementById("adminColonyTabsWrap");
    if (tabsWrap) {
        tabsWrap.querySelectorAll("[data-admin-colony-tab]").forEach(btn => {
            btn.addEventListener("click", () => {
                loadAdminLeaderboard(btn.getAttribute("data-admin-colony-tab"));
            });
        });
    }
    const desktopRanksNav = document.getElementById("desktopRanksNav");
    if (desktopRanksNav) {
        desktopRanksNav.addEventListener("click", () => {
            if (typeof hideAllAdminSections === "function") hideAllAdminSections();
            const ranksSection = document.getElementById("adminRanksSection");
            if (ranksSection) ranksSection.style.display = "block";
            if (typeof setActiveNav === "function") setActiveNav(desktopRanksNav);
            pushAdminHistory("ranks");
            window.scrollTo(0, 0);
            loadAdminLeaderboard(activeAdminColony);
        });
    }
})();


function initAdminMobileTabs() {
    const tabHomeBtn = document.getElementById("tabHomeBtn");
    const tabNotesBtn = document.getElementById("tabNotesBtn");
    const tabAddQuestionBtn = document.getElementById("tabAddQuestionBtn");
    const tabRanksBtn = document.getElementById("tabRanksBtn");
    const tabProfileBtn = document.getElementById("tabProfileBtn");

    const notesSection = document.getElementById("adminNotesSection");
    const addQuestionSection = document.getElementById("adminAddQuestionSection");
    const ranksSection = document.getElementById("adminRanksSection");
    const profileSection = document.getElementById("adminProfileSection");
    const studentsSection = document.getElementById("adminStudentsSection");

    const notesPaperView = document.getElementById("adminNotesPaperView");
    const notesListView = document.getElementById("adminNotesListView");
    const notesListEl = document.getElementById("adminNotesList");
    const notesBackBtn = document.getElementById("adminNotesBackBtn");
    const studyModal = document.getElementById("adminStudyModal");
    const closeStudyModalBtn = document.getElementById("closeAdminStudyModalBtn");

    const tabBtns = [tabHomeBtn, tabNotesBtn, tabAddQuestionBtn, tabRanksBtn, tabProfileBtn];

    function setActiveAdminTab(activeBtn) {
        tabBtns.forEach(b => {
            if (b) b.classList.toggle("active", b === activeBtn);
        });
    }

    function hideAllAdminSections() {
        if (examSection) examSection.style.display = "none";
        if (helpSection) helpSection.style.display = "none";
        if (notesSection) notesSection.style.display = "none";
        if (addQuestionSection) addQuestionSection.style.display = "none";
        if (ranksSection) ranksSection.style.display = "none";
        if (profileSection) profileSection.style.display = "none";
        if (studentsSection) studentsSection.style.display = "none";
        const subAdminsSec = document.getElementById("adminSubAdminsSection");
        if (subAdminsSec) subAdminsSec.style.display = "none";
        const analyticsSec = document.getElementById("analyticsSection");
        if (analyticsSec) analyticsSec.style.display = "none";
        document.body.classList.remove("in-profile-tab");
    }

    // -----------------------------------------------------
    // 3-DOTS MENU (STUDENTS + HELP) & ONLINE EXCEL SHEET
    // -----------------------------------------------------
    let cachedRegisteredStudents = [];

    function escStudentHtml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function renderAdminStudentsTable() {
        const tbody = document.getElementById("adminStudentsTableBody");
        const countBadge = document.getElementById("adminStudentsCountBadge");
        const searchEl = document.getElementById("adminStudentsSearchInput");
        const comboEl = document.getElementById("adminStudentsComboFilter");
        if (!tbody) return;

        const q = searchEl ? searchEl.value.trim().toLowerCase() : "";
        const combo = comboEl ? comboEl.value : "all";

        const filtered = cachedRegisteredStudents.filter(s => {
            if (combo !== "all" && String(s.examCombination || "").toLowerCase() !== combo.toLowerCase()) {
                return false;
            }
            if (!q) return true;
            return (
                String(s.userId || "").toLowerCase().includes(q) ||
                String(s.name || "").toLowerCase().includes(q) ||
                String(s.email || "").toLowerCase().includes(q) ||
                String(s.phone || "").toLowerCase().includes(q)
            );
        });

        if (countBadge) {
            countBadge.textContent = `${filtered.length} ${filtered.length === 1 ? "Student" : "Students"}`;
        }

        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="padding: 24px; text-align: center; color: #6E4A4E; font-weight: 600;">No registered students found.</td></tr>';
            return;
        }

        tbody.innerHTML = filtered.map((s, idx) => {
            const bg = idx % 2 === 0 ? "#FFFFFF" : "#FCF8F4";
            const statusPill = s.active
                ? '<span style="background:#DCFCE7;color:#166534;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;">Active</span>'
                : '<span style="background:#FEE2E2;color:#991B1B;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;">Inactive</span>';
            const dateStr = s.createdAt ? new Date(s.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
            return `<tr style="background:${bg};">
                <td style="padding:9px 12px;border:1px solid #E9DDD1;text-align:center;font-weight:700;color:#6E4A4E;">${idx + 1}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;font-weight:700;color:#3A010D;white-space:nowrap;">${escStudentHtml(s.userId)}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;font-weight:600;color:#2E1416;white-space:nowrap;">${escStudentHtml(s.name)}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;color:#2E1416;">${escStudentHtml(s.email || "—")}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;color:#2E1416;white-space:nowrap;">${escStudentHtml(s.phone || "—")}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;color:#5B1024;font-weight:600;white-space:nowrap;">${escStudentHtml(s.examCombination || "—")}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;text-align:center;">${statusPill}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;color:#6E4A4E;white-space:nowrap;">${escStudentHtml(dateStr)}</td>
                <td style="padding:9px 12px;border:1px solid #E9DDD1;text-align:center;">
                    <button type="button" class="delete-student-btn" data-user-id="${escStudentHtml(s.userId)}" data-user-name="${escStudentHtml(s.name || s.userId)}" title="Delete student" aria-label="Delete student" style="background:transparent;border:1px solid rgba(185,28,28,0.22);color:#b91c1c;border-radius:8px;padding:5px 7px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </td>
            </tr>`;
        }).join("");

        tbody.querySelectorAll(".delete-student-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                const userId = btn.getAttribute("data-user-id");
                const userName = btn.getAttribute("data-user-name") || userId;
                if (!userId) return;
                if (!confirm(`Delete student "${userName}" (${userId})? They will no longer be able to access the website.`)) return;
                btn.disabled = true;
                try {
                    const res = await fetch(`/api/admin/students/${encodeURIComponent(userId)}`, {
                        method: "DELETE",
                        credentials: "same-origin"
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                        throw new Error((data && data.message) || "Failed to delete student.");
                    }
                    cachedRegisteredStudents = cachedRegisteredStudents.filter(st => String(st.userId) !== String(userId));
                    renderAdminStudentsTable();
                } catch (err) {
                    alert(err.message || "Failed to delete student.");
                    btn.disabled = false;
                }
            });
        });
    }

    async function openAdminStudentsSection() {
        document.querySelectorAll(".admin-header-dropdown").forEach(d => { d.style.display = "none"; });
        document.querySelectorAll(".admin-header-menu-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
        setActiveAdminTab(null);
        hideAllAdminSections();
        setActiveNav(document.getElementById("desktopStudentsNav"));
        if (pageTitle) pageTitle.textContent = "Students";
        if (pageSubtitle) pageSubtitle.textContent = "View, search, and export registered student accounts.";
        if (studentsSection) studentsSection.style.display = "block";
        pushAdminHistory("students");
        window.scrollTo({ top: 0, behavior: "smooth" });

        const tbody = document.getElementById("adminStudentsTableBody");
        if (tbody && cachedRegisteredStudents.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="padding:12px;"><div class="slogon-skeleton slogon-sk-line-lg"></div></td></tr><tr><td colspan="8" style="padding:12px;"><div class="slogon-skeleton slogon-sk-line-lg"></div></td></tr>';
        }
        try {
            const res = await fetch("/api/admin/students", { credentials: "same-origin" });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error((data && data.message) || "Failed to load students.");
            }
            cachedRegisteredStudents = Array.isArray(data.students) ? data.students : [];
            renderAdminStudentsTable();
        } catch (err) {
            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="8" style="padding:20px;text-align:center;color:#B91C1C;font-weight:600;">${escStudentHtml(err.message || "Unable to load students.")}</td></tr>`;
            }
        }
    }

    document.querySelectorAll(".admin-header-menu-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const wrap = btn.parentElement;
            const dropdown = wrap ? wrap.querySelector(".admin-header-dropdown") : null;
            if (!dropdown) return;
            const willOpen = dropdown.style.display !== "block";
            document.querySelectorAll(".admin-header-dropdown").forEach(d => { d.style.display = "none"; });
            document.querySelectorAll(".admin-header-menu-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
            dropdown.style.display = willOpen ? "block" : "none";
            btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
        });
    });

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".admin-header-dropdown") && !e.target.closest(".admin-header-menu-btn")) {
            document.querySelectorAll(".admin-header-dropdown").forEach(d => { d.style.display = "none"; });
            document.querySelectorAll(".admin-header-menu-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
        }
    });

    document.querySelectorAll(".admin-menu-students-btn").forEach(btn => {
        btn.addEventListener("click", openAdminStudentsSection);
    });

    document.querySelectorAll(".admin-menu-analytics-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".admin-header-dropdown").forEach(d => { d.style.display = "none"; });
            document.querySelectorAll(".admin-header-menu-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
            if (typeof showAnalyticsSection === "function") showAnalyticsSection();
        });
    });

    document.querySelectorAll(".admin-menu-help-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".admin-header-dropdown").forEach(d => { d.style.display = "none"; });
            document.querySelectorAll(".admin-header-menu-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
            hideAllAdminSections();
            if (helpSection) helpSection.style.display = "block";
            setActiveNav(document.getElementById("helpNav"));
            setActiveAdminTab(null);
            if (pageTitle) pageTitle.textContent = "Help & Knowledge Base";
            pushAdminHistory("help");
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    });

    const desktopStudentsNav = document.getElementById("desktopStudentsNav");
    if (desktopStudentsNav) {
        desktopStudentsNav.addEventListener("click", openAdminStudentsSection);
    }

    const adminStudentsBackBtn = document.getElementById("adminStudentsBackBtn");
    if (adminStudentsBackBtn) {
        adminStudentsBackBtn.addEventListener("click", () => {
            if (tabHomeBtn) tabHomeBtn.click();
            else {
                hideAllAdminSections();
                if (examSection) examSection.style.display = "block";
            }
        });
    }

    const adminStudentsSearchInput = document.getElementById("adminStudentsSearchInput");
    const adminStudentsComboFilter = document.getElementById("adminStudentsComboFilter");
    const adminStudentsFilterBtn = document.getElementById("adminStudentsFilterBtn");
    const adminStudentsComboMenu = document.getElementById("adminStudentsComboMenu");
    if (adminStudentsSearchInput) adminStudentsSearchInput.addEventListener("input", renderAdminStudentsTable);
    if (adminStudentsComboFilter) adminStudentsComboFilter.addEventListener("change", renderAdminStudentsTable);
    if (adminStudentsFilterBtn && adminStudentsComboMenu) {
        adminStudentsFilterBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const open = adminStudentsComboMenu.style.display !== "block";
            adminStudentsComboMenu.style.display = open ? "block" : "none";
            adminStudentsFilterBtn.setAttribute("aria-expanded", open ? "true" : "false");
        });
        adminStudentsComboMenu.querySelectorAll(".student-combo-opt").forEach(optBtn => {
            optBtn.addEventListener("click", () => {
                const val = optBtn.getAttribute("data-combo") || "all";
                if (adminStudentsComboFilter) adminStudentsComboFilter.value = val;
                adminStudentsComboMenu.querySelectorAll(".student-combo-opt").forEach(b => {
                    const active = b === optBtn;
                    b.style.background = active ? "#FAF0E6" : "transparent";
                    b.style.fontWeight = active ? "700" : "600";
                });
                adminStudentsComboMenu.style.display = "none";
                adminStudentsFilterBtn.setAttribute("aria-expanded", "false");
                renderAdminStudentsTable();
            });
        });
        document.addEventListener("click", (e) => {
            if (!e.target.closest("#adminStudentsComboMenu") && !e.target.closest("#adminStudentsFilterBtn")) {
                adminStudentsComboMenu.style.display = "none";
                adminStudentsFilterBtn.setAttribute("aria-expanded", "false");
            }
        });
    }

    if (tabHomeBtn) {
        tabHomeBtn.addEventListener("click", () => {
            setActiveAdminTab(tabHomeBtn);
            hideAllAdminSections();
            if (examSection) examSection.style.display = "block";
            backToSets();
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    if (tabNotesBtn) {
        tabNotesBtn.addEventListener("click", () => {
            setActiveAdminTab(tabNotesBtn);
            hideAllAdminSections();
            if (notesSection) notesSection.style.display = "block";
            const addPanel = document.getElementById("adminAddNotePanel");
            const listPanel = document.getElementById("adminManageNotesPanel");
            const addTab = document.getElementById("adminNoteTabAddBtn");
            const listTab = document.getElementById("adminNoteTabListBtn");
            if (addPanel) addPanel.style.display = "";
            if (listPanel) listPanel.style.display = "none";
            if (addTab) addTab.classList.add("active");
            if (listTab) listTab.classList.remove("active");
            if (typeof window.loadAdminUploadedNotes === "function") window.loadAdminUploadedNotes();
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    if (tabAddQuestionBtn) {
        tabAddQuestionBtn.addEventListener("click", () => {
            setActiveAdminTab(tabAddQuestionBtn);
            hideAllAdminSections();
            if (addQuestionSection) {
                addQuestionSection.style.display = "block";
                window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
                if (examSection) examSection.style.display = "block";
                const uploadBtn = document.getElementById("openUploadModalButton");
                if (uploadBtn) uploadBtn.click();
            }
        });
    }

    // Wire dedicated Upload Question Set Page controls
    const pageModePublishBtn = document.getElementById("pageModePublishBtn");
    const pageModeTestingBtn = document.getElementById("pageModeTestingBtn");
    const pagePublishSubOptions = document.getElementById("pagePublishSubOptions");
    const pageTestingHintWrap = document.getElementById("pageTestingHintWrap");
    const pageReleaseNowBtn = document.getElementById("pageReleaseNowBtn");
    const pageReleaseScheduleBtn = document.getElementById("pageReleaseScheduleBtn");
    const pageReleaseDatetimeWrap = document.getElementById("pageReleaseDatetimeWrap");
    const pageUploadReleaseAt = document.getElementById("pageUploadReleaseAt");
    const pageSetFileInput = document.getElementById("pageSetFileInput");
    const pageDropBoxArea = document.getElementById("pageDropBoxArea");
    const pageSelectedFileCard = document.getElementById("pageSelectedFileCard");
    const pageChangeFileBtn = document.getElementById("pageChangeFileBtn");
    const pageSubmitUploadButton = document.getElementById("pageSubmitUploadButton");

    function syncPageUploadButtonState() {
        if (!pageSubmitUploadButton) return;
        const titleEl = document.getElementById("pageUploadExamTitle");
        const durEl = document.getElementById("pageUploadDuration");
        const hasTitle = Boolean(titleEl && titleEl.value.trim().length > 0);
        const hasDur = Boolean(durEl && Number(durEl.value) > 0);
        const hasFile = Boolean(pageSetFileInput && pageSetFileInput.files && pageSetFileInput.files.length > 0);
        const isPublish = Boolean(pageModePublishBtn && pageModePublishBtn.classList.contains("active"));
        const isTesting = Boolean(pageModeTestingBtn && pageModeTestingBtn.classList.contains("active"));
        const isSched = isPublish && Boolean(pageReleaseScheduleBtn && pageReleaseScheduleBtn.classList.contains("active"));
        const hasSchedTime = !isSched || Boolean(pageUploadReleaseAt && pageUploadReleaseAt.value);
        const ready = hasTitle && hasDur && hasFile && (isPublish || isTesting) && hasSchedTime;

        pageSubmitUploadButton.disabled = false;
        pageSubmitUploadButton.setAttribute("aria-disabled", ready ? "false" : "true");
        pageSubmitUploadButton.style.opacity = ready ? "1" : "0.45";
        pageSubmitUploadButton.style.cursor = "pointer";
        pageSubmitUploadButton.style.filter = ready ? "none" : "grayscale(0.25)";
    }

    const pageTitleInputEl = document.getElementById("pageUploadExamTitle");
    const pageDurInputEl = document.getElementById("pageUploadDuration");
    if (pageTitleInputEl) pageTitleInputEl.addEventListener("input", syncPageUploadButtonState);
    if (pageDurInputEl) pageDurInputEl.addEventListener("input", syncPageUploadButtonState);
    if (pageUploadReleaseAt) {
        pageUploadReleaseAt.addEventListener("input", syncPageUploadButtonState);
        pageUploadReleaseAt.addEventListener("change", syncPageUploadButtonState);
    }
    if (pageSetFileInput) pageSetFileInput.addEventListener("change", syncPageUploadButtonState);
    syncPageUploadButtonState();

    if (pageModePublishBtn && pageModeTestingBtn) {
        pageModePublishBtn.addEventListener("click", () => {
            pageModePublishBtn.classList.add("active");
            pageModeTestingBtn.classList.remove("active");
            if (pagePublishSubOptions) pagePublishSubOptions.style.display = "block";
            if (pageTestingHintWrap) pageTestingHintWrap.style.display = "none";
            syncPageUploadButtonState();
        });
        pageModeTestingBtn.addEventListener("click", () => {
            pageModeTestingBtn.classList.add("active");
            pageModePublishBtn.classList.remove("active");
            if (pagePublishSubOptions) pagePublishSubOptions.style.display = "none";
            if (pageTestingHintWrap) pageTestingHintWrap.style.display = "block";
            syncPageUploadButtonState();
        });
    }

    if (pageReleaseNowBtn && pageReleaseScheduleBtn && pageReleaseDatetimeWrap) {
        pageReleaseNowBtn.addEventListener("click", () => {
            pageReleaseNowBtn.classList.add("active");
            pageReleaseScheduleBtn.classList.remove("active");
            pageReleaseDatetimeWrap.classList.remove("show");
            syncPageUploadButtonState();
        });
        pageReleaseScheduleBtn.addEventListener("click", () => {
            pageReleaseScheduleBtn.classList.add("active");
            pageReleaseNowBtn.classList.remove("active");
            pageReleaseDatetimeWrap.classList.add("show");
            if (pageUploadReleaseAt && !pageUploadReleaseAt.value) {
                const d = new Date(Date.now() + 60 * 60 * 1000);
                const pad = n => String(n).padStart(2, "0");
                pageUploadReleaseAt.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
            syncPageUploadButtonState();
        });
    }

    if (pageDropBoxArea && pageSetFileInput) {
        pageDropBoxArea.addEventListener("click", () => pageSetFileInput.click());

        ["dragenter", "dragover"].forEach(eventName => {
            pageDropBoxArea.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                pageDropBoxArea.classList.add("drag-over");
            }, false);
        });

        ["dragleave", "drop"].forEach(eventName => {
            pageDropBoxArea.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                pageDropBoxArea.classList.remove("drag-over");
            }, false);
        });

        pageDropBoxArea.addEventListener("drop", (e) => {
            const dt = e.dataTransfer;
            const files = dt && dt.files;
            if (files && files.length > 0) {
                pageSetFileInput.files = files;
                const changeEvt = new Event("change", { bubbles: true });
                pageSetFileInput.dispatchEvent(changeEvt);
            }
        }, false);
    }
    if (pageChangeFileBtn && pageSetFileInput) {
        pageChangeFileBtn.addEventListener("click", () => pageSetFileInput.click());
    }
    if (pageSetFileInput) {
        pageSetFileInput.addEventListener("change", () => {
            const file = pageSetFileInput.files && pageSetFileInput.files[0];
            if (!file) return;
            const ext = (file.name.split(".").pop() || "FILE").toUpperCase();
            const badge = document.getElementById("pageFileTypeBadge");
            const nameEl = document.getElementById("pageFileCardName");
            const sizeEl = document.getElementById("pageFileCardSize");
            if (badge) badge.textContent = ext.slice(0, 4);
            if (nameEl) nameEl.textContent = file.name;
            if (sizeEl) sizeEl.textContent = `${Math.max(1, Math.round(file.size / 1024))} KB`;
            if (pageDropBoxArea) pageDropBoxArea.style.display = "none";
            if (pageSelectedFileCard) pageSelectedFileCard.style.display = "flex";
        });
    }

    // Preset duration buttons
    const pageDurBtns = document.querySelectorAll(".page-dur-btn");
    const durInput = document.getElementById("pageUploadDuration");
    if (pageDurBtns.length && durInput) {
        pageDurBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                pageDurBtns.forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                durInput.value = btn.getAttribute("data-dur") || "180";
            });
        });
        durInput.addEventListener("input", () => {
            pageDurBtns.forEach(b => {
                b.classList.toggle("active", b.getAttribute("data-dur") === durInput.value);
            });
        });
    }

    function highlightMissingUploadField(el, msg) {
        let banner = document.getElementById("pageUploadValidationBanner");
        if (!banner && el) {
            banner = document.createElement("div");
            banner.id = "pageUploadValidationBanner";
            banner.style.cssText = "margin-top:8px;padding:9px 12px;border-radius:10px;background:#fef2f2;border:1.5px solid #dc2626;color:#991b1b;font-size:12.5px;font-weight:700;";
        }
        if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
        if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            const prevOutline = el.style.outline;
            const prevShadow = el.style.boxShadow;
            el.style.outline = "2.5px solid #dc2626";
            el.style.boxShadow = "0 0 0 4px rgba(220,38,38,0.18)";
            if (typeof el.focus === "function") el.focus({ preventScroll: true });
            if (banner && el.parentNode) {
                banner.textContent = msg;
                el.parentNode.insertBefore(banner, el.nextSibling);
            }
            setTimeout(() => {
                el.style.outline = prevOutline;
                el.style.boxShadow = prevShadow;
            }, 2600);
        } else {
            alert(msg);
        }
    }

    function updatePagePublishBtnState() {
        if (!pageSubmitUploadButton) return;
        const titleEl = document.getElementById("pageUploadExamTitle");
        const durEl = document.getElementById("pageUploadDuration");
        const hasTitle = Boolean(titleEl && titleEl.value.trim().length > 0);
        const hasDur = Boolean(durEl && Number(durEl.value) > 0);
        const hasFile = Boolean(pageSetFileInput && pageSetFileInput.files && pageSetFileInput.files.length > 0);
        const isPub = Boolean(pageModePublishBtn && pageModePublishBtn.classList.contains("active"));
        const isTest = Boolean(pageModeTestingBtn && pageModeTestingBtn.classList.contains("active"));
        const isSched = isPub && Boolean(pageReleaseScheduleBtn && pageReleaseScheduleBtn.classList.contains("active"));
        const hasSchedDt = !isSched || Boolean(pageUploadReleaseAt && pageUploadReleaseAt.value);
        const isReady = hasTitle && hasDur && hasFile && (isPub || isTest) && hasSchedDt;

        pageSubmitUploadButton.setAttribute("aria-disabled", isReady ? "false" : "true");
        pageSubmitUploadButton.style.opacity = isReady ? "1" : "0.45";
        pageSubmitUploadButton.style.cursor = isReady ? "pointer" : "not-allowed";
        const oldBanner = document.getElementById("pageUploadValidationBanner");
        if (oldBanner && oldBanner.parentNode) oldBanner.parentNode.removeChild(oldBanner);
    }

    ["pageUploadExamTitle", "pageUploadSubject", "pageUploadDuration", "pageUploadReleaseAt"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("input", updatePagePublishBtnState);
            el.addEventListener("change", updatePagePublishBtnState);
        }
    });
    if (pageSetFileInput) pageSetFileInput.addEventListener("change", updatePagePublishBtnState);
    [pageModePublishBtn, pageModeTestingBtn, pageReleaseNowBtn, pageReleaseScheduleBtn, pageChangeFileBtn].forEach(btn => {
        if (btn) btn.addEventListener("click", () => setTimeout(updatePagePublishBtnState, 0));
    });
    updatePagePublishBtnState();

    if (pageSubmitUploadButton) {
        pageSubmitUploadButton.addEventListener("click", async () => {
            const titleEl = document.getElementById("pageUploadExamTitle");
            const subjEl = document.getElementById("pageUploadSubject");
            const durEl = document.getElementById("pageUploadDuration");
            const title = titleEl ? titleEl.value.trim() : "";
            const subject = subjEl ? subjEl.value : "All";
            const duration = durEl ? durEl.value : "180";

            if (!title) {
                highlightMissingUploadField(titleEl, "Please fill in the Examination Display Title.");
                return;
            }
            if (!duration || Number(duration) <= 0) {
                highlightMissingUploadField(durEl, "Please enter a valid Duration (minutes).");
                return;
            }
            if (!pageSetFileInput || !pageSetFileInput.files || pageSetFileInput.files.length === 0) {
                highlightMissingUploadField(pageDropBoxArea || pageSetFileInput, "Please upload a Question Bank File here.");
                return;
            }

            const isPublishMode = pageModePublishBtn && pageModePublishBtn.classList.contains("active");
            const isTestingMode = pageModeTestingBtn && pageModeTestingBtn.classList.contains("active");
            if (!isPublishMode && !isTestingMode) {
                const modeRow = pageModePublishBtn ? pageModePublishBtn.closest(".release-timer-card") || pageModePublishBtn.parentElement : null;
                highlightMissingUploadField(modeRow, "Please choose Publish or Testing under Release Mode.");
                return;
            }
            const isScheduled = isPublishMode && pageReleaseScheduleBtn && pageReleaseScheduleBtn.classList.contains("active");
            let releaseMode = "immediate";
            let releaseAt = null;
            if (isTestingMode) {
                releaseMode = "testing";
            } else if (isScheduled) {
                const rawDt = pageUploadReleaseAt ? pageUploadReleaseAt.value : "";
                const parsedMs = Date.parse(rawDt);
                if (!rawDt || Number.isNaN(parsedMs) || parsedMs <= Date.now()) {
                    highlightMissingUploadField(pageUploadReleaseAt, "Please select a future Publish Date & Time.");
                    return;
                }
                releaseMode = "scheduled";
                releaseAt = new Date(parsedMs).toISOString();
            }

            const origHtml = pageSubmitUploadButton.innerHTML;
            pageSubmitUploadButton.disabled = true;
            pageSubmitUploadButton.textContent = "Uploading & Splitting...";

            try {
                const data = await uploadQuestionSetPayload({
                    file: pageSetFileInput.files[0],
                    title,
                    subject: subject || "All",
                    duration: duration || "180",
                    releaseMode,
                    releaseAt,
                    onProgress: (idx, total, finalizing) => {
                        pageSubmitUploadButton.textContent = finalizing
                            ? "Parsing & Splitting..."
                            : `Uploading (${idx}/${total})...`;
                    }
                });
                alert(`🎉 ${data.message}`);
                if (titleEl) titleEl.value = "";
                if (pageSetFileInput) pageSetFileInput.value = "";
                if (pageSelectedFileCard) pageSelectedFileCard.style.display = "none";
                if (pageDropBoxArea) pageDropBoxArea.style.display = "block";
                await fetchSets();
                showQuestionsSection();
                if (tabHomeBtn) tabHomeBtn.click();
            } catch (err) {
                alert(err.message || "Upload failed.");
            } finally {
                pageSubmitUploadButton.disabled = false;
                pageSubmitUploadButton.innerHTML = origHtml;
            }
        });
    }

    if (tabRanksBtn) {
        tabRanksBtn.addEventListener("click", () => {
            setActiveAdminTab(tabRanksBtn);
            hideAllAdminSections();
            if (ranksSection) ranksSection.style.display = "block";
            loadAdminLeaderboard();
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    if (tabProfileBtn) {
        tabProfileBtn.addEventListener("click", () => {
            setActiveAdminTab(tabProfileBtn);
            hideAllAdminSections();
            setActiveNav(document.getElementById("desktopProfileNav"));
            if (pageTitle) pageTitle.textContent = "Admin Profile";
            if (pageSubtitle) pageSubtitle.textContent = "Manage your administrator account, security, and session.";
            if (profileSection) profileSection.style.display = "block";
            document.body.classList.add("in-profile-tab");
            pushAdminHistory("profile");
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    const desktopProfileNavBtn = document.getElementById("desktopProfileNav");
    if (desktopProfileNavBtn) {
        desktopProfileNavBtn.addEventListener("click", () => {
            setActiveAdminTab(tabProfileBtn);
            hideAllAdminSections();
            setActiveNav(desktopProfileNavBtn);
            if (pageTitle) pageTitle.textContent = "Admin Profile";
            if (pageSubtitle) pageSubtitle.textContent = "Manage your administrator account, security, and session.";
            if (profileSection) profileSection.style.display = "block";
            document.body.classList.add("in-profile-tab");
            pushAdminHistory("profile");
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    const desktopTopAvatarBtnInit = document.getElementById("desktopTopAvatarBtn");
    if (desktopTopAvatarBtnInit && !desktopTopAvatarBtnInit.dataset.bound) {
        desktopTopAvatarBtnInit.dataset.bound = "1";
        desktopTopAvatarBtnInit.addEventListener("click", () => {
            if (desktopProfileNavBtn) desktopProfileNavBtn.click();
        });
    }

    const adminNoteTabAddBtn = document.getElementById("adminNoteTabAddBtn");
    const adminNoteTabListBtn = document.getElementById("adminNoteTabListBtn");
    const adminAddNotePanel = document.getElementById("adminAddNotePanel");
    const adminManageNotesPanel = document.getElementById("adminManageNotesPanel");
    const adminNotesCountBadge = document.getElementById("adminNotesCountBadge");

    const noteTitleInput = document.getElementById("noteTitleInput");
    const notePaperSelect = document.getElementById("notePaperSelect");
    const noteUnitSelect = document.getElementById("noteUnitSelect");
    const noteDropBoxArea = document.getElementById("noteDropBoxArea");
    const noteFileInput = document.getElementById("noteFileInput");
    const noteSelectedFileCard = document.getElementById("noteSelectedFileCard");
    const noteSelectedFileName = document.getElementById("noteSelectedFileName");
    const noteSelectedFileMeta = document.getElementById("noteSelectedFileMeta");
    const noteChangeFileBtn = document.getElementById("noteChangeFileBtn");

    const noteCoverFixedBtn = document.getElementById("noteCoverFixedBtn");
    const noteCoverCustomBtn = document.getElementById("noteCoverCustomBtn");
    const noteCoverCustomControls = document.getElementById("noteCoverCustomControls");
    const notePickCoverBtn = document.getElementById("notePickCoverBtn");
    const noteCoverInput = document.getElementById("noteCoverInput");
    const noteCoverPreviewImg = document.getElementById("noteCoverPreviewImg");
    const noteCoverFixedLabel = document.getElementById("noteCoverFixedLabel");

    const noteReleaseNowBtn = document.getElementById("noteReleaseNowBtn");
    const noteReleaseScheduleBtn = document.getElementById("noteReleaseScheduleBtn");
    const noteReleaseDatetimeWrap = document.getElementById("noteReleaseDatetimeWrap");
    const noteReleaseAt = document.getElementById("noteReleaseAt");
    const noteUploadStatusBanner = document.getElementById("noteUploadStatusBanner");
    const noteSubmitUploadBtn = document.getElementById("noteSubmitUploadBtn");

    let selectedNoteFile = null;
    let selectedCoverFile = null;

    function syncCoverPreviewMeta() {
        if (!noteCoverFixedLabel) return;
        const titleText = (noteTitleInput && noteTitleInput.value.trim()) || "Default Luxury Burgundy & Gold Container";
        const paperText = (notePaperSelect && notePaperSelect.value) || "Paper 1";
        const unitVal = (noteUnitSelect && noteUnitSelect.value) || "1";
        const isPaper2 = String(paperText).toLowerCase().includes("paper 2");
        const unitLabel = isPaper2 ? `அலகு ${unitVal}` : `Unit ${unitVal}`;

        const crestTitle = noteCoverFixedLabel.querySelector(".notes-cover-crest-title");
        const crestSub = noteCoverFixedLabel.querySelector(".notes-cover-crest-sub");
        if (crestTitle) crestTitle.textContent = titleText;
        if (crestSub) crestSub.textContent = `${paperText} • ${unitLabel} • Official Slogon Repository`;
    }

    function syncAdminUnitLabels() {
        if (!notePaperSelect || !noteUnitSelect) return;
        const isPaper2 = String(notePaperSelect.value || "").toLowerCase().includes("paper 2");
        const prefix = isPaper2 ? "அலகு" : "Unit";
        Array.from(noteUnitSelect.options).forEach((opt, idx) => {
            opt.textContent = `${prefix} ${idx + 1}`;
        });
        syncCoverPreviewMeta();
    }

    if (notePaperSelect && noteUnitSelect) {
        notePaperSelect.addEventListener("change", syncAdminUnitLabels);
        noteUnitSelect.addEventListener("change", syncCoverPreviewMeta);
        syncAdminUnitLabels();
    }

    if (noteTitleInput) {
        noteTitleInput.addEventListener("input", syncCoverPreviewMeta);
    }

    if (adminNoteTabAddBtn && adminNoteTabListBtn && adminAddNotePanel && adminManageNotesPanel) {
        adminNoteTabAddBtn.addEventListener("click", () => {
            adminNoteTabAddBtn.classList.add("active");
            adminNoteTabListBtn.classList.remove("active");
            adminAddNotePanel.style.display = "";
            adminManageNotesPanel.style.display = "none";
        });
        adminNoteTabListBtn.addEventListener("click", () => {
            adminNoteTabListBtn.classList.add("active");
            adminNoteTabAddBtn.classList.remove("active");
            adminAddNotePanel.style.display = "none";
            adminManageNotesPanel.style.display = "block";
            if (typeof window.loadAdminUploadedNotes === "function") window.loadAdminUploadedNotes();
        });
    }

    const showNoteFileSelected = (file) => {
        selectedNoteFile = file || null;
        if (!selectedNoteFile) {
            if (noteDropBoxArea) noteDropBoxArea.style.display = "block";
            if (noteSelectedFileCard) noteSelectedFileCard.style.display = "none";
            return;
        }
        const ext = (file.name.split(".").pop() || "FILE").toUpperCase();
        const kb = Math.max(1, Math.round(file.size / 1024));
        if (noteSelectedFileName) noteSelectedFileName.textContent = file.name;
        if (noteSelectedFileMeta) noteSelectedFileMeta.textContent = `${ext} • ${kb >= 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB"}`;
        if (noteDropBoxArea) noteDropBoxArea.style.display = "none";
        if (noteSelectedFileCard) noteSelectedFileCard.style.display = "flex";
    };

    if (noteDropBoxArea && noteFileInput) {
        noteDropBoxArea.addEventListener("click", () => noteFileInput.click());

        // Native Drag & Drop Support
        noteDropBoxArea.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.stopPropagation();
            noteDropBoxArea.classList.add("drag-active");
        });
        noteDropBoxArea.addEventListener("dragleave", (e) => {
            e.preventDefault();
            e.stopPropagation();
            noteDropBoxArea.classList.remove("drag-active");
        });
        noteDropBoxArea.addEventListener("drop", (e) => {
            e.preventDefault();
            e.stopPropagation();
            noteDropBoxArea.classList.remove("drag-active");
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                noteFileInput.files = e.dataTransfer.files;
                showNoteFileSelected(e.dataTransfer.files[0]);
            }
        });

        noteFileInput.addEventListener("click", (e) => e.stopPropagation());
        noteFileInput.addEventListener("change", () => {
            if (noteFileInput.files && noteFileInput.files[0]) showNoteFileSelected(noteFileInput.files[0]);
        });
    }
    if (noteChangeFileBtn && noteFileInput) {
        noteChangeFileBtn.addEventListener("click", () => noteFileInput.click());
    }

    if (noteCoverFixedBtn && noteCoverCustomBtn) {
        noteCoverFixedBtn.addEventListener("click", () => {
            noteCoverFixedBtn.classList.add("active");
            noteCoverCustomBtn.classList.remove("active");
            if (noteCoverCustomControls) noteCoverCustomControls.style.display = "none";
            if (noteCoverPreviewImg) noteCoverPreviewImg.style.display = "none";
            if (noteCoverFixedLabel) noteCoverFixedLabel.style.display = "block";
            selectedCoverFile = null;
        });
        noteCoverCustomBtn.addEventListener("click", () => {
            noteCoverCustomBtn.classList.add("active");
            noteCoverFixedBtn.classList.remove("active");
            if (noteCoverCustomControls) noteCoverCustomControls.style.display = "block";
            if (selectedCoverFile && noteCoverPreviewImg) {
                noteCoverPreviewImg.style.display = "block";
                if (noteCoverFixedLabel) noteCoverFixedLabel.style.display = "none";
            }
        });
    }

    if (notePickCoverBtn && noteCoverInput) {
        notePickCoverBtn.addEventListener("click", () => noteCoverInput.click());
        noteCoverInput.addEventListener("change", () => {
            const file = noteCoverInput.files && noteCoverInput.files[0];
            if (!file) return;
            selectedCoverFile = file;
            const reader = new FileReader();
            reader.onload = (ev) => {
                if (noteCoverPreviewImg) {
                    noteCoverPreviewImg.src = ev.target.result;
                    noteCoverPreviewImg.style.display = "block";
                }
                if (noteCoverFixedLabel) noteCoverFixedLabel.style.display = "none";
            };
            reader.readAsDataURL(file);
        });
    }

    if (noteReleaseNowBtn && noteReleaseScheduleBtn && noteReleaseDatetimeWrap) {
        noteReleaseNowBtn.addEventListener("click", () => {
            noteReleaseNowBtn.classList.add("active");
            noteReleaseScheduleBtn.classList.remove("active");
            noteReleaseDatetimeWrap.classList.remove("show");
            if (noteSubmitUploadBtn) noteSubmitUploadBtn.innerHTML = `<span>Publish Study Note</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>`;
        });
        noteReleaseScheduleBtn.addEventListener("click", () => {
            noteReleaseScheduleBtn.classList.add("active");
            noteReleaseNowBtn.classList.remove("active");
            noteReleaseDatetimeWrap.classList.add("show");
            if (noteSubmitUploadBtn) noteSubmitUploadBtn.innerHTML = `<span>Schedule Study Note</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>`;
            if (noteReleaseAt && !noteReleaseAt.value) {
                const d = new Date(Date.now() + 3600000);
                const pad = (n) => String(n).padStart(2, "0");
                noteReleaseAt.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
        });
    }

    const setNoteStatus = (msg, isErr) => {
        if (!noteUploadStatusBanner) return;
        if (!msg) {
            noteUploadStatusBanner.style.display = "none";
            return;
        }
        noteUploadStatusBanner.style.display = "block";
        noteUploadStatusBanner.style.background = isErr ? "#FEF2F2" : "#ECFDF5";
        noteUploadStatusBanner.style.color = isErr ? "#991B1B" : "#166534";
        noteUploadStatusBanner.style.border = isErr ? "1px solid #FECACA" : "1px solid #BBF7D0";
        noteUploadStatusBanner.textContent = msg;
    };

    if (noteSubmitUploadBtn) {
        noteSubmitUploadBtn.addEventListener("click", async () => {
            setNoteStatus("", false);
            const title = noteTitleInput ? noteTitleInput.value.trim() : "";
            const paper = notePaperSelect ? notePaperSelect.value : "Paper 1";
            const unit = noteUnitSelect ? noteUnitSelect.value : "1";
            const isScheduled = noteReleaseScheduleBtn && noteReleaseScheduleBtn.classList.contains("active");
            const isCustomCover = noteCoverCustomBtn && noteCoverCustomBtn.classList.contains("active");

            if (!title) {
                setNoteStatus("Please enter a Note Name.", true);
                return;
            }
            if (!selectedNoteFile) {
                setNoteStatus("Please select a note file to upload.", true);
                return;
            }
            if (isCustomCover && !selectedCoverFile) {
                setNoteStatus("Please choose a cover image or switch to Fixed Academy Cover.", true);
                return;
            }

            const formData = new FormData();
            formData.append("title", title);
            formData.append("paper", paper);
            formData.append("unit", unit);
            formData.append("file", selectedNoteFile);
            formData.append("coverMode", isCustomCover ? "custom" : "fixed");
            if (isCustomCover && selectedCoverFile) {
                formData.append("cover", selectedCoverFile);
            }

            if (isScheduled) {
                const rawDt = noteReleaseAt ? noteReleaseAt.value : "";
                const parsedMs = rawDt ? Date.parse(rawDt) : NaN;
                if (!rawDt || Number.isNaN(parsedMs) || parsedMs <= Date.now()) {
                    setNoteStatus("Please choose a future date and time for scheduled release.", true);
                    return;
                }
                formData.append("releaseMode", "scheduled");
                formData.append("releaseAt", new Date(parsedMs).toISOString());
            } else {
                formData.append("releaseMode", "now");
            }

            noteSubmitUploadBtn.disabled = true;
            noteSubmitUploadBtn.innerHTML = `<span>Uploading Note...</span>`;

            try {
                const res = await fetch("/api/admin/notes/upload", {
                    method: "POST",
                    body: formData
                });
                const data = await parseJsonResponseSafe(res, "Failed to upload note.");
                if (!res.ok || !data.success) {
                    throw new Error(data.message || "Failed to upload note.");
                }

                setNoteStatus(data.message || "Study note saved!", false);
                if (noteTitleInput) noteTitleInput.value = "";
                if (noteFileInput) noteFileInput.value = "";
                if (noteCoverInput) noteCoverInput.value = "";
                showNoteFileSelected(null);
                if (noteCoverFixedBtn) noteCoverFixedBtn.click();
                if (noteReleaseNowBtn) noteReleaseNowBtn.click();
                if (typeof window.loadAdminUploadedNotes === "function") await window.loadAdminUploadedNotes();
            } catch (err) {
                setNoteStatus(err.message || "Upload failed.", true);
            } finally {
                noteSubmitUploadBtn.disabled = false;
                const sched = noteReleaseScheduleBtn && noteReleaseScheduleBtn.classList.contains("active");
                noteSubmitUploadBtn.innerHTML = sched ? `<span>Schedule Study Note</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>` : `<span>Publish Study Note</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span>`;
            }
        });
    }

    window.loadAdminUploadedNotes = async function () {
        if (!notesListEl) return;
        // Fast path: instant render from session cache
        let hasCached = false;
        const cachedNotes = sessionStorage.getItem("slogon_admin_notes_cache");
        if (cachedNotes) {
            try {
                const parsed = JSON.parse(cachedNotes);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    hasCached = true;
                    renderAdminNotesList(parsed);
                }
            } catch (e) {}
        }

        if (!hasCached && window.SLOGONLoader && notesListEl.children.length === 0) {
            notesListEl.innerHTML = window.SLOGONLoader.skeletons("row", 4);
        }

        try {
            const res = await fetch("/api/admin/notes", { credentials: "same-origin" });
            if (!res.ok) return;
            const data = await res.json();
            const notes = (data && data.notes) ? data.notes : [];
            sessionStorage.setItem("slogon_admin_notes_cache", JSON.stringify(notes));
            renderAdminNotesList(notes);
        } catch (err) {
            console.warn("Could not load admin notes:", err);
        }
    };

    function renderAdminNotesList(notes) {
        if (!notesListEl) return;
        if (adminNotesCountBadge) adminNotesCountBadge.textContent = String(notes.length);

        if (!notes.length) {
            notesListEl.innerHTML = `<div style="background:rgba(255,255,255,0.88); border:1.5px dashed #E2B887; border-radius:18px; padding:24px; text-align:center; color:#6E4A4E; font-size:13px; font-weight:600;">No notes uploaded yet. Switch to "+ Add Note" to upload one.</div>`;
            return;
        }

        notesListEl.innerHTML = "";
        notes.forEach(note => {
            const card = document.createElement("article");
            card.className = "notes-list-card";
            const isSched = note.status === "scheduled";
            const statusBadge = isSched
                ? `<span style="background:#F6DFC4; color:#6E1A2E; border:1px solid rgba(218,175,122,0.78); font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">SCHEDULED</span>`
                : `<span style="background:#DCFCE7; color:#15803D; font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">PUBLISHED</span>`;
            const coverHtml = note.hasCustomCover && note.coverUrl
                ? `<img src="${note.coverUrl}" alt="${note.title}" style="width:100%; height:110px; object-fit:cover; border-radius:14px; border:1px solid rgba(226,184,135,0.5);">`
                : `<div style="width:100%; height:54px; border-radius:12px; background:linear-gradient(135deg,#7C1B34 0%,#5B1024 100%); display:flex; align-items:center; justify-content:space-between; padding:0 14px; color:#FDF4EE;"><span style="font-size:10.5px; font-weight:800; letter-spacing:0.6px; color:#E8C088;">SLOGON ACADEMY COVER</span><span style="font-size:11px; font-weight:700;">${String(note.fileType || "FILE").toUpperCase()}</span></div>`;

            card.innerHTML = `
                ${coverHtml}
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px;">
                    <span style="background:linear-gradient(135deg,#7C1B34,#5B1024); color:#FDF4EE; font-size:10.5px; font-weight:800; padding:4px 10px; border-radius:999px;">${note.paper} &bull; ${String(note.paper || "").toLowerCase() === "paper 2" ? "அலகு" : "UNIT"} ${note.unit}</span>
                    ${statusBadge}
                </div>
                <h3 class="notes-list-title">${note.title}</h3>
                <p class="notes-list-desc">${note.fileName}${isSched && note.releaseAt ? ` &bull; Launches ${new Date(note.releaseAt).toLocaleString()}` : ""}</p>
                <div style="display:flex; gap:8px; margin-top:4px;">
                    <a href="${note.downloadUrl}" target="_blank" class="notes-list-cta" style="text-decoration:none; flex:1;"><span>Open File</span><span class="btn-arrow-pill" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></span></a>
                    <button type="button" class="admin-card-icon-btn is-delete" data-delete-note="${note.id}" title="Delete Note" aria-label="Delete Note" style="width:42px; height:42px; border-radius:999px;">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                    </button>
                </div>
            `;
            const delBtn = card.querySelector("[data-delete-note]");
            if (delBtn) {
                delBtn.addEventListener("click", async () => {
                    if (!confirm(`Delete "${note.title}"?`)) return;
                    await fetch(`/api/admin/notes/${encodeURIComponent(note.id)}`, { method: "DELETE", credentials: "same-origin" });
                    sessionStorage.removeItem("slogon_admin_notes_cache");
                    window.loadAdminUploadedNotes();
                });
            }
            notesListEl.appendChild(card);
        });
    }

    if (closeStudyModalBtn && studyModal) {
        closeStudyModalBtn.addEventListener("click", () => studyModal.classList.remove("open"));
        studyModal.addEventListener("click", (e) => {
            if (e.target === studyModal) studyModal.classList.remove("open");
        });
    }

    const releaseNowBtn = document.getElementById("releaseNowBtn");
    const releaseScheduleBtn = document.getElementById("releaseScheduleBtn");
    const releaseDatetimeWrap = document.getElementById("releaseDatetimeWrap");
    const uploadReleaseAt = document.getElementById("uploadReleaseAt");

    if (releaseNowBtn && releaseScheduleBtn && releaseDatetimeWrap) {
        releaseNowBtn.addEventListener("click", () => {
            releaseNowBtn.classList.add("active");
            releaseScheduleBtn.classList.remove("active");
            releaseDatetimeWrap.classList.remove("show");
        });
        releaseScheduleBtn.addEventListener("click", () => {
            releaseScheduleBtn.classList.add("active");
            releaseNowBtn.classList.remove("active");
            releaseDatetimeWrap.classList.add("show");
            if (uploadReleaseAt && !uploadReleaseAt.value) {
                const d = new Date(Date.now() + 60 * 60 * 1000);
                const pad = n => String(n).padStart(2, "0");
                uploadReleaseAt.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
        });
    }

    const adminMobileHelpBtn = document.getElementById("adminMobileHelpBtn");
    const adminMobileLogoutBtn = document.getElementById("adminMobileLogoutBtn");
    if (adminMobileHelpBtn) {
        adminMobileHelpBtn.addEventListener("click", () => {
            hideAllAdminSections();
            if (helpSection) helpSection.style.display = "block";
            setActiveAdminTab(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }
    if (adminMobileLogoutBtn) {
        adminMobileLogoutBtn.addEventListener("click", openLogoutModal);
    }

    const qHome = document.getElementById("adminQuickHomeBtn");
    const qStudents = document.getElementById("adminQuickStudentsBtn");
    const qRanks = document.getElementById("adminQuickRanksBtn");
    const qHelp = document.getElementById("adminQuickHelpBtn");
    if (qHome) qHome.addEventListener("click", () => { if (questionsNav) questionsNav.click(); });
    if (qStudents) qStudents.addEventListener("click", () => {
        const sBtn = document.getElementById("desktopStudentsNav");
        if (sBtn) sBtn.click();
    });
    if (qRanks) qRanks.addEventListener("click", () => {
        const rBtn = document.getElementById("desktopRanksNav");
        if (rBtn) rBtn.click();
    });
    if (qHelp) qHelp.addEventListener("click", () => {
        if (adminMobileHelpBtn) adminMobileHelpBtn.click();
    });
}

function initPasswordSecurityModal() {
    const modal = document.getElementById("passwordSecurityModal");
    if (!modal) return;

    const closeX = document.getElementById("closePwdSecXBtn");
    const form = document.getElementById("passwordSecurityForm");
    const newPwdInput = document.getElementById("secNewPassword");
    const confirmPwdInput = document.getElementById("secConfirmPassword");
    const forgotBtn = document.getElementById("secForgotPasswordBtn");
    const statusEl = document.getElementById("secStatusMessage");
    const submitBtn = document.getElementById("secSubmitBtn");
    const openBtns = [
        document.getElementById("adminProfilePasswordSecurityBtn"),
        document.getElementById("dropdownPasswordSecurityBtn")
    ].filter(Boolean);

    function openModal() {
        if (typeof closeProfileDropdown === "function") closeProfileDropdown();
        if (statusEl) {
            statusEl.textContent = "";
            statusEl.style.color = "";
        }
        if (newPwdInput) {
            newPwdInput.value = "";
            newPwdInput.type = "password";
        }
        if (confirmPwdInput) {
            confirmPwdInput.value = "";
            confirmPwdInput.type = "password";
        }
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        setTimeout(() => newPwdInput && newPwdInput.focus(), 60);
    }

    function closeModal() {
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
    }

    openBtns.forEach(btn => btn.addEventListener("click", openModal));
    if (closeX) closeX.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("open")) closeModal();
    });

    modal.querySelectorAll(".sec-eye-toggle").forEach(btn => {
        btn.addEventListener("click", () => {
            const targetId = btn.getAttribute("data-target");
            const input = targetId ? document.getElementById(targetId) : null;
            if (!input) return;
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
            btn.style.color = show ? "#7C1B34" : "#6E4A4E";
        });
    });

    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const currentPwdInput = document.getElementById("secCurrentPassword");
            const currentPassword = currentPwdInput ? currentPwdInput.value : "";
            const newPassword = newPwdInput ? newPwdInput.value : "";
            const confirmPassword = confirmPwdInput ? confirmPwdInput.value : "";

            if (statusEl) {
                statusEl.textContent = "";
                statusEl.style.color = "";
            }

            if (!currentPassword) {
                if (statusEl) {
                    statusEl.style.color = "#B91C1C";
                    statusEl.textContent = "Please enter your current password.";
                }
                if (currentPwdInput) currentPwdInput.focus();
                return;
            }

            if (!newPassword || newPassword.length < 6) {
                if (statusEl) {
                    statusEl.style.color = "#B91C1C";
                    statusEl.textContent = "Password must be at least 6 characters long.";
                }
                if (newPwdInput) newPwdInput.focus();
                return;
            }

            if (newPassword !== confirmPassword) {
                if (statusEl) {
                    statusEl.style.color = "#B91C1C";
                    statusEl.textContent = "Passwords do not match. Please re-enter to confirm.";
                }
                if (confirmPwdInput) confirmPwdInput.focus();
                return;
            }

            if (submitBtn) submitBtn.disabled = true;
            const labelSpan = submitBtn ? submitBtn.querySelector("span") : null;
            if (labelSpan) labelSpan.textContent = "Updating...";

            try {
                const res = await fetch("/api/account/change-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    throw new Error(data.message || "Failed to update password.");
                }
                if (statusEl) {
                    statusEl.style.color = "#15803D";
                    statusEl.textContent = "✓ " + (data.message || "Password changed successfully!");
                }
                if (currentPwdInput) currentPwdInput.value = "";
                if (newPwdInput) newPwdInput.value = "";
                if (confirmPwdInput) confirmPwdInput.value = "";
                setTimeout(closeModal, 1400);
            } catch (err) {
                if (statusEl) {
                    statusEl.style.color = "#B91C1C";
                    statusEl.textContent = err.message || "Unable to update password.";
                }
            } finally {
                if (submitBtn) submitBtn.disabled = false;
                if (labelSpan) labelSpan.textContent = "Submit";
            }
        });
    }

    if (forgotBtn) {
        forgotBtn.addEventListener("click", async () => {
            if (statusEl) {
                statusEl.style.color = "#5B1024";
                statusEl.textContent = "Sending password reset link to your registered email...";
            }
            forgotBtn.disabled = true;
            try {
                const res = await fetch("/api/account/forgot-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({})
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    throw new Error(data.message || "Unable to send reset email.");
                }
                if (statusEl) {
                    statusEl.style.color = "#15803D";
                    statusEl.textContent = "✓ " + (data.message || "Reset link sent to your registered email.");
                }
            } catch (err) {
                if (statusEl) {
                    statusEl.style.color = "#B91C1C";
                    statusEl.textContent = err.message || "Could not send reset email.";
                }
            } finally {
                forgotBtn.disabled = false;
            }
        });
    }
}

// -----------------------------------------------------
// ANALYTICS DASHBOARD (LIVE DATA + SVG CHARTS)
// -----------------------------------------------------
let analyticsState = {
    range: "all",
    paper: "all",
    partPaper: "paper1",
    testId: "all",
    advMode: "hourly",
    actMode: "hourly",
    actChartType: "bar",
    lastData: null
};

function showAnalyticsSection() {
    const desktopAnalyticsNav = document.getElementById("desktopAnalyticsNav");
    setActiveNav(desktopAnalyticsNav);
    hideAllAdminSections();
    const analyticsSectionEl = document.getElementById("analyticsSection");
    if (analyticsSectionEl) analyticsSectionEl.style.display = "block";
    if (pageTitle) pageTitle.textContent = "Analytics Dashboard";
    if (pageSubtitle) pageSubtitle.textContent = "Track. Analyse. Improve.";
    document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.remove("active"));
    pushAdminHistory("analytics");
    window.scrollTo({ top: 0, behavior: "smooth" });
    loadAdminAnalytics();
}

function buildSmoothCurvePath(points, minY, maxY) {
    if (!points.length) return "";
    if (points.length === 1) return `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    const clampY = y => Math.max(minY, Math.min(maxY, y));
    let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i === 0 ? i : i - 1];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
        d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
}

function buildSparklineSvg(values, strokeColor, fillColor) {
    const arr = Array.isArray(values) && values.length ? values : [0, 0];
    const w = 74;
    const h = 28;
    const pad = 2;
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const span = max - min;
    const pts = arr.map((v, i) => ({
        x: arr.length === 1 ? w / 2 : pad + (i / (arr.length - 1)) * (w - pad * 2),
        y: span === 0 ? h - 5 : h - pad - ((v - min) / span) * (h - pad * 2)
    }));
    const curveD = buildSmoothCurvePath(pts, pad, h - pad);
    const firstX = pts[0].x.toFixed(1);
    const lastX = pts[pts.length - 1].x.toFixed(1);
    const areaD = `${curveD} L ${lastX},${h} L ${firstX},${h} Z`;
    return `<svg viewBox="0 0 ${w} ${h}" width="74" height="28" aria-hidden="true">
        <path d="${areaD}" fill="${fillColor}" />
        <path d="${curveD}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`;
}

function formatDeltaBadge(delta) {
    if (delta === null || delta === undefined) return "";
    const val = Number(delta) || 0;
    if (val > 0) return `<span class="analytics-kpi-delta is-up">&uarr; ${val.toFixed(1)}%</span>`;
    if (val < 0) return `<span class="analytics-kpi-delta is-down">&darr; ${Math.abs(val).toFixed(1)}%</span>`;
    return `<span class="analytics-kpi-delta is-flat">0.0%</span>`;
}

function renderAnalyticsKpis(kpis) {
    const grid = document.getElementById("analyticsKpiGrid");
    if (!grid || !kpis) return;
    const cards = [
        {
            label: "Total Registered Students",
            data: kpis.totalRegistered,
            iconBg: "#F7E7CE",
            iconColor: "#A16207",
            stroke: "#C89238",
            fill: "rgba(200,146,56,0.18)",
            icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
        },
        {
            label: "Today's New Registrations",
            data: kpis.todayRegistrations,
            iconBg: "#F5E2E6",
            iconColor: "#5B1422",
            stroke: "#4B644A",
            fill: "rgba(75,100,74,0.18)",
            icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
        },
        {
            label: "General Paper 1 Registrations",
            data: kpis.paper1Registrations,
            iconBg: "#F7E7CE",
            iconColor: "#92400E",
            stroke: "#5B1422",
            fill: "rgba(91,20,34,0.15)",
            icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`
        },
        {
            label: "Paper 2 (Tamil) Registrations",
            data: kpis.paper2Registrations,
            iconBg: "#E6EFE6",
            iconColor: "#3F5940",
            stroke: "#4B644A",
            fill: "rgba(75,100,74,0.18)",
            icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`
        },
        {
            label: "Students Attempted Tests",
            data: kpis.studentsAttempted,
            iconBg: "#F7E7CE",
            iconColor: "#A16207",
            stroke: "#C89238",
            fill: "rgba(200,146,56,0.18)",
            icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg>`
        },
        {
            label: "Total Active Students",
            data: kpis.activeStudents,
            iconBg: "#E6EFE6",
            iconColor: "#3F5940",
            stroke: "#4B644A",
            fill: "rgba(75,100,74,0.18)",
            icon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>`
        }
    ];

    const visibleCards = cards.filter(c => !(c.data && c.data.hidden));
    grid.style.gridTemplateColumns = visibleCards.length <= 5 ? `repeat(${visibleCards.length}, minmax(0, 1fr))` : "";

    grid.innerHTML = visibleCards.map(c => {
        const d = c.data || { value: 0, delta: 0, sparkline: [0, 0] };
        return `<div class="analytics-kpi-card">
            <div class="analytics-kpi-top">
                <span class="analytics-kpi-icon" style="background:${c.iconBg};color:${c.iconColor};">${c.icon}</span>
                <span class="analytics-kpi-label">${c.label}</span>
            </div>
            <div class="analytics-kpi-bottom">
                <div>
                    <div class="analytics-kpi-val">${Number(d.value || 0).toLocaleString()}</div>
                    ${formatDeltaBadge(d.delta)}
                </div>
                <div class="analytics-spark-wrap">${buildSparklineSvg(d.sparkline, c.stroke, c.fill)}</div>
            </div>
        </div>`;
    }).join("");
}

function renderTrendChart(trend) {
    const box = document.getElementById("analyticsTrendChart");
    if (!box || !trend) return;
    const isAllTime = Boolean(trend.isAllTime || trend.rangeDays === "all");
    const labels = trend.labels || [];
    const curr = trend.currentSeries || [];
    const prev = isAllTime ? [] : (trend.previousSeries || []);
    const n = labels.length;
    if (!n) {
        box.innerHTML = `<div style="padding:40px;text-align:center;color:#6B4D52;font-size:12.5px;">No registration trend data available.</div>`;
        return;
    }

    const w = 540;
    const h = 215;
    const padL = 38;
    const padR = 16;
    const padT = 16;
    const padB = 30;
    const maxVal = Math.max(4, ...curr, ...prev);
    const niceMax = Math.ceil(maxVal / 4) * 4;

    const getX = i => n === 1 ? (padL + (w - padL - padR) / 2) : padL + (i / (n - 1)) * (w - padL - padR);
    const getY = v => h - padB - (v / niceMax) * (h - padT - padB);

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
        const val = Math.round(niceMax * ratio);
        const y = getY(val);
        return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#EFE4D6" stroke-width="1"/>
                <text x="${padL - 7}" y="${y + 3}" text-anchor="end" font-size="10" fill="#7B5E62" font-weight="600">${val}</text>`;
    }).join("");

    const step = Math.max(1, Math.ceil(n / 7));
    const xLabels = labels.map((lbl, i) => {
        if (i % step !== 0 && i !== n - 1) return "";
        return `<text x="${getX(i)}" y="${h - 10}" text-anchor="middle" font-size="10" fill="#7B5E62" font-weight="600">${lbl}</text>`;
    }).join("");

    const currPtsObj = curr.map((v, i) => ({ x: getX(i), y: getY(v) }));
    const currCurveD = buildSmoothCurvePath(currPtsObj, padT, h - padB);
    const prevPtsObj = isAllTime ? [] : prev.map((v, i) => ({ x: getX(i), y: getY(v) }));
    const prevCurveD = isAllTime ? "" : buildSmoothCurvePath(prevPtsObj, padT, h - padB);

    const hoverDots = labels.map((lbl, i) => {
        const x = getX(i).toFixed(1);
        const yc = getY(curr[i]).toFixed(1);
        const prevDot = !isAllTime && prev[i] !== undefined
            ? `<circle class="trend-pt-prev" cx="${x}" cy="${getY(prev[i]).toFixed(1)}" r="2.6" fill="#C89238" opacity="0.85"/>`
            : "";
        return `${prevDot}
                <circle class="trend-pt-curr" cx="${x}" cy="${yc}" r="3.2" fill="#5B1422" stroke="#FFFFFF" stroke-width="1"/>
                <rect class="trend-hover-col" data-idx="${i}" x="${(Number(x) - (w - padL - padR) / (2 * Math.max(1, n - 1))).toFixed(1)}" y="${padT}" width="${Math.max(8, (w - padL - padR) / Math.max(1, n - 1)).toFixed(1)}" height="${h - padT - padB}" fill="transparent" style="cursor:crosshair;"/>`;
    }).join("");

    const currAreaD = `${currCurveD} L ${getX(n - 1).toFixed(1)},${(h - padB).toFixed(1)} L ${getX(0).toFixed(1)},${(h - padB).toFixed(1)} Z`;

    const isTodayRange = !isAllTime && Number(trend.rangeDays) === 1;
    const legendHtml = isAllTime
        ? `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:50%;background:#5B1422;display:inline-block;"></span>All-Time Registrations</span>`
        : `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:50%;background:#5B1422;display:inline-block;"></span>${isTodayRange ? "Today" : `Current ${trend.rangeDays}D`}</span>
           <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:14px;border-top:2px dashed #C89238;display:inline-block;"></span>${isTodayRange ? "Yesterday" : `Previous ${trend.rangeDays}D`}</span>`;

    box.innerHTML = `
        <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;overflow:visible;">
            <defs>
                <linearGradient id="trendCurrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#5B1422" stop-opacity="0.16"/>
                    <stop offset="100%" stop-color="#5B1422" stop-opacity="0.0"/>
                </linearGradient>
            </defs>
            ${gridLines}
            ${xLabels}
            <path d="${currAreaD}" fill="url(#trendCurrGrad)"/>
            ${prevCurveD ? `<path d="${prevCurveD}" fill="none" stroke="#C89238" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>` : ""}
            <path d="${currCurveD}" fill="none" stroke="#5B1422" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            ${hoverDots}
        </svg>
        <div style="display:flex;justify-content:center;gap:18px;margin-top:6px;font-size:11.5px;font-weight:700;color:#4A2C30;">
            ${legendHtml}
        </div>
        <div class="analytics-tooltip" id="analyticsTrendTooltip"></div>
    `;

    const tip = document.getElementById("analyticsTrendTooltip");
    box.querySelectorAll(".trend-hover-col").forEach(rect => {
        rect.addEventListener("mouseenter", () => {
            const idx = Number(rect.getAttribute("data-idx"));
            if (!tip) return;
            tip.innerHTML = isAllTime
                ? `<div>${labels[idx]}</div><div>Registrations: <strong>${curr[idx]}</strong></div>`
                : `<div>${labels[idx]}</div><div>Registrations: <strong>${curr[idx]}</strong></div><div>Prev Period: <strong>${prev[idx]}</strong></div>`;
            tip.style.display = "block";
            const boxRect = box.getBoundingClientRect();
            const rRect = rect.getBoundingClientRect();
            tip.style.left = Math.min(boxRect.width - 140, Math.max(4, rRect.left - boxRect.left + 8)) + "px";
            tip.style.top = "12px";
        });
        rect.addEventListener("mouseleave", () => {
            if (tip) tip.style.display = "none";
        });
    });
}

function renderPaperDonutAndCards(split) {
    const donutBox = document.getElementById("analyticsPaperDonut");
    const cardsBox = document.getElementById("analyticsPaperBreakdown");
    if (!donutBox || !cardsBox || !split) return;

    const total = Number(split.total || 0);
    const p1 = split.paper1 || { total: 0, pct: 0, daily: 0, weekly: 0, monthly: 0 };
    const p2 = split.paper2 || { total: 0, pct: 0, daily: 0, weekly: 0, monthly: 0 };

    const r = 64;
    const c = 2 * Math.PI * r;
    const p1Len = total > 0 ? (p1.total / total) * c : 0;
    const p2Len = total > 0 ? (p2.total / total) * c : 0;

    const legendHtml = [
        p1.visible !== false ? `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:9px;height:9px;border-radius:50%;background:#5B1422;"></span>Paper 1: ${p1.total.toLocaleString()} (${p1.pct}%)</span>` : "",
        p2.visible !== false ? `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:9px;height:9px;border-radius:50%;background:#4B644A;"></span>Paper 2: ${p2.total.toLocaleString()} (${p2.pct}%)</span>` : ""
    ].filter(Boolean).join("");

    donutBox.innerHTML = `
        <svg viewBox="0 0 180 180" style="width:170px;height:170px;margin:0 auto;display:block;">
            <circle cx="90" cy="90" r="${r}" fill="none" stroke="#EFE4D6" stroke-width="24"/>
            ${p1.visible !== false ? `<circle cx="90" cy="90" r="${r}" fill="none" stroke="#5B1422" stroke-width="24"
                stroke-dasharray="${p1Len.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 90 90)"/>` : ""}
            ${p2.visible !== false ? `<circle cx="90" cy="90" r="${r}" fill="none" stroke="#4B644A" stroke-width="24"
                stroke-dasharray="${p2Len.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-p1Len).toFixed(2)}" transform="rotate(-90 90 90)"/>` : ""}
            <text x="90" y="86" text-anchor="middle" font-size="22" font-weight="800" fill="#24080E">${total.toLocaleString()}</text>
            <text x="90" y="104" text-anchor="middle" font-size="10.5" font-weight="700" fill="#6B4D52">Total Students</text>
        </svg>
        <div style="display:flex;flex-direction:column;gap:4px;margin-top:6px;font-size:11.5px;font-weight:700;color:#3A010D;padding-left:10px;">
            ${legendHtml}
        </div>
    `;

    const p1CardHtml = p1.visible !== false ? `
        <div class="analytics-paper-subcard">
            <div class="analytics-paper-subhead"><span>General Paper 1</span><strong>${p1.total.toLocaleString()}</strong></div>
            <div class="analytics-paper-metrics">
                <div>Daily<strong>${p1.daily}</strong></div>
                <div>Weekly<strong>${p1.weekly}</strong></div>
                <div>Monthly<strong>${p1.monthly}</strong></div>
            </div>
        </div>` : "";
    const p2CardHtml = p2.visible !== false ? `
        <div class="analytics-paper-subcard">
            <div class="analytics-paper-subhead"><span>Paper 2 &ndash; Tamil</span><strong>${p2.total.toLocaleString()}</strong></div>
            <div class="analytics-paper-metrics">
                <div>Daily<strong>${p2.daily}</strong></div>
                <div>Weekly<strong>${p2.weekly}</strong></div>
                <div>Monthly<strong>${p2.monthly}</strong></div>
            </div>
        </div>` : "";

    cardsBox.innerHTML = p1CardHtml + p2CardHtml;
}

function renderParticipationBarAndGauge(part) {
    const barBox = document.getElementById("analyticsParticipationBar");
    const gaugeBox = document.getElementById("analyticsParticipationGauge");
    if (!barBox || !gaugeBox || !part) return;

    const bars = [
        { label: "Registered", val: Number(part.registered || 0), color: "#5B1422" },
        { label: "Attempts", val: Number(part.attempts || 0), color: "#4B644A" },
        { label: "Completed", val: Number(part.completed || 0), color: "#C89238" },
        { label: "Not Attempted", val: Number(part.notAttempted || 0), color: "#3F4E3E" }
    ];
    const maxV = Math.max(4, ...bars.map(b => b.val));
    const w = 310;
    const h = 165;
    const padB = 26;
    const padT = 22;

    const barsHtml = bars.map((b, i) => {
        const bw = 42;
        const gap = (w - bars.length * bw) / (bars.length + 1);
        const x = gap + i * (bw + gap);
        const bh = Math.max(4, (b.val / maxV) * (h - padT - padB));
        const y = h - padB - bh;
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="5" fill="${b.color}"/>
                <text x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#24080E">${b.val.toLocaleString()}</text>
                <text x="${(x + bw / 2).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5C3A3E">${b.label}</text>`;
    }).join("");

    barBox.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
        <line x1="8" y1="${h - padB}" x2="${w - 8}" y2="${h - padB}" stroke="#E5D0B7" stroke-width="1.2"/>
        ${barsHtml}
    </svg>`;

    const pct = Math.min(100, Math.max(0, Number(part.ratePct || 0)));
    const r = 46;
    const c = 2 * Math.PI * r;
    const len = (pct / 100) * c;
    gaugeBox.innerHTML = `<div style="background:#FAF6F0;border:1px solid #EAD7C0;border-radius:14px;padding:14px 10px;text-align:center;">
        <svg viewBox="0 0 120 120" style="width:112px;height:112px;display:block;margin:0 auto;">
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="#E8DCCB" stroke-width="12"/>
            <circle cx="60" cy="60" r="${r}" fill="none" stroke="#4B644A" stroke-width="12" stroke-linecap="round"
                stroke-dasharray="${len.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 60 60)"/>
            <text x="60" y="65" text-anchor="middle" font-size="19" font-weight="800" fill="#24080E">${pct.toFixed(1)}%</text>
        </svg>
        <div style="font-size:12px;font-weight:800;color:#3A010D;margin-top:4px;">Test Participation Rate</div>
    </div>`;
}

function renderPaperTables(part) {
    const box = document.getElementById("analyticsPaperTables");
    if (!box || !part) return;
    const p1 = part.paper1 || { registrations: 0, attempts: 0, completed: 0, notAttempted: 0 };
    const p2 = part.paper2 || { registrations: 0, attempts: 0, completed: 0, notAttempted: 0 };

    const makeCard = (title, cls, d) => `<div class="analytics-mini-table-card">
        <div class="analytics-mini-table-head ${cls}">${title}</div>
        <div class="analytics-mini-table-row"><span>Registrations</span><strong>${Number(d.registrations || 0).toLocaleString()}</strong></div>
        <div class="analytics-mini-table-row"><span>Test Attempts</span><strong>${Number(d.attempts || 0).toLocaleString()}</strong></div>
        <div class="analytics-mini-table-row"><span>Completed (Unique)</span><strong>${Number(d.completed || 0).toLocaleString()}</strong></div>
        <div class="analytics-mini-table-row"><span>Not Attempted</span><strong>${Number(d.notAttempted || 0).toLocaleString()}</strong></div>
    </div>`;

    const cardsHtml = [
        p1.visible !== false ? makeCard("General Paper 1", "is-p1", p1) : "",
        p2.visible !== false ? makeCard("Paper 2 &ndash; Tamil", "is-p2", p2) : ""
    ].filter(Boolean);
    box.style.gridTemplateColumns = cardsHtml.length === 1 ? "1fr" : "";
    box.innerHTML = cardsHtml.join("");
}

function renderBarSeriesChart(boxId, tooltipId, items, opts = {}) {
    const box = document.getElementById(boxId);
    if (!box) return;
    if (!Array.isArray(items) || !items.length) {
        box.innerHTML = `<div style="padding:30px;text-align:center;color:#6B4D52;font-size:12.5px;">No activity data available.</div>`;
        return;
    }

    const w = opts.width || 440;
    const h = opts.height || 165;
    const padL = 32;
    const padR = 16;
    const padT = 14;
    const padB = 26;
    const barColor = opts.barColor || "#4B644A";
    const unitLabel = opts.unitLabel || "entries";
    const maxV = Math.max(4, ...items.map(x => Number(x.count || 0)));
    const stepX = (w - padL - padR) / items.length;
    const bw = Math.max(2, Math.min(28, Number((stepX * 0.68).toFixed(1))));
    const rx = bw >= 6 ? 3 : 1.5;
    const labelEvery = Math.max(1, Math.ceil(items.length / (opts.maxLabels || 7)));

    const barsHtml = items.map((item, i) => {
        const val = Number(item.count || 0);
        const bh = val > 0 ? Math.max(3, (val / maxV) * (h - padT - padB)) : 2;
        const x = padL + i * stepX + (stepX - bw) / 2;
        const y = h - padB - bh;
        const isLast = i === items.length - 1;
        const farEnoughFromLast = (items.length - 1 - i) * stepX >= 38;
        const showLbl = isLast || (i % labelEvery === 0 && farEnoughFromLast);
        const lbl = showLbl
            ? `<text x="${(x + bw / 2).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#6B4D52">${item.label}</text>`
            : "";
        return `<rect class="adv-bar" data-idx="${i}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="${rx}" fill="${barColor}" style="cursor:pointer;"/>
                ${lbl}`;
    }).join("");

    const yAxis = [0, 0.5, 1].map(r => {
        const val = Math.round(maxV * r);
        const y = h - padB - (val / maxV) * (h - padT - padB);
        return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#EFE4D6" stroke-width="1"/>
                <text x="${padL - 5}" y="${y + 3}" text-anchor="end" font-size="9.5" fill="#7B5E62">${val}</text>`;
    }).join("");

    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
        ${yAxis}
        ${barsHtml}
    </svg>
    <div class="analytics-tooltip" id="${tooltipId}"></div>`;

    const tip = document.getElementById(tooltipId);
    box.querySelectorAll(".adv-bar").forEach(rect => {
        rect.addEventListener("mouseenter", () => {
            const idx = Number(rect.getAttribute("data-idx"));
            const it = items[idx];
            if (!tip || !it) return;
            tip.innerHTML = `<strong>${it.label}</strong>: ${it.count} ${unitLabel}`;
            tip.style.display = "block";
            const boxRect = box.getBoundingClientRect();
            const rRect = rect.getBoundingClientRect();
            const tipW = tip.offsetWidth || 180;
            tip.style.left = Math.max(4, Math.min(boxRect.width - tipW - 6, rRect.left - boxRect.left)) + "px";
            tip.style.top = "6px";
        });
        rect.addEventListener("mouseleave", () => {
            if (tip) tip.style.display = "none";
        });
    });
}

function renderAdvancedChart(adv, mode) {
    if (!adv) return;
    const items = adv[mode] || adv.hourly || [];
    renderBarSeriesChart("analyticsAdvancedChart", "analyticsAdvTooltip", items, {
        width: 440,
        height: 165,
        barColor: "#4B644A",
        unitLabel: "registered accounts",
        maxLabels: 7
    });
}

function renderLineSeriesChart(boxId, tooltipId, items, opts = {}) {
    const box = document.getElementById(boxId);
    if (!box) return;
    if (!Array.isArray(items) || !items.length) {
        box.innerHTML = `<div style="padding:30px;text-align:center;color:#6B4D52;font-size:12.5px;">No activity data available.</div>`;
        return;
    }

    const w = opts.width || 820;
    const h = opts.height || 165;
    const padL = 32;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const lineColor = opts.lineColor || "#5B1422";
    const unitLabel = opts.unitLabel || "entries";
    const n = items.length;
    const maxV = Math.max(4, ...items.map(x => Number(x.count || 0)));
    const niceMax = Math.ceil(maxV / 4) * 4;
    const getX = i => n === 1 ? (padL + (w - padL - padR) / 2) : padL + (i / (n - 1)) * (w - padL - padR);
    const getY = v => h - padB - (v / niceMax) * (h - padT - padB);

    const yAxis = [0, 0.5, 1].map(r => {
        const val = Math.round(niceMax * r);
        const y = getY(val);
        return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#EFE4D6" stroke-width="1"/>
                <text x="${padL - 5}" y="${y + 3}" text-anchor="end" font-size="9.5" fill="#7B5E62">${val}</text>`;
    }).join("");

    const stepX = n > 1 ? (w - padL - padR) / (n - 1) : (w - padL - padR);
    const labelEvery = Math.max(1, Math.ceil(n / (opts.maxLabels || 10)));
    const xLabels = items.map((item, i) => {
        const isLast = i === n - 1;
        const farEnoughFromLast = (n - 1 - i) * stepX >= 38;
        const showLbl = isLast || (i % labelEvery === 0 && farEnoughFromLast);
        if (!showLbl) return "";
        return `<text x="${getX(i).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#6B4D52">${item.label}</text>`;
    }).join("");

    const pts = items.map((item, i) => ({ x: getX(i), y: getY(Number(item.count || 0)) }));
    const curveD = buildSmoothCurvePath(pts, padT, h - padB);
    const areaD = n > 1
        ? `${curveD} L ${getX(n - 1).toFixed(1)},${(h - padB).toFixed(1)} L ${getX(0).toFixed(1)},${(h - padB).toFixed(1)} Z`
        : "";
    const gradId = `${boxId}Grad`;

    const colW = Math.max(10, (w - padL - padR) / Math.max(1, n - 1));
    const hoverTargets = items.map((item, i) => {
        const x = getX(i).toFixed(1);
        const y = getY(Number(item.count || 0)).toFixed(1);
        return `<circle cx="${x}" cy="${y}" r="3.4" fill="${lineColor}" stroke="#FFFFFF" stroke-width="1.2"/>
                <rect class="adv-line-col" data-idx="${i}" x="${(Number(x) - colW / 2).toFixed(1)}" y="${padT}" width="${colW.toFixed(1)}" height="${h - padT - padB}" fill="transparent" style="cursor:crosshair;"/>`;
    }).join("");

    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;overflow:visible;">
        <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="${lineColor}" stop-opacity="0.18"/>
                <stop offset="100%" stop-color="${lineColor}" stop-opacity="0.0"/>
            </linearGradient>
        </defs>
        ${yAxis}
        ${xLabels}
        ${areaD ? `<path d="${areaD}" fill="url(#${gradId})"/>` : ""}
        <path d="${curveD}" fill="none" stroke="${lineColor}" stroke-width="2.4" stroke-linecap="round"/>
        ${hoverTargets}
    </svg>
    <div class="analytics-tooltip" id="${tooltipId}"></div>`;

    const tip = document.getElementById(tooltipId);
    box.querySelectorAll(".adv-line-col").forEach(col => {
        col.addEventListener("mouseenter", () => {
            const idx = Number(col.getAttribute("data-idx"));
            const it = items[idx];
            if (!tip || !it) return;
            tip.innerHTML = `<strong>${it.label}</strong>: ${it.count} ${unitLabel}`;
            tip.style.display = "block";
            const boxRect = box.getBoundingClientRect();
            const cRect = col.getBoundingClientRect();
            const tipW = tip.offsetWidth || 180;
            tip.style.left = Math.max(4, Math.min(boxRect.width - tipW - 6, cRect.left + cRect.width / 2 - boxRect.left - tipW / 2)) + "px";
            tip.style.top = "6px";
        });
        col.addEventListener("mouseleave", () => {
            if (tip) tip.style.display = "none";
        });
    });
}

function renderStudentActivityChart(activity, mode, chartType = analyticsState.actChartType) {
    const badge = document.getElementById("analyticsActivityTotalBadge");
    if (badge) {
        const total = Number((activity && activity.totalEntries) || 0);
        badge.textContent = `${total.toLocaleString()} ${total === 1 ? "Entry" : "Entries"}`;
    }
    const items = (activity && (activity[mode] || activity.hourly)) || [];
    if (chartType === "graph") {
        renderLineSeriesChart("analyticsActivityChart", "analyticsActivityTooltip", items, {
            width: 820,
            height: 165,
            lineColor: "#5B1422",
            unitLabel: "account logins",
            maxLabels: 10
        });
        return;
    }
    renderBarSeriesChart("analyticsActivityChart", "analyticsActivityTooltip", items, {
        width: 820,
        height: 165,
        barColor: "#5B1422",
        unitLabel: "account logins",
        maxLabels: 10
    });
}

function renderKeyInsights(insights, rangeDays) {
    const box = document.getElementById("analyticsKeyInsights");
    if (!box || !insights) return;
    const isAllTime = Boolean(insights.isAllTime || rangeDays === "all");
    const g = Number(insights.growthPct || 0);
    const p = Number(insights.participationRatePct || 0);
    const c = Number(insights.conversionRatePct || 0);
    const firstVal = isAllTime
        ? Number(insights.totalRegistrations || 0).toLocaleString()
        : `${g > 0 ? "+" : ""}${g.toFixed(1)}%`;
    const firstLabel = isAllTime
        ? "Total Registrations (All Time)"
        : (Number(rangeDays) === 1
            ? "Registration Growth (vs yesterday)"
            : `Registration Growth (vs previous ${rangeDays} days)`);

    box.innerHTML = `
        <div class="analytics-insight-item">
            <span class="analytics-insight-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
            </span>
            <div>
                <div class="analytics-insight-val">${firstVal}</div>
                <div class="analytics-insight-label">${firstLabel}</div>
            </div>
        </div>
        <div class="analytics-insight-item">
            <span class="analytics-insight-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg>
            </span>
            <div>
                <div class="analytics-insight-val">${p.toFixed(1)}%</div>
                <div class="analytics-insight-label">Test Participation Rate</div>
            </div>
        </div>
        <div class="analytics-insight-item">
            <span class="analytics-insight-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            </span>
            <div>
                <div class="analytics-insight-val">${c.toFixed(1)}%</div>
                <div class="analytics-insight-label">Registration &rarr; Test Conversion Rate</div>
            </div>
        </div>
    `;
}

function renderAnalyticsSkeletons() {
    const kpiGrid = document.getElementById("analyticsKpiGrid");
    if (kpiGrid) {
        kpiGrid.innerHTML = Array.from({ length: 6 }, () => `
            <div class="analytics-kpi-card">
                <div class="analytics-kpi-top">
                    <div class="ana-sk" style="width:32px;height:32px;border-radius:9px;flex-shrink:0;"></div>
                    <div class="ana-sk" style="width:72%;height:12px;"></div>
                </div>
                <div class="analytics-kpi-bottom">
                    <div style="flex:1;">
                        <div class="ana-sk" style="width:52px;height:20px;margin-bottom:6px;"></div>
                        <div class="ana-sk" style="width:38px;height:11px;"></div>
                    </div>
                    <svg viewBox="0 0 74 28" width="74" height="28" aria-hidden="true">
                        <path d="M 2,22 C 16,18 22,12 36,15 C 50,18 58,8 72,6" fill="none" stroke="#EEDFCF" stroke-width="2.5" stroke-linecap="round"/>
                    </svg>
                </div>
            </div>
        `).join("");
    }

    const trendBox = document.getElementById("analyticsTrendChart");
    if (trendBox) {
        trendBox.innerHTML = `
            <svg viewBox="0 0 540 215" style="width:100%;height:auto;display:block;">
                <line x1="38" y1="36" x2="524" y2="36" stroke="#F3E8DB" stroke-width="1"/>
                <line x1="38" y1="80" x2="524" y2="80" stroke="#F3E8DB" stroke-width="1"/>
                <line x1="38" y1="124" x2="524" y2="124" stroke="#F3E8DB" stroke-width="1"/>
                <line x1="38" y1="168" x2="524" y2="168" stroke="#F3E8DB" stroke-width="1"/>
                <path d="M 38,150 C 120,130 170,95 250,115 C 330,135 410,60 524,48" fill="none" stroke="#EAD7C0" stroke-width="4" stroke-linecap="round"/>
                <path d="M 38,165 C 120,152 180,128 260,138 C 340,148 420,96 524,84" fill="none" stroke="#F3E8DB" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round"/>
            </svg>
        `;
    }

    const donutBox = document.getElementById("analyticsPaperDonut");
    if (donutBox) {
        donutBox.innerHTML = `
            <div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 0;">
                <div class="ana-sk-ring" style="width:154px;height:154px;display:flex;align-items:center;justify-content:center;">
                    <div class="ana-sk" style="width:58px;height:20px;"></div>
                </div>
                <div class="ana-sk" style="width:110px;height:11px;"></div>
                <div class="ana-sk" style="width:96px;height:11px;"></div>
            </div>
        `;
    }

    const breakdownBox = document.getElementById("analyticsPaperBreakdown");
    if (breakdownBox) {
        breakdownBox.innerHTML = [1, 2].map(() => `
            <div class="analytics-paper-subcard">
                <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
                    <div class="ana-sk" style="width:110px;height:13px;"></div>
                    <div class="ana-sk" style="width:36px;height:13px;"></div>
                </div>
                <div class="analytics-paper-metrics">
                    <div class="ana-sk" style="height:26px;"></div>
                    <div class="ana-sk" style="height:26px;"></div>
                    <div class="ana-sk" style="height:26px;"></div>
                </div>
            </div>
        `).join("");
    }

    const barBox = document.getElementById("analyticsParticipationBar");
    if (barBox) {
        barBox.innerHTML = `
            <div style="display:flex;align-items:flex-end;justify-content:space-around;height:150px;padding:18px 12px 24px;border-bottom:1px solid #F3E8DB;">
                <div class="ana-sk" style="width:40px;height:105px;"></div>
                <div class="ana-sk" style="width:40px;height:82px;"></div>
                <div class="ana-sk" style="width:40px;height:68px;"></div>
                <div class="ana-sk" style="width:40px;height:38px;"></div>
            </div>
        `;
    }

    const gaugeBox = document.getElementById("analyticsParticipationGauge");
    if (gaugeBox) {
        gaugeBox.innerHTML = `
            <div style="background:#FAF6F0;border:1px solid #EAD7C0;border-radius:14px;padding:14px 10px;display:flex;flex-direction:column;align-items:center;gap:10px;">
                <div class="ana-sk-ring" style="width:104px;height:104px;border-width:12px;display:flex;align-items:center;justify-content:center;">
                    <div class="ana-sk" style="width:42px;height:16px;"></div>
                </div>
                <div class="ana-sk" style="width:115px;height:12px;"></div>
            </div>
        `;
    }

    const tablesBox = document.getElementById("analyticsPaperTables");
    if (tablesBox) {
        tablesBox.innerHTML = [1, 2].map(() => `
            <div class="analytics-mini-table-card">
                <div class="ana-sk" style="height:32px;border-radius:0;"></div>
                <div style="padding:10px 12px;display:flex;flex-direction:column;gap:10px;">
                    <div class="ana-sk" style="height:14px;"></div>
                    <div class="ana-sk" style="height:14px;"></div>
                    <div class="ana-sk" style="height:14px;"></div>
                    <div class="ana-sk" style="height:14px;"></div>
                </div>
            </div>
        `).join("");
    }

    const advBox = document.getElementById("analyticsAdvancedChart");
    if (advBox) {
        const heights = [28, 42, 64, 78, 92, 85, 108, 96, 80, 68, 54, 40];
        advBox.innerHTML = `
            <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;height:148px;padding:12px 10px 22px;border-bottom:1px solid #F3E8DB;">
                ${heights.map(ht => `<div class="ana-sk" style="flex:1;height:${ht}px;border-radius:4px;"></div>`).join("")}
            </div>
        `;
    }

    const actBox = document.getElementById("analyticsActivityChart");
    if (actBox) {
        const heights = [24, 38, 56, 72, 90, 104, 88, 76, 62, 84, 96, 70, 52, 34];
        actBox.innerHTML = `
            <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;height:148px;padding:12px 10px 22px;border-bottom:1px solid #F3E8DB;">
                ${heights.map(ht => `<div class="ana-sk" style="flex:1;height:${ht}px;border-radius:4px;"></div>`).join("")}
            </div>
        `;
    }

    const insightsBox = document.getElementById("analyticsKeyInsights");
    if (insightsBox) {
        insightsBox.innerHTML = [1, 2, 3].map(() => `
            <div class="analytics-insight-item">
                <div class="ana-sk" style="width:38px;height:38px;border-radius:10px;flex-shrink:0;"></div>
                <div style="flex:1;">
                    <div class="ana-sk" style="width:64px;height:18px;margin-bottom:6px;"></div>
                    <div class="ana-sk" style="width:165px;height:12px;"></div>
                </div>
            </div>
        `).join("");
    }
}

const analyticsCache = new Map();
const ANALYTICS_CLIENT_CACHE_TTL = 60 * 1000;
let analyticsAbortController = null;

function applyAnalyticsData(a, opts = {}) {
    if (!a) return;
    const participationOnly = Boolean(opts && opts.participationOnly);
    analyticsState.lastData = a;

    const partPaperSel = document.getElementById("analyticsPartPaperSelect");
    if (partPaperSel && a.partPaper) {
        partPaperSel.value = a.partPaper;
        analyticsState.partPaper = partPaperSel.value;
    }

    // Sync test selector dropdown options
    const testSel = document.getElementById("analyticsTestSelect");
    if (testSel && Array.isArray(a.testOptions)) {
        const curVal = analyticsState.testId;
        testSel.innerHTML = `<option value="all">All Tests</option>` + a.testOptions.map(t => {
            const label = `SET${String(t.seqNum).padStart(2, "0")} - ${t.title}`;
            return `<option value="${String(t.id).replace(/"/g, "&quot;")}">${label.replace(/</g, "&lt;")}</option>`;
        }).join("");
        testSel.value = a.testOptions.some(t => String(t.id) === curVal) ? curVal : "all";
        analyticsState.testId = testSel.value;
    }

    renderParticipationBarAndGauge(a.participation);
    renderPaperTables(a.participation);
    if (participationOnly) return;

    renderAnalyticsKpis(a.kpis);
    renderTrendChart(a.registrationTrend);
    renderPaperDonutAndCards(a.paperSplit);
    renderAdvancedChart(a.advanced, analyticsState.advMode);
    renderStudentActivityChart(a.studentActivity, analyticsState.actMode, analyticsState.actChartType);
    renderKeyInsights(a.insights, a.rangeDays);
}

async function loadAdminAnalytics(opts = {}) {
    const forceRefresh = Boolean(opts && opts.forceRefresh);
    const participationOnly = Boolean(opts && opts.participationOnly);
    const fade = Boolean(opts && opts.fade);
    const sectionEl = document.getElementById("analyticsSection");
    const setFading = (on) => {
        if (sectionEl) sectionEl.classList.toggle("is-fading", Boolean(on));
    };

    const cacheKey = `${analyticsState.range}|${analyticsState.paper}|${analyticsState.partPaper}|${analyticsState.testId}`;
    const cached = !forceRefresh ? analyticsCache.get(cacheKey) : null;
    if (cached && (Date.now() - cached.ts) < ANALYTICS_CLIENT_CACHE_TTL) {
        if (fade) {
            setFading(true);
            await new Promise(r => setTimeout(r, 85));
        }
        applyAnalyticsData(cached.data, { participationOnly });
        setFading(false);
        return;
    }

    if (analyticsAbortController) {
        try { analyticsAbortController.abort(); } catch (_) {}
    }
    analyticsAbortController = new AbortController();

    const kpiGrid = document.getElementById("analyticsKpiGrid");
    if (fade) {
        setFading(true);
    } else if ((!analyticsState.lastData || forceRefresh) && !participationOnly) {
        renderAnalyticsSkeletons();
    }
    try {
        const qs = new URLSearchParams({
            range: String(analyticsState.range),
            paper: analyticsState.paper,
            partPaper: analyticsState.partPaper,
            testId: analyticsState.testId
        });
        if (forceRefresh) qs.set("refresh", "1");
        const res = await fetch(`/api/admin/analytics?${qs.toString()}`, {
            credentials: "same-origin",
            signal: analyticsAbortController.signal
        });
        if (!res.ok) throw new Error("Failed to load analytics");
        const data = await res.json();
        if (!data.success || !data.analytics) throw new Error("Invalid analytics response");
        analyticsCache.set(cacheKey, { data: data.analytics, ts: Date.now() });
        applyAnalyticsData(data.analytics, { participationOnly });
    } catch (err) {
        if (err && err.name === "AbortError") return;
        if (kpiGrid && !participationOnly && !fade) {
            kpiGrid.innerHTML = `<div style="grid-column:1/-1;padding:18px;text-align:center;color:#B91C1C;font-size:13px;">Could not load analytics data. Please refresh.</div>`;
        }
    } finally {
        setFading(false);
    }
}

function initAdminAnalytics() {
    const navBtn = document.getElementById("desktopAnalyticsNav");
    if (navBtn) navBtn.addEventListener("click", showAnalyticsSection);

    const mobileAnalyticsBtn = document.getElementById("adminMobileAnalyticsBtn");
    if (mobileAnalyticsBtn) mobileAnalyticsBtn.addEventListener("click", showAnalyticsSection);

    const rangeSel = document.getElementById("analyticsRangeSelect");
    const paperSel = document.getElementById("analyticsPaperSelect");
    const goBtn = document.getElementById("analyticsGoBtn");
    const partPaperSel = document.getElementById("analyticsPartPaperSelect");
    const testSel = document.getElementById("analyticsTestSelect");
    const pillsWrap = document.getElementById("analyticsTrendRangePills");
    const advTabsWrap = document.getElementById("analyticsAdvTabs");

    const syncRangeUi = (days) => {
        const normalized = String(days).toLowerCase() === "all" ? "all" : Number(days);
        analyticsState.range = normalized;
        if (rangeSel) rangeSel.value = String(normalized);
        if (pillsWrap) {
            pillsWrap.querySelectorAll(".analytics-range-pill").forEach(btn => {
                btn.classList.toggle("active", String(btn.getAttribute("data-range")).toLowerCase() === String(normalized));
            });
        }
    };

    if (goBtn) {
        goBtn.addEventListener("click", () => {
            if (rangeSel) syncRangeUi(rangeSel.value);
            if (paperSel) analyticsState.paper = paperSel.value;
            loadAdminAnalytics({ fade: true });
        });
    }
    if (pillsWrap) {
        pillsWrap.querySelectorAll(".analytics-range-pill").forEach(btn => {
            btn.addEventListener("click", () => {
                syncRangeUi(btn.getAttribute("data-range"));
                loadAdminAnalytics({ fade: true });
            });
        });
    }
    if (partPaperSel) {
        partPaperSel.addEventListener("change", () => {
            analyticsState.partPaper = partPaperSel.value || "paper1";
            analyticsState.testId = "all";
            if (testSel) testSel.value = "all";
            loadAdminAnalytics({ participationOnly: true });
        });
    }
    if (testSel) {
        testSel.addEventListener("change", () => {
            analyticsState.testId = testSel.value;
            loadAdminAnalytics({ participationOnly: true });
        });
    }
    if (advTabsWrap) {
        advTabsWrap.querySelectorAll(".analytics-adv-tab").forEach(btn => {
            btn.addEventListener("click", () => {
                analyticsState.advMode = btn.getAttribute("data-adv") || "hourly";
                advTabsWrap.querySelectorAll(".analytics-adv-tab").forEach(b => b.classList.toggle("active", b === btn));
                if (analyticsState.lastData) {
                    renderAdvancedChart(analyticsState.lastData.advanced, analyticsState.advMode);
                }
            });
        });
    }
    const actTabsWrap = document.getElementById("analyticsActTabs");
    if (actTabsWrap) {
        actTabsWrap.querySelectorAll(".analytics-adv-tab").forEach(btn => {
            btn.addEventListener("click", () => {
                analyticsState.actMode = btn.getAttribute("data-act") || "hourly";
                actTabsWrap.querySelectorAll(".analytics-adv-tab").forEach(b => b.classList.toggle("active", b === btn));
                if (analyticsState.lastData) {
                    renderStudentActivityChart(analyticsState.lastData.studentActivity, analyticsState.actMode, analyticsState.actChartType);
                }
            });
        });
    }
    const actChartTypeWrap = document.getElementById("analyticsActChartTypePills");
    if (actChartTypeWrap) {
        actChartTypeWrap.querySelectorAll(".analytics-range-pill").forEach(btn => {
            btn.addEventListener("click", () => {
                analyticsState.actChartType = btn.getAttribute("data-chart-type") || "bar";
                actChartTypeWrap.querySelectorAll(".analytics-range-pill").forEach(b => b.classList.toggle("active", b === btn));
                if (analyticsState.lastData) {
                    renderStudentActivityChart(analyticsState.lastData.studentActivity, analyticsState.actMode, analyticsState.actChartType);
                }
            });
        });
    }
}

// -----------------------------------------------------
// PAPER ADMINISTRATORS (SUB-ADMIN MANAGEMENT)
// -----------------------------------------------------

function initAdminSubAdmins() {
    const desktopAdminsNav = document.getElementById("desktopAdminsNav");
    const mobileAdminsBtn = document.getElementById("adminMobileAdminsBtn");
    const backBtn = document.getElementById("adminSubAdminsBackBtn");
    const sectionEl = document.getElementById("adminSubAdminsSection");
    const tbody = document.getElementById("adminSubAdminsTableBody");
    const countBadge = document.getElementById("adminSubAdminsCountBadge");

    const addModal = document.getElementById("addSubAdminModal");
    const openAddBtn = document.getElementById("openAddSubAdminModalBtn");
    const closeAddBtn = document.getElementById("closeAddSubAdminModalBtn");
    const step1 = document.getElementById("subAdminStep1");
    const step2 = document.getElementById("subAdminStep2");
    const step1Msg = document.getElementById("subAdminStep1Msg");
    const step2Msg = document.getElementById("subAdminStep2Msg");
    const otpBanner = document.getElementById("subAdminOtpSentBanner");
    const sendOtpBtn = document.getElementById("sendSubAdminOtpBtn");
    const verifyBtn = document.getElementById("verifyCreateSubAdminBtn");
    const backStepBtn = document.getElementById("backSubAdminStepBtn");

    const editModal = document.getElementById("editSubAdminModal");
    const closeEditBtn = document.getElementById("closeEditSubAdminModalBtn");
    const editInfoName = document.getElementById("editSubAdminInfoName");
    const editInfoId = document.getElementById("editSubAdminInfoId");
    const editPaperSel = document.getElementById("editSubAdminPaperSelect");
    const editMsg = document.getElementById("editSubAdminMsg");
    const saveEditBtn = document.getElementById("saveEditSubAdminBtn");
    let editingUserId = "";
    let activeSubAdminPaperTab = "paper1";
    let cachedSubAdmins = [];

    function updateSubAdminPaperTabButtons() {
        document.querySelectorAll("[data-subadmin-paper-tab]").forEach(btn => {
            const isActive = btn.getAttribute("data-subadmin-paper-tab") === activeSubAdminPaperTab;
            btn.style.border = isActive ? "1.5px solid #5c1322" : "1.5px solid #e2b887";
            btn.style.background = isActive ? "linear-gradient(135deg, #5c1322 0%, #4a0e1b 100%)" : "#faf6f0";
            btn.style.color = isActive ? "#f5d78e" : "#4a0e1b";
        });
    }

    document.querySelectorAll("[data-subadmin-paper-tab]").forEach(btn => {
        btn.addEventListener("click", () => {
            const nextTab = btn.getAttribute("data-subadmin-paper-tab") === "paper2" ? "paper2" : "paper1";
            if (nextTab === activeSubAdminPaperTab) return;
            activeSubAdminPaperTab = nextTab;
            updateSubAdminPaperTabButtons();
            renderSubAdminsList();
        });
    });

    const esc = (s) => String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const showMsg = (el, text, isErr) => {
        if (!el) return;
        if (!text) {
            el.style.display = "none";
            el.textContent = "";
            return;
        }
        el.style.display = "block";
        el.style.background = isErr ? "#FEE2E2" : "#DCFCE7";
        el.style.color = isErr ? "#991B1B" : "#166534";
        el.textContent = text;
    };

    function renderSubAdminsList() {
        if (!tbody) return;
        const cardsWrap = document.getElementById("adminSubAdminsCardsList");
        const list = cachedSubAdmins.filter(sa => (sa.paperKey === "paper2" ? "paper2" : "paper1") === activeSubAdminPaperTab);
        const paperLabel = activeSubAdminPaperTab === "paper2" ? "Paper 2" : "Paper 1";
        if (countBadge) {
            countBadge.textContent = `${list.length} ${list.length === 1 ? "Sub-Admin" : "Sub-Admins"}`;
        }
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="7" style="padding:26px;text-align:center;color:#64748B;">No ${paperLabel} administrators added yet. Click <strong>+ Add Admin</strong> to create one.</td></tr>`;
            if (cardsWrap) cardsWrap.innerHTML = `<div class="subadmin-mobile-card" style="text-align:center;color:#64748B;font-size:13px;padding:22px 16px;">No ${paperLabel} administrators added yet. Tap <strong>+ Add Admin</strong> to create one.</div>`;
            return;
        }
        tbody.innerHTML = list.map((sa, idx) => {
            const isP2 = sa.paperKey === "paper2";
            const pillStyle = isP2
                ? "background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;"
                : "background:#F8FAFC;color:#334155;border:1px solid #CBD5E1;";
            return `<tr>
                <td style="padding:13px 14px;border-bottom:1px solid #E2E8F0;text-align:center;font-weight:700;color:#64748B;">${idx + 1}</td>
                <td style="padding:13px 14px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#0F172A;white-space:nowrap;">${esc(sa.name)}</td>
                <td style="padding:13px 14px;border-bottom:1px solid #E2E8F0;"><span style="display:inline-block;padding:3px 9px;border-radius:6px;background:#F8FAFC;border:1px solid #E2E8F0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:600;color:#1E293B;white-space:nowrap;">${esc(sa.userId)}</span></td>
                <td style="padding:13px 14px;border-bottom:1px solid #E2E8F0;color:#334155;font-variant-numeric:tabular-nums;white-space:nowrap;">${esc(sa.phone || "-")}</td>
                <td style="padding:13px 14px;border-bottom:1px solid #E2E8F0;color:#334155;">${esc(sa.email || "-")}</td>
                <td style="padding:13px 14px;border-bottom:1px solid #E2E8F0;white-space:nowrap;">
                    <span style="display:inline-block;padding:3px 10px;border-radius:6px;font-size:11.5px;font-weight:600;white-space:nowrap;${pillStyle}">${esc(sa.examCombination)}</span>
                </td>
                <td style="padding:10px;border-bottom:1px solid #E2E8F0;text-align:center;white-space:nowrap;width:92px;">
                    <button type="button" class="edit-subadmin-btn" title="Edit Paper" aria-label="Edit Paper" data-uid="${esc(sa.userId)}" data-name="${esc(sa.name)}" data-paper="${esc(sa.paperKey)}" style="width:32px;height:32px;padding:0;border-radius:8px;border:1px solid #CBD5E1;background:#FFFFFF;color:#334155;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;margin-right:5px;vertical-align:middle;transition:all 0.15s ease;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                    </button>
                    <button type="button" class="del-subadmin-btn" title="Delete" aria-label="Delete" data-uid="${esc(sa.userId)}" data-name="${esc(sa.name)}" style="width:32px;height:32px;padding:0;border-radius:8px;border:1px solid #FECACA;background:#FEF2F2;color:#DC2626;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;vertical-align:middle;transition:all 0.15s ease;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    </button>
                </td>
            </tr>`;
        }).join("");

        if (cardsWrap) {
            cardsWrap.innerHTML = list.map((sa, idx) => {
                const isP2 = sa.paperKey === "paper2";
                const pillStyle = isP2
                    ? "background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;"
                    : "background:#F8FAFC;color:#334155;border:1px solid #CBD5E1;";
                return `<article class="subadmin-mobile-card">
                    <div class="subadmin-card-top">
                        <div class="subadmin-card-identity">
                            <span class="subadmin-card-num">${idx + 1}</span>
                            <div class="subadmin-card-name-wrap">
                                <div class="subadmin-card-name">${esc(sa.name)}</div>
                                <span class="subadmin-card-paper" style="${pillStyle}">${esc(sa.examCombination)}</span>
                            </div>
                        </div>
                        <div class="subadmin-card-actions">
                            <button type="button" class="edit-subadmin-btn" title="Edit Paper" aria-label="Edit Paper" data-uid="${esc(sa.userId)}" data-name="${esc(sa.name)}" data-paper="${esc(sa.paperKey)}" style="width:32px;height:32px;padding:0;border-radius:8px;border:1px solid #CBD5E1;background:#FFFFFF;color:#334155;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                            </button>
                            <button type="button" class="del-subadmin-btn" title="Delete" aria-label="Delete" data-uid="${esc(sa.userId)}" data-name="${esc(sa.name)}" style="width:32px;height:32px;padding:0;border-radius:8px;border:1px solid #FECACA;background:#FEF2F2;color:#DC2626;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                            </button>
                        </div>
                    </div>
                    <div class="subadmin-card-meta">
                        <div class="subadmin-meta-item">
                            <span class="subadmin-meta-lbl">User ID</span>
                            <span class="subadmin-meta-val" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(sa.userId)}</span>
                        </div>
                        <div class="subadmin-meta-item">
                            <span class="subadmin-meta-lbl">Phone</span>
                            <span class="subadmin-meta-val">${esc(sa.phone || "-")}</span>
                        </div>
                        <div class="subadmin-meta-item subadmin-meta-item--full">
                            <span class="subadmin-meta-lbl">Email ID</span>
                            <span class="subadmin-meta-val">${esc(sa.email || "-")}</span>
                        </div>
                    </div>
                </article>`;
            }).join("");
        }

        const scopeRoot = sectionEl || document;
        scopeRoot.querySelectorAll(".edit-subadmin-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                editingUserId = btn.getAttribute("data-uid") || "";
                if (editInfoName) editInfoName.textContent = btn.getAttribute("data-name") || "";
                if (editInfoId) editInfoId.textContent = `User ID: ${editingUserId}`;
                if (editPaperSel) editPaperSel.value = btn.getAttribute("data-paper") === "paper2" ? "paper2" : "paper1";
                showMsg(editMsg, "", false);
                if (editModal) editModal.style.display = "flex";
            });
        });

        scopeRoot.querySelectorAll(".del-subadmin-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                const uid = btn.getAttribute("data-uid");
                const name = btn.getAttribute("data-name") || uid;
                if (!confirm(`Delete sub-admin "${name}" (${uid})?`)) return;
                try {
                    const r = await fetch(`/api/admin/sub-admins/${encodeURIComponent(uid)}`, {
                        method: "DELETE",
                        credentials: "same-origin"
                    });
                    const d = await r.json();
                    if (!r.ok || !d.success) throw new Error(d.message || "Delete failed");
                    loadSubAdminsList();
                } catch (err) {
                    alert(err.message || "Failed to delete sub-admin.");
                }
            });
        });
    }

    async function loadSubAdminsList() {
        if (!tbody) return;
        const cardsWrap = document.getElementById("adminSubAdminsCardsList");
        tbody.innerHTML = `<tr><td colspan="7" style="padding:18px;text-align:center;color:#6B4D52;">Loading sub-admins...</td></tr>`;
        if (cardsWrap) cardsWrap.innerHTML = `<div class="subadmin-mobile-card" style="text-align:center;color:#6B4D52;font-size:13px;">Loading sub-admins...</div>`;
        try {
            const res = await fetch("/api/admin/sub-admins", { credentials: "same-origin" });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || "Failed to load");
            cachedSubAdmins = Array.isArray(data.subAdmins) ? data.subAdmins : [];
            updateSubAdminPaperTabButtons();
            renderSubAdminsList();
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="7" style="padding:18px;text-align:center;color:#B91C1C;">${esc(err.message || "Failed to load sub-admins.")}</td></tr>`;
            if (cardsWrap) cardsWrap.innerHTML = `<div class="subadmin-mobile-card" style="text-align:center;color:#B91C1C;font-size:13px;">${esc(err.message || "Failed to load sub-admins.")}</div>`;
        }
    }

    function showSubAdminsSection() {
        document.querySelectorAll(".admin-header-dropdown").forEach(d => { d.style.display = "none"; });
        document.querySelectorAll(".admin-header-menu-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
        setActiveNav(desktopAdminsNav);
        hideAllAdminSections();
        if (sectionEl) sectionEl.style.display = "block";
        if (pageTitle) pageTitle.textContent = "Paper Administrators";
        if (pageSubtitle) pageSubtitle.textContent = "Assign and manage paper-scoped sub-admin accounts";
        document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.remove("active"));
        pushAdminHistory("admins");
        window.scrollTo({ top: 0, behavior: "smooth" });
        loadSubAdminsList();
    }

    if (desktopAdminsNav) desktopAdminsNav.addEventListener("click", showSubAdminsSection);
    if (mobileAdminsBtn) mobileAdminsBtn.addEventListener("click", showSubAdminsSection);
    document.querySelectorAll(".admin-menu-admins-btn").forEach(btn => {
        btn.addEventListener("click", showSubAdminsSection);
    });
    if (backBtn) backBtn.addEventListener("click", () => {
        if (questionsNav) questionsNav.click();
    });

    if (openAddBtn) {
        openAddBtn.addEventListener("click", () => {
            ["subAdminNameInput", "subAdminPhoneInput", "subAdminUserIdInput", "subAdminEmailInput", "subAdminPasswordInput", "subAdminOtpInput"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = "";
            });
            const pSel = document.getElementById("subAdminPaperSelect");
            if (pSel) pSel.value = "paper1";
            if (step1) step1.style.display = "flex";
            if (step2) step2.style.display = "none";
            showMsg(step1Msg, "", false);
            showMsg(step2Msg, "", false);
            if (addModal) addModal.style.display = "flex";
        });
    }
    if (closeAddBtn) closeAddBtn.addEventListener("click", () => { if (addModal) addModal.style.display = "none"; });
    if (closeEditBtn) closeEditBtn.addEventListener("click", () => { if (editModal) editModal.style.display = "none"; });
    if (backStepBtn) backStepBtn.addEventListener("click", () => {
        if (step2) step2.style.display = "none";
        if (step1) step1.style.display = "flex";
        showMsg(step2Msg, "", false);
    });

    if (sendOtpBtn) {
        sendOtpBtn.addEventListener("click", async () => {
            const name = (document.getElementById("subAdminNameInput")?.value || "").trim();
            const phone = (document.getElementById("subAdminPhoneInput")?.value || "").trim();
            const userId = (document.getElementById("subAdminUserIdInput")?.value || "").trim();
            const email = (document.getElementById("subAdminEmailInput")?.value || "").trim();
            const password = document.getElementById("subAdminPasswordInput")?.value || "";
            const paper = document.getElementById("subAdminPaperSelect")?.value || "paper1";

            showMsg(step1Msg, "", false);
            sendOtpBtn.disabled = true;
            sendOtpBtn.textContent = "Sending Verification...";
            try {
                const res = await fetch("/api/admin/sub-admins/send-otp", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ name, phone, email, userId, password, paper })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Failed to send OTP");
                if (otpBanner) otpBanner.textContent = data.message || `Verification code sent to ${email}`;
                if (step1) step1.style.display = "none";
                if (step2) step2.style.display = "flex";
                const otpIn = document.getElementById("subAdminOtpInput");
                if (otpIn) { otpIn.value = ""; otpIn.focus(); }
            } catch (err) {
                showMsg(step1Msg, err.message || "Failed to send email verification.", true);
            } finally {
                sendOtpBtn.disabled = false;
                sendOtpBtn.textContent = "Send Email Verification";
            }
        });
    }

    if (verifyBtn) {
        verifyBtn.addEventListener("click", async () => {
            const otp = (document.getElementById("subAdminOtpInput")?.value || "").trim();
            showMsg(step2Msg, "", false);
            verifyBtn.disabled = true;
            verifyBtn.textContent = "Creating...";
            try {
                const res = await fetch("/api/admin/sub-admins", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ otp })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Verification failed");
                if (addModal) addModal.style.display = "none";
                loadSubAdminsList();
            } catch (err) {
                showMsg(step2Msg, err.message || "Invalid verification code.", true);
            } finally {
                verifyBtn.disabled = false;
                verifyBtn.textContent = "Verify & Create Admin";
            }
        });
    }

    if (saveEditBtn) {
        saveEditBtn.addEventListener("click", async () => {
            if (!editingUserId) return;
            const paper = editPaperSel ? editPaperSel.value : "paper1";
            showMsg(editMsg, "", false);
            saveEditBtn.disabled = true;
            saveEditBtn.textContent = "Saving...";
            try {
                const res = await fetch(`/api/admin/sub-admins/${encodeURIComponent(editingUserId)}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ paper })
                });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || "Failed to update");
                if (editModal) editModal.style.display = "none";
                loadSubAdminsList();
            } catch (err) {
                showMsg(editMsg, err.message || "Failed to update assigned paper.", true);
            } finally {
                saveEditBtn.disabled = false;
                saveEditBtn.textContent = "Save Changes";
            }
        });
    }
}

// -----------------------------------------------------
// INITIALIZE
// -----------------------------------------------------

function initAdminPortal() {
    renderSets();
    bindEventListeners();
    initAdminMobileTabs();
    initAdminAnalytics();
    initAdminSubAdmins();
    initPasswordSecurityModal();
    loadAdminProfile();
    fetchSets();
}

// Run immediately
initAdminPortal();
