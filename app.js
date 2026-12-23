
/* =========================================================
   SCHOOL OS 2.6
   PERSONAL STUDENT OPERATING SYSTEM
   FILE: app.js
   =========================================================

   MODULES:
   1. App          - Application initialization
   2. Storage      - LocalStorage and data management
   3. Auth         - Registration and profile
   4. Navigation   - Page navigation
   5. Dashboard    - Main dashboard
   6. Schedule     - Timetable
   7. Grades       - Grades and averages
   8. Homework     - Homework management
   9. Calendar     - Events and calendar
   10. Statistics  - Academic analytics
   11. Goals       - Learning goals
   12. Settings    - Themes and preferences
   13. Modal       - Universal forms
   14. Notifications
   ========================================================= */

"use strict";

/* =========================================================
   1. CONSTANTS
========================================================= */

const APP_VERSION = "2.6";
const STORAGE_KEY = "school_os_data";

const SUBJECTS = [
    "Математика",
    "Алгебра",
    "Геометрия",
    "Русский язык",
    "Литература",
    "Английский язык",
    "Французский язык",
    "История",
    "Обществознание",
    "География",
    "Биология",
    "Физика",
    "Химия",
    "Информатика",
    "Физическая культура",
    "Другое"
];

const DAYS = [
    "Воскресенье",
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота"
];

const MONTHS = [
    "Январь", "Февраль", "Март", "Апрель",
    "Май", "Июнь", "Июль", "Август",
    "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
];


/* =========================================================
   2. HELPERS
========================================================= */

const Utils = {

    id() {
        if (window.crypto && crypto.randomUUID) {
            return crypto.randomUUID();
        }

        return "id_" + Date.now() + "_" +
            Math.random().toString(36).slice(2);
    },

    today() {
        const date = new Date();

        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");
    },

    formatDate(value) {
        if (!value) return "—";

        const parts = value.split("-");

        if (parts.length !== 3) return value;

        return `${parts[2]}.${parts[1]}.${parts[0]}`;
    },

    escape(value) {
        return String(value ?? "").replace(
            /[&<>"']/g,
            char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[char]
        );
    },

    number(value, min = 0, max = 100) {
        const result = Number(value);

        if (!Number.isFinite(result)) return min;

        return Math.min(max, Math.max(min, result));
    },

    validDate(value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
            return false;
        }

        const date = new Date(value + "T12:00:00");

        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value;
    },

    dateObject(value) {
        return new Date(value + "T12:00:00");
    },

    formatMonth(year, month) {
        return MONTHS[month] + " " + year;
    },

    average(values) {
        if (!values.length) return null;

        return values.reduce((sum, value) => sum + value, 0)
            / values.length;
    },

    sortDates(items, key = "date") {
        return [...items].sort((a, b) => {
            return String(a[key] || "").localeCompare(
                String(b[key] || "")
            );
        });
    },

    debounce(callback, delay = 300) {
        let timer;

        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => callback(...args), delay);
        };
    }
};


/* =========================================================
   3. DEFAULT DATA
========================================================= */

function createDefaultData() {

    return {
        version: APP_VERSION,

        profile: null,

        grades: [],

        homework: [],

        schedule: [],

        events: [],

        goals: [],

        settings: {
            theme: "dark",
            confirmDelete: true
        },

        metadata: {
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        }
    };

}


/* =========================================================
   4. STORAGE
========================================================= */

const Storage = {

    data: createDefaultData(),

    init() {

        try {

            const saved = localStorage.getItem(STORAGE_KEY);

            if (!saved) {
                this.data = createDefaultData();
                return;
            }

            const parsed = JSON.parse(saved);

            if (!parsed || typeof parsed !== "object") {
                throw new Error("Invalid storage format");
            }

            this.data = {
                ...createDefaultData(),
                ...parsed,

                profile: parsed.profile || null,

                grades: Array.isArray(parsed.grades)
                    ? parsed.grades : [],

                homework: Array.isArray(parsed.homework)
                    ? parsed.homework : [],

                schedule: Array.isArray(parsed.schedule)
                    ? parsed.schedule : [],

                events: Array.isArray(parsed.events)
                    ? parsed.events : [],

                goals: Array.isArray(parsed.goals)
                    ? parsed.goals : [],

                settings: {
                    ...createDefaultData().settings,
                    ...(parsed.settings || {})
                },

                metadata: {
                    ...createDefaultData().metadata,
                    ...(parsed.metadata || {})
                }
            };

            this.migrate();

        } catch (error) {

            console.error("Storage initialization error:", error);

            this.data = createDefaultData();

            Notifications.show(
                "Не удалось прочитать сохранённые данные.",
                "error"
            );

        }

    },

    migrate() {

        const currentVersion = Number(
            String(this.data.version || "1").split(".").join("")
        );

        const targetVersion = Number(
            APP_VERSION.split(".").join("")
        );

        if (currentVersion < targetVersion) {

            console.info(
                "School OS data migration:",
                this.data.version,
                "→",
                APP_VERSION
            );

        }

        this.data.version = APP_VERSION;

        this.save(false);

    },

    save(showError = true) {

        try {

            this.data.metadata.updatedAt =
                new Date().toISOString();

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(this.data)
            );

            return true;

        } catch (error) {

            console.error("Save error:", error);

            if (showError) {
                Notifications.show(
                    "Ошибка сохранения. Возможно, хранилище переполнено.",
                    "error"
                );
            }

            return false;

        }

    },

    update(section, value) {

        if (!Object.prototype.hasOwnProperty.call(
            this.data,
            section
        )) {
            throw new Error("Unknown data section");
        }

        this.data[section] = value;

        this.save();

    },

    export() {

        try {

            const backup = {
                application: "School OS",
                version: APP_VERSION,
                exportedAt: new Date().toISOString(),
                data: this.data
            };

            const blob = new Blob(
                [JSON.stringify(backup, null, 2)],
                { type: "application/json" }
            );

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;
            link.download =
                `school-os-backup-${Utils.today()}.json`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1000);

            Notifications.show(
                "Резервная копия создана.",
                "success"
            );

        } catch (error) {

            console.error(error);

            Notifications.show(
                "Не удалось экспортировать данные.",
                "error"
            );

        }

    },

    async import(file) {

        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            Notifications.show(
                "Файл слишком большой. Максимум 5 МБ.",
                "error"
            );
            return;
        }

        try {

            const text = await file.text();
            const backup = JSON.parse(text);

            const imported = backup.data || backup;

            const required = [
                "grades",
                "homework",
                "schedule",
                "events",
                "goals"
            ];

            if (!imported || typeof imported !== "object") {
                throw new Error("Invalid backup");
            }

            for (const key of required) {

                if (!Array.isArray(imported[key])) {
                    throw new Error("Invalid section: " + key);
                }

            }

            if (
                imported.profile !== null &&
                (
                    typeof imported.profile !== "object" ||
                    Array.isArray(imported.profile)
                )
            ) {
                throw new Error("Invalid profile");
            }

            const newData = {
                ...createDefaultData(),
                ...imported,

                settings: {
                    ...createDefaultData().settings,
                    ...(imported.settings || {})
                },

                metadata: {
                    ...createDefaultData().metadata,
                    ...(imported.metadata || {})
                },

                version: APP_VERSION
            };

            const previousData = this.data;

            this.data = newData;

            if (!this.save(false)) {

                this.data = previousData;

                throw new Error("Storage save failed");

            }

            Settings.applyTheme();

            App.refresh();

            App.showCurrentScreen();

            Notifications.show(
                "Данные успешно восстановлены.",
                "success"
            );

        } catch (error) {

            console.error("Import error:", error);

            Notifications.show(
                "Не удалось импортировать файл. Проверь резервную копию.",
                "error"
            );

        }

    },

    reset() {

        this.data = createDefaultData();

        this.save();

    }

};


