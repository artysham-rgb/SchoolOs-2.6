
(() => {
  'use strict';

  const STORAGE_KEY = 'schoolOS26Data';

  const DAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница'];
  const SHORT_DAYS = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ'];

  const DEFAULT_SUBJECTS = [
    'Английский язык', 'Кембридж', 'Геометрия', 'Основы дизайна',
    'Русский язык', 'Литература', 'История', 'Алгебра', 'Химия',
    'Биология', 'География', 'Физика', 'Теория вероятности',
    'Обществознание', 'Информатика', 'ОБЗР', 'Физкультура',
    'Музыка', 'Технология ИКТ'
  ];

  const DEFAULT_SCHEDULE = [
    [
      'Английский язык', 'Кембридж', 'Геометрия',
      'Основы дизайна', 'Русский язык', 'Литература', 'История'
    ],
    [
      'Алгебра', 'Химия', 'Биология', 'География',
      'Физика', 'Теория вероятности', 'Обществознание'
    ],
    [
      'Алгебра', 'Английский язык', 'Русский язык',
      'Литература', 'Информатика', 'ОБЗР', 'История'
    ],
    [
      'Биология', 'Геометрия', 'География', 'История',
      'Химия', 'Кембридж', 'Физкультура'
    ],
    [
      'Физкультура', 'Русский язык', 'Физика',
      'Алгебра', 'Английский язык', 'Музыка', 'Технология ИКТ'
    ]
  ];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const makeId = () =>
    window.crypto?.randomUUID?.() ||
    `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const dateKey = date => {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const parseDate = value => {
    const [year, month, day] = String(value).split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const formatDate = (value, options = {}) => {
    if (!value) return '—';
    return parseDate(value).toLocaleDateString('ru-RU', options);
  };

  const escapeHTML = value =>
    String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[char]);

  function createDefaultSchedule() {
    return DEFAULT_SCHEDULE.map((subjects, day) => ({
      day,
      lessons: subjects.map((subject, index) => ({
        id: makeId(),
        number: index + 1,
        subject,
        time: '',
        room: ''
      }))
    }));
  }

  function createDefaultData() {
    return {
      version: 2.6,
      profile: null,
      schedule: createDefaultSchedule(),
      grades: [],
      homework: [],
      events: [],
      achievements: {},
      goals: [],
      settings: {
        theme: 'dark',
        averageStyle: 'semicircle'
      },
      selectedDay: null,
      noOverdueStreak: 0,
      lastStreakDate: null
    };
  }

  function normalizeData(raw) {
    const defaults = createDefaultData();

    if (!raw || typeof raw !== 'object') return defaults;

    const data = {
      ...defaults,
      ...raw,
      settings: {
        ...defaults.settings,
        ...(raw.settings || {})
      },
      profile: raw.profile || null,
      grades: Array.isArray(raw.grades) ? raw.grades : [],
      homework: Array.isArray(raw.homework) ? raw.homework : [],
      events: Array.isArray(raw.events) ? raw.events : [],
      goals: Array.isArray(raw.goals) ? raw.goals : [],
      achievements: raw.achievements && typeof raw.achievements === 'object'
        ? raw.achievements
        : {},
      schedule: Array.isArray(raw.schedule) && raw.schedule.length === 5
        ? raw.schedule
        : defaults.schedule
    };

    data.schedule = data.schedule.map((day, index) => ({
      day: index,
      lessons: Array.isArray(day?.lessons)
        ? day.lessons.map((lesson, lessonIndex) => ({
            id: lesson.id || makeId(),
            number: Number(lesson.number) || lessonIndex + 1,
            subject: String(lesson.subject || ''),
            time: String(lesson.time || ''),
            room: String(lesson.room || '')
          }))
        : []
    }));

    data.grades = data.grades.map(grade => ({
      id: grade.id || makeId(),
      subject: String(grade.subject || ''),
      value: Number(grade.value),
      date: grade.date || todayKey(),
      type: String(grade.type || 'Обычная оценка')
    })).filter(grade =>
      grade.subject && Number.isFinite(grade.value) &&
      grade.value >= 2 && grade.value <= 5
    );

    data.homework = data.homework.map(item => ({
      id: item.id || makeId(),
      subject: String(item.subject || ''),
      description: String(item.description || ''),
      dueDate: item.dueDate || '',
      completed: Boolean(item.completed)
    }));

    data.events = data.events.map(event => ({
      id: event.id || makeId(),
      title: String(event.title || ''),
      subject: String(event.subject || ''),
      date: event.date || todayKey(),
      description: String(event.description || '')
    }));

    data.goals = data.goals.map(goal => ({
      id: goal.id || makeId(),
      name: String(goal.name || ''),
      description: String(goal.description || ''),
      target: Math.max(1, Number(goal.target) || 1),
      current: Math.max(0, Number(goal.current) || 0),
      status: goal.status || 'active'
    }));

    return data;
  }

  function loadData() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? normalizeData(JSON.parse(saved)) : createDefaultData();
    } catch (error) {
      console.warn('Не удалось прочитать сохранённые данные:', error);
      return createDefaultData();
    }
  }

  let data = loadData();
  let selectedCalendar = todayKey();
  let calendarMonth = new Date();
  let activeHomeworkFilter = 'all';
  let modalSaveHandler = null;
  let currentScheduleEditorDay = 0;

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Не удалось сохранить данные:', error);
      showToast('Не удалось сохранить данные');
    }
  }

  function showToast(message) {
    const container = $('#toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('show');
    }, 10);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  function applyTheme() {
    document.body.dataset.theme = data.settings.theme;
    const select = $('#themeSelect');
    if (select) select.value = data.settings.theme;
  }

  function showScreen(screen) {
    ['welcomeScreen', 'registrationScreen', 'mainApplication'].forEach(id => {
      const element = document.getElementById(id);
      if (element) element.classList.toggle('hidden', id !== screen);
    });
  }

  function startApplication() {
    showScreen('mainApplication');
    applyTheme();
    updateProfileUI();
    updateSettingsUI();
    renderHome();
    renderScheduleEditor();
    renderGrades();
    renderHomework();
    renderCalendar();
    renderStatistics();
    renderAchievements();
    renderGoals();
    navigate('home', false);
    updateStreak();
    checkAchievements();
  }

  function initRegistration() {
    const welcomeNext = $('#welcomeNext');
    const form = $('#registrationForm');

    welcomeNext?.addEventListener('click', () => {
      showScreen('registrationScreen');
    });

    form?.addEventListener('submit', event => {
      event.preventDefault();

      const name = $('#regName')?.value.trim();
      const schoolClass = $('#regClass')?.value;
      const year = $('#regYear')?.value;
      const profile = $('#regProfile')?.value;

      const error = $('#registrationError');

      if (!name || !schoolClass || !year || !profile) {
        if (error) error.textContent = 'Заполните все поля регистрации.';
        return;
      }

      data.profile = {
        name,
        schoolClass,
        year,
        profile
      };

      saveData();
      if (error) error.textContent = '';
      startApplication();
      showToast('Добро пожаловать в School OS!');
    });

    if (data.profile) {
      startApplication();
    } else {
      showScreen('welcomeScreen');
    }
  }

  function getInitials(name) {
    return String(name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0].toUpperCase())
      .join('');
  }

  function updateProfileUI() {
    if (!data.profile) return;

    const name = data.profile.name;
    const initials = getInitials(name);

    const homeName = $('#homeUserName');
    const avatar = $('#profileAvatar');
    const profileName = $('#profileName');
    const profileClass = $('#profileClass');
    const profileYear = $('#profileYear');
    const profileStudyProfile = $('#profileStudyProfile');

    if (homeName) homeName.textContent = name;
    if (avatar) avatar.textContent = initials;
    if (profileName) profileName.textContent = name;
    if (profileClass) profileClass.textContent = data.profile.schoolClass;
    if (profileYear) profileYear.textContent = data.profile.year;
    if (profileStudyProfile) profileStudyProfile.textContent = data.profile.profile;
  }

  function getCurrentSchoolDay() {
    const now = new Date();
    const day = now.getDay();

    if (day >= 1 && day <= 5) return day - 1;
    if (day === 6) return 0;
    return 0;
  }

  function getWeekDates() {
    const now = new Date();
    const monday = new Date(now);
    const day = now.getDay();
    const offset = day === 0 ? -6 : 1 - day;

    monday.setDate(now.getDate() + offset);

    return Array.from({ length: 5 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    });
  }

  function getSelectedDay() {
    if (Number.isInteger(data.selectedDay) &&
        data.selectedDay >= 0 && data.selectedDay <= 4) {
      return data.selectedDay;
    }
    return getCurrentSchoolDay();
  }

  function renderHome() {
    const now = new Date();
    const homeDate = $('#homeDate');

    if (homeDate) {
      homeDate.textContent = now.toLocaleDateString('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      });
    }

    const dates = getWeekDates();
    const selectedDay = getSelectedDay();

    $$('.day-button, [data-day]').forEach(button => {
      if (!button.closest('#weekSelector')) return;

      const index = Number(button.dataset.day);
      const date = dates[index];

      button.classList.toggle('active', index === selectedDay);

      const dateElement = $('.day-date', button);
      if (dateElement && date) dateElement.textContent = date.getDate();

      button.setAttribute('aria-pressed', String(index === selectedDay));
    });

    const title = $('#selectedDayTitle');
    const subtitle = $('#selectedDaySubtitle');
    const count = $('#lessonCount');
    const list = $('#homeScheduleList');

    if (!list) return;

    const lessons = data.schedule[selectedDay]?.lessons || [];

    if (title) title.textContent = DAYS[selectedDay];

    if (subtitle) {
      subtitle.textContent = dates[selectedDay].toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long'
      });
    }

    if (count) count.textContent = `${lessons.length} уроков`;

    list.innerHTML = '';

    if (!lessons.length) {
      list.innerHTML = '<div class="empty-state">На этот день уроков пока нет.</div>';
      return;
    }

    lessons.forEach((lesson, index) => {
      const card = document.createElement('article');
      card.className = 'home-lesson-card';

      card.innerHTML = `
        <div class="lesson-number">${escapeHTML(lesson.number || index + 1)}</div>
        <div class="lesson-main">
          <div class="lesson-name">${escapeHTML(lesson.subject || 'Предмет не указан')}</div>
          <div class="lesson-meta">
            ${lesson.time ? `<span>${escapeHTML(lesson.time)}</span>` : ''}
            ${lesson.room ? `<span>Кабинет ${escapeHTML(lesson.room)}</span>` : ''}
          </div>
        </div>
      `;

      list.appendChild(card);
    });
  }

  function openSidebar() {
    $('#sidebar')?.classList.add('open');
    $('#sidebarOverlay')?.classList.add('active');
  }

  function closeSidebar() {
    $('#sidebar')?.classList.remove('open');
    $('#sidebarOverlay')?.classList.remove('active');
  }

  function navigate(page, closeMenu = true) {
    const target = document.getElementById(`page-${page}`);
    if (!target) return;

    $$('.page').forEach(section => {
      section.classList.toggle('active', section === target);
      section.classList.toggle('hidden', section !== target);
    });

    $$('[data-page]').forEach(button => {
      button.classList.toggle('active', button.dataset.page === page);
    });

    if (closeMenu) closeSidebar();

    if (page === 'home') renderHome();
    if (page === 'schedule') renderScheduleEditor();
    if (page === 'grades') renderGrades();
    if (page === 'homework') renderHomework();
    if (page === 'calendar') renderCalendar();
    if (page === 'statistics') renderStatistics();
    if (page === 'achievements') renderAchievements();
    if (page === 'goals') renderGoals();
    if (page === 'profile') updateProfileUI();
    if (page === 'settings') updateSettingsUI();
  }

  function initNavigation() {
    $('#openSidebar')?.addEventListener('click', openSidebar);
    $('#closeSidebar')?.addEventListener('click', closeSidebar);
    $('#sidebarOverlay')?.addEventListener('click', closeSidebar);

    $$('[data-page]').forEach(button => {
      button.addEventListener('click', () => navigate(button.dataset.page));
    });

    $('#weekSelector')?.addEventListener('click', event => {
      const button = event.target.closest('[data-day]');
      if (!button) return;

      const day = Number(button.dataset.day);
      if (day < 0 || day > 4) return;

      data.selectedDay = day;
      saveData();
      renderHome();
    });
  }

  function openModal(title, html, onSave) {
    const overlay = $('#modalOverlay');
    const titleElement = $('#modalTitle');
    const body = $('#modalBody');

    if (!overlay || !body) return;

    if (titleElement) titleElement.textContent = title;
    body.innerHTML = html;
    modalSaveHandler = onSave || null;

    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    const overlay = $('#modalOverlay');
    overlay?.classList.remove('active');
    overlay?.setAttribute('aria-hidden', 'true');
    modalSaveHandler = null;
  }

  function initModal() {
    $('#closeModal')?.addEventListener('click', closeModal);
    $('#cancelModal')?.addEventListener('click', closeModal);

    $('#modalOverlay')?.addEventListener('click', event => {
      if (event.target.id === 'modalOverlay') closeModal();
    });

    $('#saveModal')?.addEventListener('click', () => {
      if (typeof modalSaveHandler === 'function') {
        const result = modalSaveHandler();
        if (result !== false) closeModal();
      } else {
        closeModal();
      }
    });
  }

  function openScheduleDay(day) {
    currentScheduleEditorDay = day;
    renderScheduleEditor();
  }

  function renderScheduleEditor() {
    const container = $('#scheduleEditorDays');
    if (!container) return;

    const activeDay = currentScheduleEditorDay;

    container.innerHTML = DAYS.map((day, index) => `
      <button class="schedule-day-tab ${index === activeDay ? 'active' : ''}"
              type="button" data-editor-day="${index}">
        ${SHORT_DAYS[index]}
      </button>
    `).join('');

    const list = $('#scheduleEditorList');
    if (!list) return;

    const lessons = data.schedule[activeDay].lessons;

    list.innerHTML = lessons.map((lesson, index) => `
      <div class="schedule-edit-card" data-lesson-id="${escapeHTML(lesson.id)}">
        <div class="schedule-edit-number">${index + 1}</div>
        <div class="schedule-edit-fields">
          <input class="schedule-subject-input" data-field="subject"
                 value="${escapeHTML(lesson.subject)}"
                 placeholder="Название предмета" list="subjectSuggestions">
          <div class="schedule-edit-row">
            <input type="text" data-field="time"
                   value="${escapeHTML(lesson.time)}"
                   placeholder="Время, например 09:00">
            <input type="text" data-field="room"
                   value="${escapeHTML(lesson.room)}"
                   placeholder="Кабинет">
          </div>
        </div>
        <div class="schedule-edit-actions">
          <button type="button" data-action="up" title="Выше">↑</button>
          <button type="button" data-action="down" title="Ниже">↓</button>
          <button type="button" data-action="delete" title="Удалить">×</button>
        </div>
      </div>
    `).join('');

    let datalist = $('#subjectSuggestions');
    if (!datalist) {
      datalist = document.createElement('datalist');
      datalist.id = 'subjectSuggestions';
      document.body.appendChild(datalist);
    }

    datalist.innerHTML = DEFAULT_SUBJECTS
      .map(subject => `<option value="${escapeHTML(subject)}"></option>`)
      .join('');
  }

  function initSchedule() {
    $('#scheduleEditorDays')?.addEventListener('click', event => {
      const button = event.target.closest('[data-editor-day]');
      if (!button) return;

      currentScheduleEditorDay = Number(button.dataset.editorDay);
      renderScheduleEditor();
    });

    $('#scheduleEditorList')?.addEventListener('change', event => {
      const input = event.target.closest('[data-field]');
      if (!input) return;

      const card = input.closest('[data-lesson-id]');
      const lesson = data.schedule[currentScheduleEditorDay].lessons
        .find(item => item.id === card.dataset.lessonId);

      if (!lesson) return;

      lesson[input.dataset.field] = input.value.trim();
      saveData();
      renderHome();
    });

    $('#scheduleEditorList')?.addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (!button) return;

      const card = button.closest('[data-lesson-id]');
      const lessons = data.schedule[currentScheduleEditorDay].lessons;
      const index = lessons.findIndex(item => item.id === card.dataset.lessonId);

      if (index < 0) return;

      const action = button.dataset.action;

      if (action === 'delete') {
        lessons.splice(index, 1);
      } else if (action === 'up' && index > 0) {
        [lessons[index - 1], lessons[index]] =
          [lessons[index], lessons[index - 1]];
      } else if (action === 'down' && index < lessons.length - 1) {
        [lessons[index + 1], lessons[index]] =
          [lessons[index], lessons[index + 1]];
      }

      lessons.forEach((lesson, i) => lesson.number = i + 1);

      saveData();
      renderScheduleEditor();
      renderHome();
      checkAchievements();
    });

    $('#addLessonButton')?.addEventListener('click', () => {
      const lessons = data.schedule[currentScheduleEditorDay].lessons;

      lessons.push({
        id: makeId(),
        number: lessons.length + 1,
        subject: '',
        time: '',
        room: ''
      });

      saveData();
      renderScheduleEditor();
    });
  }

  function getGradeAverage(grades) {
    if (!grades.length) return null;
    return grades.reduce((sum, grade) => sum + grade.value, 0) / grades.length;
  }

  function getAllAverage() {
    return getGradeAverage(data.grades);
  }

  function averageColor(average) {
    if (average === null) return 'neutral';
    if (average < 3) return 'red';
    if (average < 3.5) return 'orange';
    if (average < 4.5) return 'green';
    return 'dark-green';
  }

  function averageLabel(average) {
    if (average === null) return 'Пока нет оценок';
    if (average < 3) return 'Нужно подтянуть результаты';
    if (average < 3.5) return 'Есть куда расти';
    if (average < 4.5) return 'Хороший результат';
    return 'Отличная успеваемость';
  }

  function renderAverage() {
    const average = getAllAverage();
    const color = averageColor(average);

    const averageElement = $('#overallAverage');
    const status = $('#averageStatus');
    const count = $('#gradeTotalCount');

    if (averageElement) {
      averageElement.textContent = average === null ? '—' : average.toFixed(2);
      averageElement.dataset.color = color;
    }

    if (status) status.textContent = averageLabel(average);
    if (count) count.textContent = data.grades.length;

    const gauge = $('#gaugeProgress');
    if (gauge) {
      const length = 298.45;
      const progress = average === null ? 0 : average / 5;
      gauge.style.strokeDasharray = String(length);
      gauge.style.strokeDashoffset = String(length * (1 - progress));
      gauge.style.stroke = average === null ? 'var(--muted)' : `var(--grade-${color})`;
    }

    const horizontal = $('#horizontalAverage');
    const horizontalValue = $('#horizontalAverageValue');
    const horizontalFill = $('#horizontalAverageFill');

    if (horizontalValue) {
      horizontalValue.textContent = average === null ? '—' : average.toFixed(2);
    }

    if (horizontalFill) {
      horizontalFill.style.width = average === null ? '0%' : `${average / 5 * 100}%`;
      horizontalFill.style.background = average === null
        ? 'var(--muted)'
        : `var(--grade-${color})`;
    }

    const style = data.settings.averageStyle;
    $('#averageSemicircle')?.classList.toggle('hidden', style !== 'semicircle');
    horizontal?.classList.toggle('hidden', style !== 'horizontal');

    const visual = $('#averageVisualization');
    if (visual) {
      visual.dataset.color = color;
      visual.classList.toggle('empty', average === null);
    }
  }

  function groupGrades() {
    const groups = {};

    data.grades.forEach(grade => {
      if (!groups[grade.subject]) groups[grade.subject] = [];
      groups[grade.subject].push(grade);
    });

    return groups;
  }

  function renderGrades() {
    renderAverage();

    const subjectsList = $('#subjectGradesList');
    const history = $('#gradesHistory');

    const groups = groupGrades();

    if (subjectsList) {
      const entries = Object.entries(groups);

      subjectsList.innerHTML = entries.length
        ? entries.map(([subject, grades]) => {
            const average = getGradeAverage(grades);

            return `
              <div class="subject-grade-card">
                <div class="subject-grade-info">
                  <strong>${escapeHTML(subject)}</strong>
                  <span>${grades.length} оценок</span>
                </div>
                <div class="subject-grade-average" data-color="${averageColor(average)}">
                  ${average.toFixed(2)}
                </div>
              </div>
            `;
          }).join('')
        : '<div class="empty-state">Пока нет оценок по предметам.</div>';
    }

    if (history) {
      const sorted = [...data.grades].sort((a, b) =>
        b.date.localeCompare(a.date)
      );

      history.innerHTML = sorted.length
        ? sorted.map(grade => `
          <div class="grade-history-item">
            <div class="grade-history-value" data-color="${averageColor(grade.value)}">
              ${grade.value}
            </div>
            <div class="grade-history-info">
              <strong>${escapeHTML(grade.subject)}</strong>
              <span>${escapeHTML(grade.type)} · ${formatDate(grade.date)}</span>
            </div>
            <button type="button" data-delete-grade="${escapeHTML(grade.id)}"
                    aria-label="Удалить оценку">×</button>
          </div>
        `).join('')
        : '<div class="empty-state">Пока нет оценок. Добавьте первую оценку.</div>';
    }
  }

  function openGradeModal(grade = null) {
    openModal(grade ? 'Изменить оценку' : 'Новая оценка', `
      <div class="form-field">
        <label>Предмет</label>
        <input id="gradeSubject" list="subjectSuggestions"
               value="${escapeHTML(grade?.subject || '')}" placeholder="Например, Алгебра">
      </div>
      <div class="form-field">
        <label>Оценка</label>
        <select id="gradeValue">
          ${[2, 3, 4, 5].map(value =>
            `<option value="${value}" ${grade?.value === value ? 'selected' : ''}>${value}</option>`
          ).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Дата</label>
        <input id="gradeDate" type="date" value="${escapeHTML(grade?.date || todayKey())}">
      </div>
      <div class="form-field">
        <label>Тип работы</label>
        <select id="gradeType">
          ${['Обычная оценка', 'Самостоятельная работа', 'Контрольная работа',
            'Проверочная работа', 'Домашняя работа', 'Тест', 'Проект', 'Ответ у доски']
            .map(type => `<option ${grade?.type === type ? 'selected' : ''}>${type}</option>`)
            .join('')}
        </select>
      </div>
    `, () => {
      const subject = $('#gradeSubject')?.value.trim();
      const value = Number($('#gradeValue')?.value);
      const date = $('#gradeDate')?.value;
      const type = $('#gradeType')?.value;

      if (!subject || !date) {
        showToast('Заполните предмет и дату');
        return false;
      }

      if (grade) {
        Object.assign(grade, { subject, value, date, type });
      } else {
        data.grades.push({
          id: makeId(), subject, value, date, type
        });
      }

      saveData();
      renderGrades();
      renderStatistics();
      checkAchievements();
      return true;
    });
  }

  function initGrades() {
    $('#addGradeButton')?.addEventListener('click', () => openGradeModal());

    $('#gradesHistory')?.addEventListener('click', event => {
      const deleteButton = event.target.closest('[data-delete-grade]');
      if (!deleteButton) return;

      const id = deleteButton.dataset.deleteGrade;
      data.grades = data.grades.filter(grade => grade.id !== id);

      saveData();
      renderGrades();
      renderStatistics();
      renderAchievements();
    });

    $('#gradesHistory')?.addEventListener('dblclick', event => {
      const item = event.target.closest('.grade-history-item');
      if (!item) return;

      const button = $('[data-delete-grade]', item);
      const grade = data.grades.find(entry => entry.id === button?.dataset.deleteGrade);
      if (grade) openGradeModal(grade);
    });
  }

  function isOverdue(item) {
    return !item.completed && item.dueDate && item.dueDate < todayKey();
  }

  function getHomeworkStatus(item) {
    if (item.completed) return 'completed';
    if (isOverdue(item)) return 'overdue';
    return 'active';
  }

  function renderHomework() {
    const list = $('#homeworkList');
    if (!list) return;

    const filtered = data.homework.filter(item => {
      if (activeHomeworkFilter === 'all') return true;
      return getHomeworkStatus(item) === activeHomeworkFilter;
    });

    list.innerHTML = filtered.length
      ? filtered.map(item => `
        <article class="homework-card ${item.completed ? 'completed' : ''} ${isOverdue(item) ? 'overdue' : ''}">
          <label class="homework-check">
            <input type="checkbox" data-homework-toggle="${escapeHTML(item.id)}"
                   ${item.completed ? 'checked' : ''}>
            <span></span>
          </label>
          <div class="homework-info">
            <strong>${escapeHTML(item.subject)}</strong>
            <p>${escapeHTML(item.description)}</p>
            <span class="homework-date">
              ${item.dueDate ? `Срок: ${formatDate(item.dueDate)}` : 'Без срока'}
              ${isOverdue(item) ? ' · Просрочено' : ''}
            </span>
          </div>
          <div class="homework-actions">
            <button type="button" data-edit-homework="${escapeHTML(item.id)}">Изменить</button>
            <button type="button" data-delete-homework="${escapeHTML(item.id)}">×</button>
          </div>
        </article>
      `).join('')
      : '<div class="empty-state">Заданий в этой категории нет.</div>';

    $$('#homeworkFilters [data-filter]').forEach(button => {
      button.classList.toggle('active', button.dataset.filter === activeHomeworkFilter);
    });
  }

  function openHomeworkModal(item = null) {
    openModal(item ? 'Изменить задание' : 'Новое домашнее задание', `
      <div class="form-field">
        <label>Предмет</label>
        <input id="homeworkSubject" list="subjectSuggestions"
               value="${escapeHTML(item?.subject || '')}" placeholder="Предмет">
      </div>
      <div class="form-field">
        <label>Описание задания</label>
        <textarea id="homeworkDescription" rows="4"
                  placeholder="Что необходимо сделать?">${escapeHTML(item?.description || '')}</textarea>
      </div>
      <div class="form-field">
        <label>Срок выполнения</label>
        <input id="homeworkDate" type="date" value="${escapeHTML(item?.dueDate || '')}">
      </div>
    `, () => {
      const subject = $('#homeworkSubject')?.value.trim();
      const description = $('#homeworkDescription')?.value.trim();
      const dueDate = $('#homeworkDate')?.value;

      if (!subject || !description) {
        showToast('Укажите предмет и описание');
        return false;
      }

      if (item) {
        Object.assign(item, { subject, description, dueDate });
      } else {
        data.homework.push({
          id: makeId(), subject, description, dueDate, completed: false
        });
      }

      saveData();
      renderHomework();
      renderStatistics();
      checkAchievements();
      return true;
    });
  }

  function initHomework() {
    $('#addHomeworkButton')?.addEventListener('click', () => openHomeworkModal());

    $('#homeworkFilters')?.addEventListener('click', event => {
      const button = event.target.closest('[data-filter]');
      if (!button) return;

      activeHomeworkFilter = button.dataset.filter;
      renderHomework();
    });

    $('#homeworkList')?.addEventListener('change', event => {
      const checkbox = event.target.closest('[data-homework-toggle]');
      if (!checkbox) return;

      const item = data.homework.find(entry =>
        entry.id === checkbox.dataset.homeworkToggle
      );

      if (!item) return;

      item.completed = checkbox.checked;
      saveData();
      renderHomework();
      checkAchievements();
    });

    $('#homeworkList')?.addEventListener('click', event => {
      const edit = event.target.closest('[data-edit-homework]');
      const remove = event.target.closest('[data-delete-homework]');

      if (edit) {
        const item = data.homework.find(entry => entry.id === edit.dataset.editHomework);
        if (item) openHomeworkModal(item);
      }

      if (remove) {
        data.homework = data.homework.filter(entry =>
          entry.id !== remove.dataset.deleteHomework
        );
        saveData();
        renderHomework();
        checkAchievements();
      }
    });
  }

  function renderCalendar() {
    const grid = $('#calendarGrid');
    const title = $('#calendarMonthTitle');

    if (!grid) return;

    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    if (title) {
      title.textContent = calendarMonth.toLocaleDateString('ru-RU', {
        month: 'long',
        year: 'numeric'
      });
    }

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const offset = (firstDay.getDay() + 6) % 7;

    const cells = [];

    for (let i = 0; i < offset; i++) {
      cells.push('<div class="calendar-empty"></div>');
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const key = dateKey(date);
      const events = data.events.filter(event => event.date === key);

      cells.push(`
        <button type="button"
                class="calendar-day ${key === todayKey() ? 'today' : ''} ${key === selectedCalendar ? 'selected' : ''} ${events.length ? 'has-event' : ''}"
                data-calendar-date="${key}">
          <span>${day}</span>
          ${events.length ? '<i></i>' : ''}
        </button>
      `);
    }

    grid.innerHTML = cells.join('');
    renderCalendarEvents();
  }

  function renderCalendarEvents() {
    const selected = $('#selectedCalendarDate');
    const list = $('#calendarEventsList');

    if (selected) {
      selected.textContent = formatDate(selectedCalendar, {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }

    if (!list) return;

    const events = data.events.filter(event => event.date === selectedCalendar);

    list.innerHTML = events.length
      ? events.map(event => `
        <div class="calendar-event-card">
          <div class="calendar-event-info">
            <strong>${escapeHTML(event.title)}</strong>
            <span>${escapeHTML(event.subject || 'Общее событие')}</span>
            <p>${escapeHTML(event.description)}</p>
          </div>
          <button type="button" data-delete-event="${escapeHTML(event.id)}">×</button>
        </div>
      `).join('')
      : '<div class="empty-state">На эту дату событий нет.</div>';
  }

  function openEventModal() {
    openModal('Новое событие', `
      <div class="form-field">
        <label>Название</label>
        <input id="eventTitle" placeholder="Например, контрольная работа">
      </div>
      <div class="form-field">
        <label>Предмет</label>
        <input id="eventSubject" list="subjectSuggestions" placeholder="Предмет или общее событие">
      </div>
      <div class="form-field">
        <label>Дата</label>
        <input id="eventDate" type="date" value="${escapeHTML(selectedCalendar)}">
      </div>
      <div class="form-field">
        <label>Описание</label>
        <textarea id="eventDescription" rows="3" placeholder="Дополнительная информация"></textarea>
      </div>
    `, () => {
      const title = $('#eventTitle')?.value.trim();
      const subject = $('#eventSubject')?.value.trim();
      const date = $('#eventDate')?.value;
      const description = $('#eventDescription')?.value.trim();

      if (!title || !date) {
        showToast('Укажите название и дату');
        return false;
      }

      data.events.push({
        id: makeId(), title, subject, date, description
      });

      selectedCalendar = date;
      calendarMonth = parseDate(date);

      saveData();
      renderCalendar();
      return true;
    });
  }

  function initCalendar() {
    $('#calendarPrev')?.addEventListener('click', () => {
      calendarMonth.setMonth(calendarMonth.getMonth() - 1);
      renderCalendar();
    });

    $('#calendarNext')?.addEventListener('click', () => {
      calendarMonth.setMonth(calendarMonth.getMonth() + 1);
      renderCalendar();
    });

    $('#calendarGrid')?.addEventListener('click', event => {
      const button = event.target.closest('[data-calendar-date]');
      if (!button) return;

      selectedCalendar = button.dataset.calendarDate;
      renderCalendar();
    });

    $('#addEventButton')?.addEventListener('click', openEventModal);

    $('#calendarEventsList')?.addEventListener('click', event => {
      const button = event.target.closest('[data-delete-event]');
      if (!button) return;

      data.events = data.events.filter(item => item.id !== button.dataset.deleteEvent);
      saveData();
      renderCalendar();
    });
  }

  function renderStatistics() {
    const average = getAllAverage();

    const avgElement = $('#statsAverage');
    const countElement = $('#statsGradeCount');
    const bestElement = $('#statsBestSubject');

    if (avgElement) {
      avgElement.textContent = average === null ? '—' : average.toFixed(2);
    }

    if (countElement) countElement.textContent = data.grades.length;

    const groups = groupGrades();
    const subjectAverages = Object.entries(groups)
      .map(([subject, grades]) => ({
        subject,
        average: getGradeAverage(grades),
        count: grades.length
      }))
      .sort((a, b) => b.average - a.average);

    if (bestElement) {
      bestElement.textContent = subjectAverages.length
        ? subjectAverages[0].subject
        : '—';
    }

    renderGradeDistribution();
    renderSubjectStatistics(subjectAverages);
    renderGradeDynamics();
  }

  function renderGradeDistribution() {
    const container = $('#gradeDistribution');
    if (!container) return;

    if (!data.grades.length) {
      container.innerHTML = '<div class="empty-state">Распределение появится после добавления оценок.</div>';
      return;
    }

    const total = data.grades.length;

    container.innerHTML = [2, 3, 4, 5].map(value => {
      const count = data.grades.filter(grade => grade.value === value).length;
      const percent = count / total * 100;

      return `
        <div class="distribution-row">
          <span class="distribution-grade">${value}</span>
          <div class="distribution-track">
            <div class="distribution-fill" style="width:${percent}%"></div>
          </div>
          <span class="distribution-count">${count}</span>
        </div>
      `;
    }).join('');
  }

  function renderSubjectStatistics(subjects) {
    const container = $('#subjectStatistics');
    if (!container) return;

    container.innerHTML = subjects.length
      ? subjects.map(item => `
        <div class="statistics-subject-row">
          <div>
            <strong>${escapeHTML(item.subject)}</strong>
            <span>${item.count} оценок</span>
          </div>
          <div class="statistics-subject-value" data-color="${averageColor(item.average)}">
            ${item.average.toFixed(2)}
          </div>
        </div>
      `).join('')
      : '<div class="empty-state">Статистика появится после добавления оценок.</div>';
  }

  function renderGradeDynamics() {
    const container = $('#gradeDynamics');
    if (!container) return;

    if (data.grades.length < 2) {
      container.innerHTML = '<div class="empty-state">Для отображения динамики добавьте минимум две оценки.</div>';
      return;
    }

    const sorted = [...data.grades].sort((a, b) => a.date.localeCompare(b.date));
    const points = [];
    const width = 600;
    const height = 180;
    const padding = 20;

    sorted.forEach((grade, index) => {
      const x = padding + index / (sorted.length - 1) * (width - padding * 2);
      const y = height - padding - (grade.value - 2) / 3 * (height - padding * 2);
      points.push(`${x},${y}`);
    });

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Динамика оценок">
        <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" class="chart-axis"/>
        <line x1="${padding}" y1="${padding}" x2="${padding}" y2="${height - padding}" class="chart-axis"/>
        <polyline points="${points.join(' ')}" class="dynamics-line" fill="none"/>
        ${points.map(point => {
          const [x, y] = point.split(',');
          return `<circle cx="${x}" cy="${y}" r="4" class="dynamics-point"/>`;
        }).join('')}
      </svg>
    `;
  }

  const ACHIEVEMENTS = [
    {
      id: 'first-grade',
      title: 'Первый шаг',
      description: 'Добавь свою первую оценку.',
      condition: 'Добавлена хотя бы одна оценка.',
      check: () => data.grades.length >= 1,
      progress: () => Math.min(data.grades.length, 1),
      target: 1,
      icon: '★'
    },
    {
      id: 'first-five',
      title: 'Отличный старт',
      description: 'Получи первую пятёрку.',
      condition: 'Хотя бы одна оценка 5.',
      check: () => data.grades.some(grade => grade.value === 5),
      progress: () => data.grades.some(grade => grade.value === 5) ? 1 : 0,
      target: 1,
      icon: '✦'
    },
    {
      id: 'no-debts',
      title: 'Без долгов',
      description: 'Выполни все добавленные домашние задания.',
      condition: 'Все задания выполнены; необходимо хотя бы одно задание.',
      check: () => data.homework.length > 0 && data.homework.every(item => item.completed),
      progress: () => data.homework.filter(item => item.completed).length,
      target: () => data.homework.length,
      icon: '✓'
    },
    {
      id: 'stability',
      title: 'Стабильность',
      description: 'Несколько дней без просроченных заданий.',
      condition: 'Три дня подряд без просроченных заданий.',
      check: () => data.noOverdueStreak >= 3,
      progress: () => Math.min(data.noOverdueStreak, 3),
      target: 3,
      icon: '◆'
    },
    {
      id: 'mathematician',
      title: 'Математик',
      description: 'Добейся среднего балла не ниже 4 по математике.',
      condition: 'Средний балл по алгебре и геометрии не ниже 4 при наличии оценок.',
      check: () => {
        const grades = data.grades.filter(grade =>
          ['Алгебра', 'Геометрия'].includes(grade.subject)
        );
        return grades.length > 0 && getGradeAverage(grades) >= 4;
      },
      progress: () => {
        const grades = data.grades.filter(grade =>
          ['Алгебра', 'Геометрия'].includes(grade.subject)
        );
        return grades.length ? Math.min(getGradeAverage(grades) / 4, 1) : 0;
      },
      target: 1,
      icon: 'π'
    },
    {
      id: 'organizer',
      title: 'Организатор',
      description: 'Заполни расписание на всю неделю.',
      condition: 'В каждом из пяти дней есть хотя бы один урок с названием.',
      check: () => data.schedule.every(day =>
        day.lessons.some(lesson => lesson.subject.trim())
      ),
      progress: () => data.schedule.filter(day =>
        day.lessons.some(lesson => lesson.subject.trim())
      ).length,
      target: 5,
      icon: '▦'
    },
    {
      id: 'collector',
      title: 'Коллекционер',
      description: 'Собери 20 оценок.',
      condition: 'Добавлено 20 оценок.',
      check: () => data.grades.length >= 20,
      progress: () => Math.min(data.grades.length, 20),
      target: 20,
      icon: '🏆'
    }
  ];

  function checkAchievements() {
    let unlockedNew = null;

    ACHIEVEMENTS.forEach(achievement => {
      if (!data.achievements[achievement.id] && achievement.check()) {
        data.achievements[achievement.id] = {
          unlockedAt: todayKey()
        };
        unlockedNew = achievement;
      }
    });

    if (unlockedNew) {
      saveData();
      showAchievementToast(unlockedNew.title);
    }

    renderAchievements();
  }

  function showAchievementToast(name) {
    const toast = $('#achievementToast');
    const title = $('#achievementToastName');

    if (!toast) return;

    if (title) title.textContent = name;
    toast.classList.add('show');

    setTimeout(() => toast.classList.remove('show'), 3500);
  }

  function renderAchievements() {
    const list = $('#achievementsList');
    const counter = $('#achievementCounter');
    const progress = $('#achievementProgress');

    const unlocked = ACHIEVEMENTS.filter(item => data.achievements[item.id]).length;

    if (counter) counter.textContent = `${unlocked} / ${ACHIEVEMENTS.length}`;

    if (progress) {
      progress.style.width = `${unlocked / ACHIEVEMENTS.length * 100}%`;
    }

    if (!list) return;

    list.innerHTML = ACHIEVEMENTS.map(item => {
      const isUnlocked = Boolean(data.achievements[item.id]);
      const target = typeof item.target === 'function' ? item.target() : item.target;
      const current = item.progress();

      const percent = target > 0
        ? Math.min(100, current / target * 100)
        : 0;

      return `
        <article class="achievement-card ${isUnlocked ? 'unlocked' : 'locked'}">
          <div class="achievement-icon">${item.icon}</div>
          <div class="achievement-content">
            <strong>${escapeHTML(item.title)}</strong>
            <p>${escapeHTML(item.description)}</p>
            <span>${isUnlocked
              ? `Получено ${formatDate(data.achievements[item.id].unlockedAt)}`
              : escapeHTML(item.condition)}</span>
            ${!isUnlocked ? `
              <div class="achievement-progress-track">
                <div class="achievement-progress-fill" style="width:${percent}%"></div>
              </div>
            ` : ''}
          </div>
          <div class="achievement-status">${isUnlocked ? 'Получено' : 'Закрыто'}</div>
        </article>
      `;
    }).join('');
  }

  function updateStreak() {
    const today = todayKey();

    if (data.lastStreakDate === today) return;

    const hasHomework = data.homework.length > 0;
    const noOverdue = !data.homework.some(isOverdue);

    if (hasHomework && noOverdue) {
      if (data.lastStreakDate) {
        const previous = parseDate(data.lastStreakDate);
        const current = parseDate(today);
        const difference = Math.round((current - previous) / 86400000);

        data.noOverdueStreak = difference === 1
          ? data.noOverdueStreak + 1
          : 1;
      } else {
        data.noOverdueStreak = 1;
      }
    } else {
      data.noOverdueStreak = 0;
    }

    data.lastStreakDate = today;
    saveData();
  }

  function renderGoals() {
    const list = $('#goalsList');
    if (!list) return;

    list.innerHTML = data.goals.length
      ? data.goals.map(goal => {
        const percent = Math.min(100, goal.current / goal.target * 100);

        return `
          <article class="goal-card">
            <div class="goal-card-top">
              <div>
                <strong>${escapeHTML(goal.name)}</strong>
                <p>${escapeHTML(goal.description)}</p>
              </div>
              <div class="goal-actions">
                <button type="button" data-edit-goal="${escapeHTML(goal.id)}">Изменить</button>
                <button type="button" data-delete-goal="${escapeHTML(goal.id)}">×</button>
              </div>
            </div>
            <div class="goal-progress-label">
              <span>${goal.current} / ${goal.target}</span>
              <span>${Math.round(percent)}%</span>
            </div>
            <div class="goal-progress-track">
              <div class="goal-progress-fill" style="width:${percent}%"></div>
            </div>
          </article>
        `;
      }).join('')
      : '<div class="empty-state">Целей пока нет. Создайте первую цель.</div>';
  }

  function openGoalModal(goal = null) {
    openModal(goal ? 'Изменить цель' : 'Новая цель', `
      <div class="form-field">
        <label>Название цели</label>
        <input id="goalName" value="${escapeHTML(goal?.name || '')}"
               placeholder="Например, улучшить средний балл">
      </div>
      <div class="form-field">
        <label>Описание</label>
        <textarea id="goalDescription" rows="3">${escapeHTML(goal?.description || '')}</textarea>
      </div>
      <div class="form-field">
        <label>Целевое значение</label>
        <input id="goalTarget" type="number" min="1"
               value="${escapeHTML(goal?.target ?? 10)}">
      </div>
      <div class="form-field">
        <label>Текущий прогресс</label>
        <input id="goalCurrent" type="number" min="0"
               value="${escapeHTML(goal?.current ?? 0)}">
      </div>
    `, () => {
      const name = $('#goalName')?.value.trim();
      const description = $('#goalDescription')?.value.trim();
      const target = Number($('#goalTarget')?.value);
      const current = Number($('#goalCurrent')?.value);

      if (!name || !Number.isFinite(target) || target <= 0 ||
          !Number.isFinite(current) || current < 0) {
        showToast('Проверьте название и значения цели');
        return false;
      }

      if (goal) {
        Object.assign(goal, { name, description, target, current });
      } else {
        data.goals.push({
          id: makeId(), name, description, target, current, status: 'active'
        });
      }

      saveData();
      renderGoals();
      return true;
    });
  }

  function initGoals() {
    $('#addGoalButton')?.addEventListener('click', () => openGoalModal());

    $('#goalsList')?.addEventListener('click', event => {
      const edit = event.target.closest('[data-edit-goal]');
      const remove = event.target.closest('[data-delete-goal]');

      if (edit) {
        const goal = data.goals.find(item => item.id === edit.dataset.editGoal);
        if (goal) openGoalModal(goal);
      }

      if (remove) {
        data.goals = data.goals.filter(item => item.id !== remove.dataset.deleteGoal);
        saveData();
        renderGoals();
      }
    });
  }

  function openProfileModal() {
    if (!data.profile) return;

    openModal('Редактировать профиль', `
      <div class="form-field">
        <label>Имя и фамилия</label>
        <input id="editProfileName" value="${escapeHTML(data.profile.name)}">
      </div>
      <div class="form-field">
        <label>Класс</label>
        <input id="editProfileClass" value="${escapeHTML(data.profile.schoolClass)}">
      </div>
      <div class="form-field">
        <label>Учебный год</label>
        <input id="editProfileYear" value="${escapeHTML(data.profile.year)}">
      </div>
      <div class="form-field">
        <label>Профиль обучения</label>
        <input id="editProfileStudy" value="${escapeHTML(data.profile.profile)}">
      </div>
    `, () => {
      const name = $('#editProfileName')?.value.trim();
      const schoolClass = $('#editProfileClass')?.value.trim();
      const year = $('#editProfileYear')?.value.trim();
      const profile = $('#editProfileStudy')?.value.trim();

      if (!name || !schoolClass || !year || !profile) {
        showToast('Заполните все поля');
        return false;
      }

      data.profile = { name, schoolClass, year, profile };
      saveData();
      updateProfileUI();
      return true;
    });
  }

  function initProfile() {
    $('#editProfileButton')?.addEventListener('click', openProfileModal);
  }

  function updateSettingsUI() {
    const theme = $('#themeSelect');
    const averageStyle = $('#averageStyleSelect');

    if (theme) theme.value = data.settings.theme;
    if (averageStyle) averageStyle.value = data.settings.averageStyle;
  }

  function exportData() {
    const content = JSON.stringify(data, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `school-os-backup-${todayKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
    showToast('Резервная копия подготовлена');
  }

  function importData(file) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);

        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Некорректный формат');
        }

        if (!confirm('Импорт заменит текущие данные. Продолжить?')) return;

        data = normalizeData(parsed);
        saveData();
        applyTheme();
        startApplication();
        showToast('Данные успешно импортированы');
      } catch (error) {
        showToast('Не удалось импортировать файл');
        console.error(error);
      }
    };

    reader.onerror = () => showToast('Ошибка чтения файла');
    reader.readAsText(file);
  }

  function resetData() {
    const accepted = confirm(
      'Удалить все данные School OS на этом устройстве? Это действие нельзя отменить.'
    );

    if (!accepted) return;

    localStorage.removeItem(STORAGE_KEY);
    data = createDefaultData();
    selectedCalendar = todayKey();
    calendarMonth = new Date();

    showScreen('welcomeScreen');
    showToast('Данные сброшены');
  }

  function initSettings() {
    $('#themeSelect')?.addEventListener('change', event => {
      data.settings.theme = event.target.value;
      saveData();
      applyTheme();
    });

    $('#averageStyleSelect')?.addEventListener('change', event => {
      data.settings.averageStyle = event.target.value;
      saveData();
      renderAverage();
    });

    $('#exportDataButton')?.addEventListener('click', exportData);

    $('#importDataButton')?.addEventListener('click', () => {
      $('#importDataInput')?.click();
    });

    $('#importDataInput')?.addEventListener('change', event => {
      importData(event.target.files?.[0]);
      event.target.value = '';
    });

    $('#resetDataButton')?.addEventListener('click', resetData);
  }

  function init() {
    initModal();
    initNavigation();
    initRegistration();
    initSchedule();
    initGrades();
    initHomework();
    initCalendar();
    initGoals();
    initProfile();
    initSettings();

    applyTheme();

    if (data.profile) {
      startApplication();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
