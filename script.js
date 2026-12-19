
// ============================================
// DIVYA'S STUDYSPACE
// Standalone study planner using localStorage
// ============================================

// 1. APPLICATION SETTINGS
const STORAGE_KEY = "divyasStudySpace_v1";
const VALID_THEMES = ["lavender", "midnight", "mint", "rose"];

// 2. SUBJECT DATA
const subjects = [
    {
        name: "Computer Fundamentals & Office Automation",
        short: "CFOA",
        icon: "💻",
        description: "Computer basics, hardware, software, operating systems, MS Office and practical applications."
    },
    {
        name: "Programming Principles & Algorithms",
        short: "PPA",
        icon: "⌨️",
        description: "Programming fundamentals, algorithms, flowcharts, C language, functions and problem-solving."
    },
    {
        name: "Principles of Management",
        short: "POM",
        icon: "📊",
        description: "Management concepts, planning, organizing, staffing, directing and controlling."
    },
    {
        name: "Business Communication",
        short: "BC",
        icon: "📝",
        description: "Communication concepts, types, barriers, business correspondence and communication skills."
    },
    {
        name: "Mathematics-I",
        short: "Maths",
        icon: "📐",
        description: "Mathematical concepts, formulas, problem-solving and numerical practice."
    }
];

const stages = ["Understand", "Divide", "Practice", "Combine", "Revise"];

const stageDescriptions = [
    "Understand the basic concepts and definitions.",
    "Break the topic into smaller subtopics.",
    "Solve examples and practice questions.",
    "Connect concepts and solve combined problems.",
    "Revise notes and test your understanding."
];

const durations = ["40 minutes", "40 minutes", "40 minutes"];

// 3. APPLICATION STATE
let studyTasks = [];
let selectedDay = 1;
let selectedTheme = "lavender";
let sidebarCollapsed = false;

// PHASE 5 - FOCUS MODE STATE
function createDefaultFocusState() {
    return {
        mode: "focus",
        status: "idle",
        durations: {
            focus: 25,
            shortBreak: 5,
            longBreak: 15
        },
        remainingMs: 25 * 60 * 1000,
        endAt: null,
        completedSessions: 0,
        totalFocusMinutes: 0,
        history: []
    };
}

let focusState = createDefaultFocusState();

// 4. DOM ELEMENTS
const themeSelect = document.getElementById("themeSelect");
const daySelect = document.getElementById("daySelect");
const appMessage = document.getElementById("appMessage");
const sidebarToggle = document.getElementById("sidebarToggle");
const appContainer = document.querySelector(".app");

const navButtons = document.querySelectorAll(".nav-btn");
const pageSections = document.querySelectorAll(".page-section");

const pageNames = {
    dashboard: "Dashboard",
    planner: "Study Planner",
    subjects: "My Subjects",
    progress: "My Progress",
    focus: "Focus Mode"
};

