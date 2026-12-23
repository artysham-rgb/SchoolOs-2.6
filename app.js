
"use strict";

/* =========================================================
   SCHOOL OS 2.6
   Main application logic
   No external libraries required
========================================================= */

const APP_VERSION = "2.6";
const STORAGE_KEY = "schoolOS_v26_data";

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
  "Теория вероятностей",
  "Обществознание",
  "Информатика",
  "ОБЗР",
  "Теннис",
  "Физкультура",
  "Музыка",
  "Технология / ИКТ",
  "Дополнительный русский язык",
  "Классный час",
  "Другой предмет"
];

const WEEKDAYS = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница"
];

const SHORT_DAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ"];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) =>
  Array.from(root.querySelectorAll(selector));

const Utils = {
  id() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  },

  today() {
    const d = new Date();
    return this.dateString(d);
  },

  dateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  },

  parseDate(value) {
    if (!value) return new Date();
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  },

  addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
  },

  mondayOf(date) {
    const result = new Date(date);
    const day = result.getDay();
    result.setDate(result.getDate() + (day === 0 ? -6 : 1 - day));
    result.setHours(0, 0, 0, 0);
    return result;
  },

  escape(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  },

  formatDate(value, options = {}) {
    if (!value) return "—";
    return this.parseDate(value).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      ...options
    });
  },

  formatShortDate(date) {
    return date.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short"
    });
  },

  average(values) {
    const numbers = values
      .map(Number)
      .filter(n => Number.isFinite(n) && n >= 1 && n <= 5);

    if (!numbers.length) return null;

    return numbers.reduce((a, b) => a + b, 0) / numbers.length;
  },

  number(value) {
    return Number(value).toLocaleString("ru-RU", {
      maximumFractionDigits: 2
    });
  },

  initials(first, last) {
    return `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase() || "S";
  },

  isValidTime(value) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  },

  weekdayIndex(dateString) {
    const day = this.parseDate(dateString).getDay();
    return day === 0 ? 6 : day - 1;
  }
};


/* =========================================================
   DEFAULT DATA
========================================================= */

function createDefaultData() {
  return {
    version: APP_VERSION,

    profile: null,

    settings: {
      theme: "dark"
    },

    schedule: [],

    grades: [],

    homework: [],

    events: [],

    goals: [],

    createdAt: new Date().toISOString()
  };
}


/* =========================================================
   STORAGE
========================================================= */

const Storage = {
  data: null,

  init() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);

      if (!raw) {
        this.data = createDefaultData();
        this.save();
        return;
      }

      const parsed = JSON.parse(raw);

      if (!parsed || typeof parsed !== "object") {
        throw new Error("Invalid application data");
      }

      const defaults = createDefaultData();

      this.data = {
        ...defaults,
        ...parsed,
        profile: parsed.profile || null,
        settings: {
          ...defaults.settings,
          ...(parsed.settings || {})
        },
        schedule: Array.isArray(parsed.schedule) ? parsed.schedule : [],
        grades: Array.isArray(parsed.grades) ? parsed.grades : [],
        homework: Array.isArray(parsed.homework) ? parsed.homework : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : []
      };

      this.data.version = APP_VERSION;
      this.save();

    } catch (error) {
      console.error("School OS storage error:", error);

      this.data = createDefaultData();
      this.save();

      Toast.show(
        "Не удалось прочитать старые данные. Создано новое хранилище.",
        "warning"
      );
    }
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      return true;
    } catch (error) {
      console.error("Save error:", error);
      Toast.show("Не удалось сохранить данные.", "error");
      return false;
    }
  },

  update() {
    this.save();
    App.refresh();
  },

  export() {
    const blob = new Blob(
      [JSON.stringify(this.data, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `school-os-backup-${Utils.today()}.json`;
    link.click();

    URL.revokeObjectURL(url);
    Toast.show("Резервная копия подготовлена.", "success");
  },

  import(file) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);

        if (!imported || typeof imported !== "object") {
          throw new Error("Некорректный файл");
        }

        const arrays = [
          "schedule",
          "grades",
          "homework",
          "events",
          "goals"
        ];

        arrays.forEach(key => {
          if (!Array.isArray(imported[key])) {
            imported[key] = [];
          }
        });

        this.data = {
          ...createDefaultData(),
          ...imported,
          settings: {
            theme: "dark",
            ...(imported.settings || {})
          }
        };

        this.save();
        App.refresh();
        Settings.applyTheme();

        Toast.show("Данные успешно импортированы.", "success");

      } catch (error) {
        console.error(error);
        Toast.show("Не удалось импортировать файл.", "error");
      }
    };

    reader.readAsText(file);
  },

  reset() {
    localStorage.removeItem(STORAGE_KEY);
    this.data = createDefaultData();
    this.save();
    location.reload();
  }
};


/* =========================================================
   DOM HELPERS
========================================================= */

const DOM = {
  show(id) {
    const element = document.getElementById(id);
    if (element) element.classList.remove("hidden");
  },

  hide(id) {
    const element = document.getElementById(id);
    if (element) element.classList.add("hidden");
  },

  text(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value ?? "";
  },

  html(id, value) {
    const element = document.getElementById(id);
    if (element) element.innerHTML = value ?? "";
  },

  value(id) {
    return document.getElementById(id)?.value ?? "";
  },

  setValue(id, value) {
    const element = document.getElementById(id);
    if (element) element.value = value ?? "";
  }
};


/* =========================================================
   TOAST NOTIFICATIONS
========================================================= */

const Toast = {
  show(message, type = "success") {
    const container = $("#toast-container");
    if (!container) return;

    const item = document.createElement("div");
    item.className = `toast toast-${type}`;
    item.textContent = message;

    container.appendChild(item);

    requestAnimationFrame(() => item.classList.add("visible"));

    setTimeout(() => {
      item.classList.remove("visible");
      setTimeout(() => item.remove(), 300);
    }, 3000);
  }
};


/* =========================================================
   CONFIRM DIALOG
========================================================= */

const Confirm = {
  callback: null,

  open(title, message, callback) {
    this.callback = callback;

    DOM.text("confirm-title", title);
    DOM.text("confirm-message", message);
    DOM.show("confirm-overlay");
  },

  close() {
    DOM.hide("confirm-overlay");
    this.callback = null;
  },

  accept() {
    if (typeof this.callback === "function") {
      this.callback();
    }

    this.close();
  }
};


/* =========================================================
   UNIVERSAL MODAL
========================================================= */

const Modal = {
  callback: null,

  open(title, fields, callback, eyebrow = "РЕДАКТИРОВАНИЕ") {
    this.callback = callback;

    DOM.text("modal-title", title);
    DOM.text("modal-eyebrow", eyebrow);

    const container = $("#modal-fields");
    if (!container) return;

    container.innerHTML = fields.map(field => {
      const id = Utils.escape(field.id);
      const label = Utils.escape(field.label || "");
      const value = Utils.escape(field.value ?? "");
      const required = field.required ? "required" : "";
      const placeholder = Utils.escape(field.placeholder || "");

      if (field.type === "textarea") {
        return `
          <div class="form-group">
            <label for="${id}">${label}</label>
            <textarea id="${id}" name="${id}"
              placeholder="${placeholder}" ${required}>${value}</textarea>
          </div>`;
      }

      if (field.type === "select") {
        const options = (field.options || []).map(option => {
          const optionValue = typeof option === "string"
            ? option
            : option.value;

          const optionLabel = typeof option === "string"
            ? option
            : option.label;

          const selected = String(optionValue) === String(field.value)
            ? "selected"
            : "";

          return `<option value="${Utils.escape(optionValue)}" ${selected}>
            ${Utils.escape(optionLabel)}
          </option>`;
        }).join("");

        return `
          <div class="form-group">
            <label for="${id}">${label}</label>
            <select id="${id}" name="${id}" ${required}>
              ${options}
            </select>
          </div>`;
      }

      return `
        <div class="form-group">
          <label for="${id}">${label}</label>
          <input
            id="${id}"
            name="${id}"
            type="${Utils.escape(field.type || "text")}"
            value="${value}"
            placeholder="${placeholder}"
            ${field.min !== undefined ? `min="${field.min}"` : ""}
            ${field.max !== undefined ? `max="${field.max}"` : ""}
            ${required}
          >
        </div>`;
    }).join("");

    DOM.show("modal-overlay");

    setTimeout(() => {
      const first = $("#modal-fields input, #modal-fields select, #modal-fields textarea");
      first?.focus();
    }, 50);
  },

  close() {
    DOM.hide("modal-overlay");
    this.callback = null;

    const form = $("#modal-form");
    form?.reset();
  },

  submit(event) {
    event.preventDefault();

    if (!this.callback) return;

    const formData = new FormData(event.currentTarget);
    const values = Object.fromEntries(formData.entries());

    this.callback(values);
    this.close();
  }
};


/* =========================================================
   AUTHENTICATION / PROFILE
========================================================= */

const Auth = {
  init() {
    const form = $("#registration-form");

    form?.addEventListener("submit", event => {
      event.preventDefault();

      const first = DOM.value("reg-firstname").trim();
      const last = DOM.value("reg-lastname").trim();
      const schoolClass = DOM.value("reg-class");
      const year = DOM.value("reg-year");
      const profile = DOM.value("reg-profile");

      if (!first || !last || !schoolClass || !year || !profile) {
        Toast.show("Заполни все поля.", "warning");
        return;
      }

      Storage.data.profile = {
        firstname: first,
        lastname: last,
        schoolClass,
        year,
        profile,
        createdAt: new Date().toISOString()
      };

      Storage.save();

      DOM.hide("registration-screen");
      DOM.show("main-screen");

      App.refresh();
      Toast.show("Профиль успешно создан!", "success");
    });

    $("#welcome-next")?.addEventListener("click", () => {
      DOM.hide("welcome-screen");

      if (Storage.data.profile) {
        DOM.show("main-screen");
        App.refresh();
      } else {
        DOM.show("registration-screen");
      }
    });
  },

  edit() {
    const profile = Storage.data.profile || {};

    Modal.open("Редактировать профиль", [
      {
        id: "firstname",
        label: "Имя",
        value: profile.firstname || "",
        required: true
      },
      {
        id: "lastname",
        label: "Фамилия",
        value: profile.lastname || "",
        required: true
      },
      {
        id: "schoolClass",
        label: "Класс",
        type: "select",
        value: profile.schoolClass || "8",
        options: Array.from({ length: 7 }, (_, i) => ({
          value: String(i + 5),
          label: `${i + 5} класс`
        }))
      },
      {
        id: "year",
        label: "Учебный год",
        type: "select",
        value: profile.year || "2026/2027",
        options: [
          "2026/2027",
          "2027/2028",
          "2028/2029",
          "2029/2030"
        ]
      },
      {
        id: "profile",
        label: "Профиль обучения",
        type: "select",
        value: profile.profile || "Общеобразовательный",
        options: [
          "Общеобразовательный",
          "Физико-математический",
          "Гуманитарный",
          "Естественно-научный",
          "Социально-экономический",
          "Другой"
        ]
      }
    ], values => {
      Storage.data.profile = {
        ...Storage.data.profile,
        ...values
      };

      Storage.update();
      Toast.show("Профиль обновлён.", "success");
    });
  }
};


/* =========================================================
   NAVIGATION
========================================================= */

const Navigation = {
  current: "dashboard",

  names: {
    dashboard: "Главная",
    schedule: "Расписание",
    grades: "Оценки",
    homework: "Домашние задания",
    calendar: "Календарь",
    statistics: "Статистика",
    goals: "Мои цели",
    profile: "Профиль",
    settings: "Настройки"
  },

  go(page) {
    if (!this.names[page]) return;

    this.current = page;

    $$(".page").forEach(element => {
      element.classList.add("hidden");
      element.classList.remove("active");
    });

    const target = $(`#page-${page}`);

    if (target) {
      target.classList.remove("hidden");
      target.classList.add("active");
    }

    $$(".nav-item").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.page === page
      );
    });

    DOM.text("breadcrumb", this.names[page]);

    $("#sidebar")?.classList.remove("open");

    App.renderCurrentPage();
  },

  init() {
    document.addEventListener("click", event => {
      const button = event.target.closest("[data-page]");
      if (!button) return;

      this.go(button.dataset.page);
    });

    $("#menu-toggle")?.addEventListener("click", () => {
      $("#sidebar")?.classList.toggle("open");
    });
  }
};


