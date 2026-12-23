/* =========================================================
   SCHOOL OS 2.6
   Main application logic
   ========================================================= */

(() => {
    "use strict";

    /* =====================================================
       1. CONSTANTS AND DEFAULT DATA
    ===================================================== */

    const STORAGE_KEY = "schoolOS_26_data";

    const DAYS = [
        "Понедельник",
        "Вторник",
        "Среда",
        "Четверг",
        "Пятница"
    ];

    const DAY_SHORT = ["ПН", "ВТ", "СР", "ЧТ", "ПТ"];

    const SUBJECTS = [
        "Английский язык",
        "Кембридж",
        "Геометрия",
        "Основы дизайна",
        "Русский язык",
        "Литература",
        "История",
        "Алгебра",
        "Химия",
        "Биология",
        "География",
        "Физика",
        "Теория вероятности",
        "Обществознание",
        "Информатика",
        "ОБЗР",
        "Теннис",
        "Физкультура",
        "Музыка",
        "Технология ИКТ"
    ];

    const GRADE_TYPES = [
        "Контрольная",
        "Самостоятельная",
        "Домашняя работа",
        "Ответ на уроке",
        "Тест",
        "Другое"
    ];

    const THEMES = {
        purple: {
            name: "Фиолетовая",
            color: "#8B5CF6"
        },
        blue: {
            name: "Синяя",
            color: "#3B82F6"
        },
        cyan: {
            name: "Голубая",
            color: "#06B6D4"
        },
        green: {
            name: "Зелёная",
            color: "#22C55E"
        },
        red: {
            name: "Красная",
            color: "#EF4444"
        },
        orange: {
            name: "Оранжевая",
            color: "#F97316"
        },
        pink: {
            name: "Розовая",
            color: "#EC4899"
        }
    };

    const DEFAULT_SCHEDULE = [
        [
            "Английский язык",
            "Кембридж",
            "Геометрия",
            "Основы дизайна",
            "Русский язык",
            "Литература",
            "История"
        ],
        [
            "Алгебра",
            "Химия",
            "Биология",
            "География",
            "Физика",
            "Теория вероятности",
            "Обществознание"
        ],
        [
            "Алгебра",
            "Английский язык",
            "Русский язык",
            "Литература",
            "Информатика",
            "ОБЗР",
            "История"
        ],
        [
            "Биология",
            "Геометрия",
            "География",
            "История",
            "Химия",
            "Кембридж",
            "Теннис"
        ],
        [
            "Физкультура",
            "Русский язык",
            "Физика",
            "Алгебра",
            "Английский язык",
            "Музыка",
            "Технология ИКТ"
        ]
    ];

    const ACHIEVEMENTS = [
        {
            id: "first-grade",
            title: "Первая оценка",
            description: "Добавь свою первую оценку.",
            icon: "✎",
            condition: grades => grades.length >= 1,
            progress: grades => Math.min(grades.length, 1),
            target: 1
        },
        {
            id: "ten-grades",
            title: "Начало пути",
            description: "Собери 10 оценок.",
            icon: "📚",
            condition: grades => grades.length >= 10,
            progress: grades => Math.min(grades.length, 10),
            target: 10
        },
        {
            id: "average-45",
            title: "Отличник",
            description: "Достигни среднего балла 4,5.",
            icon: "⭐",
            condition: grades => grades.length > 0 &&
                getAverage(grades) >= 4.5,
            progress: grades => {
                if (!grades.length) return 0;
                return Math.min(getAverage(grades), 4.5);
            },
            target: 4.5
        },
        {
            id: "fifty-grades",
            title: "Мастер учёбы",
            description: "Добавь 50 оценок.",
            icon: "🎓",
            condition: grades => grades.length >= 50,
            progress: grades => Math.min(grades.length, 50),
            target: 50
        },
        {
            id: "hundred-grades",
            title: "Легенда",
            description: "Добавь 100 оценок.",
            icon: "🏆",
            condition: grades => grades.length >= 100,
            progress: grades => Math.min(grades.length, 100),
            target: 100
        }
    ];

    const DEFAULT_DATA = {
        profile: null,

        grades: [],

        schedule: DEFAULT_SCHEDULE.map(day => [...day]),

        settings: {
            theme: "purple",
            appearance: "dark",
            ratingView: "semicircle",
            notificationsEnabled: false,
            installPromptShown: false
        },

        achievements: [],

        notifications: [],

        lastWeeklyReport: null
    };


    /* =====================================================
       2. APPLICATION STATE
    ===================================================== */

    let data = loadData();

    let currentPage = "home";
    let selectedDay = getTodayDay();
    let editingGradeId = null;
    let confirmationCallback = null;
    let deferredInstallPrompt = null;
    let chartResizeObserver = null;


    /* =====================================================
       3. DOM HELPERS
    ===================================================== */

    const $ = (selector, parent = document) =>
        parent.querySelector(selector);

    const $$ = (selector, parent = document) =>
        Array.from(parent.querySelectorAll(selector));

    function getElement(id) {
        return document.getElementById(id);
    }

    function showElement(element) {
        if (element) element.classList.remove("hidden");
    }

    function hideElement(element) {
        if (element) element.classList.add("hidden");
    }

    function setText(id, value) {
        const element = getElement(id);
        if (element) element.textContent = value;
    }

    function escapeHTML(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function createId() {
        if (window.crypto && crypto.randomUUID) {
            return crypto.randomUUID();
        }

        return "id-" + Date.now() + "-" +
            Math.random().toString(16).slice(2);
    }

    function todayISO() {
        const now = new Date();
        const local = new Date(
            now.getTime() - now.getTimezoneOffset() * 60000
        );

        return local.toISOString().slice(0, 10);
    }

    function formatDate(dateString, options = {}) {
        if (!dateString) return "—";

        const date = new Date(dateString + "T12:00:00");

        if (Number.isNaN(date.getTime())) return "—";

        return new Intl.DateTimeFormat("ru-RU", {
            day: "numeric",
            month: "long",
            ...options
        }).format(date);
    }

    function getTodayDay() {
        const day = new Date().getDay();

        if (day === 0) return 0;
        if (day === 6) return 0;

        return day - 1;
    }

    function getMonday(date = new Date()) {
        const result = new Date(date);
        const day = result.getDay();
        const difference = day === 0 ? -6 : 1 - day;

        result.setDate(result.getDate() + difference);
        result.setHours(0, 0, 0, 0);

        return result;
    }

    function formatNumber(number, digits = 2) {
        return Number(number).toFixed(digits).replace(".", ",");
    }


    /* =====================================================
       4. STORAGE
    ===================================================== */

    function loadData() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);

            if (!saved) {
                return structuredCloneSafe(DEFAULT_DATA);
            }

            const parsed = JSON.parse(saved);

            return {
                ...structuredCloneSafe(DEFAULT_DATA),
                ...parsed,

                profile: parsed.profile || null,

                grades: Array.isArray(parsed.grades)
                    ? parsed.grades
                    : [],

                schedule: normalizeSchedule(parsed.schedule),

                settings: {
                    ...DEFAULT_DATA.settings,
                    ...(parsed.settings || {})
                },

                achievements: Array.isArray(parsed.achievements)
                    ? parsed.achievements
                    : [],

                notifications: Array.isArray(parsed.notifications)
                    ? parsed.notifications
                    : []
            };

        } catch (error) {
            console.error("Ошибка загрузки данных:", error);
            return structuredCloneSafe(DEFAULT_DATA);
        }
    }

    function structuredCloneSafe(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function normalizeSchedule(schedule) {
        if (
            !Array.isArray(schedule) ||
            schedule.length !== 5
        ) {
            return DEFAULT_SCHEDULE.map(day => [...day]);
        }

        return schedule.map((day, index) => {
            if (!Array.isArray(day) || day.length !== 7) {
                return [...DEFAULT_SCHEDULE[index]];
            }

            return day.map(subject =>
                SUBJECTS.includes(subject) ? subject : "Другое"
            );
        });
    }

    function saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            return true;
        } catch (error) {
            console.error("Ошибка сохранения:", error);
            showToast(
                "Не удалось сохранить данные. Возможно, память браузера заполнена.",
                "error"
            );
            return false;
        }
    }


    /* =====================================================
       5. TOASTS AND NOTIFICATIONS
    ===================================================== */

    function showToast(message, type = "success", duration = 3000) {
        const container = getElement("toast-container");
        if (!container) return;

        const toast = document.createElement("div");
        toast.className = `toast toast-${type}`;
        toast.textContent = message;

        container.appendChild(toast);

        requestAnimationFrame(() => {
            toast.classList.add("show");
        });

        window.setTimeout(() => {
            toast.classList.remove("show");

            window.setTimeout(() => {
                toast.remove();
            }, 300);
        }, duration);
    }

    function addNotification(title, message, type = "info") {
        const notification = {
            id: createId(),
            title,
            message,
            type,
            date: new Date().toISOString(),
            read: false
        };

        data.notifications.unshift(notification);
        data.notifications = data.notifications.slice(0, 100);

        saveData();
        renderNotificationIndicator();

        if (
            data.settings.notificationsEnabled &&
            "Notification" in window &&
            Notification.permission === "granted"
        ) {
            try {
                new Notification(title, {
                    body: message,
                    icon: "icon-192.png",
                    tag: notification.id
                });
            } catch (error) {
                console.warn("Системное уведомление недоступно:", error);
            }
        }
    }

    function renderNotificationIndicator() {
        const unread = data.notifications.filter(item => !item.read).length;
        const indicator = getElement("notification-indicator");

        if (!indicator) return;

        indicator.classList.toggle("hidden", unread === 0);
        indicator.textContent = unread > 9 ? "9+" : String(unread);
    }

    function renderNotifications() {
        const container = getElement("notifications-list");
        if (!container) return;

        if (!data.notifications.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">♧</div>
                    <h3>Пока тихо</h3>
                    <p>Здесь появятся уведомления приложения.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = data.notifications.map(item => `
            <article class="notification-card ${item.read ? "read" : "unread"}">
                <div class="notification-card-icon">
                    ${item.type === "achievement" ? "🏆" : "♧"}
                </div>

                <div class="notification-card-content">
                    <strong>${escapeHTML(item.title)}</strong>
                    <p>${escapeHTML(item.message)}</p>
                    <span>${formatDate(item.date.slice(0, 10))}</span>
                </div>
            </article>
        `).join("");
    }

    function openNotifications() {
        data.notifications.forEach(item => {
            item.read = true;
        });

        saveData();
        renderNotificationIndicator();
        renderNotifications();
        navigateTo("notifications");
    }


    /* =====================================================
       6. NAVIGATION
    ===================================================== */

    const PAGE_IDS = {
        home: "home-page",
        grades: "grades-page",
        performance: "performance-page",
        profile: "profile-page",
        settings: "settings-page",
        achievements: "achievements-page",
        schedule: "schedule-editor-page",
        backup: "backup-page",
        notifications: "notifications-page",
        "weekly-report": "weekly-report-page",
        "whats-new": "whats-new-page",
        about: "about-page"
    };

    function navigateTo(pageName) {
        const pageId = PAGE_IDS[pageName];

        if (!pageId) {
            console.warn("Неизвестная страница:", pageName);
            return;
        }

        const target = getElement(pageId);
        if (!target) return;

        currentPage = pageName;

        $$(".page").forEach(page => {
            page.classList.remove("active");
            page.classList.add("hidden");
        });

        target.classList.remove("hidden");
        target.classList.add("active");

        $$(".nav-item").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.page === pageName
            );
        });

        closeMenu();

        if (pageName === "grades") {
            renderGrades();
        }

        if (pageName === "performance") {
            renderPerformance();
        }

        if (pageName === "profile") {
            renderProfile();
        }

        if (pageName === "settings") {
            renderSettings();
        }

        if (pageName === "achievements") {
            renderAchievements();
        }

        if (pageName === "schedule") {
            renderScheduleEditor();
        }

        if (pageName === "notifications") {
            renderNotifications();
        }

        if (pageName === "weekly-report") {
            renderWeeklyReport();
        }

        if (pageName === "home") {
            renderSchedule();
        }

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    function openMenu() {
        showElement(getElement("menu-overlay"));
        getElement("side-menu")?.classList.add("open");
    }

    function closeMenu() {
        hideElement(getElement("menu-overlay"));
        getElement("side-menu")?.classList.remove("open");
    }


    /* =====================================================
       7. PROFILE AND REGISTRATION
    ===================================================== */

    function getProfileInitials() {
        if (!data.profile) return "U";

        const first = data.profile.firstName?.trim()?.[0] || "";
        const last = data.profile.lastName?.trim()?.[0] || "";

        return (first + last).toUpperCase() || "U";
    }

    function getFullName() {
        if (!data.profile) return "Пользователь";

        return [
            data.profile.firstName,
            data.profile.lastName
        ].filter(Boolean).join(" ");
    }

    function renderProfile() {
        if (!data.profile) return;

        const profile = data.profile;
        const fullName = getFullName();
        const initials = getProfileInitials();
        const classText = `${profile.class} класс`;

        setText("profile-full-name", fullName);
        setText("profile-class", classText);
        setText("profile-first-name", profile.firstName);
        setText("profile-last-name", profile.lastName);
        setText("profile-grade", classText);
        setText("profile-school-year", profile.schoolYear);
        setText("profile-specialization", profile.specialization);

        setText("header-avatar", initials);
        setText("menu-avatar", initials);
        setText("profile-avatar", initials);

        setText("menu-user-name", fullName);
        setText("menu-user-class", classText);
    }

    function completeRegistration(formData) {
        data.profile = {
            firstName: formData.get("firstName").trim(),
            lastName: formData.get("lastName").trim(),
            class: formData.get("class"),
            schoolYear: formData.get("schoolYear"),
            specialization: formData.get("specialization")
        };

        saveData();

        hideElement(getElement("welcome-screen"));
        hideElement(getElement("registration-screen"));
        showElement(getElement("app"));

        renderAll();

        addNotification(
            "Добро пожаловать в School OS!",
            "Твой профиль успешно создан.",
            "info"
        );

        if (!data.settings.installPromptShown) {
            data.settings.installPromptShown = true;
            saveData();

            window.setTimeout(() => {
                showModal("install-modal");
            }, 500);
        }

        showToast("Профиль успешно создан!");
    }

    function showProfileEditModal() {
        if (!data.profile) return;

        getElement("edit-first-name").value = data.profile.firstName;
        getElement("edit-last-name").value = data.profile.lastName;
        getElement("edit-class").value = data.profile.class;
        getElement("edit-school-year").value = data.profile.schoolYear;
        getElement("edit-specialization").value =
            data.profile.specialization;

        showModal("profile-modal");
    }

    function saveProfileEdit(formData) {
        data.profile = {
            firstName: formData.get("firstName").trim(),
            lastName: formData.get("lastName").trim(),
            class: formData.get("class"),
            schoolYear: formData.get("schoolYear"),
            specialization: formData.get("specialization")
        };

        saveData();
        renderProfile();
        closeModal("profile-modal");

        showToast("Профиль обновлён");
        addNotification(
            "Профиль изменён",
            "Личные данные были обновлены.",
            "info"
        );
    }


    /* =====================================================
       8. SCHEDULE
    ===================================================== */

    function renderHomeDate() {
        const date = new Intl.DateTimeFormat("ru-RU", {
            weekday: "long",
            day: "numeric",
            month: "long"
        }).format(new Date());

        setText(
            "home-date",
            date.charAt(0).toUpperCase() + date.slice(1)
        );
    }

    function renderDaySelector() {
        $$(".day-button").forEach(button => {
            const day = Number(button.dataset.day);

            button.classList.toggle("active", day === selectedDay);

            if (day === getTodayDay()) {
                button.classList.add("today");
            } else {
                button.classList.remove("today");
            }
        });
    }

    function renderSchedule() {
        const container = getElement("schedule-list");
        if (!container) return;

        const lessons = data.schedule[selectedDay] || [];

        setText("schedule-day-title", DAYS[selectedDay]);
        setText("schedule-day-subtitle", "7 уроков");

        renderDaySelector();

        container.innerHTML = "";

        lessons.forEach((subject, index) => {
            if (index === 6) {
                const breakCard = document.createElement("div");
                breakCard.className = "break-card";
                breakCard.innerHTML = `
                    <div class="break-card-icon">☀</div>
                    <div>
                        <strong>Прогулка / обед</strong>
                        <span>Перерыв после шестого урока</span>
                    </div>
                `;

                container.appendChild(breakCard);
            }

            const lesson = document.createElement("article");
            lesson.className = "lesson-card";

            lesson.innerHTML = `
                <div class="lesson-number">${index + 1}</div>
                <div class="lesson-information">
                    <strong>${escapeHTML(subject)}</strong>
                    <span>${index + 1}-й урок</span>
                </div>
                <div class="lesson-indicator"></div>
            `;

            container.appendChild(lesson);
        });
    }

    function renderScheduleEditor() {
        const container = getElement("schedule-editor-content");
        if (!container) return;

        container.innerHTML = data.schedule.map((day, dayIndex) => `
            <div class="schedule-editor-day" data-editor-day="${dayIndex}">
                <h3>${DAYS[dayIndex]}</h3>

                ${day.map((subject, lessonIndex) => `
                    <div class="schedule-editor-row">
                        <label for="schedule-${dayIndex}-${lessonIndex}">
                            ${lessonIndex + 1}-й урок
                        </label>

                        <select
                            id="schedule-${dayIndex}-${lessonIndex}"
                            data-schedule-day="${dayIndex}"
                            data-schedule-lesson="${lessonIndex}"
                        >
                            ${SUBJECTS.map(option => `
                                <option
                                    value="${escapeHTML(option)}"
                                    ${option === subject ? "selected" : ""}
                                >
                                    ${escapeHTML(option)}
                                </option>
                            `).join("")}
                        </select>
                    </div>

                    ${lessonIndex === 5 ? `
                        <div class="schedule-editor-break">
                            ☀ Прогулка / обед
                        </div>
                    ` : ""}
                `).join("")}
            </div>
        `).join("");
    }

    function saveScheduleEditor() {
        const selects = $$("[data-schedule-day][data-schedule-lesson]");

        selects.forEach(select => {
            const day = Number(select.dataset.scheduleDay);
            const lesson = Number(select.dataset.scheduleLesson);

            if (
                Number.isInteger(day) &&
                Number.isInteger(lesson) &&
                data.schedule[day]
            ) {
                data.schedule[day][lesson] = select.value;
            }
        });

        saveData();
        renderSchedule();
        showToast("Расписание сохранено");

        addNotification(
            "Расписание изменено",
            "Изменения в расписании сохранены.",
            "info"
        );
    }

    function resetSchedule() {
        data.schedule = DEFAULT_SCHEDULE.map(day => [...day]);

        saveData();
        renderScheduleEditor();
        renderSchedule();

        showToast("Исходное расписание восстановлено");
    }


    /* =====================================================
       9. GRADES
    ===================================================== */

    function getAverage(grades = data.grades) {
        if (!grades.length) return 0;

        const total = grades.reduce(
            (sum, grade) => sum + Number(grade.value),
            0
        );

        return total / grades.length;
    }

    function getSubjectGrades(subject) {
        return data.grades.filter(grade => grade.subject === subject);
    }

    function populateSubjectSelects() {
        const gradeSubject = getElement("grade-subject");
        const filter = getElement("grade-subject-filter");

        if (gradeSubject) {
            const current = gradeSubject.value;

            gradeSubject.innerHTML = `
                <option value="">Выбрать предмет</option>
                ${SUBJECTS.map(subject => `
                    <option value="${escapeHTML(subject)}">
                        ${escapeHTML(subject)}
                    </option>
                `).join("")}
            `;

            if (current) gradeSubject.value = current;
        }

        if (filter) {
            const current = filter.value || "all";

            filter.innerHTML = `
                <option value="all">Все предметы</option>
                ${SUBJECTS.map(subject => `
                    <option value="${escapeHTML(subject)}">
                        ${escapeHTML(subject)}
                    </option>
                `).join("")}
            `;

            filter.value = current;
        }
    }

    function getFilteredGrades() {
        const subject = getElement("grade-subject-filter")?.value || "all";
        const type = getElement("grade-type-filter")?.value || "all";

        return [...data.grades]
            .filter(grade => subject === "all" || grade.subject === subject)
            .filter(grade => type === "all" || grade.type === type)
            .sort((a, b) => b.date.localeCompare(a.date));
    }

    function renderGrades() {
        populateSubjectSelects();

        const average = getAverage();

        setText(
            "grades-average",
            data.grades.length ? formatNumber(average) : "—"
        );

        const container = getElement("grades-list");
        if (!container) return;

        const grades = getFilteredGrades();

        if (!grades.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">✎</div>
                    <h3>${data.grades.length ? "Ничего не найдено" : "Пока нет оценок"}</h3>
                    <p>${data.grades.length
                        ? "Попробуй изменить фильтры."
                        : "Добавь свою первую оценку."
                    }</p>
                </div>
            `;
            return;
        }

        container.innerHTML = grades.map(grade => `
            <article class="grade-card" data-grade-card="${escapeHTML(grade.id)}">

                <div class="grade-card-value grade-value-${grade.value}">
                    ${grade.value}
                </div>

                <div class="grade-card-information">
                    <strong>${escapeHTML(grade.subject)}</strong>
                    <span>${escapeHTML(grade.type)}</span>
                    <small>
                        ${formatDate(grade.date)}
                        ${grade.comment
                            ? ` · ${escapeHTML(grade.comment)}`
                            : ""
                        }
                    </small>
                </div>

                <div class="grade-card-actions">
                    <button
                        type="button"
                        class="grade-edit-button"
                        data-grade-edit="${escapeHTML(grade.id)}"
                        aria-label="Редактировать оценку"
                        title="Редактировать"
                    >✎</button>

                    <button
                        type="button"
                        class="grade-delete-button"
                        data-grade-delete="${escapeHTML(grade.id)}"
                        aria-label="Удалить оценку"
                        title="Удалить"
                    >×</button>
                </div>

            </article>
        `).join("");
    }

    function openGradeModal(gradeId = null) {
        const form = getElement("grade-form");
        if (!form) return;

        form.reset();

        editingGradeId = gradeId;
        populateSubjectSelects();

        const grade = gradeId
            ? data.grades.find(item => item.id === gradeId)
            : null;

        setText(
            "grade-modal-title",
            grade ? "Изменить оценку" : "Новая оценка"
        );

        getElement("grade-id").value = grade?.id || "";
        getElement("grade-date").value = grade?.date || todayISO();
        getElement("grade-type").value = grade?.type || "Контрольная";
        getElement("grade-comment").value = grade?.comment || "";
        getElement("grade-subject").value = grade?.subject || "";
        getElement("grade-value").value = grade?.value || "";

        $$(".grade-choice").forEach(button => {
            button.classList.toggle(
                "selected",
                Number(button.dataset.grade) === Number(grade?.value)
            );
        });

        showModal("grade-modal");
    }

    function saveGrade(formData) {
        const subject = getElement("grade-subject").value;
        const value = Number(getElement("grade-value").value);
        const date = getElement("grade-date").value;
        const type = getElement("grade-type").value;
        const comment = getElement("grade-comment").value.trim();

        if (!subject || !SUBJECTS.includes(subject)) {
            showToast("Выбери предмет", "error");
            return;
        }

        if (!Number.isInteger(value) || value < 1 || value > 5) {
            showToast("Выбери оценку от 1 до 5", "error");
            return;
        }

        if (!date) {
            showToast("Укажи дату оценки", "error");
            return;
        }

        if (!GRADE_TYPES.includes(type)) {
            showToast("Выбери тип работы", "error");
            return;
        }

        const isEditing = Boolean(editingGradeId);

        if (isEditing) {
            const index = data.grades.findIndex(
                item => item.id === editingGradeId
            );

            if (index === -1) return;

            data.grades[index] = {
                ...data.grades[index],
                subject,
                value,
                date,
                type,
                comment
            };

        } else {
            data.grades.push({
                id: createId(),
                subject,
                value,
                date,
                type,
                comment,
                createdAt: new Date().toISOString()
            });
        }

        saveData();
        closeModal("grade-modal");

        renderGrades();
        renderPerformance();
        checkAchievements();

        showToast(isEditing ? "Оценка обновлена" : "Оценка добавлена");

        addNotification(
            isEditing ? "Оценка изменена" : "Новая оценка",
            `${subject}: ${value}`,
            "grade"
        );

        editingGradeId = null;
    }

    function deleteGrade(gradeId) {
        const grade = data.grades.find(item => item.id === gradeId);
        if (!grade) return;

        showConfirmation(
            "Удалить оценку?",
            `Оценка ${grade.value} по предмету «${grade.subject}» будет удалена.`,
            () => {
                data.grades = data.grades.filter(
                    item => item.id !== gradeId
                );

                saveData();
                renderGrades();
                renderPerformance();
                renderAchievements();

                showToast("Оценка удалена");
            }
        );
    }


    /* =====================================================
       10. PERFORMANCE RATING
    ===================================================== */

    function getRatingColor(average) {
        if (!data.grades.length) return "var(--text-muted, #777777)";

        if (average >= 4.5) return "#15803D";
        if (average >= 3.6) return "#86C96B";
        if (average >= 2.6) return "#F59E0B";
        if (average >= 2.0) return "#EF4444";

        return "var(--text-muted, #777777)";
    }

    function updateRating() {
        const average = getAverage();
        const hasGrades = data.grades.length > 0;

        const number = getElement("rating-number");
        const progress = getElement("rating-progress");
        const averageLabel = getElement("rating-average");

        const ratingText = hasGrades
            ? formatNumber(average)
            : "—";

        if (number) {
            number.textContent = ratingText;
        }

        if (averageLabel) {
            averageLabel.textContent = hasGrades
                ? `${formatNumber(average)} / 5.00`
                : "— / 5.00";
        }

        const pathLength = 392.7;
        const ratio = hasGrades
            ? Math.max(0, Math.min(1, (average - 1) / 4))
            : 0;

        if (progress) {
            progress.style.strokeDasharray = String(pathLength);
            progress.style.strokeDashoffset =
                String(pathLength * (1 - ratio));

            progress.style.stroke = getRatingColor(average);
        }

        if (number) {
            number.style.fill = getRatingColor(average);
        }

        const horizontalValue = getElement("horizontal-rating-value");
        const horizontalFill = getElement("horizontal-rating-fill");

        if (horizontalValue) {
            horizontalValue.textContent = hasGrades
                ? formatNumber(average)
                : "—";
        }

        if (horizontalFill) {
            horizontalFill.style.width = `${ratio * 100}%`;
            horizontalFill.style.background = getRatingColor(average);
        }
    }

    function setRatingView(view) {
        const validView = view === "horizontal"
            ? "horizontal"
            : "semicircle";

        data.settings.ratingView = validView;
        saveData();

        const semicircle = getElement("rating-semicircle");
        const horizontal = getElement("horizontal-rating");

        if (semicircle) {
            semicircle.classList.toggle(
                "hidden",
                validView !== "semicircle"
            );
        }

        if (horizontal) {
            horizontal.classList.toggle(
                "hidden",
                validView !== "horizontal"
            );
        }

        $$(".rating-view-button").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.ratingView === validView
            );
        });

        const defaultSelect = getElement("default-rating-view");
        if (defaultSelect) {
            defaultSelect.value = validView;
        }
    }

    function renderSubjectStatistics() {
        const container = getElement("subject-statistics");
        if (!container) return;

        const statistics = SUBJECTS
            .map(subject => {
                const grades = getSubjectGrades(subject);

                if (!grades.length) return null;

                const average = getAverage(grades);

                return {
                    subject,
                    count: grades.length,
                    average
                };
            })
            .filter(Boolean)
            .sort((a, b) => b.average - a.average);

        if (!statistics.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>Статистика появится после добавления оценок.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = statistics.map(item => `
            <div class="subject-stat-card">
                <div class="subject-stat-info">
                    <strong>${escapeHTML(item.subject)}</strong>
                    <span>${item.count} ${
                        item.count === 1 ? "оценка" :
                        item.count < 5 ? "оценки" : "оценок"
                    }</span>
                </div>

                <strong
                    class="subject-stat-average"
                    style="color:${getRatingColor(item.average)}"
                >
                    ${formatNumber(item.average)}
                </strong>
            </div>
        `).join("");
    }

    function renderPerformance() {
        updateRating();
        setRatingView(data.settings.ratingView);
        renderSubjectStatistics();
        drawPerformanceChart();
    }


    /* =====================================================
       11. PERFORMANCE CHART
    ===================================================== */

    function getChartData() {
        const sorted = [...data.grades].sort(
            (a, b) => a.date.localeCompare(b.date)
        );

        if (!sorted.length) return [];

        const grouped = new Map();

        sorted.forEach(grade => {
            if (!grouped.has(grade.date)) {
                grouped.set(grade.date, []);
            }

            grouped.get(grade.date).push(Number(grade.value));
        });

        let runningTotal = 0;
        let runningCount = 0;

        return Array.from(grouped.entries()).map(([date, values]) => {
            values.forEach(value => {
                runningTotal += value;
                runningCount++;
            });

            return {
                date,
                average: runningTotal / runningCount
            };
        });
    }

    function drawPerformanceChart() {
        const canvas = getElement("performance-chart");
        if (!canvas) return;

        const context = canvas.getContext("2d");
        if (!context) return;

        const rect = canvas.getBoundingClientRect();
        const width = Math.max(rect.width, 280);
        const height = Math.max(rect.height, 180);
        const ratio = window.devicePixelRatio || 1;

        canvas.width = width * ratio;
        canvas.height = height * ratio;

        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, width, height);

        const styles = getComputedStyle(document.documentElement);

        const textColor =
            styles.getPropertyValue("--text-muted").trim() || "#999999";

        const lineColor =
            styles.getPropertyValue("--accent").trim() || "#8B5CF6";

        const gridColor =
            styles.getPropertyValue("--border-color").trim() || "rgba(150,150,150,.2)";

        const left = 38;
        const right = width - 14;
        const top = 18;
        const bottom = height - 30;
        const chartHeight = bottom - top;
        const chartWidth = right - left;

        context.font = "11px sans-serif";
        context.fillStyle = textColor;
        context.strokeStyle = gridColor;
        context.lineWidth = 1;

        [1, 2, 3, 4, 5].forEach(value => {
            const y = bottom - ((value - 1) / 4) * chartHeight;

            context.beginPath();
            context.moveTo(left, y);
            context.lineTo(right, y);
            context.stroke();

            context.fillText(String(value), 10, y + 4);
        });

        const points = getChartData();

        if (!points.length) {
            context.fillStyle = textColor;
            context.textAlign = "center";
            context.font = "13px sans-serif";
            context.fillText(
                "Добавь оценки, чтобы увидеть динамику",
                width / 2,
                height / 2
            );
            context.textAlign = "start";
            return;
        }

        const visiblePoints = points.slice(-12);

        const coordinates = visiblePoints.map((item, index) => {
            const x = visiblePoints.length === 1
                ? left + chartWidth / 2
                : left + (index / (visiblePoints.length - 1)) * chartWidth;

            const y = bottom -
                ((item.average - 1) / 4) * chartHeight;

            return { x, y, ...item };
        });

        if (coordinates.length > 1) {
            const gradient = context.createLinearGradient(
                0,
                top,
                0,
                bottom
            );

            gradient.addColorStop(0, "rgba(139,92,246,0.22)");
            gradient.addColorStop(1, "rgba(139,92,246,0.01)");

            context.beginPath();
            context.moveTo(coordinates[0].x, bottom);

            coordinates.forEach(point => {
                context.lineTo(point.x, point.y);
            });

            context.lineTo(
                coordinates[coordinates.length - 1].x,
                bottom
            );

            context.closePath();
            context.fillStyle = gradient;
            context.fill();
        }

        context.beginPath();

        coordinates.forEach((point, index) => {
            if (index === 0) {
                context.moveTo(point.x, point.y);
            } else {
                context.lineTo(point.x, point.y);
            }
        });

        context.strokeStyle = lineColor;
        context.lineWidth = 2.5;
        context.lineJoin = "round";
        context.lineCap = "round";
        context.stroke();

        coordinates.forEach(point => {
            context.beginPath();
            context.arc(point.x, point.y, 4, 0, Math.PI * 2);
            context.fillStyle = lineColor;
            context.fill();

            context.beginPath();
            context.arc(point.x, point.y, 2, 0, Math.PI * 2);
            context.fillStyle = "#FFFFFF";
            context.fill();
        });

        context.fillStyle = textColor;
        context.font = "10px sans-serif";

        const firstDate = visiblePoints[0].date;
        const lastDate = visiblePoints[visiblePoints.length - 1].date;

        context.fillText(
            formatDate(firstDate, { month: "short" }),
            left,
            height - 8
        );

        const lastLabel = formatDate(lastDate, { month: "short" });
        const labelWidth = context.measureText(lastLabel).width;

        context.fillText(
            lastLabel,
            right - labelWidth,
            height - 8
        );
    }


    /* =====================================================
       12. ACHIEVEMENTS
    ===================================================== */

    function checkAchievements() {
        const unlocked = new Set(data.achievements);

        ACHIEVEMENTS.forEach(achievement => {
            if (
                !unlocked.has(achievement.id) &&
                achievement.condition(data.grades)
            ) {
                data.achievements.push(achievement.id);
                unlocked.add(achievement.id);

                showAchievementPopup(achievement);

                addNotification(
                    "Новое достижение!",
                    achievement.title,
                    "achievement"
                );
            }
        });

        saveData();
        renderAchievements();
    }

    function showAchievementPopup(achievement) {
        const popup = getElement("achievement-popup");
        if (!popup) return;

        setText("achievement-popup-title", achievement.title);
        setText(
            "achievement-popup-description",
            achievement.description
        );

        showElement(popup);

        window.clearTimeout(showAchievementPopup.timer);

        showAchievementPopup.timer = window.setTimeout(() => {
            hideElement(popup);
        }, 6000);
    }

    function renderAchievements() {
        const container = getElement("achievements-list");
        if (!container) return;

        const unlocked = new Set(data.achievements);
        const unlockedCount = ACHIEVEMENTS.filter(
            item => unlocked.has(item.id)
        ).length;

        setText(
            "achievements-count",
            `${unlockedCount} / ${ACHIEVEMENTS.length}`
        );

        const progress = getElement("achievements-progress");

        if (progress) {
            progress.style.width =
                `${(unlockedCount / ACHIEVEMENTS.length) * 100}%`;
        }

        container.innerHTML = ACHIEVEMENTS.map(achievement => {
            const isUnlocked = unlocked.has(achievement.id);
            const currentProgress = achievement.progress(data.grades);
            const percent = Math.min(
                100,
                (currentProgress / achievement.target) * 100
            );

            return `
                <article class="achievement-card ${isUnlocked ? "unlocked" : "locked"}">

                    <div class="achievement-icon">
                        ${achievement.icon}
                    </div>

                    <div class="achievement-information">
                        <strong>${escapeHTML(achievement.title)}</strong>
                        <p>${escapeHTML(achievement.description)}</p>

                        <div class="achievement-card-progress">
                            <div class="achievement-progress-track">
                                <div style="width:${percent}%"></div>
                            </div>

                            <span>
                                ${isUnlocked
                                    ? "Открыто"
                                    : `${formatNumber(currentProgress, 0)} / ${achievement.target}`
                                }
                            </span>
                        </div>
                    </div>

                    <span class="achievement-status">
                        ${isUnlocked ? "✓" : "🔒"}
                    </span>

                </article>
            `;
        }).join("");
    }


    /* =====================================================
       13. SETTINGS AND THEMES
    ===================================================== */

    function applyTheme(themeName) {
        const theme = THEMES[themeName] ? themeName : "purple";

        data.settings.theme = theme;

        document.documentElement.dataset.theme = theme;
        document.body.dataset.theme = theme;

        const themeColor = THEMES[theme].color;

        const themeMeta = $('meta[name="theme-color"]');
        if (themeMeta) {
            themeMeta.setAttribute("content", themeColor);
        }

        $$(".theme-color-option").forEach(button => {
            button.classList.toggle(
                "selected",
                button.dataset.theme === theme
            );
        });

        setText("selected-theme-name", THEMES[theme].name);

        saveData();
    }

    function applyAppearance(mode) {
        const appearance = mode === "light" ? "light" : "dark";

        data.settings.appearance = appearance;

        document.documentElement.classList.toggle(
            "light-mode",
            appearance === "light"
        );

        document.body.classList.toggle(
            "light-mode",
            appearance === "light"
        );

        const select = getElement("appearance-mode");
        if (select) select.value = appearance;

        saveData();
    }

    function renderSettings() {
        const theme = data.settings.theme || "purple";

        $$(".theme-color-option").forEach(button => {
            button.classList.toggle(
                "selected",
                button.dataset.theme === theme
            );
        });

        setText(
            "selected-theme-name",
            THEMES[theme]?.name || "Фиолетовая"
        );

        const appearance = getElement("appearance-mode");
        if (appearance) {
            appearance.value = data.settings.appearance || "dark";
        }

        const ratingView = getElement("default-rating-view");
        if (ratingView) {
            ratingView.value = data.settings.ratingView || "semicircle";
        }

        updateNotificationSettings();
    }

    function updateNotificationSettings() {
        const status = getElement("notification-permission-status");
        const enableButton = getElement("enable-notifications");
        const settingsButton = getElement("open-notification-settings");

        if (!status || !enableButton) return;

        if (!("Notification" in window)) {
            status.textContent = "Не поддерживаются браузером";
            enableButton.textContent = "Недоступно";
            enableButton.disabled = true;
            hideElement(settingsButton);
            return;
        }

        const permission = Notification.permission;

        if (permission === "granted") {
            status.textContent = "Разрешены";
            enableButton.textContent = "Уведомления включены";
            enableButton.disabled = true;
            showElement(settingsButton);
        } else if (permission === "denied") {
            status.textContent = "Запрещены в настройках браузера";
            enableButton.textContent = "Как включить уведомления";
            enableButton.disabled = false;
            showElement(settingsButton);
        } else {
            status.textContent = "Не настроены";
            enableButton.textContent = "Включить уведомления";
            enableButton.disabled = false;
            hideElement(settingsButton);
        }
    }

    async function requestNotifications() {
        if (!("Notification" in window)) {
            showToast(
                "Этот браузер не поддерживает системные уведомления.",
                "error"
            );
            return;
        }

        if (!window.isSecureContext) {
            showToast(
                "Для уведомлений нужен защищённый HTTPS-сайт.",
                "error"
            );
            return;
        }

        try {
            const permission = await Notification.requestPermission();

            if (permission === "granted") {
                data.settings.notificationsEnabled = true;
                saveData();

                showToast("Системные уведомления включены");
                addNotification(
                    "Уведомления включены",
                    "Теперь School OS может отправлять системные уведомления.",
                    "info"
                );
            } else {
                data.settings.notificationsEnabled = false;
                saveData();

                showToast(
                    permission === "denied"
                        ? "Разрешение отклонено. Измени его в настройках браузера."
                        : "Уведомления пока не включены.",
                    "info"
                );
            }

        } catch (error) {
            console.error("Ошибка запроса уведомлений:", error);
            showToast("Не удалось запросить разрешение", "error");
        }

        updateNotificationSettings();
    }


    /* =====================================================
       14. MODALS AND CONFIRMATION
    ===================================================== */

    function showModal(id) {
        const modal = getElement(id);
        if (!modal) return;

        showElement(modal);
        document.body.classList.add("modal-open");
    }

    function closeModal(id) {
        const modal = getElement(id);
        if (!modal) return;

        hideElement(modal);

        if (!$(".modal-overlay:not(.hidden)")) {
            document.body.classList.remove("modal-open");
        }
    }

    function showConfirmation(title, message, callback) {
        setText("confirmation-title", title);
        setText("confirmation-message", message);

        confirmationCallback = callback;

        showModal("confirmation-modal");
    }

    function closeConfirmation() {
        closeModal("confirmation-modal");
        confirmationCallback = null;
    }

    function acceptConfirmation() {
        const callback = confirmationCallback;

        closeConfirmation();

        if (typeof callback === "function") {
            callback();
        }
    }


    /* =====================================================
       15. BACKUP AND RESTORE
    ===================================================== */

    function exportData() {
        const backup = {
            application: "School OS",
            version: "2.6.0",
            exportedAt: new Date().toISOString(),
            data
        };

        const blob = new Blob(
            [JSON.stringify(backup, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `school-os-backup-${todayISO()}.json`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);

        showToast("Резервная копия создана");
    }

    function importData() {
        const input = getElement("import-data-file");
        const file = input?.files?.[0];

        if (!file) {
            showToast("Сначала выбери JSON-файл", "error");
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            try {
                const parsed = JSON.parse(reader.result);
                const imported = parsed.data || parsed;

                if (
                    typeof imported !== "object" ||
                    imported === null ||
                    !Array.isArray(imported.grades)
                ) {
                    throw new Error("Некорректный формат резервной копии");
                }

                showConfirmation(
                    "Восстановить данные?",
                    "Текущие профиль, оценки и настройки будут заменены данными из файла.",
                    () => {
                        data = {
                            ...structuredCloneSafe(DEFAULT_DATA),
                            ...imported,

                            profile: imported.profile || null,
                            grades: Array.isArray(imported.grades)
                                ? imported.grades
                                : [],
                            schedule: normalizeSchedule(imported.schedule),

                            settings: {
                                ...DEFAULT_DATA.settings,
                                ...(imported.settings || {})
                            },

                            achievements: Array.isArray(imported.achievements)
                                ? imported.achievements
                                : [],

                            notifications: Array.isArray(imported.notifications)
                                ? imported.notifications
                                : []
                        };

                        saveData();

                        applyTheme(data.settings.theme);
                        applyAppearance(data.settings.appearance);

                        renderAll();

                        showToast("Данные восстановлены");

                        if (!data.profile) {
                            hideElement(getElement("app"));
                            showElement(getElement("welcome-screen"));
                        }
                    }
                );

            } catch (error) {
                console.error(error);
                showToast(
                    "Не удалось прочитать файл. Проверь JSON-копию.",
                    "error"
                );
            }
        };

        reader.onerror = () => {
            showToast("Ошибка чтения файла", "error");
        };

        reader.readAsText(file);
    }


    /* =====================================================
       16. WEEKLY REPORT
    ===================================================== */

    function getWeekGrades(offset = 0) {
        const monday = getMonday();
        monday.setDate(monday.getDate() + offset * 7);

        const sunday = new Date(monday);
        sunday.setDate(sunday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);

        return data.grades.filter(grade => {
            const date = new Date(grade.date + "T12:00:00");
            return date >= monday && date <= sunday;
        });
    }

    function renderWeeklyReport() {
        const container = getElement("weekly-report-content");
        if (!container) return;

        const currentGrades = getWeekGrades(0);
        const previousGrades = getWeekGrades(-1);

        const currentAverage = currentGrades.length
            ? getAverage(currentGrades)
            : 0;

        const previousAverage = previousGrades.length
            ? getAverage(previousGrades)
            : 0;

        const grouped = {};

        currentGrades.forEach(grade => {
            if (!grouped[grade.subject]) {
                grouped[grade.subject] = [];
            }

            grouped[grade.subject].push(Number(grade.value));
        });

        const subjects = Object.entries(grouped).map(([subject, values]) => ({
            subject,
            average: values.reduce((a, b) => a + b, 0) / values.length
        }));

        subjects.sort((a, b) => b.average - a.average);

        const bestSubject = subjects[0];
        const lowestSubject = subjects[subjects.length - 1];

        const difference = currentGrades.length && previousGrades.length
            ? currentAverage - previousAverage
            : null;

        const monday = getMonday();
        const sunday = new Date(monday);
        sunday.setDate(sunday.getDate() + 6);

        container.innerHTML = `
            <div class="weekly-report-card">
                <span class="card-label">ТЕКУЩАЯ НЕДЕЛЯ</span>
                <h2>
                    ${formatDate(monday.toISOString().slice(0, 10))}
                    —
                    ${formatDate(sunday.toISOString().slice(0, 10))}
                </h2>

                <div class="weekly-report-statistics">
                    <div>
                        <span>Оценок за неделю</span>
                        <strong>${currentGrades.length}</strong>
                    </div>

                    <div>
                        <span>Средний балл</span>
                        <strong>
                            ${currentGrades.length
                                ? formatNumber(currentAverage)
                                : "—"
                            }
                        </strong>
                    </div>

                    <div>
                        <span>Прошлая неделя</span>
                        <strong>
                            ${previousGrades.length
                                ? formatNumber(previousAverage)
                                : "—"
                            }
                        </strong>
                    </div>
                </div>

                <div class="weekly-report-comparison">
                    ${
                        difference === null
                            ? "Для сравнения нужно иметь оценки за обе недели."
                            : difference > 0
                                ? `Средний балл вырос на ${formatNumber(difference)}.`
                                : difference < 0
                                    ? `Средний балл снизился на ${formatNumber(Math.abs(difference))}.`
                                    : "Средний балл не изменился."
                    }
                </div>
            </div>

            <div class="weekly-report-card">
                <h2>Результаты по предметам</h2>

                ${
                    subjects.length
                        ? subjects.map(item => `
                            <div class="subject-stat-card">
                                <span>${escapeHTML(item.subject)}</span>
                                <strong style="color:${getRatingColor(item.average)}">
                                    ${formatNumber(item.average)}
                                </strong>
                            </div>
                        `).join("")
                        : `<p>На этой неделе оценок пока нет.</p>`
                }
            </div>

            <div class="weekly-report-card">
                <h2>Итоги</h2>

                <p>
                    Лучший предмет:
                    <strong>
                        ${bestSubject
                            ? escapeHTML(bestSubject.subject)
                            : "Пока нет данных"
                        }
                    </strong>
                </p>

                <p>
                    Предмет для внимания:
                    <strong>
                        ${lowestSubject && subjects.length > 1
                            ? escapeHTML(lowestSubject.subject)
                            : "Пока недостаточно данных"
                        }
                    </strong>
                </p>
            </div>
        `;
    }


    /* =====================================================
       17. INSTALLATION / PWA
    ===================================================== */

    function setupInstallPrompt() {
        window.addEventListener("beforeinstallprompt", event => {
            event.preventDefault();
            deferredInstallPrompt = event;
        });

        window.addEventListener("appinstalled", () => {
            deferredInstallPrompt = null;
            showToast("School OS установлено");
        });
    }

    function closeInstallModal() {
        closeModal("install-modal");
    }


    /* =====================================================
       18. EVENT LISTENERS
    ===================================================== */

    function setupNavigationEvents() {
        $$(".nav-item").forEach(button => {
            button.addEventListener("click", () => {
                navigateTo(button.dataset.page);
            });
        });

        getElement("menu-open")?.addEventListener("click", openMenu);
        getElement("menu-close")?.addEventListener("click", closeMenu);
        getElement("menu-overlay")?.addEventListener("click", closeMenu);

        getElement("profile-shortcut")?.addEventListener("click", () => {
            navigateTo("profile");
        });

        getElement("notifications-open")?.addEventListener(
            "click",
            openNotifications
        );

        $$(".menu-item").forEach(button => {
            button.addEventListener("click", () => {
                const action = button.dataset.menuAction;

                if (action === "home") {
                    navigateTo("home");
                } else if (action === "schedule") {
                    navigateTo("schedule");
                } else if (action === "settings") {
                    navigateTo("settings");
                } else if (action === "achievements") {
                    navigateTo("achievements");
                } else if (action === "backup") {
                    navigateTo("backup");
                } else if (action === "notifications") {
                    openNotifications();
                } else if (action === "whats-new") {
                    navigateTo("whats-new");
                } else if (action === "about") {
                    navigateTo("about");
                }
            });
        });

        $$(".day-button").forEach(button => {
            button.addEventListener("click", () => {
                selectedDay = Number(button.dataset.day);

                if (
                    Number.isInteger(selectedDay) &&
                    selectedDay >= 0 &&
                    selectedDay <= 4
                ) {
                    renderSchedule();
                }
            });
        });
    }

    function setupRegistrationEvents() {
        getElement("welcome-next")?.addEventListener("click", () => {
            hideElement(getElement("welcome-screen"));
            showElement(getElement("registration-screen"));
        });

        getElement("registration-form")?.addEventListener(
            "submit",
            event => {
                event.preventDefault();

                const form = event.currentTarget;

                if (!form.reportValidity()) return;

                completeRegistration(new FormData(form));
            }
        );

        getElement("edit-profile-button")?.addEventListener(
            "click",
            showProfileEditModal
        );

        getElement("settings-edit-profile")?.addEventListener(
            "click",
            showProfileEditModal
        );

        getElement("profile-edit-form")?.addEventListener(
            "submit",
            event => {
                event.preventDefault();

                if (!event.currentTarget.reportValidity()) return;

                saveProfileEdit(new FormData(event.currentTarget));
            }
        );
    }

    function setupGradeEvents() {
        getElement("add-grade-button")?.addEventListener(
            "click",
            () => openGradeModal()
        );

        getElement("grade-form")?.addEventListener(
            "submit",
            event => {
                event.preventDefault();

                if (!event.currentTarget.reportValidity()) return;

                saveGrade(new FormData(event.currentTarget));
            }
        );

        $$(".grade-choice").forEach(button => {
            button.addEventListener("click", () => {
                const value = Number(button.dataset.grade);

                getElement("grade-value").value = String(value);

                $$(".grade-choice").forEach(item => {
                    item.classList.toggle(
                        "selected",
                        item === button
                    );
                });
            });
        });

        getElement("grades-list")?.addEventListener("click", event => {
            const editButton = event.target.closest("[data-grade-edit]");
            const deleteButton = event.target.closest("[data-grade-delete]");

            if (editButton) {
                openGradeModal(editButton.dataset.gradeEdit);
            }

            if (deleteButton) {
                deleteGrade(deleteButton.dataset.gradeDelete);
            }
        });

        getElement("grade-subject-filter")?.addEventListener(
            "change",
            renderGrades
        );

        getElement("grade-type-filter")?.addEventListener(
            "change",
            renderGrades
        );
    }

    function setupPerformanceEvents() {
        $$(".rating-view-button").forEach(button => {
            button.addEventListener("click", () => {
                setRatingView(button.dataset.ratingView);
            });
        });

        getElement("default-rating-view")?.addEventListener(
            "change",
            event => {
                setRatingView(event.target.value);
            }
        );

        if ("ResizeObserver" in window) {
            const canvas = getElement("performance-chart");

            if (canvas) {
                chartResizeObserver = new ResizeObserver(() => {
                    if (currentPage === "performance") {
                        drawPerformanceChart();
                    }
                });

                chartResizeObserver.observe(canvas);
            }
        } else {
            window.addEventListener("resize", () => {
                if (currentPage === "performance") {
                    drawPerformanceChart();
                }
            });
        }
    }

    function setupSettingsEvents() {
        $$(".theme-color-option").forEach(button => {
            button.addEventListener("click", () => {
                applyTheme(button.dataset.theme);
                showToast(
                    `Выбрана тема: ${THEMES[button.dataset.theme].name}`
                );
            });
        });

        getElement("appearance-mode")?.addEventListener(
            "change",
            event => {
                applyAppearance(event.target.value);
            }
        );

        getElement("enable-notifications")?.addEventListener(
            "click",
            () => {
                if (
                    "Notification" in window &&
                    Notification.permission === "denied"
                ) {
                    showToast(
                        "Разреши уведомления в настройках браузера.",
                        "info"
                    );
                    return;
                }

                showModal("notification-modal");
            }
        );

        getElement("open-notification-settings")?.addEventListener(
            "click",
            () => {
                showToast(
                    "Открой настройки сайта в браузере и разреши уведомления.",
                    "info",
                    4500
                );
            }
        );

        getElement("notification-allow")?.addEventListener(
            "click",
            async () => {
                closeModal("notification-modal");
                await requestNotifications();
            }
        );

        getElement("notification-decline")?.addEventListener(
            "click",
            () => {
                closeModal("notification-modal");
                showToast("Можно включить уведомления позже.");
            }
        );
    }

    function setupScheduleEvents() {
        getElement("settings-edit-schedule")?.addEventListener(
            "click",
            () => navigateTo("schedule")
        );

        getElement("schedule-save")?.addEventListener(
            "click",
            saveScheduleEditor
        );

        getElement("schedule-reset")?.addEventListener(
            "click",
            () => {
                showConfirmation(
                    "Восстановить расписание?",
                    "Все изменения расписания будут заменены исходным вариантом.",
                    resetSchedule
                );
            }
        );
    }

    function setupBackupEvents() {
        getElement("export-data")?.addEventListener(
            "click",
            exportData
        );

        getElement("import-data")?.addEventListener(
            "click",
            importData
        );
    }

    function setupModalEvents() {
        $$("[data-close-modal]").forEach(button => {
            button.addEventListener("click", () => {
                closeModal(button.dataset.closeModal);
            });
        });

        $$(".modal-overlay").forEach(overlay => {
            overlay.addEventListener("click", event => {
                if (event.target === overlay) {
                    closeModal(overlay.id);
                }
            });
        });

        getElement("confirmation-cancel")?.addEventListener(
            "click",
            closeConfirmation
        );

        getElement("confirmation-accept")?.addEventListener(
            "click",
            acceptConfirmation
        );

        getElement("achievement-popup-close")?.addEventListener(
            "click",
            () => hideElement(getElement("achievement-popup"))
        );

        getElement("install-confirmed")?.addEventListener(
            "click",
            closeInstallModal
        );

        getElement("install-skip")?.addEventListener(
            "click",
            closeInstallModal
        );

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                closeMenu();

                $$(".modal-overlay").forEach(modal => {
                    if (!modal.classList.contains("hidden")) {
                        closeModal(modal.id);
                    }
                });
            }
        });
    }


    /* =====================================================
       19. INITIALIZATION
    ===================================================== */

    function renderAll() {
        applyTheme(data.settings.theme);
        applyAppearance(data.settings.appearance);

        renderProfile();
        renderHomeDate();
        renderSchedule();

        populateSubjectSelects();
        renderGrades();
        renderPerformance();
        renderAchievements();

        renderNotifications();
        renderNotificationIndicator();
        renderSettings();
    }

    function startApplication() {
        const loader = getElement("app-loader");

        setupNavigationEvents();
        setupRegistrationEvents();
        setupGradeEvents();
        setupPerformanceEvents();
        setupSettingsEvents();
        setupScheduleEvents();
        setupBackupEvents();
        setupModalEvents();
        setupInstallPrompt();

        if (data.profile) {
            hideElement(getElement("welcome-screen"));
            hideElement(getElement("registration-screen"));
            showElement(getElement("app"));

            renderAll();

            navigateTo("home");
        } else {
            hideElement(getElement("app"));
            showElement(getElement("welcome-screen"));
        }

        window.setTimeout(() => {
            hideElement(loader);
        }, 350);
    }

    document.addEventListener("DOMContentLoaded", startApplication);

})();