// 5. GENERAL HELPERS
// PHASE 5 - VALIDATE SAVED FOCUS DATA
function normalizeFocusState(savedFocus) {
    const defaults = createDefaultFocusState();

    if (!savedFocus || typeof savedFocus !== "object") {
        return defaults;
    }

    const validModes = ["focus", "shortBreak", "longBreak"];
    const mode = validModes.includes(savedFocus.mode)
        ? savedFocus.mode
        : "focus";

    const durations = {};

    Object.keys(defaults.durations).forEach(key => {
        const value = Number(savedFocus.durations?.[key]);

        durations[key] = Number.isInteger(value) &&
            value >= 1 && value <= 180
            ? value
            : defaults.durations[key];
    });

    const maximumTime = durations[mode] * 60 * 1000;

    const remainingMs = Number.isFinite(savedFocus.remainingMs)
        ? Math.max(0, Math.min(savedFocus.remainingMs, maximumTime))
        : maximumTime;

    const validHistory = Array.isArray(savedFocus.history)
        ? savedFocus.history
            .filter(session =>
                session &&
                session.mode === "focus" &&
                Number.isInteger(session.minutes) &&
                session.minutes >= 1 &&
                typeof session.completedAt === "string" &&
                !Number.isNaN(Date.parse(session.completedAt)) &&
                /^\d{4}-\d{2}-\d{2}$/.test(session.date)
            )
            .slice(-100)
        : [];

    const status = ["idle", "running", "paused"].includes(savedFocus.status)
        ? savedFocus.status
        : "idle";

    const endAt = Number.isFinite(savedFocus.endAt)
        ? savedFocus.endAt
        : null;

    return {
        mode,
        status: status === "running" && endAt === null
            ? "idle"
            : status,
        durations,
        remainingMs,
        endAt,
        completedSessions: Number.isInteger(savedFocus.completedSessions)
            ? Math.max(0, savedFocus.completedSessions)
            : validHistory.length,
        totalFocusMinutes: Number.isFinite(savedFocus.totalFocusMinutes)
            ? Math.max(0, savedFocus.totalFocusMinutes)
            : validHistory.reduce((sum, session) => sum + session.minutes, 0),
        history: validHistory
    };
}
function showAppMessage(message) {
    if (appMessage) {
        appMessage.textContent = message;
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function createTaskId(day, taskNumber) {
    return `day-${day}-task-${taskNumber}`;
}

function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// 6. LOCAL STORAGE
function saveData() {
    const data = {
        version: 1,
        tasks: studyTasks,
        selectedDay,
        theme: selectedTheme,
        sidebarCollapsed,
        focus: focusState
    };

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error("Could not save StudySpace data:", error);

        showAppMessage(
            "Your browser could not save the changes. Check available storage."
        );

        return false;
    }
}

function loadData() {
    try {
        const savedData = localStorage.getItem(STORAGE_KEY);
        if (!savedData) return false;

        const data = JSON.parse(savedData);

        if (!data || !Array.isArray(data.tasks)) {
            throw new Error("Invalid planner data.");
        }

        const existingIds = new Set();

        const validTasks = data.tasks.every(task => {
            if (!task || typeof task !== "object" || Array.isArray(task)) {
                return false;
            }

            const validDuration =
                (typeof task.duration === "string" && task.duration.trim() !== "") ||
                (typeof task.duration === "number" &&
                    Number.isFinite(task.duration) && task.duration >= 0);

            const validDate = task.completedAt == null ||
                (typeof task.completedAt === "string" &&
                    /^\d{4}-\d{2}-\d{2}$/.test(task.completedAt));

            if (
                !Number.isInteger(task.day) ||
                task.day < 1 ||
                task.day > 30 ||
                typeof task.subject !== "string" ||
                typeof task.title !== "string" ||
                typeof task.description !== "string" ||
                !validDuration ||
                !validDate
            ) {
                return false;
            }

            if (task.id != null) {
                if (
                    typeof task.id !== "string" ||
                    !task.id.trim() ||
                    existingIds.has(task.id)
                ) {
                    return false;
                }
                existingIds.add(task.id);
            }

            return true;
        });

        if (!validTasks || data.tasks.length > 90) {
            throw new Error("Saved tasks failed validation.");
        }

        studyTasks = data.tasks.map(task => ({
            ...task,
            completed: Boolean(task.completed),
            completedAt: task.completedAt || null
        }));

        selectedDay =
            Number.isInteger(data.selectedDay) &&
                data.selectedDay >= 1 &&
                data.selectedDay <= 30
                ? data.selectedDay
                : 1;

        selectedTheme = VALID_THEMES.includes(data.theme)
            ? data.theme
            : "lavender";

        sidebarCollapsed = Boolean(data.sidebarCollapsed);
        focusState = normalizeFocusState(data.focus);

        return true;

    } catch (error) {
        console.error("Could not load StudySpace data:", error);

        studyTasks = [];
        selectedDay = 1;
        selectedTheme = "lavender";
        sidebarCollapsed = false;

        // Focus Mode default state
        focusState = createDefaultFocusState();

        showAppMessage(
            "Saved data could not be read. A fresh planner has been started."
        );

        return false;
    }
}

// 7. GENERATE THE DEFAULT 30-DAY PLAN
function generateInitialTasks() {
    const tasks = [];

    for (let day = 1; day <= 30; day++) {
        const subjectIndex = (day - 1) % subjects.length;
        const stageIndex = Math.floor((day - 1) / 6);

        const selectedSubjects = [
            subjects[subjectIndex],
            subjects[(subjectIndex + 1) % subjects.length],
            subjects[(subjectIndex + 2) % subjects.length]
        ];

        selectedSubjects.forEach((subject, index) => {
            tasks.push({
                id: createTaskId(day, index + 1),
                day,
                subject: subject.short,
                title: `${stages[stageIndex]}: ${subject.short} study session`,
                description: stageDescriptions[stageIndex],
                duration: durations[index],
                completed: false,
                completedAt: null
            });
        });
    }

    return tasks;
}

// 8. THEME SYSTEM
function applyTheme(theme) {
    selectedTheme = VALID_THEMES.includes(theme) ? theme : "lavender";
    document.body.dataset.theme = selectedTheme;

    if (themeSelect) {
        themeSelect.value = selectedTheme;
    }
}

if (themeSelect) {
    themeSelect.addEventListener("change", () => {
        applyTheme(themeSelect.value);

        if (saveData()) {
            showAppMessage("Theme preference saved in this browser.");
        }
    });
}

// 9. COLLAPSIBLE SIDEBAR
function updateSidebarToggle() {
    if (!sidebarToggle || !appContainer) return;

    const isCollapsed = appContainer.classList.contains("sidebar-collapsed");

    sidebarToggle.setAttribute("aria-expanded", String(!isCollapsed));
    sidebarToggle.setAttribute(
        "aria-label",
        isCollapsed ? "Open sidebar" : "Hide sidebar"
    );
    sidebarToggle.title = isCollapsed ? "Open sidebar" : "Hide sidebar";
}

if (sidebarToggle && appContainer) {
    sidebarToggle.addEventListener("click", () => {
        sidebarCollapsed = appContainer.classList.toggle("sidebar-collapsed");
        updateSidebarToggle();
        saveData();
    });
}

// 10. NAVIGATION
function showSection(sectionName) {
    if (!pageNames[sectionName]) return;

    pageSections.forEach(section => {
        section.classList.toggle("hidden", section.id !== sectionName);
    });

    navButtons.forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.section === sectionName
        );
    });

    const pageTitle = document.getElementById("pageTitle");
    if (pageTitle) {
        pageTitle.textContent = pageNames[sectionName];
    }

    if (sectionName === "progress") updateProgress();
    if (sectionName === "dashboard") renderTodayTasks();
    if (sectionName === "planner") renderDay();
    if (sectionName === "focus") renderFocusMode();
}

