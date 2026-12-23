
'use strict';

/* ============================================================
   SCHOOL OS 2.6
   Main application script
   ============================================================ */

(() => {
  /* ----------------------------------------------------------
     01. CONFIGURATION
     ---------------------------------------------------------- */

  const APP_VERSION = '2.6.0';
  const STORAGE_KEY = 'school_os_23_data';
  const LEGACY_KEYS = [
    'school_os_23_data',
    'school_os_24_data',
    'school_os_25_data'
  ];

  const SUBJECTS = [
    'Английский язык',
    'Кембридж',
    'Алгебра',
    'Геометрия',
    'Основы дизайна',
    'Русский язык',
    'Литература',
    'История',
    'Химия',
    'Биология',
    'География',
    'Физика',
    'Теория вероятности',
    'Обществознание',
    'Информатика',
    'ОБЗР',
    'Физкультура',
    'Музыка',
    'Технология ИКТ'
  ];

  const DAYS = [
    'Понедельник',
    'Вторник',
    'Среда',
    'Четверг',
    'Пятница',
    'Суббота',
    'Воскресенье'
  ];

  const DEFAULT_WIDGETS = [
    'average',
    'grades',
    'homework',
    'schedule',
    'goals',
    'achievements'
  ];

  const DEFAULT_SETTINGS = {
    theme: 'dark',
    animations: true,
    gradeDisplay: 'linear',
    widgets: [...DEFAULT_WIDGETS],
    weeklyPush: {
      enabled: false,
      day: 'sunday',
      time: '18:00'
    }
  };

  const $ = (selector, root = document) =>
    root.querySelector(selector);

  const $$ = (selector, root = document) =>
    [...root.querySelectorAll(selector)];

  const uid = () =>
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

  const todayISO = () => {
    const date = new Date();
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000)
      .toISOString()
      .slice(0, 10);
  };

  const escapeHTML = value =>
    String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[char]);

  const clamp = (value, min, max) =>
    Math.min(max, Math.max(min, value));

  const formatDate = (value, options = {}) => {
    if (!value) return '—';

    const date = new Date(`${value}T12:00:00`);

    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      ...options
    });
  };

  const getMonday = date => {
    const result = new Date(date);
    const day = result.getDay() || 7;
    result.setDate(result.getDate() - day + 1);
    result.setHours(0, 0, 0, 0);
    return result;
  };

  const addDays = (date, amount) => {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
  };

  const dateISO = date => {
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000)
      .toISOString()
      .slice(0, 10);
  };

  const average = values => {
    if (!values.length) return 0;
    return values.reduce((sum, value) => sum + Number(value), 0)
      / values.length;
  };

  const gradeColor = value => {
    if (value >= 4.5) return 'var(--green, #39c98a)';
    if (value >= 3.5) return 'var(--accent, #6d8cff)';
    if (value >= 2.5) return 'var(--orange, #e9a34b)';
    return 'var(--red, #ed6675)';
  };

  const formatAverage = value =>
    value ? value.toFixed(2).replace('.', ',') : '—';

  /* ----------------------------------------------------------
     02. DEFAULT DATA
     ---------------------------------------------------------- */

  function createDefaultData() {
    return {
      version: 6,
      appVersion: APP_VERSION,

      profile: {
        firstName: '',
        lastName: '',
        className: '',
        schoolYear: '',
        specialization: '',
        registered: false,
        createdAt: null
      },

      subjects: SUBJECTS.map((name, index) => ({
        id: `subject-${index + 1}`,
        name,
        goal: 5,
        color: null
      })),

      grades: [],
      homework: [],
      schedule: [],
      scheduleOverrides: [],
      events: [],
      goals: [],

      settings: structuredCloneSafe(DEFAULT_SETTINGS),

      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    };
  }

  function structuredCloneSafe(value) {
    return JSON.parse(JSON.stringify(value));
  }

  /* ----------------------------------------------------------
     03. STORAGE AND MIGRATION
     ---------------------------------------------------------- */

  function normalizeData(raw) {
    const defaults = createDefaultData();

    if (!raw || typeof raw !== 'object') {
      return defaults;
    }

    const result = {
      ...defaults,
      ...raw,

      profile: {
        ...defaults.profile,
        ...(raw.profile || {})
      },

      subjects: Array.isArray(raw.subjects)
        ? raw.subjects
        : defaults.subjects,

      grades: Array.isArray(raw.grades)
        ? raw.grades
        : [],

      homework: Array.isArray(raw.homework)
        ? raw.homework
        : [],

      schedule: Array.isArray(raw.schedule)
        ? raw.schedule
        : [],

      scheduleOverrides: Array.isArray(raw.scheduleOverrides)
        ? raw.scheduleOverrides
        : [],

      events: Array.isArray(raw.events)
        ? raw.events
        : [],

      goals: Array.isArray(raw.goals)
        ? raw.goals
        : [],

      settings: {
        ...defaults.settings,
        ...(raw.settings || {}),
        weeklyPush: {
          ...defaults.settings.weeklyPush,
          ...(raw.settings?.weeklyPush || {})
        }
      },

      metadata: {
        ...defaults.metadata,
        ...(raw.metadata || {})
      }
    };

    result.grades = result.grades.filter(grade =>
      grade &&
      grade.id &&
      grade.subjectId &&
      Number(grade.value) >= 1 &&
      Number(grade.value) <= 5
    );

    result.homework = result.homework.filter(item =>
      item && item.id && item.title
    );

    result.settings.widgets = Array.isArray(
      result.settings.widgets
    )
      ? result.settings.widgets
      : [...DEFAULT_WIDGETS];

    return result;
  }

  function loadData() {
    for (const key of LEGACY_KEYS) {
      try {
        const saved = localStorage.getItem(key);

        if (saved) {
          const parsed = JSON.parse(saved);
          return normalizeData(parsed);
        }
      } catch (error) {
        console.warn('School OS: не удалось прочитать данные', error);
      }
    }

    return createDefaultData();
  }

  let data = loadData();

  let state = {
    currentPage: 'dashboard',
    activeSubject: null,
    selectedDate: todayISO(),
    weekStart: getMonday(new Date()),
    calendarDate: new Date(),
    calendarSelectedDate: todayISO(),
    homeworkFilter: 'all',
    editingGradeId: null,
    editingHomeworkId: null,
    editingEventId: null,
    editingGoalId: null,
    activeLessonDate: todayISO()
  };

  let saveTimeout = null;

  function saveData() {
    clearTimeout(saveTimeout);

    saveTimeout = setTimeout(() => {
      try {
        data.metadata.updatedAt = new Date().toISOString();

        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(data)
        );

        document.dispatchEvent(
          new CustomEvent('schoolos:data-saved')
        );
      } catch (error) {
        console.error('School OS: ошибка сохранения', error);
        showToast(
          'Не удалось сохранить данные. Возможно, память браузера заполнена.',
          'error'
        );
      }
    }, 120);
  }

  function updateData(callback) {
    callback(data);
    saveData();
    renderApplication();
  }

  /* ----------------------------------------------------------
     04. TOAST NOTIFICATIONS
     ---------------------------------------------------------- */

  function showToast(message, type = 'success') {
    let container = $('.toast-container');

    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    toast.innerHTML = `
      <span class="toast-message">
        ${escapeHTML(message)}
      </span>
    `;

    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('visible');
    });

    setTimeout(() => {
      toast.classList.remove('visible');

      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  /* ----------------------------------------------------------
     05. MODAL SYSTEM
     ---------------------------------------------------------- */

  function openModal(title, content, options = {}) {
    let overlay = $('#modal-overlay');

    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'modal-overlay';
      overlay.className = 'modal-overlay';

      overlay.innerHTML = `
        <div class="modal-container" id="modal-container">
          <div class="modal-header">
            <h2 id="modal-title"></h2>
            <button type="button"
              class="modal-close"
              id="modal-close"
              aria-label="Закрыть">×</button>
          </div>
          <div class="modal-content" id="modal-content"></div>
        </div>
      `;

      document.body.appendChild(overlay);
    }

    $('#modal-title', overlay).textContent = title;
    $('#modal-content', overlay).innerHTML = content;

    overlay.classList.add('active');
    document.body.classList.add('modal-open');

    $('#modal-close', overlay).onclick = closeModal;

    overlay.onclick = event => {
      if (
        event.target === overlay &&
        options.closeOnBackdrop !== false
      ) {
        closeModal();
      }
    };

    document.onkeydown = event => {
      if (event.key === 'Escape') closeModal();
    };

    if (typeof options.onOpen === 'function') {
      options.onOpen(overlay);
    }

    return overlay;
  }

  function closeModal() {
    const overlay = $('#modal-overlay');

    if (!overlay) return;

    overlay.classList.remove('active');
    document.body.classList.remove('modal-open');
  }

  function confirmAction(message, callback) {
    openModal(
      'Подтверждение',
      `
        <p>${escapeHTML(message)}</p>
        <div class="modal-actions">
          <button class="secondary-button"
            type="button"
            id="confirm-cancel">
            Отмена
          </button>
          <button class="danger-button"
            type="button"
            id="confirm-accept">
            Подтвердить
          </button>
        </div>
      `
    );

    $('#confirm-cancel').onclick = closeModal;

    $('#confirm-accept').onclick = () => {
      closeModal();
      callback();
    };
  }

  /* ----------------------------------------------------------
     06. PROFILE AND ONBOARDING
     ---------------------------------------------------------- */

  function initOnboarding() {
    const onboarding = $('#onboarding');
    const welcome = $('#onboarding-welcome');
    const setup = $('#onboarding-setup');
    const nextButton = $('#welcome-next-button');
    const profileForm = $('#profile-form');

    if (!onboarding) return;

    if (data.profile.registered) {
      onboarding.classList.remove('active');
      onboarding.style.display = 'none';
      return;
    }

    onboarding.style.display = 'flex';
    onboarding.classList.add('active');

    if (nextButton) {
      nextButton.onclick = () => {
        welcome?.classList.remove('active');
        setup?.classList.add('active');
      };
    }

    if (profileForm) {
      profileForm.onsubmit = event => {
        event.preventDefault();

        const form = new FormData(profileForm);

        const profile = {
          firstName: String(
            form.get('firstName') ||
            form.get('first-name') ||
            ''
          ).trim(),

          lastName: String(
            form.get('lastName') ||
            form.get('last-name') ||
            ''
          ).trim(),

          className: String(
            form.get('className') ||
            form.get('class') ||
            ''
          ).trim(),

          schoolYear: String(
            form.get('schoolYear') ||
            form.get('school-year') ||
            ''
          ).trim(),

          specialization: String(
            form.get('specialization') || ''
          ).trim(),

          registered: true,
          createdAt: new Date().toISOString()
        };

        if (!profile.firstName || !profile.className) {
          showToast(
            'Заполните имя и класс.',
            'error'
          );
          return;
        }

        data.profile = {
          ...data.profile,
          ...profile
        };

        saveData();

        onboarding.classList.remove('active');
        onboarding.style.display = 'none';

        showToast('Добро пожаловать в School OS!');
        renderApplication();
      };
    }
  }

  /* ----------------------------------------------------------
     07. SUBJECT HELPERS
     ---------------------------------------------------------- */

  function getSubject(subjectId) {
    return data.subjects.find(
      subject => subject.id === subjectId
    );
  }

  function getSubjectGrades(subjectId) {
    return data.grades
      .filter(grade => grade.subjectId === subjectId)
      .sort((a, b) => {
        return new Date(b.date) - new Date(a.date);
      });
  }

  function getSubjectAverage(subjectId) {
    const grades = getSubjectGrades(subjectId);

    return average(
      grades.map(grade => Number(grade.value))
    );
  }

  function getOverallAverage() {
    const values = data.subjects
      .map(subject => getSubjectAverage(subject.id))
      .filter(value => value > 0);

    return average(values);
  }

  function getAllGradesCount() {
    return data.grades.length;
  }

  function getSubjectGradeCount(subjectId) {
    return data.grades.filter(
      grade => grade.subjectId === subjectId
    ).length;
  }

  /* ----------------------------------------------------------
     08. GRADES CRUD
     ---------------------------------------------------------- */

  function openGradeModal(subjectId = null, gradeId = null) {
    const existing = gradeId
      ? data.grades.find(grade => grade.id === gradeId)
      : null;

    const selectedSubject = subjectId ||
      existing?.subjectId ||
      data.subjects[0]?.id;

    const subjectOptions = data.subjects.map(subject => `
      <option value="${escapeHTML(subject.id)}"
        ${subject.id === selectedSubject ? 'selected' : ''}>
        ${escapeHTML(subject.name)}
      </option>
    `).join('');

    openModal(
      existing ? 'Редактировать оценку' : 'Новая оценка',
      `
        <form id="grade-form" class="modal-form">
          <label>
            Предмет
            <select name="subjectId" required>
              ${subjectOptions}
            </select>
          </label>

          <label>
            Оценка
            <select name="value" required>
              ${[5, 4, 3, 2, 1].map(value => `
                <option value="${value}"
                  ${Number(existing?.value) === value ? 'selected' : ''}>
                  ${value}
                </option>
              `).join('')}
            </select>
          </label>

          <label>
            Тип работы
            <select name="type">
              ${['Обычная оценка', 'Контрольная', 'Самостоятельная',
                'Домашняя работа', 'Тест', 'Проект', 'Ответ у доски']
                .map(type => `
                  <option ${existing?.type === type ? 'selected' : ''}>
                    ${type}
                  </option>
                `).join('')}
            </select>
          </label>

          <label>
            Дата
            <input name="date" type="date"
              value="${escapeHTML(existing?.date || todayISO())}"
              required>
          </label>

          <label>
            Комментарий
            <textarea name="comment"
              placeholder="Необязательно">${escapeHTML(existing?.comment || '')}</textarea>
          </label>

          <div class="modal-actions">
            <button type="button"
              class="secondary-button"
              id="grade-cancel">Отмена</button>
            <button type="submit" class="primary-button">
              ${existing ? 'Сохранить изменения' : 'Добавить оценку'}
            </button>
          </div>
        </form>
      `
    );

    $('#grade-cancel').onclick = closeModal;

    $('#grade-form').onsubmit = event => {
      event.preventDefault();

      const form = new FormData(event.currentTarget);

      const grade = {
        id: existing?.id || uid(),
        subjectId: String(form.get('subjectId')),
        value: Number(form.get('value')),
        type: String(form.get('type')),
        date: String(form.get('date')),
        comment: String(form.get('comment') || ''),
        updatedAt: new Date().toISOString()
      };

      if (
        !grade.subjectId ||
        !Number.isInteger(grade.value) ||
        grade.value < 1 ||
        grade.value > 5 ||
        !grade.date
      ) {
        showToast('Проверьте введённые данные.', 'error');
        return;
      }

      if (existing) {
        const index = data.grades.findIndex(
          item => item.id === existing.id
        );

        if (index !== -1) data.grades[index] = grade;
      } else {
        data.grades.push(grade);
      }

      closeModal();
      saveData();
      renderApplication();

      showToast(
        existing ? 'Оценка обновлена.' : 'Оценка добавлена.'
      );
    };
  }

  function deleteGrade(gradeId) {
    confirmAction('Удалить эту оценку?', () => {
      data.grades = data.grades.filter(
        grade => grade.id !== gradeId
      );

      saveData();
      renderApplication();
      showToast('Оценка удалена.');
    });
  }

  /* ----------------------------------------------------------
     09. AVERAGE DISPLAY SYSTEM
     Linear + semi-circular SVG gauge
     ---------------------------------------------------------- */

  function renderAverageDisplays() {
    const value = getOverallAverage();
    const percentage = value > 0
      ? clamp(value / 5 * 100, 0, 100)
      : 0;

    const linear = $('#dashboard-average-linear');
    const gauge = $('#dashboard-average-gauge');

    if (linear) {
      linear.innerHTML = `
        <div class="average-linear-display">
          <div class="average-linear-heading">
            <span>Средний балл</span>
            <strong>${formatAverage(value)}</strong>
          </div>

          <div class="average-linear-track">
            <div class="average-linear-fill"
              style="width:${percentage}%;
              background:${gradeColor(value)}">
            </div>
          </div>

          <div class="average-linear-scale">
            <span>0</span>
            <span>1</span>
            <span>2</span>
            <span>3</span>
            <span>4</span>
            <span>5</span>
          </div>
        </div>
      `;
    }

    if (gauge) {
      const radius = 72;
      const circumference = Math.PI * radius;
      const progress = circumference * (1 - percentage / 100);

      gauge.innerHTML = `
        <div class="average-gauge-display">
          <svg viewBox="0 0 180 112"
            class="average-gauge-svg"
            role="img"
            aria-label="Средний балл ${formatAverage(value)} из 5">

            <path
              d="M 18 94 A 72 72 0 0 1 162 94"
              fill="none"
              stroke="var(--surface-tertiary, #303744)"
              stroke-width="13"
              stroke-linecap="round"/>

            <path
              d="M 18 94 A 72 72 0 0 1 162 94"
              fill="none"
              stroke="${gradeColor(value)}"
              stroke-width="13"
              stroke-linecap="round"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${progress}"
              class="gauge-progress"/>

            <text x="90" y="77"
              text-anchor="middle"
              class="gauge-value">
              ${formatAverage(value)}
            </text>

            <text x="90" y="98"
              text-anchor="middle"
              class="gauge-caption">
              ИЗ 5.00
            </text>
          </svg>
        </div>
      `;
    }

    const averageElement = $('#overall-average');

    if (averageElement) {
      averageElement.textContent = formatAverage(value);
    }

    document.documentElement.dataset.gradeDisplay =
      data.settings.gradeDisplay;

    if (linear) {
      linear.style.display =
        data.settings.gradeDisplay === 'linear' ? '' : 'none';
    }

    if (gauge) {
      gauge.style.display =
        data.settings.gradeDisplay === 'gauge' ? '' : 'none';
    }
  }

  function setGradeDisplay(display) {
    if (!['linear', 'gauge'].includes(display)) return;

    data.settings.gradeDisplay = display;

    saveData();
    renderAverageDisplays();

    const linearButton = $('#grade-display-linear');
    const gaugeButton = $('#grade-display-gauge');

    linearButton?.classList.toggle(
      'active',
      display === 'linear'
    );

    gaugeButton?.classList.toggle(
      'active',
      display === 'gauge'
    );
  }

  /* ----------------------------------------------------------
     10. SUBJECTS PAGE
     ---------------------------------------------------------- */

  function renderSubjects() {
    const container = $('#subjects-list');
    const countElement = $('#subjects-count');

    if (countElement) {
      countElement.textContent = data.subjects.length;
    }

    if (!container) return;

    container.innerHTML = data.subjects.map(subject => {
      const grades = getSubjectGrades(subject.id);
      const avg = getSubjectAverage(subject.id);

      return `
        <article class="subject-card"
          data-subject-id="${escapeHTML(subject.id)}">

          <div class="subject-card-header">
            <h3>${escapeHTML(subject.name)}</h3>
            <span class="subject-average"
              style="color:${gradeColor(avg)}">
              ${formatAverage(avg)}
            </span>
          </div>

          <div class="subject-card-info">
            <span>${grades.length} оценок</span>
            <span>Цель: ${subject.goal || 5}</span>
          </div>

          <div class="subject-progress-track">
            <div class="subject-progress-fill"
              style="width:${avg / 5 * 100}%;
              background:${gradeColor(avg)}">
            </div>
          </div>

          <button type="button"
            class="secondary-button subject-open-button"
            data-action="open-subject"
            data-id="${escapeHTML(subject.id)}">
            Открыть предмет
          </button>
        </article>
      `;
    }).join('');
  }

  function renderSubjectDetails(subjectId) {
    const subject = getSubject(subjectId);
    if (!subject) return;

    state.activeSubject = subjectId;

    const grades = getSubjectGrades(subjectId);
    const avg = getSubjectAverage(subjectId);

    const setText = (selector, value) => {
      const element = $(selector);
      if (element) element.textContent = value;
    };

    setText('#subject-title', subject.name);
    setText('#subject-grade', formatAverage(avg));
    setText('#subject-average', formatAverage(avg));
    setText('#subject-progress', `${Math.round(avg / 5 * 100)}%`);
    setText(
      '#subject-average-description',
      grades.length
        ? `${grades.length} оценок в журнале`
        : 'Пока нет оценок'
    );

    setText('#subject-goal-value', String(subject.goal || 5));

    const history = $('#grade-history');

    if (history) {
      history.innerHTML = grades.length
        ? grades.map(grade => `
            <div class="grade-history-item">
              <div class="grade-history-main">
                <strong style="color:${gradeColor(grade.value)}">
                  ${grade.value}
                </strong>
                <span>${escapeHTML(grade.type || 'Оценка')}</span>
              </div>

              <div class="grade-history-date">
                ${formatDate(grade.date)}
              </div>

              <div class="grade-history-actions">
                <button type="button"
                  data-action="edit-grade"
                  data-id="${escapeHTML(grade.id)}">
                  Изменить
                </button>

                <button type="button"
                  data-action="delete-grade"
                  data-id="${escapeHTML(grade.id)}">
                  Удалить
                </button>
              </div>
            </div>
          `).join('')
        : '<p class="empty-state">Оценок пока нет.</p>';
    }

    renderSubjectChart(subjectId);
    renderSubjectHomework(subjectId);
  }

  function renderSubjectChart(subjectId) {
    const container = $('#subject-chart');
    if (!container) return;

    const grades = getSubjectGrades(subjectId)
      .slice(0, 12)
      .reverse();

    if (!grades.length) {
      container.innerHTML =
        '<p class="empty-state">График появится после добавления оценок.</p>';
      return;
    }

    container.innerHTML = `
      <div class="simple-grade-chart">
        ${grades.map(grade => `
          <div class="chart-column">
            <div class="chart-bar"
              style="height:${grade.value * 18}%;
              background:${gradeColor(grade.value)}">
              <span>${grade.value}</span>
            </div>
            <small>${formatDate(grade.date, {
              day: 'numeric',
              month: 'short'
            })}</small>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* ----------------------------------------------------------
     11. HOMEWORK CRUD
     ---------------------------------------------------------- */

  function openHomeworkModal(homeworkId = null) {
    const existing = homeworkId
      ? data.homework.find(item => item.id === homeworkId)
      : null;

    openModal(
      existing ? 'Редактировать задание' : 'Новое домашнее задание',
      `
        <form id="homework-form" class="modal-form">
          <label>
            Название
            <input name="title"
              value="${escapeHTML(existing?.title || '')}"
              placeholder="Например, упражнения 5–8"
              required>
          </label>

          <label>
            Предмет
            <select name="subjectId" required>
              ${data.subjects.map(subject => `
                <option value="${escapeHTML(subject.id)}"
                  ${subject.id === existing?.subjectId ? 'selected' : ''}>
                  ${escapeHTML(subject.name)}
                </option>
              `).join('')}
            </select>
          </label>

          <label>
            Описание
            <textarea name="description"
              placeholder="Подробности задания">${escapeHTML(existing?.description || '')}</textarea>
          </label>

          <label>
            Дата выполнения
            <input name="date" type="date"
              value="${escapeHTML(existing?.date || todayISO())}"
              required>
          </label>

          <div class="modal-actions">
            <button type="button"
              class="secondary-button"
              id="homework-cancel">Отмена</button>
            <button type="submit" class="primary-button">
              ${existing ? 'Сохранить' : 'Добавить задание'}
            </button>
          </div>
        </form>
      `
    );

    $('#homework-cancel').onclick = closeModal;

    $('#homework-form').onsubmit = event => {
      event.preventDefault();

      const form = new FormData(event.currentTarget);

      const item = {
        id: existing?.id || uid(),
        title: String(form.get('title')).trim(),
        subjectId: String(form.get('subjectId')),
        description: String(form.get('description') || ''),
        date: String(form.get('date')),
        completed: existing?.completed || false,
        completedAt: existing?.completedAt || null,
        createdAt: existing?.createdAt || new Date().toISOString()
      };

      if (!item.title || !item.date) {
        showToast('Заполните обязательные поля.', 'error');
        return;
      }

      if (existing) {
        const index = data.homework.findIndex(
          homework => homework.id === existing.id
        );

        if (index !== -1) data.homework[index] = item;
      } else {
        data.homework.push(item);
      }

      closeModal();
      saveData();
      renderApplication();

      showToast(
        existing ? 'Задание обновлено.' : 'Задание добавлено.'
      );
    };
  }

  function toggleHomework(homeworkId) {
    const item = data.homework.find(
      homework => homework.id === homeworkId
    );

    if (!item) return;

    item.completed = !item.completed;
    item.completedAt = item.completed
      ? todayISO()
      : null;

    saveData();
    renderApplication();

    showToast(
      item.completed
        ? 'Задание выполнено!'
        : 'Статус задания изменён.'
    );
  }

  function deleteHomework(homeworkId) {
    confirmAction('Удалить домашнее задание?', () => {
      data.homework = data.homework.filter(
        item => item.id !== homeworkId
      );

      saveData();
      renderApplication();
      showToast('Задание удалено.');
    });
  }

  function renderHomework() {
    const container = $('#all-homework-list');
    const empty = $('#homework-empty');

    if (!container) return;

    let items = [...data.homework];

    if (state.homeworkFilter === 'active') {
      items = items.filter(item => !item.completed);
    }

    if (state.homeworkFilter === 'completed') {
      items = items.filter(item => item.completed);
    }

    if (state.homeworkFilter === 'overdue') {
      items = items.filter(item =>
        !item.completed && item.date < todayISO()
      );
    }

    items.sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    if (empty) {
      empty.style.display = items.length ? 'none' : '';
    }

    container.innerHTML = items.map(item => {
      const subject = getSubject(item.subjectId);
      const overdue = !item.completed && item.date < todayISO();

      return `
        <article class="homework-item
          ${item.completed ? 'completed' : ''}
          ${overdue ? 'overdue' : ''}">

          <input type="checkbox"
            data-action="toggle-homework"
            data-id="${escapeHTML(item.id)}"
            ${item.completed ? 'checked' : ''}>

          <div class="homework-item-content">
            <h3>${escapeHTML(item.title)}</h3>
            <span>${escapeHTML(subject?.name || 'Без предмета')}</span>
            <small>
              ${overdue ? 'Просрочено · ' : ''}
              ${formatDate(item.date)}
            </small>

            ${item.description
              ? `<p>${escapeHTML(item.description)}</p>`
              : ''}
          </div>

          <div class="homework-item-actions">
            <button type="button"
              data-action="edit-homework"
              data-id="${escapeHTML(item.id)}">
              Изменить
            </button>

            <button type="button"
              data-action="delete-homework"
              data-id="${escapeHTML(item.id)}">
              Удалить
            </button>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderSubjectHomework(subjectId) {
    const container = $('#subject-homework');
    if (!container) return;

    const items = data.homework
      .filter(item => item.subjectId === subjectId)
      .sort((a, b) => a.date.localeCompare(b.date));

    container.innerHTML = items.length
      ? items.map(item => `
          <div class="homework-item">
            <span>${escapeHTML(item.title)}</span>
            <small>${formatDate(item.date)}</small>
            <input type="checkbox"
              data-action="toggle-homework"
              data-id="${escapeHTML(item.id)}"
              ${item.completed ? 'checked' : ''}>
          </div>
        `).join('')
      : '<p class="empty-state">Нет заданий по этому предмету.</p>';
  }

  /* ----------------------------------------------------------
     12. SCHEDULE
     ---------------------------------------------------------- */

  function getScheduleForDate(date) {
    const override = data.scheduleOverrides.find(
      item => item.date === date
    );

    if (override) {
      return [...override.lessons].sort((a, b) =>
        String(a.time || '').localeCompare(String(b.time || ''))
      );
    }

    const weekday = new Date(`${date}T12:00:00`).getDay();

    return data.schedule
      .filter(item => Number(item.day) === weekday)
      .sort((a, b) =>
        String(a.time || '').localeCompare(String(b.time || ''))
      );
  }

  function renderSchedule() {
    const calendar = $('#week-calendar');
    const list = $('#schedule-list');

    const start = state.weekStart;

    if (calendar) {
      calendar.innerHTML = Array.from({ length: 7 }, (_, index) => {
        const date = addDays(start, index);
        const iso = dateISO(date);
        const weekday = DAYS[index];

        const lessons = getScheduleForDate(iso);

        return `
          <button type="button"
            class="schedule-day
              ${iso === state.selectedDate ? 'active' : ''}
              ${iso === todayISO() ? 'today' : ''}"
            data-action="select-day"
            data-date="${iso}">

            <span>${weekday.slice(0, 2)}</span>
            <strong>${date.getDate()}</strong>
            <small>${lessons.length} ур.</small>
          </button>
        `;
      }).join('');
    }

    if (list) {
      const lessons = getScheduleForDate(state.selectedDate);

      list.innerHTML = lessons.length
        ? lessons.map((lesson, index) => `
            <article class="schedule-lesson">
              <div class="schedule-lesson-number">
                ${index + 1}
              </div>

              <div class="schedule-lesson-info">
                <strong>${escapeHTML(lesson.subject || 'Урок')}</strong>
                <span>
                  ${escapeHTML(lesson.teacher || 'Преподаватель не указан')}
                </span>
                <small>
                  ${escapeHTML(lesson.room || 'Кабинет не указан')}
                </small>
              </div>

              <time>${escapeHTML(lesson.time || '')}</time>
            </article>
          `).join('')
        : '<p class="empty-state">На этот день занятий нет.</p>';
    }

    const empty = $('#schedule-empty');

    if (empty) {
      empty.style.display =
        getScheduleForDate(state.selectedDate).length
          ? 'none'
          : '';
    }
  }

  function openScheduleModal(lesson = null, date = null) {
    const currentDate = date || state.selectedDate;

    openModal(
      lesson ? 'Редактировать урок' : 'Добавить урок',
      `
        <form id="schedule-form" class="modal-form">
          <label>
            День недели
            <select name="day">
              ${DAYS.slice(0, 7).map((day, index) => `
                <option value="${index}"
                  ${Number(lesson?.day) === index ? 'selected' : ''}>
                  ${day}
                </option>
              `).join('')}
            </select>
          </label>

          <label>
            Предмет
            <input name="subject"
              value="${escapeHTML(lesson?.subject || '')}"
              required>
          </label>

          <label>
            Время
            <input name="time" type="time"
              value="${escapeHTML(lesson?.time || '09:00')}">
          </label>

          <label>
            Преподаватель
            <input name="teacher"
              value="${escapeHTML(lesson?.teacher || '')}">
          </label>

          <label>
            Кабинет
            <input name="room"
              value="${escapeHTML(lesson?.room || '')}">
          </label>

          <div class="modal-actions">
            <button type="button"
              class="secondary-button"
              id="schedule-cancel">Отмена</button>
            <button type="submit" class="primary-button">
              Сохранить
            </button>
          </div>
        </form>
      `
    );

    $('#schedule-cancel').onclick = closeModal;

    $('#schedule-form').onsubmit = event => {
      event.preventDefault();

      const form = new FormData(event.currentTarget);

      const item = {
        id: lesson?.id || uid(),
        day: Number(form.get('day')),
        subject: String(form.get('subject')).trim(),
        time: String(form.get('time') || ''),
        teacher: String(form.get('teacher') || ''),
        room: String(form.get('room') || '')
      };

      if (!item.subject) return;

      if (lesson) {
        const index = data.schedule.findIndex(
          entry => entry.id === lesson.id
        );

        if (index !== -1) {
          data.schedule[index] = item;
        } else {
          data.schedule.push(item);
        }
      } else {
        data.schedule.push(item);
      }

      closeModal();
      saveData();
      renderApplication();
      showToast('Расписание обновлено.');
    };
  }

  function changeWeek(direction) {
    state.weekStart = addDays(
      state.weekStart,
      direction * 7
    );

    state.selectedDate = dateISO(state.weekStart);
    renderSchedule();
  }

  /* ----------------------------------------------------------
     13. CALENDAR AND EVENTS
     ---------------------------------------------------------- */

  function renderCalendar() {
    const grid = $('#calendar-grid');
    const monthLabel = $('#calendar-month-label');

    if (!grid) return;

    const year = state.calendarDate.getFullYear();
    const month = state.calendarDate.getMonth();

    if (monthLabel) {
      monthLabel.textContent = state.calendarDate.toLocaleDateString(
        'ru-RU',
        {
          month: 'long',
          year: 'numeric'
        }
      );
    }

    const firstDay = new Date(year, month, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];

    for (let i = 0; i < offset; i++) {
      cells.push('<div class="calendar-day empty"></div>');
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = dateISO(new Date(year, month, day));

      const events = data.events.filter(
        event => event.date === date
      );

      cells.push(`
        <button type="button"
          class="calendar-day
            ${date === todayISO() ? 'today' : ''}
            ${date === state.calendarSelectedDate ? 'selected' : ''}
            ${events.length ? 'has-events' : ''}"
          data-action="calendar-select"
          data-date="${date}">

          <span>${day}</span>
          ${events.length
            ? '<i class="calendar-event-dot"></i>'
            : ''}
        </button>
      `);
    }

    grid.innerHTML = cells.join('');

    renderCalendarEvents();
  }

  function renderCalendarEvents() {
    const container = $('#calendar-events');
    if (!container) return;

    const events = data.events.filter(
      event => event.date === state.calendarSelectedDate
    );

    container.innerHTML = events.length
      ? events.map(event => `
          <div class="calendar-event">
            <div>
              <strong>${escapeHTML(event.title)}</strong>
              <p>${escapeHTML(event.description || '')}</p>
              <small>${escapeHTML(event.time || '')}</small>
            </div>

            <div>
              <button type="button"
                data-action="edit-event"
                data-id="${escapeHTML(event.id)}">
                Изменить
              </button>
              <button type="button"
                data-action="delete-event"
                data-id="${escapeHTML(event.id)}">
                Удалить
              </button>
            </div>
          </div>
        `).join('')
      : '<p class="empty-state">На выбранную дату событий нет.</p>';
  }

  function openEventModal(eventId = null) {
    const existing = eventId
      ? data.events.find(event => event.id === eventId)
      : null;

    openModal(
      existing ? 'Редактировать событие' : 'Новое событие',
      `
        <form id="event-form" class="modal-form">
          <label>
            Название
            <input name="title"
              value="${escapeHTML(existing?.title || '')}"
              required>
          </label>

          <label>
            Дата
            <input name="date" type="date"
              value="${escapeHTML(existing?.date || state.calendarSelectedDate)}"
              required>
          </label>

          <label>
            Время
            <input name="time" type="time"
              value="${escapeHTML(existing?.time || '')}">
          </label>

          <label>
            Описание
            <textarea name="description">${escapeHTML(existing?.description || '')}</textarea>
          </label>

          <div class="modal-actions">
            <button type="button"
              class="secondary-button"
              id="event-cancel">Отмена</button>
            <button type="submit" class="primary-button">
              Сохранить
            </button>
          </div>
        </form>
      `
    );

    $('#event-cancel').onclick = closeModal;

    $('#event-form').onsubmit = event => {
      event.preventDefault();

      const form = new FormData(event.currentTarget);

      const item = {
        id: existing?.id || uid(),
        title: String(form.get('title')).trim(),
        date: String(form.get('date')),
        time: String(form.get('time') || ''),
        description: String(form.get('description') || '')
      };

      if (!item.title || !item.date) return;

      if (existing) {
        const index = data.events.findIndex(
          entry => entry.id === existing.id
        );

        if (index !== -1) data.events[index] = item;
      } else {
        data.events.push(item);
      }

      state.calendarSelectedDate = item.date;
      state.calendarDate = new Date(`${item.date}T12:00:00`);

      closeModal();
      saveData();
      renderApplication();

      showToast('Событие сохранено.');
    };
  }

  function deleteEvent(eventId) {
    confirmAction('Удалить событие?', () => {
      data.events = data.events.filter(
        event => event.id !== eventId
      );

      saveData();
      renderApplication();
      showToast('Событие удалено.');
    });
  }

  /* ----------------------------------------------------------
     14. GOALS
     ---------------------------------------------------------- */

  function openGoalModal(goalId = null) {
    const existing = goalId
      ? data.goals.find(goal => goal.id === goalId)
      : null;

    openModal(
      existing ? 'Изменить цель' : 'Новая цель',
      `
        <form id="goal-form" class="modal-form">
          <label>
            Название
            <input name="title"
              value="${escapeHTML(existing?.title || '')}"
              required>
          </label>

          <label>
            Описание
            <textarea name="description">${escapeHTML(existing?.description || '')}</textarea>
          </label>

          <label>
            Срок
            <input name="deadline" type="date"
              value="${escapeHTML(existing?.deadline || todayISO())}">
          </label>

          <label>
            Прогресс
            <input name="progress" type="number"
              min="0" max="100"
              value="${Number(existing?.progress || 0)}">
          </label>

          <div class="modal-actions">
            <button type="button"
              class="secondary-button"
              id="goal-cancel">Отмена</button>
            <button type="submit" class="primary-button">
              Сохранить
            </button>
          </div>
        </form>
      `
    );

    $('#goal-cancel').onclick = closeModal;

    $('#goal-form').onsubmit = event => {
      event.preventDefault();

      const form = new FormData(event.currentTarget);

      const item = {
        id: existing?.id || uid(),
        title: String(form.get('title')).trim(),
        description: String(form.get('description') || ''),
        deadline: String(form.get('deadline') || ''),
        progress: clamp(Number(form.get('progress') || 0), 0, 100),
        completed: Number(form.get('progress')) >= 100
      };

      if (!item.title) return;

      if (existing) {
        const index = data.goals.findIndex(
          goal => goal.id === existing.id
        );

        if (index !== -1) data.goals[index] = item;
      } else {
        data.goals.push(item);
      }

      closeModal();
      saveData();
      renderApplication();

      showToast('Цель сохранена.');
    };
  }

  function renderGoals() {
    const container = $('#goals-list');
    const empty = $('#goals-empty');

    if (!container) return;

    if (empty) {
      empty.style.display = data.goals.length ? 'none' : '';
    }

    container.innerHTML = data.goals.map(goal => `
      <article class="goal-card">
        <div class="goal-card-header">
          <h3>${escapeHTML(goal.title)}</h3>
          <strong>${goal.progress}%</strong>
        </div>

        <p>${escapeHTML(goal.description || '')}</p>

        <div class="goal-progress-track">
          <div class="goal-progress-fill"
            style="width:${goal.progress}%"></div>
        </div>

        <small>
          ${goal.deadline
            ? `Срок: ${formatDate(goal.deadline)}`
            : 'Без срока'}
        </small>

        <div class="goal-actions">
          <button type="button"
            data-action="edit-goal"
            data-id="${escapeHTML(goal.id)}">
            Изменить
          </button>

          <button type="button"
            data-action="delete-goal"
            data-id="${escapeHTML(goal.id)}">
            Удалить
          </button>
        </div>
      </article>
    `).join('');
  }

  function deleteGoal(goalId) {
    confirmAction('Удалить эту цель?', () => {
      data.goals = data.goals.filter(
        goal => goal.id !== goalId
      );

      saveData();
      renderApplication();
      showToast('Цель удалена.');
    });
  }

  /* ----------------------------------------------------------
     15. ACHIEVEMENTS
     ---------------------------------------------------------- */

  const ACHIEVEMENTS = [
    {
      id: 'first-grade',
      title: 'Первый шаг',
      description: 'Добавлена первая оценка.',
      icon: '★',
      check: () => data.grades.length >= 1,
      progress: () => ({
        current: Math.min(data.grades.length, 1),
        target: 1
      })
    },
    {
      id: 'seven-days',
      title: 'Неделя активности',
      description: 'Учебная активность в течение 7 дней подряд.',
      icon: '⚡',
      check: () => getActivityStreak() >= 7,
      progress: () => ({
        current: Math.min(getActivityStreak(), 7),
        target: 7
      })
    },
    {
      id: 'average-45',
      title: 'Отличный результат',
      description: 'Средний балл достиг 4,5.',
      icon: '◆',
      check: () => getOverallAverage() >= 4.5,
      progress: () => ({
        current: Math.min(getOverallAverage(), 4.5),
        target: 4.5
      })
    },
    {
      id: 'ten-homework',
      title: 'Десять выполненных',
      description: 'Выполнено 10 домашних заданий.',
      icon: '✓',
      check: () => data.homework.filter(item => item.completed).length >= 10,
      progress: () => ({
        current: Math.min(
          data.homework.filter(item => item.completed).length,
          10
        ),
        target: 10
      })
    },
    {
      id: 'five-perfect',
      title: 'Серия пятёрок',
      description: 'Последние пять оценок — пятёрки.',
      icon: '🏆',
      check: () => {
        const latest = [...data.grades]
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 5);

        return latest.length === 5 &&
          latest.every(grade => Number(grade.value) === 5);
      },
      progress: () => {
        const latest = [...data.grades]
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 5);

        return {
          current: latest.filter(
            grade => Number(grade.value) === 5
          ).length,
          target: 5
        };
      }
    }
  ];

  function getActivityDates() {
    const dates = new Set();

    data.grades.forEach(grade => {
      if (grade.date) dates.add(grade.date);
    });

    data.homework.forEach(item => {
      if (item.completedAt) dates.add(item.completedAt);
    });

    return [...dates].sort().reverse();
  }

  function getActivityStreak() {
    const dates = new Set(getActivityDates());

    let cursor = new Date(`${todayISO()}T12:00:00`);

    if (!dates.has(dateISO(cursor))) {
      cursor = addDays(cursor, -1);
    }

    let streak = 0;

    while (dates.has(dateISO(cursor))) {
      streak++;
      cursor = addDays(cursor, -1);
    }

    return streak;
  }

  function getUnlockedAchievements() {
    return ACHIEVEMENTS.filter(item => item.check());
  }

  function renderAchievements() {
    const container = $('#achievements-list') ||
      $('#achievements-grid');

    if (!container) return;

    const unlocked = getUnlockedAchievements();

    container.innerHTML = ACHIEVEMENTS.map(item => {
      const done = item.check();
      const progress = item.progress();
      const percentage = progress.target
        ? clamp(progress.current / progress.target * 100, 0, 100)
        : 0;

      return `
        <article class="achievement-card
          ${done ? 'unlocked' : 'locked'}"
          data-achievement="${item.id}">

          <div class="achievement-icon">
            ${item.icon}
          </div>

          <h3>${escapeHTML(item.title)}</h3>
          <p>${escapeHTML(item.description)}</p>

          <div class="achievement-progress">
            <div class="achievement-progress-track">
              <div style="width:${percentage}%"></div>
            </div>
            <small>
              ${done ? 'Получено' : `${progress.current} / ${progress.target}`}
            </small>
          </div>
        </article>
      `;
    }).join('');

    const count = $('#achievements-count');

    if (count) {
      count.textContent = `${unlocked.length} / ${ACHIEVEMENTS.length}`;
    }
  }

  /* ----------------------------------------------------------
     16. STATISTICS
     ---------------------------------------------------------- */

  function renderStatistics() {
    const avg = getOverallAverage();

    const best = [...data.subjects]
      .map(subject => ({
        subject,
        average: getSubjectAverage(subject.id)
      }))
      .filter(item => item.average > 0)
      .sort((a, b) => b.average - a.average);

    const setText = (selector, value) => {
      const element = $(selector);
      if (element) element.textContent = value;
    };

    setText('#stats-average', formatAverage(avg));
    setText('#stats-grades-count', String(data.grades.length));

    setText(
      '#stats-best-subject',
      best[0]?.subject.name || '—'
    );

    setText(
      '#stats-weak-subject',
      best.length
        ? best[best.length - 1].subject.name
        : '—'
    );

    const list = $('#statistics-subjects');

    if (list) {
      list.innerHTML = best.map(item => `
        <div class="statistics-subject">
          <span>${escapeHTML(item.subject.name)}</span>

          <div class="statistics-subject-bar">
            <div style="
              width:${item.average / 5 * 100}%;
              background:${gradeColor(item.average)}">
            </div>
          </div>

          <strong>${formatAverage(item.average)}</strong>
        </div>
      `).join('');
    }

    const recommendations = $('#statistics-recommendations');

    if (recommendations) {
      const weak = best.length
        ? best[best.length - 1]
        : null;

      const messages = [];

      if (!data.grades.length) {
        messages.push('Добавьте первые оценки, чтобы начать отслеживать успеваемость.');
      } else {
        if (avg >= 4.5) {
          messages.push('Отличный средний балл. Старайтесь поддерживать результат.');
        } else if (avg >= 3.5) {
          messages.push('Хорошая база. Регулярная работа поможет улучшить результат.');
        } else {
          messages.push('Сосредоточьтесь на регулярном повторении сложных тем.');
        }

        if (weak) {
          messages.push(
            `Больше внимания стоит уделить предмету «${weak.subject.name}».`
          );
        }

        const overdue = data.homework.filter(
          item => !item.completed && item.date < todayISO()
        ).length;

        if (overdue) {
          messages.push(`У вас ${overdue} просроченных заданий.`);
        }
      }

      recommendations.innerHTML = messages
        .map(message => `<p>${escapeHTML(message)}</p>`)
        .join('');
    }

    renderOverallChart();
  }

  function renderOverallChart() {
    const container = $('#overall-chart');
    if (!container) return;

    const lastGrades = [...data.grades]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12);

    if (!lastGrades.length) {
      container.innerHTML =
        '<p class="empty-state">Здесь появится история оценок.</p>';
      return;
    }

    container.innerHTML = `
      <div class="simple-grade-chart">
        ${lastGrades.map(grade => `
          <div class="chart-column">
            <div class="chart-bar"
              style="
                height:${grade.value * 18}%;
                background:${gradeColor(grade.value)}">
              <span>${grade.value}</span>
            </div>
            <small>${formatDate(grade.date, {
              day: 'numeric',
              month: 'short'
            })}</small>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* ----------------------------------------------------------
     17. PROFILE
     ---------------------------------------------------------- */

  function renderProfile() {
    const profile = data.profile;

    const fields = {
      '#profile-name': `${profile.firstName} ${profile.lastName}`.trim(),
      '#profile-class': profile.className || '—',
      '#profile-school-year': profile.schoolYear || '—',
      '#profile-specialization': profile.specialization || '—',
      '#profile-average': formatAverage(getOverallAverage()),
      '#profile-grades-count': String(data.grades.length),
      '#profile-homework-count': String(
        data.homework.filter(item => item.completed).length
      ),
      '#profile-achievements-count': String(
        getUnlockedAchievements().length
      )
    };

    Object.entries(fields).forEach(([selector, value]) => {
      const element = $(selector);
      if (element) element.textContent = value;
    });

    const firstName = $('#profile-first-name');
    const lastName = $('#profile-last-name');

    if (firstName) firstName.value = profile.firstName || '';
    if (lastName) lastName.value = profile.lastName || '';
  }

  /* ----------------------------------------------------------
     18. DASHBOARD
     ---------------------------------------------------------- */

  function renderDashboard() {
    const avg = getOverallAverage();

    const setText = (selector, value) => {
      const element = $(selector);
      if (element) element.textContent = value;
    };

    setText('#dashboard-average', formatAverage(avg));
    setText('#dashboard-grades-count', String(data.grades.length));

    setText(
      '#dashboard-homework-count',
      String(data.homework.filter(item => !item.completed).length)
    );

    setText(
      '#dashboard-goals-count',
      String(data.goals.filter(goal => !goal.completed).length)
    );

    setText(
      '#dashboard-achievements-count',
      String(getUnlockedAchievements().length)
    );

    renderAverageDisplays();
    renderSchedule();
    renderDashboardHomework();
    renderDashboardWidgets();
  }

  function renderDashboardHomework() {
    const container = $('#dashboard-homework');
    if (!container) return;

    const upcoming = data.homework
      .filter(item => !item.completed)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);

    container.innerHTML = upcoming.length
      ? upcoming.map(item => `
          <div class="dashboard-homework-item">
            <span>${escapeHTML(item.title)}</span>
            <small>${formatDate(item.date)}</small>
          </div>
        `).join('')
      : '<p class="empty-state">Нет активных заданий.</p>';
  }

  function renderDashboardWidgets() {
    const widgetMap = {
      average: '#widget-average',
      grades: '#widget-grades',
      homework: '#widget-homework',
      schedule: '#widget-schedule',
      goals: '#widget-goals',
      achievements: '#widget-achievements'
    };

    Object.entries(widgetMap).forEach(([key, selector]) => {
      const element = $(selector);
      if (!element) return;

      element.style.display =
        data.settings.widgets.includes(key) ? '' : 'none';
    });
  }

  /* ----------------------------------------------------------
     19. SETTINGS
     ---------------------------------------------------------- */

  function applySettings() {
    document.documentElement.dataset.theme =
      data.settings.theme;

    document.documentElement.dataset.animations =
      String(data.settings.animations);

    document.documentElement.dataset.gradeDisplay =
      data.settings.gradeDisplay;

    const themeSelect = $('#theme-select');

    if (themeSelect) {
      themeSelect.value = data.settings.theme;
    }

    const animationsToggle = $('#animations-toggle');

    if (animationsToggle) {
      animationsToggle.checked = data.settings.animations;
    }

    const weeklyToggle = $('#weekly-push-toggle');

    if (weeklyToggle) {
      weeklyToggle.checked = data.settings.weeklyPush.enabled;
    }

    const daySelect = $('#weekly-push-day');

    if (daySelect) {
      daySelect.value = data.settings.weeklyPush.day;
    }

    const timeInput = $('#weekly-push-time');

    if (timeInput) {
      timeInput.value = data.settings.weeklyPush.time;
    }

    setGradeDisplay(data.settings.gradeDisplay);
  }

  function setTheme(theme) {
    if (!['dark', 'light', 'system'].includes(theme)) return;

    data.settings.theme = theme;

    if (theme === 'system') {
      const prefersLight = window.matchMedia?.(
        '(prefers-color-scheme: light)'
      ).matches;

      document.documentElement.dataset.theme =
        prefersLight ? 'light' : 'dark';
    } else {
      document.documentElement.dataset.theme = theme;
    }

    saveData();
  }

  function setAnimations(enabled) {
    data.settings.animations = Boolean(enabled);

    document.documentElement.dataset.animations =
      String(Boolean(enabled));

    saveData();
  }

  function setWidgetEnabled(widget, enabled) {
    if (!DEFAULT_WIDGETS.includes(widget)) return;

    if (enabled) {
      if (!data.settings.widgets.includes(widget)) {
        data.settings.widgets.push(widget);
      }
    } else {
      data.settings.widgets = data.settings.widgets.filter(
        item => item !== widget
      );
    }

    saveData();
    renderDashboardWidgets();
  }

  /* ----------------------------------------------------------
     20. BACKUP AND RESTORE
     ---------------------------------------------------------- */

  function exportBackup() {
    const backup = {
      application: 'School OS',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      data
    };

    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `school-os-backup-${todayISO()}.json`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showToast('Резервная копия подготовлена.');
  }

  function importBackup(file) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);

        const imported = parsed.data || parsed;

        if (
          !imported ||
          typeof imported !== 'object' ||
          !Array.isArray(imported.grades) ||
          !Array.isArray(imported.subjects)
        ) {
          throw new Error('Неверная структура резервной копии.');
        }

        confirmAction(
          'Импорт заменит текущие данные. Продолжить?',
          () => {
            data = normalizeData(imported);
            saveData();
            renderApplication();
            applySettings();

            showToast('Данные успешно восстановлены.');
          }
        );
      } catch (error) {
        console.error(error);
        showToast(
          'Не удалось прочитать резервную копию.',
          'error'
        );
      }
    };

    reader.onerror = () => {
      showToast('Ошибка чтения файла.', 'error');
    };

    reader.readAsText(file);
  }

  /* ----------------------------------------------------------
     21. NAVIGATION
     ---------------------------------------------------------- */

  function navigate(page) {
    state.currentPage = page;

    $$('.page-section').forEach(section => {
      section.classList.toggle(
        'active',
        section.dataset.page === page ||
        section.id === `page-${page}`
      );
    });

    $$('.nav-item').forEach(item => {
      item.classList.toggle(
        'active',
        item.dataset.page === page
      );
    });

    const title = $('#page-title');

    if (title) {
      const titles = {
        dashboard: 'Главная',
        subjects: 'Оценки',
        homework: 'Домашние задания',
        schedule: 'Расписание',
        calendar: 'Календарь',
        statistics: 'Статистика',
        goals: 'Цели',
        achievements: 'Достижения',
        profile: 'Профиль',
        settings: 'Настройки'
      };

      title.textContent = titles[page] || 'School OS';
    }

    if (page === 'statistics') renderStatistics();
    if (page === 'subjects') renderSubjects();
    if (page === 'homework') renderHomework();
    if (page === 'calendar') renderCalendar();
    if (page === 'goals') renderGoals();
    if (page === 'achievements') renderAchievements();
    if (page === 'profile') renderProfile();
    if (page === 'schedule') renderSchedule();

    window.scrollTo({
      top: 0,
      behavior: data.settings.animations ? 'smooth' : 'instant'
    });
  }

  /* ----------------------------------------------------------
     22. GLOBAL EVENT DELEGATION
     ---------------------------------------------------------- */

  function initEventDelegation() {
    document.addEventListener('click', event => {
      const actionElement = event.target.closest('[data-action]');

      if (!actionElement) return;

      const action = actionElement.dataset.action;
      const id = actionElement.dataset.id;

      switch (action) {
        case 'open-subject':
          renderSubjectDetails(id);
          navigate('subjects');
          break;

        case 'edit-grade':
          openGradeModal(null, id);
          break;

        case 'delete-grade':
          deleteGrade(id);
          break;

        case 'edit-homework':
          openHomeworkModal(id);
          break;

        case 'delete-homework':
          deleteHomework(id);
          break;

        case 'toggle-homework':
          if (actionElement.type === 'checkbox') {
            toggleHomework(id);
          }
          break;

        case 'select-day':
          state.selectedDate = actionElement.dataset.date;
          state.activeLessonDate = state.selectedDate;
          renderSchedule();
          break;

        case 'edit-event':
          openEventModal(id);
          break;

        case 'delete-event':
          deleteEvent(id);
          break;

        case 'calendar-select':
          state.calendarSelectedDate =
            actionElement.dataset.date;
          renderCalendar();
          break;

        case 'edit-goal':
          openGoalModal(id);
          break;

        case 'delete-goal':
          deleteGoal(id);
          break;

        case 'add-grade':
          openGradeModal();
          break;

        case 'add-homework':
          openHomeworkModal();
          break;

        case 'add-event':
          openEventModal();
          break;

        case 'add-goal':
          openGoalModal();
          break;

        case 'add-schedule':
          openScheduleModal();
          break;

        case 'today-schedule':
          state.selectedDate = todayISO();
          state.weekStart = getMonday(new Date());
          renderSchedule();
          break;

        case 'previous-week':
          changeWeek(-1);
          break;

        case 'next-week':
          changeWeek(1);
          break;

        case 'previous-month':
          state.calendarDate.setMonth(
            state.calendarDate.getMonth() - 1
          );
          renderCalendar();
          break;

        case 'next-month':
          state.calendarDate.setMonth(
            state.calendarDate.getMonth() + 1
          );
          renderCalendar();
          break;
      }
    });
  }

  /* ----------------------------------------------------------
     23. SETTINGS EVENT LISTENERS
     ---------------------------------------------------------- */

  function initSettingsListeners() {
    $('#theme-select')?.addEventListener('change', event => {
      setTheme(event.target.value);
    });

    $('#animations-toggle')?.addEventListener('change', event => {
      setAnimations(event.target.checked);
    });

    $('#grade-display-linear')?.addEventListener('click', () => {
      setGradeDisplay('linear');
    });

    $('#grade-display-gauge')?.addEventListener('click', () => {
      setGradeDisplay('gauge');
    });

    $('#weekly-push-toggle')?.addEventListener('change', event => {
      data.settings.weeklyPush.enabled = event.target.checked;
      saveData();
    });

    $('#weekly-push-day')?.addEventListener('change', event => {
      data.settings.weeklyPush.day = event.target.value;
      saveData();
    });

    $('#weekly-push-time')?.addEventListener('change', event => {
      data.settings.weeklyPush.time = event.target.value;
      saveData();
    });

    const widgetControls = {
      average: '#widget-average-toggle',
      grades: '#widget-grades-toggle',
      homework: '#widget-homework-toggle',
      schedule: '#widget-schedule-toggle',
      goals: '#widget-goals-toggle',
      achievements: '#widget-achievements-toggle'
    };

    Object.entries(widgetControls).forEach(([key, selector]) => {
      $(selector)?.addEventListener('change', event => {
        setWidgetEnabled(key, event.target.checked);
      });
    });

    const exportButton = $('#export-backup');

    exportButton?.addEventListener('click', exportBackup);

    const importInput = $('#import-backup');

    importInput?.addEventListener('change', event => {
      importBackup(event.target.files?.[0]);
      event.target.value = '';
    });

    const profileForm = $('#profile-edit-form');

    profileForm?.addEventListener('submit', event => {
      event.preventDefault();

      const form = new FormData(profileForm);

      data.profile.firstName = String(
        form.get('firstName') || ''
      ).trim();

      data.profile.lastName = String(
        form.get('lastName') || ''
      ).trim();

      saveData();
      renderProfile();

      showToast('Профиль обновлён.');
    });
  }

  /* ----------------------------------------------------------
     24. HOMEWORK FILTERS
     ---------------------------------------------------------- */

  function initHomeworkFilters() {
    $$('[data-homework-filter]').forEach(button => {
      button.addEventListener('click', () => {
        state.homeworkFilter =
          button.dataset.homeworkFilter;

        $$('[data-homework-filter]').forEach(item => {
          item.classList.toggle('active', item === button);
        });

        renderHomework();
      });
    });
  }

  /* ----------------------------------------------------------
     25. NAVIGATION BUTTONS
     ---------------------------------------------------------- */

  function initNavigation() {
    document.addEventListener('click', event => {
      const nav = event.target.closest('[data-page]');

      if (!nav) return;

      const page = nav.dataset.page;

      if (page) navigate(page);
    });

    $$('[data-page-link]').forEach(button => {
      button.addEventListener('click', () => {
        navigate(button.dataset.pageLink);
      });
    });
  }

  /* ----------------------------------------------------------
     26. SETTINGS CONTROL INITIALIZATION
     ---------------------------------------------------------- */

  function syncSettingsControls() {
    const controls = {
      average: '#widget-average-toggle',
      grades: '#widget-grades-toggle',
      homework: '#widget-homework-toggle',
      schedule: '#widget-schedule-toggle',
      goals: '#widget-goals-toggle',
      achievements: '#widget-achievements-toggle'
    };

    Object.entries(controls).forEach(([key, selector]) => {
      const input = $(selector);

      if (input) {
        input.checked =
          data.settings.widgets.includes(key);
      }
    });

    const linear = $('#grade-display-linear');
    const gauge = $('#grade-display-gauge');

    linear?.classList.toggle(
      'active',
      data.settings.gradeDisplay === 'linear'
    );

    gauge?.classList.toggle(
      'active',
      data.settings.gradeDisplay === 'gauge'
    );
  }

  /* ----------------------------------------------------------
     27. APPLICATION RENDERING
     ---------------------------------------------------------- */

  function renderApplication() {
    renderDashboard();
    renderSubjects();
    renderHomework();
    renderSchedule();
    renderCalendar();
    renderGoals();
    renderAchievements();
    renderStatistics();
    renderProfile();

    syncSettingsControls();
  }

  /* ----------------------------------------------------------
     28. INITIALIZATION
     ---------------------------------------------------------- */

  function initApplication() {
    applySettings();

    initOnboarding();
    initEventDelegation();
    initNavigation();
    initSettingsListeners();
    initHomeworkFilters();

    renderApplication();

    if (data.profile.registered) {
      navigate('dashboard');
    }

    // Реакция на изменение системной темы.
    window.matchMedia?.(
      '(prefers-color-scheme: light)'
    ).addEventListener?.('change', () => {
      if (data.settings.theme === 'system') {
        applySettings();
      }
    });

    console.info(
      `School OS ${APP_VERSION} initialized successfully.`
    );
  }

  /* ----------------------------------------------------------
     29. PUBLIC API
     ---------------------------------------------------------- */

  window.SchoolOS = {
    version: APP_VERSION,

    getData: () => structuredCloneSafe(data),

    getState: () => structuredCloneSafe({
      ...state,
      weekStart: state.weekStart.toISOString()
    }),

    save: saveData,

    render: renderApplication,

    navigate,

    addGrade: openGradeModal,
    addHomework: openHomeworkModal,
    addEvent: openEventModal,
    addGoal: openGoalModal,
    addSchedule: openScheduleModal,

    setTheme,
    setAnimations,
    setGradeDisplay,
    setWidgetEnabled,

    exportBackup,
    importBackup,

    getOverallAverage,
    getSubjectAverage,
    getUnlockedAchievements,

    showToast
  };

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      initApplication,
      { once: true }
    );
  } else {
    initApplication();
  }

})();
