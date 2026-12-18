import { inclusiveToFcRange, fcRangeToInclusive } from './date-utils.js';
import { createCategoryIconNode } from './icons.js';

/**
 * FullCalendar se inyecta de forma diferida al inicializar el calendario,
 * en vez de bloquear el parseo de index.html con dos <script> clásicos
 * (282 KB). index.html los precarga con <link rel="preload" as="script">
 * para que la descarga vaya en paralelo con el resto del arranque, y el
 * service worker los precachea, así que también funciona sin conexión.
 */
const FULLCALENDAR_SCRIPTS = [
  new URL('../vendor/fullcalendar/index.global.min.js', import.meta.url).href,
  new URL('../vendor/fullcalendar/es.global.min.js', import.meta.url).href,
];

let fullCalendarPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`No se pudo cargar ${src}.`));
    document.head.appendChild(script);
  });
}

function loadFullCalendar() {
  if (window.FullCalendar) return Promise.resolve();
  if (!fullCalendarPromise) {
    fullCalendarPromise = (async () => {
      // En serie: el locale 'es' se registra sobre el bundle principal.
      for (const src of FULLCALENDAR_SCRIPTS) {
        await loadScript(src);
      }
      if (!window.FullCalendar) {
        throw new Error(
          'No se pudo cargar FullCalendar. Verifica vendor/fullcalendar/index.global.min.js.'
        );
      }
    })().catch((error) => {
      // Permitir reintentar en una próxima inicialización.
      fullCalendarPromise = null;
      throw error;
    });
  }
  return fullCalendarPromise;
}

/**
 * Envuelve FullCalendar para mantenerlo sincronizado con el Store
 * y gestionar la vista responsive en móvil/escritorio.
 */
export class CalendarController {
  constructor(containerEl, store, callbacks) {
    this.containerEl = containerEl;
    this.store = store;
    this.callbacks = callbacks;
    this.calendar = null;
    this.observedWidth = null;
  }

  async init() {
    await loadFullCalendar();

    const isMobile = window.innerWidth <= 640;

    this.yearEl = document.getElementById('cal-year-label');
    this.monthEl = document.getElementById('cal-month-label');
    this.viewSwitcherEl = document.getElementById('cal-view-switcher');

    this.calendar = new window.FullCalendar.Calendar(this.containerEl, {
      locale: 'es',
      initialView: 'dayGridMonth',
      height: '100%',
      firstDay: 1,
      dayMaxEvents: isMobile ? 2 : 4,
      navLinks: true,
      selectable: true,
      selectMirror: true,
      editable: true,
      eventStartEditable: true,
      eventDurationEditable: true,
      nowIndicator: true,
      headerToolbar: false,
      datesSet: (info) => {
        this._updateCustomHeader(info);
      },
      select: (info) => {
        const range = fcRangeToInclusive(info.start, info.end, info.allDay);
        this.calendar.unselect();
        this.callbacks.onCreateFromRange({
          startDate: range.startDate,
          endDate: range.endDate,
          allDay: info.allDay,
        });
      },
      eventClick: (info) => {
        const taskId = info.event.id;
        this.callbacks.onEditTask(taskId);
      },
      eventDrop: async (info) => {
        const task = this.store.tasks.find((t) => t.id === info.event.id);
        if (!task) return;
        const range = fcRangeToInclusive(info.event.start, info.event.end, info.event.allDay);
        try {
          await this.callbacks.onMoveOrResizeTask(task, {
            startDate: range.startDate,
            endDate: range.endDate,
            allDay: info.event.allDay,
          });
        } catch {
          info.revert();
        }
      },
      eventResize: async (info) => {
        const task = this.store.tasks.find((t) => t.id === info.event.id);
        if (!task) return;
        const range = fcRangeToInclusive(info.event.start, info.event.end, info.event.allDay);
        try {
          await this.callbacks.onMoveOrResizeTask(task, {
            startDate: range.startDate,
            endDate: range.endDate,
            allDay: info.event.allDay,
          });
        } catch {
          info.revert();
        }
      },
      eventContent: (arg) => {
        const { task, category, subcategory } = arg.event.extendedProps;
        const wrapper = document.createElement('div');
        wrapper.className = 'fc-event-custom-inner';

        const dot = document.createElement('span');
        dot.className = `priority-dot priority-${task.priority || 'medium'}`;
        wrapper.appendChild(dot);

        if (category?.icon) {
          wrapper.appendChild(createCategoryIconNode(category.icon, '#ffffff', 13));
        }

        const titleSpan = document.createElement('span');
        titleSpan.textContent = arg.event.title;
        titleSpan.style.overflow = 'hidden';
        titleSpan.style.textOverflow = 'ellipsis';
        wrapper.appendChild(titleSpan);

        if (subcategory?.name) {
          const subSpan = document.createElement('span');
          subSpan.className = 'fc-event-subcat';
          subSpan.textContent = subcategory.name;
          wrapper.appendChild(subSpan);
        }

        return { domNodes: [wrapper] };
      },
    });

    this.calendar.render();
    this._bindCustomHeaderControls();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(([entry]) => {
        const width = entry.contentRect.width;
        if (width === this.observedWidth) return;
        this.observedWidth = width;
        this.updateSize();
      });
      this.resizeObserver.observe(this.containerEl);
    }