navButtons.forEach(button => {
    button.addEventListener("click", () => {
        showSection(button.dataset.section);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        showSection(button.dataset.go);
    });
});

// 11. DAY SELECTOR
function setupDaySelector() {
    if (!daySelect) return;

    daySelect.innerHTML = "";

    for (let day = 1; day <= 30; day++) {
        const option = document.createElement("option");
        option.value = String(day);
        option.textContent = `Day ${day}`;
        daySelect.appendChild(option);
    }

    daySelect.value = String(selectedDay);
}

if (daySelect) {
    daySelect.addEventListener("change", () => {
        selectedDay = Number(daySelect.value);
        saveData();
        renderDay();
        renderTodayTasks();
    });
}

// 12. TASK MARKUP
function createTaskHTML(task) {
    const checked = task.completed ? "checked" : "";
    const done = task.completed ? "done" : "";

    return `
        <div class="task-item ${done}">
            <span class="task-time">${escapeHTML(task.duration)}</span>
            <input
                type="checkbox"
                class="task-checkbox"
                data-task-id="${escapeHTML(task.id)}"
                ${checked}
                aria-label="Mark ${escapeHTML(task.title)} complete"
            >
            <div>
                <strong>${escapeHTML(task.title)}</strong>
                <small>${escapeHTML(task.description)}</small>
            </div>
        </div>
    `;
}