/* =========================================================
   5. DOM HELPERS
========================================================= */

const DOM = {

    get(id) {
        return document.getElementById(id);
    },

    text(id, value) {

        const element = this.get(id);

        if (element) {
            element.textContent = value ?? "";
        }

    },

    html(id, value) {

        const element = this.get(id);

        if (element) {
            element.innerHTML = value ?? "";
        }

    },

    show(id) {

        const element = this.get(id);

        if (element) {
            element.classList.remove("hidden");
        }

    },

    hide(id) {

        const element = this.get(id);

        if (element) {
            element.classList.add("hidden");
        }

    },

    value(id) {

        const element = this.get(id);

        return element ? element.value : "";

    },

    setValue(id, value) {

        const element = this.get(id);

        if (element) {
            element.value = value ?? "";
        }

    }

};


/* =========================================================
   6. NOTIFICATIONS
========================================================= */

const Notifications = {

    show(message, type = "success") {

        const container = DOM.get("toast-container");

        if (!container) return;

        const toast = document.createElement("div");

        toast.className = `toast ${type}`;
        toast.textContent = message;

        container.appendChild(toast);

        setTimeout(() => {

            toast.style.opacity = "0";
            toast.style.transform = "translateY(8px)";

            setTimeout(() => toast.remove(), 250);

        }, 3200);

    }

};


/* =========================================================
   7. AUTHENTICATION
========================================================= */

const Auth = {

    init() {

        const form = DOM.get("registration-form");

        if (!form) return;

        form.addEventListener("submit", event => {

            event.preventDefault();

            const profile = {

                firstName: DOM.value("reg-firstname").trim(),

                lastName: DOM.value("reg-lastname").trim(),

                class: DOM.value("reg-class"),

                year: DOM.value("reg-year"),

                profile: DOM.value("reg-profile"),

                createdAt: new Date().toISOString()

            };

            if (
                !profile.firstName ||
                !profile.lastName ||
                !profile.class ||
                !profile.year ||
                !profile.profile
            ) {

                Notifications.show(
                    "Заполни все поля регистрации.",
                    "error"
                );

                return;

            }

            if (
                profile.firstName.length > 40 ||
                profile.lastName.length > 40
            ) {

                Notifications.show(
                    "Имя и фамилия слишком длинные.",
                    "error"
                );

                return;

            }

            Storage.data.profile = profile;

            if (!Storage.save()) return;

            Notifications.show(
                "Профиль успешно создан!",
                "success"
            );

            App.openMain();

        });

    },

    edit() {

        const profile = Storage.data.profile;

        if (!profile) return;

        Modal.open({

            title: "Редактировать профиль",

            fields: [

                {
                    name: "firstName",
                    label: "Имя",
                    type: "text",
                    required: true,
                    value: profile.firstName
                },

                {
                    name: "lastName",
                    label: "Фамилия",
                    type: "text",
                    required: true,
                    value: profile.lastName
                },

                {
                    name: "class",
                    label: "Класс",
                    type: "select",
                    value: profile.class,

                    options: Array.from(
                        { length: 7 },
                        (_, i) => ({
                            value: String(i + 5),
                            label: `${i + 5} класс`
                        })
                    )
                },

                {
                    name: "year",
                    label: "Учебный год",
                    type: "select",
                    value: profile.year,

                    options: [
                        "2026-2027",
                        "2027-2028",
                        "2028-2029",
                        "2029-2030"
                    ].map(value => ({
                        value,
                        label: value
                    }))
                },

                {
                    name: "profile",
                    label: "Профиль",
                    type: "select",
                    value: profile.profile,

                    options: [
                        ["general", "Общеобразовательный"],
                        ["math", "Физико-математический"],
                        ["humanities", "Гуманитарный"],
                        ["science", "Естественно-научный"],
                        ["social", "Социально-экономический"],
                        ["it", "Информационно-технологический"],
                        ["other", "Другой"]
                    ].map(([value, label]) => ({
                        value,
                        label
                    }))
                }

            ],

            submit: values => {

                Storage.data.profile = {
                    ...profile,
                    ...values
                };

                Storage.save();

                App.refresh();

                Notifications.show(
                    "Профиль обновлён.",
                    "success"
                );

            }

        });

    }

};


/* =========================================================
   8. NAVIGATION
========================================================= */

const Navigation = {

    currentPage: "dashboard",

    titles: {

        dashboard: "ГЛАВНАЯ",
        schedule: "РАСПИСАНИЕ",
        grades: "ОЦЕНКИ",
        homework: "ДОМАШНИЕ ЗАДАНИЯ",
        calendar: "КАЛЕНДАРЬ",
        statistics: "СТАТИСТИКА",
        goals: "МОИ ЦЕЛИ",
        profile: "МОЙ ПРОФИЛЬ",
        settings: "НАСТРОЙКИ"

    },

    init() {

        document.addEventListener("click", event => {

            const button = event.target.closest("[data-page]");

            if (!button) return;

            const page = button.dataset.page;

            if (!this.titles[page]) return;

            this.open(page);

        });

        const menuButton = DOM.get("menu-toggle");

        if (menuButton) {

            menuButton.addEventListener("click", () => {

                DOM.get("sidebar")?.classList.toggle("open");

            });

        }

        document.addEventListener("click", event => {

            const sidebar = DOM.get("sidebar");

            if (
                window.innerWidth <= 760 &&
                sidebar &&
                sidebar.classList.contains("open") &&
                !event.target.closest("#sidebar") &&
                !event.target.closest("#menu-toggle")
            ) {

                sidebar.classList.remove("open");

            }

        });

    },

    open(page) {

        if (!this.titles[page]) return;

        document.querySelectorAll(".page").forEach(element => {

            element.classList.add("hidden");
            element.classList.remove("active");

        });

        const target = DOM.get("page-" + page);

        if (!target) return;

        target.classList.remove("hidden");
        target.classList.add("active");

        document.querySelectorAll(".nav-item[data-page]")
            .forEach(button => {

                button.classList.toggle(
                    "active",
                    button.dataset.page === page
                );

            });

        this.currentPage = page;

        DOM.text(
            "breadcrumb",
            "SCHOOL OS / " + this.titles[page]
        );

        DOM.get("sidebar")?.classList.remove("open");

        App.renderPage(page);

    }

};