    window.addEventListener('resize', () => {
      if (!this.calendar) return;
      const mobileNow = window.innerWidth <= 640;
      this.calendar.setOption('dayMaxEvents', mobileNow ? 2 : 4);
    });
  }

  _bindCustomHeaderControls() {
    document.getElementById('cal-btn-prev')?.addEventListener('click', () => this.calendar.prev());
    document.getElementById('cal-btn-next')?.addEventListener('click', () => this.calendar.next());
    document.getElementById('cal-btn-today')?.addEventListener('click', () => this.calendar.today());

    this.viewSwitcherEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('.cal-view-btn');
      if (!btn || !btn.dataset.view) return;
      this.calendar.changeView(btn.dataset.view);
    });
  }

  _updateCustomHeader(info) {
    const viewType = info.view.type;
    const start = info.view.currentStart;
    const capitalize = (str) => (str ? str.charAt(0).toUpperCase() + str.slice(1) : '');

    if (this.yearEl && this.monthEl) {
      if (viewType === 'dayGridMonth' || viewType === 'listMonth') {
        const monthName = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(start);
        this.yearEl.textContent = String(start.getFullYear());
        this.monthEl.textContent = capitalize(monthName);
      } else if (viewType === 'timeGridWeek') {
        const end = new Date(info.view.currentEnd.getTime() - 86400000);
        const fmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
        const startYear = start.getFullYear();
        const endYear = end.getFullYear();
        this.yearEl.textContent = startYear === endYear ? String(startYear) : `${startYear} / ${endYear}`;
        this.monthEl.textContent = `${fmt.format(start)} – ${fmt.format(end)}`;
      } else {
        const dayStr = new Intl.DateTimeFormat('es-ES', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
        }).format(start);
        this.yearEl.textContent = String(start.getFullYear());
        this.monthEl.textContent = capitalize(dayStr);
      }
    }

    this.viewSwitcherEl?.querySelectorAll('.cal-view-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewType);
    });
  }

  refresh(tasks) {
    if (!this.calendar) return;

    const events = tasks.map((task) => {
      const range = inclusiveToFcRange(task.startDate, task.endDate, task.allDay);
      const color = this.store.getTaskColor(task);
      const category = this.store.getCategoryById(task.categoryId);
      const subcategory = this.store.getSubcategoryById(task.categoryId, task.subcategoryId);

      return {
        id: task.id,
        title: task.title,
        start: range.start,
        end: range.end,
        allDay: range.allDay,
        backgroundColor: color,
        borderColor: color,
        textColor: '#ffffff',
        classNames: task.status === 'completed' ? ['fc-task-completed'] : [],
        extendedProps: {
          task,
          category,
          subcategory,
        },
      };
    });

    this.calendar.removeAllEvents();
    this.calendar.addEventSource(events);
  }

  updateSize() {
    this.calendar?.updateSize();
  }

  gotoDate(dateStr) {
    if (!this.calendar || !dateStr) return;
    this.calendar.gotoDate(String(dateStr).slice(0, 10));
  }
}