// 13. RENDER SELECTED DAY

// 13. PHASE 4 — ADVANCED DAY PLANNER

function renderDay() {
    const container = document.getElementById("dayDetails");
    if (!container) return;

    const dayTasks = studyTasks.filter(task => task.day === selectedDay);

    const completed = dayTasks.filter(task => task.completed).length;
    const total = dayTasks.length;

    const percentage = total
        ? Math.round((completed / total) * 100)
        : 0;

    const stageIndex = Math.floor((selectedDay - 1) / 6);

    const completedDays = new Set(
        studyTasks
            .filter(task => task.completed)
            .map(task => task.day)
    );

    // Generate 30-day navigation buttons
    const dayButtons = Array.from({ length: 30 }, (_, index) => {
        const day = index + 1;

        const isSelected = day === selectedDay;
        const isCompleted = completedDays.has(day);

        return `
            <button
                type="button"
                class="planner-day-btn
                    ${isSelected ? "active" : ""}
                    ${isCompleted ? "completed" : ""}"
                data-planner-day="${day}"
                aria-label="Select Day ${day}"
                aria-pressed="${isSelected}"
                ${isSelected ? 'aria-current="date"' : ""}
            >
                <span>${day}</span>
                ${isCompleted ? '<small>✓</small>' : ""}
            </button>
        `;
    }).join("");

    container.innerHTML = `
        <div class="planner-navigation">

            <button
                type="button"
                class="planner-nav-btn"
                id="previousDayBtn"
                ${selectedDay === 1 ? "disabled" : ""}
            >
                ← Previous
            </button>

            <div class="planner-current-day">
                <span>YOUR STUDY PLAN</span>
                <strong>Day ${selectedDay} of 30</strong>
            </div>

            <button
                type="button"
                class="planner-nav-btn"
                id="nextDayBtn"
                ${selectedDay === 30 ? "disabled" : ""}
            >
                Next →
            </button>

        </div>

        <div class="planner-day-selector">
            <div class="planner-selector-heading">
                <strong>30-Day Journey</strong>
                <span>${completedDays.size}/30 days started</span>
            </div>

            <div class="planner-day-grid">
                ${dayButtons}
            </div>
        </div>

        <div class="day-heading">

            <div class="daily-progress-heading">
                <div>
                    <span class="daily-label">DAILY STUDY SESSION</span>
                    <h3>Day ${selectedDay} · ${stages[stageIndex]}</h3>
                </div>

                <strong class="daily-percentage">
                    ${percentage}%
                </strong>
            </div>

            <p>${stageDescriptions[stageIndex]}</p>

            <div class="daily-progress-track">
                <div
                    class="daily-progress-fill"
                    style="width: ${percentage}%"
                ></div>
            </div>

            <div class="daily-progress-meta">
                <span>${completed} of ${total} tasks completed</span>
                <span>${total - completed} remaining</span>
            </div>

        </div>

        <div class="task-list">
            ${dayTasks.length
            ? dayTasks.map(createTaskHTML).join("")
            : "<p class='muted'>No tasks available for this day.</p>"
        }
        </div>
    `;

    // Previous day
    document.getElementById("previousDayBtn")
        ?.addEventListener("click", () => {
            changePlannerDay(selectedDay - 1);
        });

    // Next day
    document.getElementById("nextDayBtn")
        ?.addEventListener("click", () => {
            changePlannerDay(selectedDay + 1);
        });

    // Visual day selector
    container.querySelectorAll("[data-planner-day]")
        .forEach(button => {
            button.addEventListener("click", () => {
                changePlannerDay(
                    Number(button.dataset.plannerDay)
                );
            });
        });

    attachTaskEvents(container);
}