/* =========================================================
   9. UNIVERSAL MODAL
========================================================= */

const Modal = {

    callback: null,

    open(config) {

        this.callback = config.submit || null;

        DOM.text(
            "modal-title",
            config.title || "Новое действие"
        );

        DOM.text(
            "modal-eyebrow",
            config.eyebrow || "SCHOOL OS"
        );

        DOM.text(
            "modal-submit",
            config.submitLabel || "Сохранить"
        );

        const fields = DOM.get("modal-fields");

        if (!fields) return;

        fields.innerHTML = "";

        (config.fields || []).forEach(field => {

            const wrapper = document.createElement("div");

            wrapper.className = "form-group";

            const label = document.createElement("label");

            label.textContent = field.label;
            label.htmlFor = "modal-field-" + field.name;

            wrapper.appendChild(label);

            let input;

            if (field.type === "select") {

                input = document.createElement("select");

                (field.options || []).forEach(option => {

                    const element = document.createElement("option");

                    element.value = option.value;
                    element.textContent = option.label;

                    input.appendChild(element);

                });

            } else if (field.type === "textarea") {

                input = document.createElement("textarea");

                input.rows = 3;

            } else {

                input = document.createElement("input");

                input.type = field.type || "text";

            }

            input.id = "modal-field-" + field.name;
            input.name = field.name;

            if (field.placeholder) {
                input.placeholder = field.placeholder;
            }

            if (field.required !== false) {
                input.required = true;
            }

            if (field.min !== undefined) {
                input.min = field.min;
            }

            if (field.max !== undefined) {
                input.max = field.max;
            }

            if (field.maxlength) {
                input.maxLength = field.maxlength;
            }

            if (field.value !== undefined) {
                input.value = field.value;
            }

            wrapper.appendChild(input);

            fields.appendChild(wrapper);

        });

        DOM.show("modal-overlay");

        const first = fields.querySelector("input,select,textarea");

        if (first) {
            setTimeout(() => first.focus(), 50);
        }

    },

    close() {

        DOM.hide("modal-overlay");

        DOM.get("modal-form")?.reset();

        DOM.html("modal-fields", "");

        this.callback = null;

    },

    init() {

        DOM.get("modal-close")?.addEventListener(
            "click",
            () => this.close()
        );

        DOM.get("modal-cancel")?.addEventListener(
            "click",
            () => this.close()
        );

        DOM.get("modal-overlay")?.addEventListener(
            "click",
            event => {

                if (event.target.id === "modal-overlay") {
                    this.close();
                }

            }
        );

        DOM.get("modal-form")?.addEventListener(
            "submit",
            event => {

                event.preventDefault();

                if (!this.callback) return;

                const formData = new FormData(event.currentTarget);

                const values = Object.fromEntries(formData.entries());

                try {

                    const callback = this.callback;

                    this.close();

                    callback(values);

                } catch (error) {

                    console.error("Modal submit error:", error);

                    Notifications.show(
                        "Не удалось выполнить действие.",
                        "error"
                    );

                }

            }
        );

    }

};


/* =========================================================
   10. CONFIRMATION
========================================================= */

const Confirm = {

    callback: null,

    open(message, callback, title = "Подтверждение") {

        if (!Storage.data.settings.confirmDelete) {

            callback?.();

            return;

        }

        DOM.text("confirm-title", title);
        DOM.text("confirm-message", message);

        this.callback = callback;

        DOM.show("confirm-overlay");

    },

    close() {

        DOM.hide("confirm-overlay");

        this.callback = null;

    },

    init() {

        DOM.get("confirm-cancel")?.addEventListener(
            "click",
            () => this.close()
        );

        DOM.get("confirm-accept")?.addEventListener(
            "click",
            () => {

                const callback = this.callback;

                this.close();

                callback?.();

            }
        );

        DOM.get("confirm-overlay")?.addEventListener(
            "click",
            event => {

                if (event.target.id === "confirm-overlay") {
                    this.close();
                }

            }
        );

    }

};


/* =========================================================
   11. DASHBOARD
========================================================= */

const Dashboard = {

    render() {

        const data = Storage.data;

        const profile = data.profile;

        const grades = data.grades;

        const pending = data.homework.filter(
            item => !item.completed
        );

        const completed = data.homework.filter(
            item => item.completed
        );

        const average = Utils.average(
            grades.map(item => Number(item.value))
        );

        const activeGoals = data.goals.filter(
            item => !item.completed
        );

        DOM.text(
            "dashboard-greeting",
            profile
                ? `Привет, ${profile.firstName}!`
                : "Добро пожаловать!"
        );

        DOM.text(
            "dashboard-date",
            new Intl.DateTimeFormat("ru-RU", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
            }).format(new Date()).toUpperCase()
        );

        DOM.text(
            "dashboard-average",
            average === null ? "—" : average.toFixed(2)
        );

        DOM.text("dashboard-homework", pending.length);

        DOM.text("dashboard-completed", completed.length);

        DOM.text("dashboard-goals", activeGoals.length);

        DOM.text(
            "homework-counter",
            pending.length
        );

        this.renderHomework();
        this.renderEvents();
        this.renderGoals();

    },

    renderHomework() {

        const items = Utils.sortDates(
            Storage.data.homework.filter(
                item => !item.completed
            ),
            "date"
        ).slice(0, 4);

        if (!items.length) {

            DOM.html(
                "dashboard-homework-list",
                '<div class="empty-state"><span>✓</span><p>Пока нет активных заданий</p></div>'
            );

            return;

        }

        DOM.html(
            "dashboard-homework-list",

            items.map(item => `

                <div class="homework-card">

                    <h3>${Utils.escape(item.title)}</h3>

                    <p>${Utils.escape(item.subject)}</p>

                    <div class="homework-meta">

                        <span class="badge">
                            ${Utils.formatDate(item.date)}
                        </span>

                    </div>

                </div>

            `).join("")
        );

    },

    renderEvents() {

        const today = Utils.today();

        const items = Utils.sortDates(
            Storage.data.events.filter(
                item => item.date >= today
            )
        ).slice(0, 4);

        if (!items.length) {

            DOM.html(
                "dashboard-events-list",
                '<div class="empty-state"><p>Ближайших событий нет</p></div>'
            );

            return;

        }

        DOM.html(
            "dashboard-events-list",

            items.map(item => `

                <div class="statistics-item">

                    <strong>
                        ${Utils.escape(item.title)}
                    </strong>

                    <div class="muted">
                        ${Utils.formatDate(item.date)}
                        ·
                        ${Utils.escape(item.type)}
                    </div>

                </div>

            `).join("")
        );

    },

    renderGoals() {

        const items = Storage.data.goals
            .filter(item => !item.completed)
            .slice(0, 3);

        if (!items.length) {

            DOM.html(
                "dashboard-goals-list",
                '<div class="empty-state"><p>Добавь свою первую цель</p></div>'
            );

            return;

        }

        DOM.html(
            "dashboard-goals-list",

            items.map(item => {

                const progress = Utils.number(item.progress);

                return `

                    <div class="statistics-item">

                        <strong>
                            ${Utils.escape(item.title)}
                        </strong>

                        <div class="progress-track">
                            <div
                                class="progress-fill"
                                style="width:${progress}%"
                            ></div>
                        </div>

                        <small class="muted">
                            ${progress}% выполнено
                        </small>

                    </div>

                `;

            }).join("")
        );

    }

};