/* =========================================================
   SCHEDULE
========================================================= */

const Schedule = {
  selectedDay: Utils.weekdayIndex(Utils.today()),
  dashboardWeekOffset: 0,
  selectedDate: Utils.today(),

  init() {
    this.selectedDay = Utils.weekdayIndex(Utils.today());

    document.addEventListener("click", event => {
      const dayButton = event.target.closest("[data-schedule-day]");

      if (dayButton) {
        this.selectedDay = Number(dayButton.dataset.scheduleDay);
        this.render();
        this.renderDashboard();
      }

      const weekDayButton = event.target.closest("[data-week-date]");

      if (weekDayButton) {
        this.selectedDate = weekDayButton.dataset.weekDate;
        this.selectedDay = Utils.weekdayIndex(this.selectedDate);
        this.renderDashboard();
        this.render();
      }

      const edit = event.target.closest("[data-edit-lesson]");
      if (edit) this.edit(edit.dataset.editLesson);

      const remove = event.target.closest("[data-delete-lesson]");
      if (remove) this.remove(remove.dataset.deleteLesson);
    });

    $("#week-prev")?.addEventListener("click", () => {
      this.dashboardWeekOffset--;
      this.renderDashboard();
    });

    $("#week-next")?.addEventListener("click", () => {
      this.dashboardWeekOffset++;
      this.renderDashboard();
    });
  },

  lessonsForDay(day) {
    return Storage.data.schedule
      .filter(item => Number(item.day) === Number(day))
      .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  },

  renderTabs() {
    const container = $("#schedule-tabs");
    if (!container) return;

    container.innerHTML = WEEKDAYS.map((day, index) => `
      <button class="schedule-tab ${index === this.selectedDay ? "active" : ""}"
        data-schedule-day="${index}">
        ${SHORT_DAYS[index]}
      </button>
    `).join("");
  },

  renderLessons(containerId, day) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const lessons = this.lessonsForDay(day);

    if (!lessons.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">▦</div>
          <h3>Уроков пока нет</h3>
          <p>Добавь уроки для этого дня недели.</p>
          <button class="btn btn-secondary" data-action="add-lesson">
            ＋ Добавить урок
          </button>
        </div>`;
      return;
    }

    container.innerHTML = lessons.map((lesson, index) => `
      <article class="lesson-card">
        <div class="lesson-number">${String(index + 1).padStart(2, "0")}</div>
        <div class="lesson-time">${Utils.escape(lesson.time || "—")}</div>
        <div class="lesson-info">
          <strong>${Utils.escape(lesson.subject)}</strong>
          <span>${lesson.room ? `Кабинет ${Utils.escape(lesson.room)}` : "Кабинет не указан"}</span>
        </div>
        <div class="lesson-actions">
          <button class="icon-button" data-edit-lesson="${lesson.id}" aria-label="Изменить">✎</button>
          <button class="icon-button" data-delete-lesson="${lesson.id}" aria-label="Удалить">×</button>
        </div>
      </article>
    `).join("");
  },

  render() {
    this.renderTabs();

    const title = WEEKDAYS[this.selectedDay] || "Расписание";
    DOM.text("selected-day-title", title);

    const lessons = this.lessonsForDay(this.selectedDay);
    DOM.text("selected-day-count", `${lessons.length} уроков`);

    this.renderLessons("schedule-list", this.selectedDay);
  },

  renderDashboard() {
    const today = Utils.parseDate(Utils.today());
    const monday = Utils.addDays(
      Utils.mondayOf(today),
      this.dashboardWeekOffset * 7
    );

    const friday = Utils.addDays(monday, 4);

    DOM.text(
      "week-title",
      `${Utils.formatShortDate(monday)} — ${Utils.formatShortDate(friday)}`
    );

    const strip = $("#week-strip");

    if (strip) {
      strip.innerHTML = Array.from({ length: 5 }, (_, index) => {
        const date = Utils.addDays(monday, index);
        const dateString = Utils.dateString(date);

        const isToday = dateString === Utils.today();
        const isSelected = dateString === this.selectedDate;

        return `
          <button
            class="week-day ${isToday ? "today" : ""} ${isSelected ? "selected" : ""}"
            data-week-date="${dateString}">
            <span>${SHORT_DAYS[index]}</span>
            <strong>${date.getDate()}</strong>
            <small>${date.toLocaleDateString("ru-RU", { month: "short" })}</small>
          </button>`;
      }).join("");
    }

    const selected = Utils.parseDate(this.selectedDate);

    DOM.text(
      "selected-day-title",
      `${WEEKDAYS[Utils.weekdayIndex(this.selectedDate)]}, ${Utils.formatDate(this.selectedDate)}`
    );

    const day = Utils.weekdayIndex(this.selectedDate);
    const lessons = this.lessonsForDay(day);

    DOM.text("selected-day-count", `${lessons.length} уроков`);
    this.renderLessons("dashboard-schedule", day);
  },

  add() {
    Modal.open("Добавить урок", [
      {
        id: "day",
        label: "День недели",
        type: "select",
        value: String(this.selectedDay),
        options: WEEKDAYS.map((name, index) => ({
          value: String(index),
          label: name
        }))
      },
      {
        id: "subject",
        label: "Предмет",
        type: "select",
        required: true,
        options: SUBJECTS
      },
      {
        id: "time",
        label: "Время начала",
        type: "time",
        value: "09:00",
        required: true
      },
      {
        id: "room",
        label: "Кабинет",
        placeholder: "Например, 204"
      }
    ], values => {
      if (!Utils.isValidTime(values.time)) {
        Toast.show("Укажи корректное время.", "warning");
        return;
      }

      Storage.data.schedule.push({
        id: Utils.id(),
        day: Number(values.day),
        subject: values.subject,
        time: values.time,
        room: values.room.trim()
      });

      Storage.update();
      Toast.show("Урок добавлен.", "success");
    });
  },

  edit(id) {
    const lesson = Storage.data.schedule.find(item => item.id === id);
    if (!lesson) return;

    Modal.open("Редактировать урок", [
      {
        id: "day",
        label: "День недели",
        type: "select",
        value: String(lesson.day),
        options: WEEKDAYS.map((name, index) => ({
          value: String(index),
          label: name
        }))
      },
      {
        id: "subject",
        label: "Предмет",
        type: "select",
        value: lesson.subject,
        options: [...new Set([...SUBJECTS, lesson.subject])]
      },
      {
        id: "time",
        label: "Время начала",
        type: "time",
        value: lesson.time || "09:00",
        required: true
      },
      {
        id: "room",
        label: "Кабинет",
        value: lesson.room || ""
      }
    ], values => {
      if (!Utils.isValidTime(values.time)) {
        Toast.show("Укажи корректное время.", "warning");
        return;
      }

      Object.assign(lesson, {
        day: Number(values.day),
        subject: values.subject,
        time: values.time,
        room: values.room.trim()
      });

      Storage.update();
      Toast.show("Урок обновлён.", "success");
    });
  },

  remove(id) {
    Confirm.open(
      "Удалить урок?",
      "Это действие нельзя отменить.",
      () => {
        Storage.data.schedule =
          Storage.data.schedule.filter(item => item.id !== id);

        Storage.update();
        Toast.show("Урок удалён.", "success");
      }
    );
  }
};


/* =========================================================
   GRADES
========================================================= */

const Grades = {
  init() {
    document.addEventListener("click", event => {
      const edit = event.target.closest("[data-edit-grade]");
      if (edit) this.edit(edit.dataset.editGrade);

      const remove = event.target.closest("[data-delete-grade]");
      if (remove) this.remove(remove.dataset.deleteGrade);
    });
  },

  getAverage() {
    return Utils.average(
      Storage.data.grades.map(grade => grade.value)
    );
  },

  averageForSubject(subject) {
    return Utils.average(
      Storage.data.grades
        .filter(grade => grade.subject === subject)
        .map(grade => grade.value)
    );
  },

  add() {
    Modal.open("Добавить оценку", [
      {
        id: "subject",
        label: "Предмет",
        type: "select",
        options: SUBJECTS,
        required: true
      },
      {
        id: "value",
        label: "Оценка",
        type: "select",
        options: ["5", "4", "3", "2"],
        required: true
      },
      {
        id: "date",
        label: "Дата",
        type: "date",
        value: Utils.today(),
        required: true
      },
      {
        id: "type",
        label: "Тип работы",
        type: "select",
        options: ["Ответ", "Самостоятельная", "Контрольная", "Домашняя работа", "Тест", "Другое"]
      }
    ], values => {
      Storage.data.grades.push({
        id: Utils.id(),
        subject: values.subject,
        value: Number(values.value),
        date: values.date,
        type: values.type || "Ответ"
      });

      Storage.update();
      Toast.show("Оценка добавлена.", "success");
    });
  },

  edit(id) {
    const grade = Storage.data.grades.find(item => item.id === id);
    if (!grade) return;

    Modal.open("Изменить оценку", [
      {
        id: "subject",
        label: "Предмет",
        type: "select",
        value: grade.subject,
        options: [...new Set([...SUBJECTS, grade.subject])]
      },
      {
        id: "value",
        label: "Оценка",
        type: "select",
        value: String(grade.value),
        options: ["5", "4", "3", "2"]
      },
      {
        id: "date",
        label: "Дата",
        type: "date",
        value: grade.date
      },
      {
        id: "type",
        label: "Тип работы",
        value: grade.type,
        options: ["Ответ", "Самостоятельная", "Контрольная", "Домашняя работа", "Тест", "Другое"]
          .map(item => ({ value: item, label: item })),
        type: "select"
      }
    ], values => {
      Object.assign(grade, {
        ...values,
        value: Number(values.value)
      });

      Storage.update();
      Toast.show("Оценка изменена.", "success");
    });
  },

  remove(id) {
    Confirm.open("Удалить оценку?", "Оценка будет удалена из истории.", () => {
      Storage.data.grades =
        Storage.data.grades.filter(item => item.id !== id);

      Storage.update();
    });
  },

  renderGauge(average) {
    const container = $("#grades-chart");
    if (!container) return;

    const value = average ?? 0;
    const percentage = value / 5;

    const radius = 100;
    const circumference = Math.PI * radius;
    const dash = circumference * percentage;

    container.innerHTML = `
      <div class="grade-gauge">
        <svg viewBox="0 0 240 145" role="img" aria-label="Средний балл">
          <path
            d="M 20 120 A 100 100 0 0 1 220 120"
            fill="none"
            stroke="var(--border-color)"
            stroke-width="15"
            stroke-linecap="round"
          />
          <path
            d="M 20 120 A 100 100 0 0 1 220 120"
            fill="none"
            stroke="var(--accent-color)"
            stroke-width="15"
            stroke-linecap="round"
            stroke-dasharray="${dash} ${circumference}"
          />
          <text x="120" y="102" text-anchor="middle"
            class="gauge-number">${average === null ? "—" : value.toFixed(2).replace(".", ",")}</text>
          <text x="120" y="126" text-anchor="middle"
            class="gauge-caption">ИЗ 5,00</text>
        </svg>
      </div>
      <div class="gauge-description">
        ${average === null ? "Добавь оценки, чтобы увидеть результат." :
          value >= 4.5 ? "Отличная успеваемость!" :
          value >= 3.5 ? "Хороший результат. Продолжай!" :
          value >= 3 ? "Есть возможности для улучшения." :
          "Пора уделить внимание учёбе."}
      </div>
    `;
  },

  render() {
    const grades = Storage.data.grades;
    const average = this.getAverage();

    DOM.text(
      "grades-average",
      average === null ? "—" : average.toFixed(2).replace(".", ",")
    );

    DOM.text("grades-total", grades.length);

    this.renderGauge(average);

    const subjects = [...new Set([
      ...SUBJECTS.filter(subject =>
        grades.some(grade => grade.subject === subject)
      ),
      ...grades.map(grade => grade.subject)
    ])];

    const subjectContainer = $("#grades-subjects");

    if (subjectContainer) {
      subjectContainer.innerHTML = subjects.length
        ? subjects.map(subject => {
            const subjectGrades = grades.filter(
              grade => grade.subject === subject
            );

            const avg = this.averageForSubject(subject);

            return `
              <article class="subject-card">
                <div>
                  <strong>${Utils.escape(subject)}</strong>
                  <span>${subjectGrades.length} оценок</span>
                </div>
                <div class="subject-average">
                  ${avg === null ? "—" : avg.toFixed(2).replace(".", ",")}
                </div>
              </article>`;
          }).join("")
        : `<div class="empty-state">
             <h3>Оценок пока нет</h3>
             <p>Добавь первую оценку.</p>
           </div>`;
    }

    const tbody = $("#grades-table-body");

    if (tbody) {
      const sorted = [...grades].sort((a, b) =>
        (b.date || "").localeCompare(a.date || "")
      );

      tbody.innerHTML = sorted.length
        ? sorted.map(grade => `
          <tr>
            <td>${Utils.escape(grade.subject)}</td>
            <td><strong class="grade-value grade-${grade.value}">${grade.value}</strong></td>
            <td>${Utils.escape(Utils.formatDate(grade.date))}</td>
            <td>${Utils.escape(grade.type || "—")}</td>
            <td>
              <button class="icon-button" data-edit-grade="${grade.id}">✎</button>
              <button class="icon-button" data-delete-grade="${grade.id}">×</button>
            </td>
          </tr>
        `).join("")
        : `<tr><td colspan="5">Оценок пока нет.</td></tr>`;
    }
  }
};


/* =========================================================
   HOMEWORK
========================================================= */

const Homework = {
  filter: "all",

  init() {
    $("#homework-filters")?.addEventListener("click", event => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;

      this.filter = button.dataset.filter;

      $$("#homework-filters [data-filter]").forEach(item => {
        item.classList.toggle("active", item === button);
      });

      this.render();
    });

    document.addEventListener("click", event => {
      const toggle = event.target.closest("[data-toggle-homework]");
      if (toggle) this.toggle(toggle.dataset.toggleHomework);

      const edit = event.target.closest("[data-edit-homework]");
      if (edit) this.edit(edit.dataset.editHomework);

      const remove = event.target.closest("[data-delete-homework]");
      if (remove) this.remove(remove.dataset.deleteHomework);
    });
  },

  add() {
    Modal.open("Новое домашнее задание", [
      {
        id: "subject",
        label: "Предмет",
        type: "select",
        options: SUBJECTS,
        required: true
      },
      {
        id: "title",
        label: "Задание",
        placeholder: "Например, упражнения 5–8",
        required: true
      },
      {
        id: "description",
        label: "Дополнительная информация",
        type: "textarea"
      },
      {
        id: "dueDate",
        label: "Срок выполнения",
        type: "date",
        value: Utils.today()
      }
    ], values => {
      Storage.data.homework.push({
        id: Utils.id(),
        ...values,
        completed: false,
        createdAt: Utils.today()
      });

      Storage.update();
      Toast.show("Задание добавлено.", "success");
    });
  },

  edit(id) {
    const item = Storage.data.homework.find(task => task.id === id);
    if (!item) return;

    Modal.open("Изменить задание", [
      {
        id: "subject",
        label: "Предмет",
        type: "select",
        value: item.subject,
        options: [...new Set([...SUBJECTS, item.subject])]
      },
      {
        id: "title",
        label: "Задание",
        value: item.title,
        required: true
      },
      {
        id: "description",
        label: "Описание",
        type: "textarea",
        value: item.description || ""
      },
      {
        id: "dueDate",
        label: "Срок выполнения",
        type: "date",
        value: item.dueDate || ""
      }
    ], values => {
      Object.assign(item, values);
      Storage.update();
      Toast.show("Задание обновлено.", "success");
    });
  },

  toggle(id) {
    const item = Storage.data.homework.find(task => task.id === id);
    if (!item) return;

    item.completed = !item.completed;
    Storage.update();

    Toast.show(
      item.completed ? "Задание выполнено!" : "Задание возвращено в активные.",
      "success"
    );
  },

  remove(id) {
    Confirm.open("Удалить задание?", "Задание будет удалено.", () => {
      Storage.data.homework =
        Storage.data.homework.filter(item => item.id !== id);

      Storage.update();
    });
  },

  render() {
    const all = Storage.data.homework;

    const pending = all.filter(item => !item.completed);
    const completed = all.filter(item => item.completed);

    DOM.text("homework-total", all.length);
    DOM.text("homework-pending", pending.length);
    DOM.text("homework-done", completed.length);

    let filtered = all;

    if (this.filter === "pending") filtered = pending;
    if (this.filter === "completed") filtered = completed;

    const container = $("#homework-list");
    if (!container) return;

    filtered.sort((a, b) =>
      (a.dueDate || "9999").localeCompare(b.dueDate || "9999")
    );

    container.innerHTML = filtered.length
      ? filtered.map(item => `
        <article class="homework-card ${item.completed ? "completed" : ""}">
          <button class="homework-check ${item.completed ? "checked" : ""}"
            data-toggle-homework="${item.id}">
            ${item.completed ? "✓" : ""}
          </button>
          <div class="homework-info">
            <strong>${Utils.escape(item.title)}</strong>
            <span>${Utils.escape(item.subject)}</span>
            <small>${item.dueDate ? `Срок: ${Utils.escape(Utils.formatDate(item.dueDate))}` : "Без срока"}</small>
            ${item.description ? `<p>${Utils.escape(item.description)}</p>` : ""}
          </div>
          <div class="homework-actions">
            <button class="icon-button" data-edit-homework="${item.id}">✎</button>
            <button class="icon-button" data-delete-homework="${item.id}">×</button>
          </div>
        </article>
      `).join("")
      : `<div class="empty-state">
          <h3>Заданий нет</h3>
          <p>Здесь будут отображаться твои домашние задания.</p>
        </div>`;
  }
};


/* =========================================================
   CALENDAR
========================================================= */

const Calendar = {
  current: new Date(),
  selectedDate: Utils.today(),

  init() {
    $("#calendar-prev")?.addEventListener("click", () => {
      this.current.setMonth(this.current.getMonth() - 1);
      this.render();
    });

    $("#calendar-next")?.addEventListener("click", () => {
      this.current.setMonth(this.current.getMonth() + 1);
      this.render();
    });

    $("#calendar-days")?.addEventListener("click", event => {
      const button = event.target.closest("[data-calendar-date]");
      if (!button) return;

      this.selectedDate = button.dataset.calendarDate;
      this.render();
    });

    document.addEventListener("click", event => {
      const edit = event.target.closest("[data-edit-event]");
      if (edit) this.edit(edit.dataset.editEvent);

      const remove = event.target.closest("[data-delete-event]");
      if (remove) this.remove(remove.dataset.deleteEvent);
    });
  },

  add() {
    Modal.open("Добавить событие", [
      {
        id: "title",
        label: "Название события",
        placeholder: "Например, контрольная по алгебре",
        required: true
      },
      {
        id: "type",
        label: "Тип события",
        type: "select",
        options: ["Контрольная", "Тест", "Событие", "Проект", "Другое"]
      },
      {
        id: "date",
        label: "Дата",
        type: "date",
        value: this.selectedDate,
        required: true
      },
      {
        id: "description",
        label: "Описание",
        type: "textarea"
      }
    ], values => {
      Storage.data.events.push({
        id: Utils.id(),
        ...values
      });

      Storage.update();
      Toast.show("Событие добавлено.", "success");
    });
  },

  edit(id) {
    const item = Storage.data.events.find(event => event.id === id);
    if (!item) return;

    Modal.open("Редактировать событие", [
      {
        id: "title",
        label: "Название",
        value: item.title,
        required: true
      },
      {
        id: "type",
        label: "Тип",
        type: "select",
        value: item.type,
        options: ["Контрольная", "Тест", "Событие", "Проект", "Другое"]
      },
      {
        id: "date",
        label: "Дата",
        type: "date",
        value: item.date,
        required: true
      },
      {
        id: "description",
        label: "Описание",
        type: "textarea",
        value: item.description || ""
      }
    ], values => {
      Object.assign(item, values);
      Storage.update();
      Toast.show("Событие обновлено.", "success");
    });
  },

  remove(id) {
    Confirm.open("Удалить событие?", "Событие будет удалено из календаря.", () => {
      Storage.data.events =
        Storage.data.events.filter(item => item.id !== id);

      Storage.update();
    });
  },

  render() {
    const year = this.current.getFullYear();
    const month = this.current.getMonth();

    DOM.text(
      "calendar-month",
      this.current.toLocaleDateString("ru-RU", {
        month: "long",
        year: "numeric"
      })
    );

    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);

    let start = first.getDay();
    start = start === 0 ? 6 : start - 1;

    const total = Math.ceil((start + last.getDate()) / 7) * 7;

    const container = $("#calendar-days");
    if (!container) return;

    const today = Utils.today();

    container.innerHTML = Array.from({ length: total }, (_, index) => {
      const day = index - start + 1;
      const date = new Date(year, month, day);
      const dateString = Utils.dateString(date);
      const inMonth = date.getMonth() === month;

      const hasEvent = Storage.data.events.some(
        item => item.date === dateString
      );

      return `
        <button
          class="calendar-day
            ${!inMonth ? "other-month" : ""}
            ${dateString === today ? "today" : ""}
            ${dateString === this.selectedDate ? "selected" : ""}
            ${hasEvent ? "has-event" : ""}"
          data-calendar-date="${dateString}">
          ${date.getDate()}
          ${hasEvent ? '<span class="calendar-dot"></span>' : ""}
        </button>`;
    }).join("");

    this.renderEvents();
  },

  renderEvents() {
    const container = $("#calendar-events-list");
    if (!container) return;

    const events = Storage.data.events
      .filter(item => item.date === this.selectedDate)
      .sort((a, b) => (a.title || "").localeCompare(b.title || ""));

    container.innerHTML = events.length
      ? events.map(item => `
        <article class="event-card">
          <div class="event-info">
            <strong>${Utils.escape(item.title)}</strong>
            <span>${Utils.escape(item.type || "Событие")}</span>
            ${item.description ? `<p>${Utils.escape(item.description)}</p>` : ""}
          </div>
          <div>
            <button class="icon-button" data-edit-event="${item.id}">✎</button>
            <button class="icon-button" data-delete-event="${item.id}">×</button>
          </div>
        </article>
      `).join("")
      : `<div class="empty-state">
          <p>На ${Utils.escape(Utils.formatDate(this.selectedDate))} событий нет.</p>
        </div>`;
  }
};


/* =========================================================
   STATISTICS
========================================================= */

const Statistics = {
  render() {
    const grades = Storage.data.grades;
    const average = Grades.getAverage();

    const subjects = [...new Set(grades.map(item => item.subject))];

    const best = subjects
      .map(subject => ({
        subject,
        average: Grades.averageForSubject(subject)
      }))
      .filter(item => item.average !== null)
      .sort((a, b) => b.average - a.average)[0];

    const homework = Storage.data.homework;
    const completed = homework.filter(item => item.completed).length;

    const completion = homework.length
      ? Math.round(completed / homework.length * 100)
      : 0;

    DOM.text(
      "stats-average",
      average === null ? "—" : average.toFixed(2).replace(".", ",")
    );

    DOM.text("stats-best", best ? best.subject : "—");
    DOM.text("stats-count", grades.length);
    DOM.text("stats-completion", `${completion}%`);

    const subjectContainer = $("#statistics-subjects");

    if (subjectContainer) {
      subjectContainer.innerHTML = subjects.length
        ? subjects.map(subject => {
            const avg = Grades.averageForSubject(subject);
            const width = avg / 5 * 100;

            return `
              <div class="statistics-item">
                <div class="statistics-item-heading">
                  <strong>${Utils.escape(subject)}</strong>
                  <span>${avg.toFixed(2).replace(".", ",")}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${width}%"></div>
                </div>
              </div>`;
          }).join("")
        : `<div class="empty-state"><p>Пока недостаточно данных.</p></div>`;
    }

    const distribution = $("#statistics-distribution");

    if (distribution) {
      const counts = [2, 3, 4, 5].map(value => ({
        value,
        count: grades.filter(item => Number(item.value) === value).length
      }));

      const max = Math.max(1, ...counts.map(item => item.count));

      distribution.innerHTML = counts.map(item => `
        <div class="distribution-item">
          <span class="distribution-grade">${item.value}</span>
          <div class="progress-track">
            <div class="progress-fill" style="width:${item.count / max * 100}%"></div>
          </div>
          <span>${item.count}</span>
        </div>
      `).join("");
    }
  }
};


/* =========================================================
   GOALS
========================================================= */

const Goals = {
  init() {
    document.addEventListener("click", event => {
      const edit = event.target.closest("[data-edit-goal]");
      if (edit) this.edit(edit.dataset.editGoal);

      const remove = event.target.closest("[data-delete-goal]");
      if (remove) this.remove(remove.dataset.deleteGoal);

      const progress = event.target.closest("[data-progress-goal]");
      if (progress) this.changeProgress(progress.dataset.progressGoal);
    });
  },

  add() {
    Modal.open("Новая цель", [
      {
        id: "title",
        label: "Название цели",
        placeholder: "Например, улучшить средний балл",
        required: true
      },
      {
        id: "description",
        label: "Описание",
        type: "textarea"
      },
      {
        id: "targetDate",
        label: "Дата достижения",
        type: "date"
      }
    ], values => {
      Storage.data.goals.push({
        id: Utils.id(),
        ...values,
        progress: 0,
        completed: false
      });

      Storage.update();
      Toast.show("Цель создана.", "success");
    });
  },

  edit(id) {
    const goal = Storage.data.goals.find(item => item.id === id);
    if (!goal) return;

    Modal.open("Изменить цель", [
      {
        id: "title",
        label: "Название",
        value: goal.title,
        required: true
      },
      {
        id: "description",
        label: "Описание",
        type: "textarea",
        value: goal.description || ""
      },
      {
        id: "targetDate",
        label: "Дата достижения",
        type: "date",
        value: goal.targetDate || ""
      },
      {
        id: "progress",
        label: "Прогресс (%)",
        type: "number",
        min: 0,
        max: 100,
        value: goal.progress
      }
    ], values => {
      const progress = Math.max(
        0,
        Math.min(100, Number(values.progress) || 0)
      );

      Object.assign(goal, {
        ...values,
        progress,
        completed: progress >= 100
      });

      Storage.update();
    });
  },

  changeProgress(id) {
    const goal = Storage.data.goals.find(item => item.id === id);
    if (!goal) return;

    const next = goal.progress >= 100 ? 0 : Math.min(100, goal.progress + 10);

    goal.progress = next;
    goal.completed = next >= 100;

    Storage.update();
  },

  remove(id) {
    Confirm.open("Удалить цель?", "Цель будет удалена.", () => {
      Storage.data.goals =
        Storage.data.goals.filter(item => item.id !== id);

      Storage.update();
    });
  },

  render() {
    const goals = Storage.data.goals;

    DOM.text("goals-total", goals.length);
    DOM.text(
      "goals-completed",
      goals.filter(item => item.completed).length
    );

    const container = $("#goals-list");
    if (!container) return;

    container.innerHTML = goals.length
      ? goals.map(goal => `
        <article class="goal-card">
          <div class="goal-heading">
            <div>
              <strong>${Utils.escape(goal.title)}</strong>
              <p>${Utils.escape(goal.description || "")}</p>
            </div>
            <div class="goal-actions">
              <button class="icon-button" data-edit-goal="${goal.id}">✎</button>
              <button class="icon-button" data-delete-goal="${goal.id}">×</button>
            </div>
          </div>
          <div class="goal-progress-info">
            <span>${goal.completed ? "Завершено" : "Прогресс"}</span>
            <strong>${goal.progress}%</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${goal.progress}%"></div>
          </div>
          <div class="goal-footer">
            <span>${goal.targetDate ? `До ${Utils.escape(Utils.formatDate(goal.targetDate))}` : "Без срока"}</span>
            <button class="text-button" data-progress-goal="${goal.id}">
              ${goal.completed ? "Начать заново" : "+10%"}
            </button>
          </div>
        </article>
      `).join("")
      : `<div class="empty-state">
          <h3>Целей пока нет</h3>
          <p>Создай первую цель и отслеживай прогресс.</p>
        </div>`;
  }
};


/* =========================================================
   DASHBOARD
========================================================= */

const Dashboard = {
  render() {
    const profile = Storage.data.profile;

    DOM.text(
      "dashboard-greeting",
      profile ? `Привет, ${profile.firstname}!` : "Добро пожаловать!"
    );

    const average = Grades.getAverage();

    DOM.text(
      "dashboard-average",
      average === null ? "—" : average.toFixed(2).replace(".", ",")
    );

    const pending = Storage.data.homework.filter(
      item => !item.completed
    );

    const completed = Storage.data.homework.filter(
      item => item.completed
    );

    DOM.text("dashboard-homework", pending.length);
    DOM.text("dashboard-completed", completed.length);

    DOM.text(
      "dashboard-goals",
      Storage.data.goals.filter(item => !item.completed).length
    );

    DOM.text("homework-counter", pending.length);

    this.renderHomework();
    this.renderEvents();
    this.renderGoals();
  },

  renderHomework() {
    const container = $("#dashboard-homework-list");
    if (!container) return;

    const tasks = Storage.data.homework
      .filter(item => !item.completed)
      .sort((a, b) =>
        (a.dueDate || "9999").localeCompare(b.dueDate || "9999")
      )
      .slice(0, 4);

    container.innerHTML = tasks.length
      ? tasks.map(item => `
        <div class="dashboard-list-item">
          <div>
            <strong>${Utils.escape(item.title)}</strong>
            <span>${Utils.escape(item.subject)}</span>
          </div>
          <small>${item.dueDate ? Utils.escape(Utils.formatDate(item.dueDate)) : "Без срока"}</small>
        </div>
      `).join("")
      : `<div class="empty-state"><p>Нет активных заданий.</p></div>`;
  },

  renderEvents() {
    const container = $("#dashboard-events-list");
    if (!container) return;

    const events = Storage.data.events
      .filter(item => item.date >= Utils.today())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);

    container.innerHTML = events.length
      ? events.map(item => `
        <div class="dashboard-list-item">
          <div>
            <strong>${Utils.escape(item.title)}</strong>
            <span>${Utils.escape(item.type || "Событие")}</span>
          </div>
          <small>${Utils.escape(Utils.formatDate(item.date))}</small>
        </div>
      `).join("")
      : `<div class="empty-state"><p>Ближайших событий нет.</p></div>`;
  },

  renderGoals() {
    const container = $("#dashboard-goals-list");
    if (!container) return;

    const goals = Storage.data.goals
      .filter(item => !item.completed)
      .slice(0, 3);

    container.innerHTML = goals.length
      ? goals.map(goal => `
        <div class="dashboard-list-item">
          <div>
            <strong>${Utils.escape(goal.title)}</strong>
            <span>Прогресс: ${goal.progress}%</span>
          </div>
          <div class="mini-progress">
            <div style="width:${goal.progress}%"></div>
          </div>
        </div>
      `).join("")
      : `<div class="empty-state"><p>Пока нет активных целей.</p></div>`;
  }
};


/* =========================================================
   PROFILE
========================================================= */

const Profile = {
  render() {
    const profile = Storage.data.profile || {};

    const fullName = `${profile.firstname || "Ученик"} ${profile.lastname || ""}`.trim();
    const initials = Utils.initials(profile.firstname, profile.lastname);

    DOM.text("sidebar-name", fullName);
    DOM.text("sidebar-class", profile.schoolClass ? `${profile.schoolClass} класс` : "Класс не указан");

    DOM.text("sidebar-avatar", initials);
    DOM.text("topbar-avatar", initials);
    DOM.text("profile-avatar", initials);

    DOM.text("profile-fullname", fullName);

    DOM.text(
      "profile-school-info",
      profile.schoolClass
        ? `${profile.schoolClass} класс · ${profile.year || ""}`
        : "Учебный профиль не заполнен"
    );

    const details = $("#profile-details");

    if (details) {
      const rows = [
        ["Имя", profile.firstname],
        ["Фамилия", profile.lastname],
        ["Класс", profile.schoolClass ? `${profile.schoolClass} класс` : "—"],
        ["Учебный год", profile.year],
        ["Профиль", profile.profile]
      ];

      details.innerHTML = rows.map(([label, value]) => `
        <div class="detail-row">
          <span>${Utils.escape(label)}</span>
          <strong>${Utils.escape(value || "—")}</strong>
        </div>
      `).join("");
    }
  }
};


/* =========================================================
   SETTINGS
========================================================= */

const Settings = {
  applyTheme() {
    let theme = Storage.data.settings.theme || "dark";

    if (theme === "system") {
      theme = window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
    }

    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;

    DOM.setValue("theme-select", Storage.data.settings.theme || "dark");
  },

  init() {
    $("#theme-toggle")?.addEventListener("click", () => {
      const current = Storage.data.settings.theme || "dark";
      const next = current === "dark" ? "light" : "dark";

      Storage.data.settings.theme = next;
      Storage.save();
      this.applyTheme();
    });

    $("#theme-select")?.addEventListener("change", event => {
      Storage.data.settings.theme = event.target.value;
      Storage.save();
      this.applyTheme();

      Toast.show("Тема изменена.", "success");
    });

    $("#import-file")?.addEventListener("change", event => {
      const file = event.target.files?.[0];
      Storage.import(file);
      event.target.value = "";
    });
  }
};


/* =========================================================
   GLOBAL ACTIONS
========================================================= */

const Actions = {
  init() {
    document.addEventListener("click", event => {
      const button = event.target.closest("[data-action]");
      if (!button) return;

      const action = button.dataset.action;

      const actions = {
        "add-lesson": () => Schedule.add(),
        "add-grade": () => Grades.add(),
        "add-homework": () => Homework.add(),
        "add-event": () => Calendar.add(),
        "add-goal": () => Goals.add(),
        "edit-profile": () => Auth.edit(),

        "export-data": () => Storage.export(),

        "import-data": () => $("#import-file")?.click(),

        "reset-data": () => Confirm.open(
          "Сбросить School OS?",
          "Все локальные данные приложения будут удалены.",
          () => Storage.reset()
        )
      };

      if (actions[action]) actions[action]();
    });
  }
};


/* =========================================================
   APP
========================================================= */

const App = {
  init() {
    Storage.init();

    Auth.init();
    Navigation.init();
    Schedule.init();
    Grades.init();
    Homework.init();
    Calendar.init();
    Goals.init();
    Settings.init();
    Actions.init();

    this.initModalEvents();
    this.initConfirmEvents();

    Settings.applyTheme();

    DOM.text(
      "topbar-date",
      new Date().toLocaleDateString("ru-RU", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      })
    );

    DOM.hide("loading-screen");

    if (Storage.data.profile) {
      DOM.show("main-screen");
      this.refresh();
    } else {
      DOM.show("welcome-screen");
    }
  },

  initModalEvents() {
    $("#modal-form")?.addEventListener("submit", event => {
      Modal.submit(event);
    });

    $("#modal-close")?.addEventListener("click", () => Modal.close());
    $("#modal-cancel")?.addEventListener("click", () => Modal.close());

    $("#modal-overlay")?.addEventListener("click", event => {
      if (event.target.id === "modal-overlay") Modal.close();
    });
  },

  initConfirmEvents() {
    $("#confirm-cancel")?.addEventListener("click", () => Confirm.close());
    $("#confirm-close")?.addEventListener("click", () => Confirm.close());

    $("#confirm-accept")?.addEventListener("click", () => Confirm.accept());

    $("#confirm-overlay")?.addEventListener("click", event => {
      if (event.target.id === "confirm-overlay") Confirm.close();
    });
  },

  refresh() {
    Dashboard.render();
    Schedule.renderDashboard();
    Schedule.render();
    Grades.render();
    Homework.render();
    Calendar.render();
    Statistics.render();
    Goals.render();
    Profile.render();
    Settings.applyTheme();
  },

  renderCurrentPage() {
    const renderers = {
      dashboard: () => {
        Dashboard.render();
        Schedule.renderDashboard();
      },
      schedule: () => Schedule.render(),
      grades: () => Grades.render(),
      homework: () => Homework.render(),
      calendar: () => Calendar.render(),
      statistics: () => Statistics.render(),
      goals: () => Goals.render(),
      profile: () => Profile.render(),
      settings: () => Settings.applyTheme()
    };

    renderers[Navigation.current]?.();
  }
};


/* =========================================================
   START APPLICATION
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  try {
    App.init();
  } catch (error) {
    console.error("School OS initialization error:", error);

    DOM.hide("loading-screen");

    Toast.show(
      "Ошибка запуска приложения. Проверь консоль браузера.",
      "error"
    );
  }
});