// Change selected planner day
function changePlannerDay(day) {
    if (!Number.isInteger(day) || day < 1 || day > 30) {
        return;
    }

    selectedDay = day;

    if (daySelect) {
        daySelect.value = String(selectedDay);
    }

    saveData();
    renderDay();
    renderTodayTasks();
}


// 14. RENDER DASHBOARD TASKS
function renderTodayTasks() {
    const dayTasks = studyTasks.filter(task => task.day === selectedDay);
    const container = document.getElementById("todayTasks");

    if (!container) return;

    container.innerHTML = dayTasks.map(createTaskHTML).join("");
    attachTaskEvents(container);
}

// 15. TASK COMPLETION AND PERSISTENCE
function attachTaskEvents(container) {
    if (container.dataset.taskEventsBound === "true") return;

    container.dataset.taskEventsBound = "true";

    container.addEventListener("change", event => {
        const target = event.target;
        if (!(target instanceof Element)) return;

        const checkbox = target.closest(".task-checkbox");
        if (!checkbox || !container.contains(checkbox)) return;

        const taskId = checkbox.dataset.taskId;
        const task = studyTasks.find(item => item.id === taskId);
        if (!task) return;

        task.completed = checkbox.checked;
        task.completedAt = task.completed ? getLocalDateKey() : null;

        saveData();
        renderDay();
        renderTodayTasks();
        updateProgress();

        showAppMessage(
            task.completed
                ? "Task completed and saved!"
                : "Task marked as incomplete."
        );
    });
}

// 16. SUBJECT DISPLAY
function renderSubjects() {
    const grid = document.getElementById("subjectGrid");
    if (!grid) return;

    grid.innerHTML = subjects.map((subject, index) => `
        <button
            class="subject-card ${index === 0 ? "selected" : ""}"
            data-subject-index="${index}"
            type="button"
            aria-pressed="${index === 0 ? "true" : "false"}"
        >
            <span>${subject.icon}</span>
            <h4>${escapeHTML(subject.name)}</h4>
            <p>${escapeHTML(subject.short)}</p>
        </button>
    `).join("");

    grid.querySelectorAll(".subject-card").forEach(card => {
        card.addEventListener("click", () => {
            grid.querySelectorAll(".subject-card").forEach(item => {
                item.classList.remove("selected");
                item.setAttribute("aria-pressed", "false");
            });

            card.classList.add("selected");
            card.setAttribute("aria-pressed", "true");

            const subject = subjects[Number(card.dataset.subjectIndex)];
            document.getElementById("subjectDetailTitle").textContent = subject.name;
            document.getElementById("subjectDetailText").textContent = subject.description;
        });
    });

    document.getElementById("subjectDetailTitle").textContent = subjects[0].name;
    document.getElementById("subjectDetailText").textContent = subjects[0].description;
}

// 17. DASHBOARD STATISTICS
function getTaskMinutes(duration) {
    if (typeof duration === "number") return duration;

    const value = String(duration || "").toLowerCase();
    const hours = Number(
        value.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/)?.[1] || 0
    );
    const minutes = Number(
        value.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/)?.[1] || 0
    );

    if (!hours && !minutes) return Number(value) || 0;
    return Math.round(hours * 60 + minutes);
}

function calculateStudyStreak() {
    const completedDates = [
        ...new Set(
            studyTasks
                .filter(task => task.completed && task.completedAt)
                .map(task => task.completedAt)
                .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
        )
    ];

    if (completedDates.length === 0) return 0;

    const activeDates = new Set(completedDates);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (!activeDates.has(getLocalDateKey(today))) {
        today.setDate(today.getDate() - 1);
    }

    let streak = 0;
    while (activeDates.has(getLocalDateKey(today))) {
        streak++;
        today.setDate(today.getDate() - 1);
    }

    return streak;
}