/* =========================================================
   12. SCHEDULE
========================================================= */

const Schedule = {

    selectedDay: new Date().getDay(),

    init() {

        DOM.get("schedule-tabs")?.addEventListener(
            "click",
            event => {

                const button = event.target.closest("[data-day]");

                if (!button) return;

                this.selectedDay = Number(button.dataset.day);

                this.render();

            }
        );

    },

    render() {

        document.querySelectorAll(
            "#schedule-tabs button"
        ).forEach(button => {

            button.classList.toggle(
                "active",
                Number(button.dataset.day) === this.selectedDay
            );

        });

        const items = Storage.data.schedule
            .filter(item => Number(item.day) === this.selectedDay)
            .sort((a, b) => a.time.localeCompare(b.time));

        if (!items.length) {

            DOM.html(
                "schedule-list",
                '<div class="empty-state"><p>На этот день уроков пока нет.</p></div>'
            );

            return;

        }

        DOM.html(
            "schedule-list",

            items.map(item => `

                <div class="homework-card">

                    <div class="row" style="display:flex;justify-content:space-between;gap:12px">

                        <div>

                            <span class="badge">
                                ${Utils.escape(item.time)}
                            </span>

                            <h3 style="margin-top:10px">
                                ${Utils.escape(item.subject)}
                            </h3>

                            <p>
                                ${item.room
                                    ? "Кабинет: " + Utils.escape(item.room)
                                    : "Кабинет не указан"}
                            </p>

                        </div>

                        <div style="display:flex;gap:5px">

                            <button
                                class="icon-button"
                                data-action="edit-lesson"
                                data-id="${Utils.escape(item.id)}"
                                aria-label="Изменить урок"
                            >✎</button>

                            <button
                                class="icon-button"
                                data-action="delete-lesson"
                                data-id="${Utils.escape(item.id)}"
                                aria-label="Удалить урок"
                            >×</button>

                        </div>

                    </div>

                </div>

            `).join("")
        );

    },

    openForm(item = null) {

        Modal.open({

            title: item ? "Изменить урок" : "Добавить урок",

            fields: [

                {
                    name: "day",
                    label: "День недели",
                    type: "select",
                    value: String(item?.day ?? this.selectedDay),

                    options: [
                        { value: "1", label: "Понедельник" },
                        { value: "2", label: "Вторник" },
                        { value: "3", label: "Среда" },
                        { value: "4", label: "Четверг" },
                        { value: "5", label: "Пятница" },
                        { value: "6", label: "Суббота" },
                        { value: "0", label: "Воскресенье" }
                    ]
                },

                {
                    name: "subject",
                    label: "Предмет",
                    type: "select",
                    value: item?.subject || SUBJECTS[0],

                    options: SUBJECTS.map(subject => ({
                        value: subject,
                        label: subject
                    }))
                },

                {
                    name: "time",
                    label: "Время начала",
                    type: "time",
                    value: item?.time || "09:00"
                },

                {
                    name: "room",
                    label: "Кабинет",
                    type: "text",
                    required: false,
                    value: item?.room || ""
                }

            ],

            submit: values => {

                const lesson = {

                    id: item?.id || Utils.id(),

                    day: Number(values.day),

                    subject: values.subject,

                    time: values.time,

                    room: values.room.trim()

                };

                if (item) {

                    const index = Storage.data.schedule.findIndex(
                        element => element.id === item.id
                    );

                    if (index !== -1) {
                        Storage.data.schedule[index] = lesson;
                    }

                } else {

                    Storage.data.schedule.push(lesson);

                }

                this.selectedDay = lesson.day;

                Storage.save();

                App.refresh();

                Notifications.show(
                    item ? "Урок изменён." : "Урок добавлен.",
                    "success"
                );

            }

        });

    },

    delete(id) {

        Confirm.open(
            "Удалить этот урок из расписания?",
            () => {

                Storage.data.schedule =
                    Storage.data.schedule.filter(
                        item => item.id !== id
                    );

                Storage.save();

                this.render();

                Notifications.show("Урок удалён.");

            }
        );

    }

};


/* =========================================================
   13. GRADES
========================================================= */

const Grades = {

    init() {},

    average() {

        return Utils.average(
            Storage.data.grades.map(
                item => Number(item.value)
            )
        );

    },

    subjectAverage(subject) {

        const values = Storage.data.grades
            .filter(item => item.subject === subject)
            .map(item => Number(item.value));

        return Utils.average(values);

    },

    render() {

        const grades = Storage.data.grades;

        const average = this.average();

        DOM.text(
            "grades-average",
            average === null ? "—" : average.toFixed(2)
        );

        DOM.text("grades-total", grades.length);

        const subjects = [...new Set(
            grades.map(item => item.subject)
        )];

        if (!subjects.length) {

            DOM.html(
                "grades-subjects",
                '<div class="panel empty-state"><p>Добавь первую оценку, чтобы увидеть статистику по предметам.</p></div>'
            );

        } else {

            DOM.html(
                "grades-subjects",

                subjects.map(subject => {

                    const avg = this.subjectAverage(subject);

                    const count = grades.filter(
                        item => item.subject === subject
                    ).length;

                    return `

                        <article class="subject-card">

                            <h3>${Utils.escape(subject)}</h3>

                            <strong style="font-size:25px">
                                ${avg.toFixed(2)}
                            </strong>

                            <p>${count} оценок</p>

                        </article>

                    `;

                }).join("")
            );

        }

        const sorted = [...grades].sort(
            (a, b) => b.date.localeCompare(a.date)
        );

        DOM.html(
            "grades-table-body",

            sorted.length

                ? sorted.map(item => `

                    <tr>

                        <td>${Utils.escape(item.subject)}</td>

                        <td>
                            <span class="badge">
                                ${item.value}
                            </span>
                        </td>

                        <td>${Utils.formatDate(item.date)}</td>

                        <td>${Utils.escape(item.comment || "—")}</td>

                        <td>

                            <button
                                class="icon-button"
                                data-action="edit-grade"
                                data-id="${Utils.escape(item.id)}"
                            >✎</button>

                            <button
                                class="icon-button"
                                data-action="delete-grade"
                                data-id="${Utils.escape(item.id)}"
                            >×</button>

                        </td>

                    </tr>

                `).join("")

                : `
                    <tr>
                        <td colspan="5">Оценок пока нет.</td>
                    </tr>
                `

        );

    },

    openForm(item = null) {

        Modal.open({

            title: item ? "Изменить оценку" : "Новая оценка",

            fields: [

                {
                    name: "subject",
                    label: "Предмет",
                    type: "select",
                    value: item?.subject || SUBJECTS[0],

                    options: SUBJECTS.map(subject => ({
                        value: subject,
                        label: subject
                    }))
                },

                {
                    name: "value",
                    label: "Оценка",
                    type: "select",
                    value: String(item?.value || 5),

                    options: [2, 3, 4, 5].map(value => ({
                        value: String(value),
                        label: String(value)
                    }))
                },

                {
                    name: "date",
                    label: "Дата",
                    type: "date",
                    value: item?.date || Utils.today()
                },

                {
                    name: "comment",
                    label: "Комментарий",
                    type: "textarea",
                    required: false,
                    value: item?.comment || ""
                }

            ],

            submit: values => {

                if (!Utils.validDate(values.date)) {

                    Notifications.show(
                        "Укажи корректную дату.",
                        "error"
                    );

                    return;

                }

                const grade = {

                    id: item?.id || Utils.id(),

                    subject: values.subject,

                    value: Number(values.value),

                    date: values.date,

                    comment: values.comment.trim()

                };

                if (item) {

                    const index = Storage.data.grades.findIndex(
                        element => element.id === item.id
                    );

                    if (index !== -1) {
                        Storage.data.grades[index] = grade;
                    }

                } else {

                    Storage.data.grades.push(grade);

                }

                Storage.save();

                App.refresh();

                Notifications.show(
                    item ? "Оценка изменена." : "Оценка добавлена.",
                    "success"
                );

            }

        });

    },

    delete(id) {

        Confirm.open(
            "Удалить эту оценку?",
            () => {

                Storage.data.grades =
                    Storage.data.grades.filter(
                        item => item.id !== id
                    );

                Storage.save();

                App.refresh();

                Notifications.show("Оценка удалена.");

            }
        );

    }

};