function updateDashboardStats() {
    const total = studyTasks.length;
    const completedTasks = studyTasks.filter(task => task.completed);
    const completed = completedTasks.length;

    const totalMinutes = completedTasks.reduce(
        (sum, task) => sum + getTaskMinutes(task.duration),
        0
    );

    const totalHours = (totalMinutes / 60).toFixed(1);
    const streak = calculateStudyStreak();

    document.getElementById("totalTaskCount").textContent = total;
    document.getElementById("completedCount").textContent = completed;
    document.getElementById("studyHoursCount").textContent = `${Number(totalHours)}h`;
    document.getElementById("studyStreakCount").textContent = streak;
}

// 18. PROGRESS CALCULATION
function updateProgress() {
    updateDashboardStats();

    const total = studyTasks.length;
    const completed = studyTasks.filter(task => task.completed).length;
    const remaining = total - completed;
    const percentage = total ? Math.round((completed / total) * 100) : 0;

    document.getElementById("progressPercent").textContent = `${percentage}%`;
    document.getElementById("progressBar").style.width = `${percentage}%`;
    document.getElementById("progressCompleted").textContent = completed;
    document.getElementById("progressRemaining").textContent = remaining;
    document.getElementById("progressRate").textContent = `${percentage}%`;
    document.getElementById("progressBar2").style.width = `${percentage}%`;

    document.getElementById("progressTrack").setAttribute("aria-valuenow", percentage);
    document.getElementById("progressTrack2").setAttribute("aria-valuenow", percentage);

    const motivation = document.getElementById("motivationText");

    if (percentage === 100) {
        motivation.textContent = "Amazing! You completed all your planned tasks.";
    } else if (percentage >= 70) {
        motivation.textContent = "Excellent progress! Keep your momentum going.";
    } else if (percentage >= 30) {
        motivation.textContent = "Good work! Keep moving forward.";
    } else if (percentage > 0) {
        motivation.textContent = "A good beginning. Stay consistent!";
    } else {
        motivation.textContent = "Your journey starts with one task!";
    }
}