/* =========================================================
   14. HOMEWORK
========================================================= */

const Homework = {

    filter: "all",

    init() {

        DOM.get("homework-filters")?.addEventListener(
            "click",
            event => {

                const button = event.target.closest("[data-filter]");

                if (!button) return;

                this.filter = button.dataset.filter;

                document.querySelectorAll(
                    "#homework-filters button"
                ).forEach(element => {

                    element.classList.toggle(
                        "active",
                        element === button
                    );

                });

                this.render();

            }
        );

    },

    render() {

        let items = Storage.data.homework;

        if (this.filter === "pending") {
            items = items.filter(item => !item.completed);
        }

        if (this.filter === "completed") {
            items = items.filter(item => item.completed);
        }

        items = Utils.sortDates(items);

        if (!items.length) {

            DOM.html(
                "homework-list",
                '<div class="panel empty-state"><p>Заданий в этой категории пока нет.</p></div>'
            );

            return;

        }

        DOM.html(
            "homework-list",

            items.map(item => `

                <article class="homework-card ${item.completed ? "completed" : ""}">

                    <div style="display:flex;justify-content:space-between;gap:10px">

                        <div>

                            <span class="badge ${
                                item.completed
                                    ? "badge-success"
                                    : "badge-warning"
                            }">

                                ${item.completed ? "Выполнено" : "Активно"}

                            </span>

                        </div>

                        <div style="display:flex;gap:5px">

                            <button
                                class="icon-button"
                                data-action="edit-homework"
                                data-id="${Utils.escape(item.id)}"
                                aria-label="Редактировать"
                            >✎</button>

                            <button
                                class="icon-button"
                                data-action="delete-homework"
                                data-id="${Utils.escape(item.id)}"
                                aria-label="Удалить"
                            >×</button>

                        </div>

                    </div>

                    <h3 style="margin-top:14px">
                        ${Utils.escape(item.title)}
                    </h3>

                    <p>${Utils.escape(item.subject)}</p>

                    <p style="margin-top:9px">
                        ${Utils.escape(item.description || "Описание отсутствует")}
                    </p>

                    <div class="homework-meta">

                        <span class="badge">
                            Срок: ${Utils.formatDate(item.date)}
                        </span>

                    </div>

                    <button
                        class="btn ${
                            item.completed
                                ? "btn-secondary"
                                : "btn-primary"
                        }"
                        style="width:100%;margin-top:15px"
                        data-action="toggle-homework"
                        data-id="${Utils.escape(item.id)}"
                    >

                        ${item.completed
                            ? "Вернуть в активные"
                            : "Отметить выполненным"}

                    </button>

                </article>

            `).join("")
        );

    },

    openForm(item = null) {

        Modal.open({

            title: item
                ? "Редактировать задание"
                : "Новое домашнее задание",

            fields: [

                {
                    name: "title",
                    label: "Название задания",
                    type: "text",
                    value: item?.title || "",
                    maxlength: 100
                },

                {
                    name: "subject",
                    label: "Предмет",
                    type: "select",
                    value: item?.subject || SUBJECTS[0],

                    options: SUBJECTS.map(subject => ({
                        value: subject,
                        label: subject
                    }))
                },

                {
                    name: "date",
                    label: "Срок выполнения",
                    type: "date",
                    value: item?.date || Utils.today()
                },

                {
                    name: "description",
                    label: "Описание",
                    type: "textarea",
                    required: false,
                    value: item?.description || ""
                }

            ],

            submit: values => {

                if (!Utils.validDate(values.date)) {

                    Notifications.show(
                        "Укажи корректную дату.",
                        "error"
                    );

                    return;

                }

                const homework = {

                    id: item?.id || Utils.id(),

                    title: values.title.trim(),

                    subject: values.subject,

                    date: values.date,

                    description: values.description.trim(),

                    completed: item?.completed || false,

                    createdAt: item?.createdAt ||
                        new Date().toISOString()

                };

                if (item) {

                    const index = Storage.data.homework.findIndex(
                        element => element.id === item.id
                    );

                    if (index !== -1) {
                        Storage.data.homework[index] = homework;
                    }

                } else {

                    Storage.data.homework.push(homework);

                }

                Storage.save();

                App.refresh();

                Notifications.show(
                    item ? "Задание изменено." : "Задание добавлено.",
                    "success"
                );

            }

        });

    },

    toggle(id) {

        const item = Storage.data.homework.find(
            element => element.id === id
        );

        if (!item) return;

        item.completed = !item.completed;

        item.completedAt = item.completed
            ? new Date().toISOString()
            : null;

        Storage.save();

        App.refresh();

        Notifications.show(
            item.completed
                ? "Задание выполнено!"
                : "Задание возвращено в активные.",
            "success"
        );

    },

    delete(id) {

        Confirm.open(
            "Удалить домашнее задание?",
            () => {

                Storage.data.homework =
                    Storage.data.homework.filter(
                        item => item.id !== id
                    );

                Storage.save();

                App.refresh();

                Notifications.show("Задание удалено.");

            }
        );

    }

};


/* =========================================================
   15. CALENDAR
========================================================= */

const Calendar = {

    year: new Date().getFullYear(),

    month: new Date().getMonth(),

    selectedDate: Utils.today(),

    init() {

        DOM.get("calendar-prev")?.addEventListener(
            "click",
            () => {

                this.month--;

                if (this.month < 0) {
                    this.month = 11;
                    this.year--;
                }

                this.render();

            }
        );

        DOM.get("calendar-next")?.addEventListener(
            "click",
            () => {

                this.month++;

                if (this.month > 11) {
                    this.month = 0;
                    this.year++;
                }

                this.render();

            }
        );

        DOM.get("calendar-days")?.addEventListener(
            "click",
            event => {

                const button = event.target.closest("[data-date]");

                if (!button) return;

                this.selectedDate = button.dataset.date;

                this.render();

            }
        );

    },

    render() {

        DOM.text(
            "calendar-month",
            Utils.formatMonth(this.year, this.month)
        );

        const firstDay = new Date(
            this.year,
            this.month,
            1
        ).getDay();

        const offset = (firstDay + 6) % 7;

        const daysInMonth = new Date(
            this.year,
            this.month + 1,
            0
        ).getDate();

        const previousMonthDays = new Date(
            this.year,
            this.month,
            0
        ).getDate();

        const today = Utils.today();

        const eventDates = new Set(
            Storage.data.events.map(item => item.date)
        );

        let html = "";

        for (let i = 0; i < 42; i++) {

            let day;
            let date;
            let otherMonth = false;

            if (i < offset) {

                day = previousMonthDays - offset + i + 1;

                const dateObject = new Date(
                    this.year,
                    this.month - 1,
                    day
                );

                date = this.dateString(dateObject);

                otherMonth = true;

            } else if (i >= offset + daysInMonth) {

                day = i - offset - daysInMonth + 1;

                const dateObject = new Date(
                    this.year,
                    this.month + 1,
                    day
                );

                date = this.dateString(dateObject);

                otherMonth = true;

            } else {

                day = i - offset + 1;

                const dateObject = new Date(
                    this.year,
                    this.month,
                    day
                );

                date = this.dateString(dateObject);

            }

            const classes = [

                date === today ? "today" : "",

                date === this.selectedDate ? "selected" : "",

                otherMonth ? "other-month" : "",

                eventDates.has(date) ? "has-event" : ""

            ].filter(Boolean).join(" ");

            html += `

                <button
                    type="button"
                    class="${classes}"
                    data-date="${date}"
                    aria-label="${Utils.formatDate(date)}"
                >
                    ${day}
                </button>

            `;

        }

        DOM.html("calendar-days", html);

        this.renderEvents();

    },

    dateString(date) {

        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

    },

    renderEvents() {

        const items = Utils.sortDates(
            Storage.data.events.filter(
                item => item.date === this.selectedDate
            )
        );

        if (!items.length) {

            DOM.html(
                "calendar-events-list",
                '<div class="empty-state"><p>На выбранную дату событий нет.</p></div>'
            );

            return;

        }

        DOM.html(
            "calendar-events-list",

            items.map(item => `

                <div class="statistics-item">

                    <strong>${Utils.escape(item.title)}</strong>

                    <p class="muted">
                        ${Utils.escape(item.type)}
                    </p>

                    <div style="display:flex;gap:6px;margin-top:10px">

                        <button
                            class="btn btn-secondary"
                            data-action="edit-event"
                            data-id="${Utils.escape(item.id)}"
                        >Изменить</button>

                        <button
                            class="btn btn-danger"
                            data-action="delete-event"
                            data-id="${Utils.escape(item.id)}"
                        >Удалить</button>

                    </div>

                </div>

            `).join("")
        );

    },

    openForm(item = null) {

        Modal.open({

            title: item ? "Изменить событие" : "Новое событие",

            fields: [

                {
                    name: "title",
                    label: "Название",
                    type: "text",
                    value: item?.title || ""
                },

                {
                    name: "type",
                    label: "Тип события",
                    type: "select",
                    value: item?.type || "Контрольная",

                    options: [
                        "Контрольная",
                        "Экзамен",
                        "Мероприятие",
                        "Важная дата",
                        "Другое"
                    ].map(value => ({
                        value,
                        label: value
                    }))
                },

                {
                    name: "date",
                    label: "Дата",
                    type: "date",
                    value: item?.date || this.selectedDate
                },

                {
                    name: "description",
                    label: "Описание",
                    type: "textarea",
                    required: false,
                    value: item?.description || ""
                }

            ],

            submit: values => {

                if (!Utils.validDate(values.date)) {

                    Notifications.show(
                        "Укажи корректную дату.",
                        "error"
                    );

                    return;

                }

                const event = {

                    id: item?.id || Utils.id(),

                    title: values.title.trim(),

                    type: values.type,

                    date: values.date,

                    description: values.description.trim()

                };

                if (item) {

                    const index = Storage.data.events.findIndex(
                        element => element.id === item.id
                    );

                    if (index !== -1) {
                        Storage.data.events[index] = event;
                    }

                } else {

                    Storage.data.events.push(event);

                }

                this.selectedDate = event.date;

                const date = Utils.dateObject(event.date);

                this.year = date.getFullYear();
                this.month = date.getMonth();

                Storage.save();

                App.refresh();

                Notifications.show(
                    item ? "Событие изменено." : "Событие добавлено.",
                    "success"
                );

            }

        });

    },

    delete(id) {

        Confirm.open(
            "Удалить это событие?",
            () => {

                Storage.data.events =
                    Storage.data.events.filter(
                        item => item.id !== id
                    );

                Storage.save();

                App.refresh();

                Notifications.show("Событие удалено.");

            }
        );

    }

};


/* =========================================================
   16. STATISTICS
========================================================= */

const Statistics = {

    render() {

        const grades = Storage.data.grades;

        const values = grades.map(
            item => Number(item.value)
        );

        const average = Utils.average(values);

        DOM.text(
            "stats-average",
            average === null ? "—" : average.toFixed(2)
        );

        DOM.text(
            "stats-best",
            values.length ? Math.max(...values) : "—"
        );

        DOM.text("stats-count", values.length);

        const homework = Storage.data.homework;

        const completed = homework.filter(
            item => item.completed
        ).length;

        const completion = homework.length
            ? Math.round(completed / homework.length * 100)
            : 0;

        DOM.text(
            "stats-completion",
            completion + "%"
        );

        const subjects = [...new Set(
            grades.map(item => item.subject)
        )];

        if (!subjects.length) {

            DOM.html(
                "statistics-subjects",
                '<div class="empty-state"><p>Пока недостаточно данных.</p></div>'
            );

        } else {

            DOM.html(
                "statistics-subjects",

                subjects.map(subject => {

                    const subjectGrades = grades.filter(
                        item => item.subject === subject
                    );

                    const avg = Utils.average(
                        subjectGrades.map(item => Number(item.value))
                    );

                    const percent = avg / 5 * 100;

                    return `

                        <div class="statistics-bar">

                            <div style="display:flex;justify-content:space-between">

                                <strong>
                                    ${Utils.escape(subject)}
                                </strong>

                                <span>${avg.toFixed(2)}</span>

                            </div>

                            <div class="progress-track">

                                <div
                                    class="progress-fill"
                                    style="width:${percent}%"
                                ></div>

                            </div>

                        </div>

                    `;

                }).join("")
            );

        }

        const distribution = [2, 3, 4, 5];

        DOM.html(
            "statistics-distribution",

            distribution.map(grade => {

                const count = values.filter(
                    value => value === grade
                ).length;

                const percent = values.length
                    ? count / values.length * 100
                    : 0;

                return `

                    <div class="statistics-bar">

                        <div style="display:flex;justify-content:space-between">

                            <strong>Оценка ${grade}</strong>

                            <span>${count}</span>

                        </div>

                        <div class="progress-track">

                            <div
                                class="progress-fill"
                                style="width:${percent}%"
                            ></div>

                        </div>

                    </div>

                `;

            }).join("")
        );

    }

};