// 19. DYNAMIC WELCOME SECTION
function updateWelcomeSection() {
    const greetingElement = document.getElementById("welcomeGreeting");
    const dateElement = document.getElementById("welcomeDate");
    const nameElement = document.getElementById("userName");

    const currentDate = new Date();
    const userName = nameElement?.textContent.trim() || "Student";
    const hour = currentDate.getHours();

    let greeting = "Good morning";
    if (hour >= 12 && hour < 17) {
        greeting = "Good afternoon";
    } else if (hour >= 17) {
        greeting = "Good evening";
    }

    if (greetingElement) {
        greetingElement.textContent = `${greeting}, ${userName}!`;
    }

    if (dateElement) {
        dateElement.textContent = new Intl.DateTimeFormat("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(currentDate);
    }
}

// 20. APPLICATION INITIALIZATION
// ============================================
// PHASE 5 - FOCUS MODE / POMODORO TIMER
// ============================================

function getFocusDuration() {
    return focusState.durations[focusState.mode] * 60 * 1000;
}

function formatFocusTime(milliseconds) {
    const totalSeconds = Math.ceil(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getFocusModeName(mode = focusState.mode) {
    const names = {
        focus: "FOCUS SESSION",
        shortBreak: "SHORT BREAK",
        longBreak: "LONG BREAK"
    };

    return names[mode] || "FOCUS SESSION";
}

function renderFocusMode() {
    const timer = document.getElementById("focusTimer");
    if (!timer) return;

    const modeLabel = document.getElementById("focusModeLabel");
    const timerHint = document.getElementById("focusTimerHint");
    const status = document.getElementById("focusStatus");
    const startButton = document.getElementById("focusStartPause");
    const ring = document.getElementById("focusTimerRing");

    const duration = getFocusDuration();
    const remaining = focusState.status === "running"
        ? Math.max(0, focusState.endAt - Date.now())
        : focusState.remainingMs;

    timer.textContent = formatFocusTime(remaining);

    modeLabel.textContent = getFocusModeName();

    timerHint.textContent = focusState.mode === "focus"
        ? "Time to concentrate"
        : "Take a refreshing break";

    status.textContent = {
        idle: "Ready to start",
        running: "Timer running",
        paused: "Timer paused"
    }[focusState.status];

    startButton.textContent = focusState.status === "running"
        ? "Pause"
        : focusState.status === "paused"
            ? "Resume"
            : "Start " + (focusState.mode === "focus" ? "Focus" : "Break");

    const percentage = duration > 0
        ? Math.max(0, Math.min(100, (remaining / duration) * 100))
        : 0;

    ring.style.setProperty("--timer-progress", `${percentage}%`);

    document.querySelectorAll("[data-focus-mode]").forEach(button => {
        const active = button.dataset.focusMode === focusState.mode;

        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });

    const customInput = document.getElementById("focusCustomMinutes");

    if (customInput && document.activeElement !== customInput) {
        customInput.value = focusState.durations.focus;
    }

    updateFocusStatistics();
}

function updateFocusStatistics() {
    const sessionsElement = document.getElementById(
        "focusCompletedSessions"
    );

    const timeElement = document.getElementById("focusTotalTime");

    const historyElement = document.getElementById(
        "focusSessionHistory"
    );

    if (!sessionsElement || !timeElement || !historyElement) return;

    const totalMinutes = focusState.totalFocusMinutes;

    sessionsElement.textContent = focusState.completedSessions;

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    timeElement.textContent = hours > 0
        ? `${hours}h ${minutes}m`
        : `${minutes} min`;

    if (focusState.history.length === 0) {
        historyElement.innerHTML =
            '<p class="muted">No completed sessions yet.</p>';

        return;
    }

    historyElement.innerHTML = [...focusState.history]
        .reverse()
        .slice(0, 10)
        .map(session => {
            const date = new Date(session.completedAt);

            const formattedDate = new Intl.DateTimeFormat("en-IN", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit"
            }).format(date);

            return `
                <div class="focus-history-item">
                    <div>
                        <strong>🎯 Focus Session</strong>
                        <small>${escapeHTML(formattedDate)}</small>
                    </div>

                    <span>${session.minutes} min</span>
                </div>
            `;
        })
        .join("");
}

function setFocusMode(mode) {
    if (!Object.hasOwn(focusState.durations, mode)) return;

    focusState.mode = mode;
    focusState.status = "idle";
    focusState.endAt = null;
    focusState.remainingMs = getFocusDuration();

    saveData();
    renderFocusMode();
}

function startFocusTimer() {
    if (focusState.status === "running") {
        pauseFocusTimer();
        return;
    }

    if (focusState.remainingMs <= 0) {
        focusState.remainingMs = getFocusDuration();
    }

    focusState.status = "running";
    focusState.endAt = Date.now() + focusState.remainingMs;

    saveData();
    renderFocusMode();
}

function pauseFocusTimer() {
    if (focusState.status !== "running") return;

    focusState.remainingMs = Math.max(
        0,
        focusState.endAt - Date.now()
    );

    focusState.status = "paused";
    focusState.endAt = null;

    saveData();
    renderFocusMode();
}

function resetFocusTimer() {
    focusState.status = "idle";
    focusState.endAt = null;
    focusState.remainingMs = getFocusDuration();

    saveData();
    renderFocusMode();
}

function applyCustomFocusDuration() {
    const input = document.getElementById("focusCustomMinutes");
    if (!input) return;

    const minutes = Number(input.value);

    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
        showAppMessage("Enter a focus duration between 1 and 180 minutes.");
        input.value = focusState.durations.focus;
        return;
    }

    focusState.durations.focus = minutes;

    if (focusState.mode === "focus") {
        focusState.status = "idle";
        focusState.endAt = null;
        focusState.remainingMs = getFocusDuration();
    }

    saveData();
    renderFocusMode();

    showAppMessage(`Focus duration updated to ${minutes} minutes.`);
}

// Complete current timer session
function completeFocusTimer() {
    const completedMode = focusState.mode;

    if (completedMode === "focus") {
        const completedAt = new Date();

        focusState.completedSessions++;
        focusState.totalFocusMinutes += focusState.durations.focus;

        focusState.history.push({
            mode: "focus",
            minutes: focusState.durations.focus,
            date: getLocalDateKey(completedAt),
            completedAt: completedAt.toISOString()
        });

        focusState.history = focusState.history.slice(-100);

        // Every fourth focus session gets a long break.
        focusState.mode = focusState.completedSessions % 4 === 0
            ? "longBreak"
            : "shortBreak";

        showAppMessage("Focus session completed! Time for a break.");
    } else {
        focusState.mode = "focus";

        showAppMessage("Break completed! Ready for another focus session.");
    }

    focusState.status = "idle";
    focusState.endAt = null;
    focusState.remainingMs = getFocusDuration();

    saveData();
    renderFocusMode();
}

// Accurate timer update using end timestamp.
function updateFocusTimer() {
    if (focusState.status !== "running") return;

    const remaining = focusState.endAt - Date.now();

    if (remaining <= 0) {
        completeFocusTimer();
        return;
    }

    const timer = document.getElementById("focusTimer");
    const ring = document.getElementById("focusTimerRing");

    if (timer) {
        timer.textContent = formatFocusTime(remaining);
    }

    if (ring) {
        const percentage = (remaining / getFocusDuration()) * 100;

        ring.style.setProperty(
            "--timer-progress",
            `${Math.max(0, Math.min(100, percentage))}%`
        );
    }
}

function initializeFocusMode() {
    const section = document.getElementById("focus");

    if (!section || section.dataset.focusEventsBound === "true") {
        return;
    }

    section.dataset.focusEventsBound = "true";

    document.querySelectorAll("[data-focus-mode]").forEach(button => {
        button.addEventListener("click", () => {
            setFocusMode(button.dataset.focusMode);
        });
    });

    document.getElementById("focusStartPause")
        ?.addEventListener("click", startFocusTimer);

    document.getElementById("focusReset")
        ?.addEventListener("click", resetFocusTimer);

    document.getElementById("focusApplyCustom")
        ?.addEventListener("click", applyCustomFocusDuration);

    document.getElementById("focusCustomMinutes")
        ?.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                applyCustomFocusDuration();
            }
        });

    // Restore the timer if a session was running before refresh.
    if (focusState.status === "running" && !focusState.endAt) {
        focusState.status = "idle";
        focusState.remainingMs = getFocusDuration();
    }

    renderFocusMode();

    // Check time periodically. Timestamp keeps it accurate
    // even when the browser temporarily suspends this interval.
    setInterval(updateFocusTimer, 250);

    updateFocusTimer();
}
function initializeApp() {
    const hasSavedData = loadData();

    if (!hasSavedData || studyTasks.length === 0) {
        studyTasks = generateInitialTasks();
    }

    studyTasks = studyTasks.map((task, index) => ({
        ...task,
        id: task.id || createTaskId(
            task.day || Math.floor(index / 3) + 1,
            (index % 3) + 1
        ),
        completed: Boolean(task.completed),
        completedAt: task.completedAt || null
    }));

    applyTheme(selectedTheme);

    if (appContainer) {
        appContainer.classList.toggle("sidebar-collapsed", sidebarCollapsed);
    }

    updateSidebarToggle();
    updateWelcomeSection();
    setupDaySelector();
    renderSubjects();
    renderDay();
    renderTodayTasks();
    updateProgress();
    initializeFocusMode();
    saveData();

    if (!appMessage?.textContent) {
        showAppMessage(
            "Welcome! Your planner is ready. Changes are saved in this browser."
        );
    }
}

// Start directly on the dashboard.
initializeApp();