/* =========================================================
   17. GOALS
========================================================= */

const Goals = {

    render() {

        const goals = Storage.data.goals;

        DOM.text("goals-total", goals.length);

        DOM.text(
            "goals-completed",
            goals.filter(item => item.completed).length
        );

        if (!goals.length) {

            DOM.html(
                "goals-list",
                '<div class="panel empty-state"><p>Создай первую учебную цель.</p></div>'
            );

            return;

        }

        DOM.html(
            "goals-list",

            goals.map(item => {

                const progress = Utils.number(item.progress);

                return `

                    <article class="goal-card">

                        <div style="display:flex;justify-content:space-between;gap:10px">

                            <div>
                                <span class="badge ${
                                    item.completed
                                        ? "badge-success"
                                        : ""
                                }">

                                    ${item.completed
                                        ? "Завершено"
                                        : "В процессе"}

                                </span>
                            </div>

                            <div style="display:flex;gap:5px">

                                <button
                                    class="icon-button"
                                    data-action="edit-goal"
                                    data-id="${Utils.escape(item.id)}"
                                >✎</button>

                                <button
                                    class="icon-button"
                                    data-action="delete-goal"
                                    data-id="${Utils.escape(item.id)}"
                                >×</button>

                            </div>

                        </div>

                        <h3 style="margin-top:14px">
                            ${Utils.escape(item.title)}
                        </h3>

                        <p>
                            ${Utils.escape(item.description || "Учебная цель")}
                        </p>

                        <div class="progress-track">

                            <div
                                class="progress-fill"
                                style="width:${progress}%"
                            ></div>

                        </div>

                        <div class="goal-progress-label">

                            <span>Прогресс</span>

                            <strong>${progress}%</strong>

                        </div>

                        <button
                            class="btn btn-secondary"
                            style="width:100%;margin-top:16px"
                            data-action="edit-goal-progress"
                            data-id="${Utils.escape(item.id)}"
                        >

                            Обновить прогресс

                        </button>

                    </article>

                `;

            }).join("")
        );

    },

    openForm(item = null) {

        Modal.open({

            title: item ? "Изменить цель" : "Новая цель",

            fields: [

                {
                    name: "title",
                    label: "Название цели",
                    type: "text",
                    value: item?.title || ""
                },

                {
                    name: "description",
                    label: "Описание",
                    type: "textarea",
                    required: false,
                    value: item?.description || ""
                },

                {
                    name: "progress",
                    label: "Прогресс (%)",
                    type: "number",
                    min: 0,
                    max: 100,
                    value: String(item?.progress ?? 0)
                }

            ],

            submit: values => {

                const progress = Number(values.progress);

                if (
                    !Number.isInteger(progress) ||
                    progress < 0 ||
                    progress > 100
                ) {

                    Notifications.show(
                        "Прогресс должен быть целым числом от 0 до 100.",
                        "error"
                    );

                    return;

                }

                const goal = {

                    id: item?.id || Utils.id(),

                    title: values.title.trim(),

                    description: values.description.trim(),

                    progress,

                    completed: progress === 100

                };

                if (item) {

                    const index = Storage.data.goals.findIndex(
                        element => element.id === item.id
                    );

                    if (index !== -1) {
                        Storage.data.goals[index] = goal;
                    }

                } else {

                    Storage.data.goals.push(goal);

                }

                Storage.save();

                App.refresh();

                Notifications.show(
                    item ? "Цель изменена." : "Цель добавлена.",
                    "success"
                );

            }

        });

    },

    updateProgress(id) {

        const item = Storage.data.goals.find(
            element => element.id === id
        );

        if (!item) return;

        Modal.open({

            title: "Обновить прогресс",

            fields: [

                {
                    name: "progress",
                    label: "Новый прогресс (%)",
                    type: "number",
                    min: 0,
                    max: 100,
                    value: String(item.progress)
                }

            ],

            submit: values => {

                const progress = Number(values.progress);

                if (
                    !Number.isInteger(progress) ||
                    progress < 0 ||
                    progress > 100
                ) {

                    Notifications.show(
                        "Укажи число от 0 до 100.",
                        "error"
                    );

                    return;

                }

                item.progress = progress;
                item.completed = progress === 100;

                Storage.save();

                App.refresh();

                Notifications.show("Прогресс обновлён.");

            }

        });

    },

    delete(id) {

        Confirm.open(
            "Удалить эту цель?",
            () => {

                Storage.data.goals =
                    Storage.data.goals.filter(
                        item => item.id !== id
                    );

                Storage.save();

                App.refresh();

                Notifications.show("Цель удалена.");

            }
        );

    }

};


/* =========================================================
   18. PROFILE
========================================================= */

const Profile = {

    render() {

        const profile = Storage.data.profile;

        if (!profile) return;

        const fullName =
            `${profile.firstName} ${profile.lastName}`;

        const initial = profile.firstName
            ? profile.firstName.charAt(0).toUpperCase()
            : "S";

        DOM.text("sidebar-name", fullName);

        DOM.text(
            "sidebar-class",
            `${profile.class} класс`
        );

        DOM.text("sidebar-avatar", initial);

        DOM.text("topbar-avatar", initial);

        DOM.text("profile-avatar", initial);

        DOM.text("profile-fullname", fullName);

        DOM.text(
            "profile-school-info",
            `${profile.class} класс · ${profile.year}`
        );

        const profileNames = {

            general: "Общеобразовательный",
            math: "Физико-математический",
            humanities: "Гуманитарный",
            science: "Естественно-научный",
            social: "Социально-экономический",
            it: "Информационно-технологический",
            other: "Другой"

        };

        DOM.html(
            "profile-details",

            [

                ["Имя", profile.firstName],
                ["Фамилия", profile.lastName],
                ["Класс", profile.class + " класс"],
                ["Учебный год", profile.year],
                ["Профиль обучения", profileNames[profile.profile] || profile.profile]

            ].map(([label, value]) => `

                <div class="detail-row">

                    <span>${Utils.escape(label)}</span>

                    <strong>${Utils.escape(value)}</strong>

                </div>

            `).join("")
        );

    }

};


/* =========================================================
   19. SETTINGS
========================================================= */

const Settings = {

    init() {

        DOM.get("theme-toggle")?.addEventListener(
            "click",
            () => this.toggleTheme()
        );

        DOM.get("settings-theme")?.addEventListener(
            "change",
            event => this.setTheme(event.target.value)
        );

        DOM.get("settings-confirm-delete")?.addEventListener(
            "change",
            event => {

                Storage.data.settings.confirmDelete =
                    event.target.checked;

                Storage.save();

                Notifications.show("Настройка сохранена.");

            }
        );

    },

    applyTheme() {

        const theme = Storage.data.settings.theme === "light"
            ? "light"
            : "dark";

        document.documentElement.dataset.theme = theme;

        document.body.dataset.theme = theme;

        const meta = document.querySelector(
            'meta[name="theme-color"]'
        );

        if (meta) {

            meta.content = theme === "light"
                ? "#f3f4f8"
                : "#101114";

        }

        DOM.setValue("settings-theme", theme);

        const checkbox = DOM.get("settings-confirm-delete");

        if (checkbox) {

            checkbox.checked =
                Storage.data.settings.confirmDelete !== false;

        }

    },

    setTheme(theme) {

        if (!["dark", "light"].includes(theme)) return;

        Storage.data.settings.theme = theme;

        Storage.save();

        this.applyTheme();

        Notifications.show(
            theme === "dark"
                ? "Включена тёмная тема."
                : "Включена светлая тема."
        );

    },

    toggleTheme() {

        const current = Storage.data.settings.theme;

        this.setTheme(
            current === "dark" ? "light" : "dark"
        );

    }

};


/* =========================================================
   20. ACTION CONTROLLER
========================================================= */

const Actions = {

    init() {

        document.addEventListener("click", event => {

            const button = event.target.closest("[data-action]");

            if (!button) return;

            const action = button.dataset.action;

            const id = button.dataset.id;

            this.execute(action, id);

        });

    },

    execute(action, id) {

        switch (action) {

            /* GRADES */

            case "add-grade":

                Grades.openForm();

                break;

            case "edit-grade": {

                const item = Storage.data.grades.find(
                    element => element.id === id
                );

                if (item) Grades.openForm(item);

                break;

            }

            case "delete-grade":

                Grades.delete(id);

                break;


            /* HOMEWORK */

            case "add-homework":

                Homework.openForm();

                break;

            case "edit-homework": {

                const item = Storage.data.homework.find(
                    element => element.id === id
                );

                if (item) Homework.openForm(item);

                break;

            }

            case "delete-homework":

                Homework.delete(id);

                break;

            case "toggle-homework":

                Homework.toggle(id);

                break;


            /* SCHEDULE */

            case "edit-schedule":

                Schedule.openForm();

                break;

            case "edit-lesson": {

                const item = Storage.data.schedule.find(
                    element => element.id === id
                );

                if (item) Schedule.openForm(item);

                break;

            }

            case "delete-lesson":

                Schedule.delete(id);

                break;


            /* CALENDAR */

            case "add-event":

                Calendar.openForm();

                break;

            case "edit-event": {

                const item = Storage.data.events.find(
                    element => element.id === id
                );

                if (item) Calendar.openForm(item);

                break;

            }

            case "delete-event":

                Calendar.delete(id);

                break;


            /* GOALS */

            case "add-goal":

                Goals.openForm();

                break;

            case "edit-goal": {

                const item = Storage.data.goals.find(
                    element => element.id === id
                );

                if (item) Goals.openForm(item);

                break;

            }

            case "edit-goal-progress":

                Goals.updateProgress(id);

                break;

            case "delete-goal":

                Goals.delete(id);

                break;


            /* PROFILE */

            case "edit-profile":

                Auth.edit();

                break;


            /* SETTINGS */

            case "export-data":

                Storage.export();

                break;

            case "import-data":

                DOM.get("import-file")?.click();

                break;

            case "reset-data":

                Confirm.open(
                    "Все локальные данные School OS будут удалены. Продолжить?",
                    () => {

                        Storage.reset();

                        Notifications.show(
                            "Данные приложения сброшены.",
                            "success"
                        );

                        setTimeout(() => {
                            location.reload();
                        }, 500);

                    },
                    "Сброс приложения"
                );

                break;

        }

    }

};


/* =========================================================
   21. APPLICATION
========================================================= */

const App = {

    initialized: false,

    init() {

        if (this.initialized) return;

        this.initialized = true;

        try {

            Storage.init();

            Auth.init();

            Navigation.init();

            Modal.init();

            Confirm.init();

            Schedule.init();

            Homework.init();

            Calendar.init();

            Settings.init();

            Actions.init();

            const importInput = DOM.get("import-file");

            importInput?.addEventListener(
                "change",
                async event => {

                    const file = event.target.files?.[0];

                    if (file) {
                        await Storage.import(file);
                    }

                    event.target.value = "";

                }
            );

            DOM.get("welcome-next")?.addEventListener(
                "click",
                () => {

                    DOM.hide("welcome-screen");

                    DOM.show("registration-screen");

                }
            );

            this.setupKeyboard();

            Settings.applyTheme();

            this.showCurrentScreen();

            DOM.hide("loading-screen");

            console.info(
                `School OS ${APP_VERSION} initialized successfully.`
            );

        } catch (error) {

            console.error(
                "Application initialization failed:",
                error
            );

            DOM.hide("loading-screen");

            Notifications.show(
                "Ошибка запуска приложения. Проверь консоль.",
                "error"
            );

        }

    },

    showCurrentScreen() {

        if (Storage.data.profile) {

            this.openMain();

        } else {

            DOM.hide("main-screen");

            DOM.hide("registration-screen");

            DOM.show("welcome-screen");

        }

    },

    openMain() {

        DOM.hide("welcome-screen");

        DOM.hide("registration-screen");

        DOM.show("main-screen");

        this.refresh();

        Navigation.open("dashboard");

    },

    renderPage(page) {

        switch (page) {

            case "dashboard":

                Dashboard.render();

                break;

            case "schedule":

                Schedule.render();

                break;

            case "grades":

                Grades.render();

                break;

            case "homework":

                Homework.render();

                break;

            case "calendar":

                Calendar.render();

                break;

            case "statistics":

                Statistics.render();

                break;

            case "goals":

                Goals.render();

                break;

            case "profile":

                Profile.render();

                break;

            case "settings":

                Settings.applyTheme();

                break;

        }

    },

    refresh() {

        Dashboard.render();

        Schedule.render();

        Grades.render();

        Homework.render();

        Calendar.render();

        Statistics.render();

        Goals.render();

        Profile.render();

        Settings.applyTheme();

    },

    setupKeyboard() {

        document.addEventListener("keydown", event => {

            if (event.key === "Escape") {

                Modal.close();

                Confirm.close();

                DOM.get("sidebar")?.classList.remove("open");

            }

        });

    }

};


/* =========================================================
   22. START APPLICATION
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    App.init();

});


/* =========================================================
   END OF SCHOOL OS 2.6
========================================================= */
