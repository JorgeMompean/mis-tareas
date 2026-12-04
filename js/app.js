import { store, generateId } from './store.js';
import { CalendarController } from './calendar.js';
import { loadPartials } from './partials-loader.js';
import { ICON_BANK, createCategoryIconNode, normalizeIconId, getIconById } from './icons.js';
import {
  getTodayISO,
  normalizeDateTime,
  formatTaskDateRange,
  isTaskOverdue,
} from './date-utils.js';
import {
  FIREBASE_CONFIG,
  isFirebaseConfigValid,
  saveFirebaseConfigOverride,
  clearFirebaseConfigOverride,
} from './firebase-config.js';

const COLOR_PALETTE = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f59e0b', '#10b981', '#06b6d4', '#3b82f6',
  '#84cc16', '#f97316',
];
const DAILY_SYNC_TAG = 'daily-task-summary';

let dom = {};
let deferredInstallPrompt = null;
let lastDeletedTask = null;
let undoDeleteTimer = null;
let undoToastElement = null;
let lastShakeAt = 0;
let lastPostedTaskSnapshot = '';

function getDomRefs() {
  return {
  headerDateLabel: document.getElementById('header-date-label'),
  footerYear: document.getElementById('footer-year'),
  appLoader: document.getElementById('app-loader'),
  btnInstallApp: document.getElementById('btn-install-app'),
  topbar: document.querySelector('.topbar'),
  btnToggleSearch: document.getElementById('btn-toggle-search'),
  btnEnableNotifications: document.getElementById('btn-enable-notifications'),
  btnTestNotification: document.getElementById('btn-test-notification'),
  btnToggleSidebar: document.getElementById('btn-toggle-sidebar'),
  btnCloseSidebar: document.getElementById('btn-close-sidebar'),
  sidebar: document.getElementById('sidebar'),
  workspace: document.querySelector('.workspace'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  searchInput: document.getElementById('search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  btnNewTask: document.getElementById('btn-new-task'),
  btnThemeToggle: document.getElementById('btn-theme-toggle'),
  btnAuthStatus: document.getElementById('btn-auth-status'),
  syncDot: document.getElementById('sync-dot'),
  authLabel: document.getElementById('auth-label'),

  quickFilters: document.getElementById('quick-filters'),
  countAll: document.getElementById('count-all'),
  countToday: document.getElementById('count-today'),
  countActive: document.getElementById('count-active'),
  countOverdue: document.getElementById('count-overdue'),
  countCompleted: document.getElementById('count-completed'),

  categoriesTree: document.getElementById('categories-tree'),
  btnNewCategory: document.getElementById('btn-new-category'),
  btnClearCatFilter: document.getElementById('btn-clear-cat-filter'),
  priorityFilter: document.getElementById('priority-filter'),
  sidebarTaskList: document.getElementById('sidebar-task-list'),
  activeFilterPills: document.getElementById('active-filter-pills'),
  calendarEl: document.getElementById('calendar'),

  // Task Modal
  taskModal: document.getElementById('task-modal'),
  taskModalTitle: document.getElementById('task-modal-title'),
  taskPreview: document.getElementById('task-preview'),
  previewBadges: document.getElementById('preview-badges'),
  previewTitle: document.getElementById('preview-title'),
  previewDates: document.getElementById('preview-dates'),
  previewDescriptionWrap: document.getElementById('preview-description-wrap'),
  previewDescription: document.getElementById('preview-description'),
  previewChecklistWrap: document.getElementById('preview-checklist-wrap'),
  previewChecklist: document.getElementById('preview-checklist'),
  btnPreviewToggleStatus: document.getElementById('btn-preview-toggle-status'),
  btnPreviewDelete: document.getElementById('btn-preview-delete'),
  btnPreviewEdit: document.getElementById('btn-preview-edit'),
  taskForm: document.getElementById('task-form'),
  btnTaskCancel: document.getElementById('btn-task-cancel'),
  taskId: document.getElementById('task-id'),
  taskTitle: document.getElementById('task-title'),
  taskCategory: document.getElementById('task-category'),
  taskSubcategory: document.getElementById('task-subcategory'),
  btnInlineNewCat: document.getElementById('btn-inline-new-cat'),
  btnInlineNewSubcat: document.getElementById('btn-inline-new-subcat'),
  taskAllday: document.getElementById('task-allday'),
  taskStart: document.getElementById('task-start'),
  taskEnd: document.getElementById('task-end'),
  taskPriority: document.getElementById('task-priority'),
  taskStatus: document.getElementById('task-status'),
  taskDescription: document.getElementById('task-description'),
  checklistNewItem: document.getElementById('checklist-new-item'),
  btnAddChecklistItem: document.getElementById('btn-add-checklist-item'),
  taskChecklist: document.getElementById('task-checklist'),
  taskFormError: document.getElementById('task-form-error'),
  btnDeleteTask: document.getElementById('btn-delete-task'),

  // Category Modal
  categoryModal: document.getElementById('category-modal'),
  categoryModalTitle: document.getElementById('category-modal-title'),
  categoryForm: document.getElementById('category-form'),
  catId: document.getElementById('cat-id'),
  catIcon: document.getElementById('cat-icon'),
  catIconSelect: document.getElementById('cat-icon-select'),
  catIconTrigger: document.getElementById('cat-icon-trigger'),
  catIconTriggerPreview: document.getElementById('cat-icon-trigger-preview'),
  catIconDropdown: document.getElementById('cat-icon-dropdown'),
  catIconSearch: document.getElementById('cat-icon-search'),
  catIconPicker: document.getElementById('cat-icon-picker'),
  catName: document.getElementById('cat-name'),
  catColorSwatches: document.getElementById('cat-color-swatches'),
  catColor: document.getElementById('cat-color'),
  newSubcatName: document.getElementById('new-subcat-name'),
  newSubcatColor: document.getElementById('new-subcat-color'),
  btnAddSubcat: document.getElementById('btn-add-subcat'),
  catSubcategoriesList: document.getElementById('cat-subcategories-list'),
  catFormError: document.getElementById('cat-form-error'),
  btnDeleteCategory: document.getElementById('btn-delete-category'),

  // Auth Modal
  authModal: document.getElementById('auth-modal'),
  authModalBody: document.getElementById('auth-modal-body'),

  // Confirm Modal
  confirmModal: document.getElementById('confirm-modal'),
  confirmModalTitle: document.getElementById('confirm-modal-title'),
  confirmModalMessage: document.getElementById('confirm-modal-message'),
  confirmModalOk: document.getElementById('confirm-modal-ok'),
  confirmModalCancel: document.getElementById('confirm-modal-cancel'),
  confirmModalClose: document.getElementById('confirm-modal-close'),
  confirmModalOverlay: document.getElementById('confirm-modal-overlay'),

  toastContainer: document.getElementById('toast-container'),
  };
}

const expandedCategories = new Set(['cat_trabajo', 'cat_personal', 'cat_proyectos']);
let draftChecklist = [];
let draftSubcategories = [];
let pendingSelectCategoryForTask = false;
let currentPreviewTaskId = null;
let calendarCtrl = null;
let activeConfirmResolver = null;

/* =========================================================
   Helpers UI (Toasts, Modals, Drawer, Escape HTML)
   ========================================================= */
function showToast(message, type = 'info', action = null) {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  const text = document.createElement('span');
  text.className = 'toast-message';
  text.textContent = message;
  el.appendChild(text);

  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toast-action';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      el.remove();
      action.onClick();
    });
    el.appendChild(button);
  }

  dom.toastContainer.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, action ? 8000 : 3400);
  return el;
}

function vibrateDevice(pattern = 40) {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}

function isStandaloneDisplay() {
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);
}

async function undoLastDeletedTask(expectedDeletion = null) {
  const deleted = lastDeletedTask;
  if (expectedDeletion && deleted !== expectedDeletion) return;
  if (!deleted || Date.now() > deleted.expiresAt) {
    lastDeletedTask = null;
    undoToastElement?.remove();
    undoToastElement = null;
    return;
  }

  lastDeletedTask = null;
  clearTimeout(undoDeleteTimer);
  undoToastElement?.remove();
  undoToastElement = null;
  try {
    await store.restoreTask(deleted.task);
    vibrateDevice([35, 30, 35]);
    showToast('Tarea restaurada', 'success');
  } catch (err) {
    lastDeletedTask = deleted;
    undoDeleteTimer = setTimeout(() => {
      if (lastDeletedTask === deleted) lastDeletedTask = null;
    }, Math.max(0, deleted.expiresAt - Date.now()));
    undoToastElement = showToast('No se pudo restaurar: ' + err.message, 'error', {
      label: 'Reintentar',
      onClick: () => undoLastDeletedTask(deleted),
    });
  }
}

async function deleteTaskWithUndo(task) {
  await store.deleteTask(task.id);
  clearTimeout(undoDeleteTimer);
  undoToastElement?.remove();
  lastDeletedTask = {
    task: { ...task, checklist: (task.checklist || []).map((item) => ({ ...item })) },
    expiresAt: Date.now() + 8000,
  };
  const deleted = lastDeletedTask;
  undoDeleteTimer = setTimeout(() => {
    if (lastDeletedTask === deleted) lastDeletedTask = null;
  }, 8000);
  vibrateDevice([45, 35, 45]);
  undoToastElement = showToast('Tarea eliminada', 'info', {
    label: 'Deshacer',
    onClick: () => undoLastDeletedTask(deleted),
  });
}

async function completeTaskFromSwipe(task) {
  const currentTask = store.tasks.find((item) => item.id === task.id);
  if (!currentTask || currentTask.status === 'completed') return;

  try {
    await store.saveTask({ ...currentTask, status: 'completed' });
    vibrateDevice(35);
    showToast('Tarea completada', 'success');
  } catch (err) {
    showToast('Error al completar tarea: ' + err.message, 'error');
  }
}

function handleDeviceMotion(event) {
  if (!lastDeletedTask || Date.now() - lastShakeAt < 1600) return;

  const acceleration = event.acceleration;
  const magnitude =
    acceleration && [acceleration.x, acceleration.y, acceleration.z].every(Number.isFinite)
      ? Math.hypot(acceleration.x, acceleration.y, acceleration.z)
      : null;
  if (magnitude === null || magnitude < 16) return;

  lastShakeAt = Date.now();
  void undoLastDeletedTask();
}

function syncBackgroundTaskSnapshot() {
  const controller = navigator.serviceWorker?.controller;
  if (!controller) return;

  const tasks = store.tasks.map(({ status, startDate, endDate }) => ({
    status,
    startDate,
    endDate,
  }));
  const snapshot = JSON.stringify(tasks);
  if (snapshot === lastPostedTaskSnapshot) return;

  lastPostedTaskSnapshot = snapshot;
  controller.postMessage({ type: 'TASKS_SNAPSHOT', tasks });
}

async function updateNotificationButton() {
  const button = dom.btnEnableNotifications;
  if (!button || !('Notification' in window) || !('serviceWorker' in navigator)) {
    button?.classList.add('hidden');
    return;
  }

  if (Notification.permission !== 'granted') {
    button.classList.remove('hidden');
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (!registration.periodicSync) {
      button.classList.add('hidden');
      return;
    }
    const tags = await registration.periodicSync.getTags();
    button.classList.toggle('hidden', tags.includes(DAILY_SYNC_TAG));
  } catch (err) {
    console.error('No se pudo comprobar el resumen periódico:', err);
    button.classList.add('hidden');
  }
}

async function enableDailySummary() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return;

  try {
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    if (permission !== 'granted') {
      showToast('Permite las notificaciones en los ajustes del sitio para activar el resumen.', 'info');
      return;
    }

    const registration = await navigator.serviceWorker.ready;
    if (!registration.periodicSync) {
      showToast('Este navegador no admite el resumen periódico en segundo plano.', 'info');
      await updateNotificationButton();
      return;
    }

    await registration.periodicSync.register(DAILY_SYNC_TAG, {
      minInterval: 24 * 60 * 60 * 1000,
    });
    showToast('Resumen diario activado. El navegador decide cuándo mostrarlo.', 'success');
    await updateNotificationButton();
  } catch (err) {
    console.error('No se pudo activar el resumen diario:', err);
    showToast('No se pudo activar el resumen: ' + err.message, 'error');
  }
}

async function testNotification() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    showToast('Este navegador no admite notificaciones web.', 'info');
    return;
  }

  try {
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    if (permission !== 'granted') {
      showToast('Permite las notificaciones en los ajustes del sitio para probarlas.', 'info');
      return;
    }

    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification('Notificación de prueba', {
      body: '¡Funciona! Mis Tareas puede mostrar notificaciones en este dispositivo.',
      icon: new URL('./assets/icons/icon-192.png', window.location.href).href,
      badge: new URL('./assets/icons/icon-192.png', window.location.href).href,
      tag: `test-${Date.now()}`,
      data: { url: window.location.href },
      vibrate: [100, 50, 100],
    });
    showToast('Notificación de prueba enviada.', 'success');
  } catch (err) {
    console.error('No se pudo mostrar la notificación de prueba:', err);
    showToast('No se pudo mostrar la notificación: ' + err.message, 'error');
  }
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('hidden');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('hidden');
}

function openConfirmModal({
  title = 'Confirmar acción',
  message = '¿Estás seguro?',
  confirmText = 'Eliminar',
  danger = true,
} = {}) {
  if (activeConfirmResolver) {
    activeConfirmResolver(false);
    activeConfirmResolver = null;
  }

  dom.confirmModalTitle.textContent = title;
  dom.confirmModalMessage.textContent = message;
  dom.confirmModalOk.textContent = confirmText;
  dom.confirmModalOk.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;

  openModal('confirm-modal');

  return new Promise((resolve) => {
    activeConfirmResolver = resolve;
  });
}

function closeConfirmModal(result) {
  closeModal('confirm-modal');
  if (activeConfirmResolver) {
    const resolve = activeConfirmResolver;
    activeConfirmResolver = null;
    resolve(result);
  }
}

function openSidebar() {
  dom.sidebar.classList.add('open');
  dom.sidebarBackdrop.classList.remove('hidden');
  dom.btnToggleSidebar.setAttribute('aria-expanded', 'true');
  dom.btnToggleSidebar.setAttribute('aria-label', 'Cerrar panel de categorías y filtros');
}

function closeSidebar() {
  if (window.innerWidth > 960) return;
  dom.sidebar.classList.remove('open');
  dom.sidebarBackdrop.classList.add('hidden');
  dom.btnToggleSidebar.setAttribute('aria-expanded', 'false');
  dom.btnToggleSidebar.setAttribute('aria-label', 'Abrir panel de categorías y filtros');
}

function toggleSidebar() {
  if (window.innerWidth <= 960) {
    if (dom.sidebar.classList.contains('open')) {
      closeSidebar();
    } else {
      openSidebar();
    }
    return;
  }

  const isCollapsed = dom.workspace.classList.toggle('sidebar-collapsed');
  dom.btnToggleSidebar.setAttribute('aria-expanded', String(!isCollapsed));
  dom.btnToggleSidebar.setAttribute(
    'aria-label',
    isCollapsed ? 'Mostrar panel de categorías y filtros' : 'Ocultar panel de categorías y filtros'
  );
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'light' ? '#f3f5f9' : '#0b0f19');
  }
}

/* =========================================================
   Renderizado de estado (Header, Filtros, Categorías, Lista, Calendario)
   ========================================================= */
function renderAll() {
  applyTheme(store.theme);
  renderSyncStatus();
  renderCounts();
  renderCategoriesTree();
  renderActiveFilterPills();

  const filteredTasks = store.getFilteredTasks();
  renderSidebarTaskList(filteredTasks);
  syncBackgroundTaskSnapshot();
  if (calendarCtrl) {
    calendarCtrl.refresh(filteredTasks);
  }
}

function renderSyncStatus() {
  dom.syncDot.className = 'sync-dot';
  if (store.syncState === 'synced') {
    dom.syncDot.classList.add('synced');
    dom.authLabel.textContent = store.user?.displayName?.split(' ')[0] || 'Sincronizado';
  } else if (store.syncState === 'connecting') {
    dom.authLabel.textContent = 'Conectando...';
  } else if (store.syncState === 'error') {
    dom.syncDot.classList.add('error');
    dom.authLabel.textContent = 'Error sync';
  } else if (store.firebaseReady) {
    dom.authLabel.textContent = 'Iniciar sesión';
  } else {
    dom.authLabel.textContent = 'Modo Local';
  }
}

function renderCounts() {
  const counts = store.getTaskCounts();
  dom.countAll.textContent = counts.all;
  dom.countToday.textContent = counts.today;
  dom.countActive.textContent = counts.active;
  dom.countOverdue.textContent = counts.overdue;
  dom.countCompleted.textContent = counts.completed;

  dom.quickFilters.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === store.filters.quick);
  });
}

function renderCategoriesTree() {
  dom.categoriesTree.innerHTML = '';
  const categoryFilters = store.filters.categoryFilters;
  const hasCatFilter = categoryFilters.length > 0;
  dom.btnClearCatFilter.classList.toggle('hidden', !hasCatFilter);

  if (store.categories.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state-sm';
    empty.textContent =
      store.syncState === 'connecting'
        ? 'Cargando tus categorías desde Firebase...'
        : 'Crea tu primera categoría con el botón +';
    dom.categoriesTree.appendChild(empty);
    return;
  }

  for (const cat of store.categories) {
    const li = document.createElement('li');
    li.className = 'cat-node';

    const subcats = cat.subcategories || [];
    const isExpanded = expandedCategories.has(cat.id);
    const isCatSelected = categoryFilters.some(
      (filter) => filter.categoryId === cat.id && !filter.subcategoryId
    );
    const catCount = store.tasks.filter((t) => t.categoryId === cat.id).length;

    const row = document.createElement('div');
    row.className = `cat-row${isCatSelected ? ' active' : ''}`;

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = `cat-expand-btn${isExpanded ? ' expanded' : ''}${subcats.length === 0 ? ' invisible' : ''}`;
    expandBtn.setAttribute('aria-label', 'Mostrar subcategorías');
    expandBtn.innerHTML = '&#9654;';
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (expandedCategories.has(cat.id)) {
        expandedCategories.delete(cat.id);
      } else {
        expandedCategories.add(cat.id);
      }
      renderCategoriesTree();
    });

    const dot = document.createElement('span');
    dot.className = 'cat-color-dot';
    dot.style.backgroundColor = cat.color || '#6366f1';

    const icon = createCategoryIconNode(cat.icon, cat.color || '#6366f1', 16);
    icon.classList.add('cat-icon');

    const name = document.createElement('span');
    name.className = 'cat-name';
    name.textContent = cat.name;

    const count = document.createElement('span');
    count.className = 'cat-count';
    count.textContent = String(catCount);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'icon-btn-sm cat-edit-btn';
    editBtn.title = 'Editar categoría y subcategorías';
    editBtn.setAttribute('aria-label', `Editar ${cat.name}`);
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openCategoryModal(cat.id);
    });

    row.append(expandBtn, dot, icon, name, count, editBtn);
    row.addEventListener('click', () => {
      const nextFilters = categoryFilters.filter(
        (filter) => !(filter.categoryId === cat.id && !filter.subcategoryId)
      );
      if (!isCatSelected) {
        expandedCategories.add(cat.id);
        nextFilters.push({ categoryId: cat.id, subcategoryId: null });
      }
      store.setFilter({ categoryFilters: nextFilters });
      if (window.innerWidth <= 960) closeSidebar();
    });

    li.appendChild(row);

    if (subcats.length > 0 && isExpanded) {
      const subUl = document.createElement('ul');
      subUl.className = 'subcat-list';

      for (const sub of subcats) {
        const subLi = document.createElement('li');
        const isSubSelected = categoryFilters.some(
          (filter) => filter.categoryId === cat.id && filter.subcategoryId === sub.id
        );
        subLi.className = `subcat-row${isSubSelected ? ' active' : ''}`;

        const subDot = document.createElement('span');
        subDot.className = 'cat-color-dot';
        subDot.style.backgroundColor = sub.color || cat.color;

        const subName = document.createElement('span');
        subName.className = 'cat-name';
        subName.textContent = sub.name;

        const subCount = document.createElement('span');
        subCount.className = 'cat-count';
        subCount.textContent = String(
          store.tasks.filter((t) => t.categoryId === cat.id && t.subcategoryId === sub.id).length
        );

        const subEditBtn = document.createElement('button');
        subEditBtn.type = 'button';
        subEditBtn.className = 'icon-btn-sm cat-edit-btn';
        subEditBtn.title = `Editar subcategoría ${sub.name}`;
        subEditBtn.setAttribute('aria-label', `Editar subcategoría ${sub.name}`);
        subEditBtn.textContent = '✎';
        subEditBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openCategoryModal(cat.id, { focusSubcatId: sub.id });
        });

        subLi.append(subDot, subName, subCount, subEditBtn);
        subLi.addEventListener('click', (e) => {
          e.stopPropagation();
          const nextFilters = categoryFilters.filter(
            (filter) => !(filter.categoryId === cat.id && filter.subcategoryId === sub.id)
          );
          if (!isSubSelected) {
            nextFilters.push({ categoryId: cat.id, subcategoryId: sub.id });
          }
          store.setFilter({ categoryFilters: nextFilters });
          if (window.innerWidth <= 960) closeSidebar();
        });

        subUl.appendChild(subLi);
      }

      li.appendChild(subUl);
    }

    dom.categoriesTree.appendChild(li);
  }
}

function renderActiveFilterPills() {
  dom.activeFilterPills.innerHTML = '';
  const pills = [];

  const quickLabels = {
    today: 'Hoy',
    active: 'Activas',
    overdue: 'Atrasadas',
    completed: 'Completadas',
  };

  if (store.filters.quick !== 'all') {
    pills.push({
      label: `Vista: ${quickLabels[store.filters.quick] || store.filters.quick}`,
      clear: () => store.setFilter({ quick: 'all' }),
    });
  }

  for (const filter of store.filters.categoryFilters) {
    const cat = store.getCategoryById(filter.categoryId);
    const sub = store.getSubcategoryById(filter.categoryId, filter.subcategoryId);
    if (cat) {
      pills.push({
        label: sub ? `${cat.name} / ${sub.name}` : cat.name,
        clear: () => store.setFilter({
          categoryFilters: store.filters.categoryFilters.filter(
            (current) =>
              current.categoryId !== filter.categoryId ||
              current.subcategoryId !== filter.subcategoryId
          ),
        }),
      });
    }
  }

  if (store.filters.priority !== 'all') {
    const pLabels = { high: 'Alta', medium: 'Media', low: 'Baja' };
    pills.push({
      label: `Prioridad: ${pLabels[store.filters.priority]}`,
      clear: () => {
        dom.priorityFilter.value = 'all';
        store.setFilter({ priority: 'all' });
      },
    });
  }

  if (store.filters.search.trim()) {
    pills.push({
      label: `Buscar: "${store.filters.search.trim()}"`,
      clear: () => {
        dom.searchInput.value = '';
        dom.btnClearSearch.classList.add('hidden');
        store.setFilter({ search: '' });
      },
    });
  }

  for (const pill of pills) {
    const el = document.createElement('span');
    el.className = 'active-pill';
    el.textContent = pill.label;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Quitar filtro');
    btn.innerHTML = '&times;';
    btn.addEventListener('click', pill.clear);
    el.appendChild(btn);

    dom.activeFilterPills.appendChild(el);
  }

  const toolbarBar = document.getElementById('calendar-toolbar-bar');
  if (toolbarBar) {
    toolbarBar.classList.toggle('has-pills', pills.length > 0);
  }
}

function renderSidebarTaskList(tasks) {
  dom.sidebarTaskList.innerHTML = '';
  if (tasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state-sm';
    empty.textContent =
      store.syncState === 'connecting'
        ? 'Sincronizando tareas...'
        : 'No hay tareas que coincidan con los filtros actuales.';
    dom.sidebarTaskList.appendChild(empty);
    return;
  }

  const today = getTodayISO();

  for (const task of tasks) {
    const cat = store.getCategoryById(task.categoryId);
    const sub = store.getSubcategoryById(task.categoryId, task.subcategoryId);
    const color = store.getTaskColor(task);
    const overdue = isTaskOverdue(task, today);

    const card = document.createElement('div');
    card.className = `task-item-card${task.status === 'completed' ? ' completed' : ''}`;
    card.style.borderLeftColor = color;

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'task-check';
    check.checked = task.status === 'completed';
    check.title = 'Marcar como completada';
    check.addEventListener('click', (e) => e.stopPropagation());
    check.addEventListener('change', async () => {
      try {
        await store.toggleTaskCompleted(task.id);
      } catch (err) {
        showToast('Error al actualizar tarea: ' + err.message, 'error');
      }
    });

    const body = document.createElement('div');
    body.className = 'task-card-body';

    const title = document.createElement('div');
    title.className = 'task-card-title';
    title.textContent = task.title;

    const meta = document.createElement('div');
    meta.className = 'task-card-meta';

    const datePill = document.createElement('span');
    datePill.className = 'meta-pill';
    datePill.textContent = formatTaskDateRange(task);
    if (overdue) {
      datePill.style.color = 'var(--danger)';
      datePill.textContent += ' · Atrasada';
    }
    meta.appendChild(datePill);

    if (cat) {
      const catPill = document.createElement('span');
      catPill.className = 'meta-pill';
      catPill.appendChild(createCategoryIconNode(cat.icon, cat.color || color, 12));
      const catText = document.createElement('span');
      catText.textContent = sub ? sub.name : cat.name;
      catPill.appendChild(catText);
      meta.appendChild(catPill);
    }

    if (task.checklist && task.checklist.length > 0) {
      const done = task.checklist.filter((i) => i.done).length;
      const chkPill = document.createElement('span');
      chkPill.className = 'meta-pill';
      chkPill.textContent = `✓ ${done}/${task.checklist.length}`;
      meta.appendChild(chkPill);
    }

    body.append(title, meta);
    card.append(check, body);

    let pointerStart = null;
    let suppressCardClick = false;
    card.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' || event.button !== 0) return;
      if (event.target.closest?.('input, button, select, a')) return;
      pointerStart = { x: event.clientX, y: event.clientY };
    });
    card.addEventListener('pointermove', (event) => {
      if (!pointerStart) return;
      const deltaX = event.clientX - pointerStart.x;
      const deltaY = event.clientY - pointerStart.y;
      if (Math.abs(deltaX) < 8 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
      event.preventDefault();
      card.style.transform = `translateX(${Math.max(-80, Math.min(80, deltaX * 0.35))}px)`;
    });
    card.addEventListener('pointerup', (event) => {
      if (!pointerStart) return;
      const deltaX = event.clientX - pointerStart.x;
      const deltaY = event.clientY - pointerStart.y;
      pointerStart = null;
      card.style.transform = '';
      if (Math.abs(deltaX) < 72 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) return;

      suppressCardClick = true;
      setTimeout(() => {
        suppressCardClick = false;
      }, 0);
      if (deltaX > 0) {
        void completeTaskFromSwipe(task);
      } else {
        void deleteTaskWithUndo(task).catch((err) => {
          showToast('Error al eliminar tarea: ' + err.message, 'error');
        });
      }
    });
    card.addEventListener('pointercancel', () => {
      pointerStart = null;
      card.style.transform = '';
    });
    card.addEventListener('click', () => {
      if (suppressCardClick) return;
      if (calendarCtrl) calendarCtrl.gotoDate(task.startDate);
      openTaskModal({ taskId: task.id });
      if (window.innerWidth <= 960) closeSidebar();
    });

    dom.sidebarTaskList.appendChild(card);
  }
}

/* =========================================================
   Modal de Tareas (Crear / Editar)
   ========================================================= */
function populateTaskCategorySelect(selectedCatId, selectedSubId = '') {
  dom.taskCategory.innerHTML = '';
  for (const cat of store.categories) {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = cat.name;
    dom.taskCategory.appendChild(opt);
  }

  if (selectedCatId && store.getCategoryById(selectedCatId)) {
    dom.taskCategory.value = selectedCatId;
  } else if (store.categories.length > 0) {
    dom.taskCategory.value = store.categories[0].id;
  }

  populateTaskSubcategorySelect(dom.taskCategory.value, selectedSubId);
}

function populateTaskSubcategorySelect(catId, selectedSubId = '') {
  dom.taskSubcategory.innerHTML = '<option value="">Sin subcategoría</option>';
  const cat = store.getCategoryById(catId);
  if (!cat || !cat.subcategories) return;

  for (const sub of cat.subcategories) {
    const opt = document.createElement('option');
    opt.value = sub.id;
    opt.textContent = sub.name;
    dom.taskSubcategory.appendChild(opt);
  }

  if (selectedSubId && cat.subcategories.some((s) => s.id === selectedSubId)) {
    dom.taskSubcategory.value = selectedSubId;
  }
}

function setTaskDateInputMode(allDay, startVal, endVal) {
  dom.taskAllday.checked = allDay;
  if (allDay) {
    dom.taskStart.type = 'date';
    dom.taskEnd.type = 'date';
    dom.taskStart.value = String(startVal || getTodayISO()).slice(0, 10);
    dom.taskEnd.value = String(endVal || dom.taskStart.value).slice(0, 10);
  } else {
    dom.taskStart.type = 'datetime-local';
    dom.taskEnd.type = 'datetime-local';
    dom.taskStart.value = normalizeDateTime(startVal, '09:00');
    dom.taskEnd.value = normalizeDateTime(endVal || startVal, '10:00');
  }
}

function renderTaskChecklist() {
  dom.taskChecklist.innerHTML = '';
  draftChecklist.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = `checklist-item${item.done ? ' done' : ''}`;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = item.done;
    cb.addEventListener('change', () => {
      draftChecklist[index].done = cb.checked;
      renderTaskChecklist();
    });

    const span = document.createElement('span');
    span.textContent = item.text;

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn-sm';
    del.innerHTML = '&times;';
    del.title = 'Eliminar paso';
    del.addEventListener('click', () => {
      draftChecklist.splice(index, 1);
      renderTaskChecklist();
    });

    li.append(cb, span, del);
    dom.taskChecklist.appendChild(li);
  });
}

function setTaskModalMode(mode) {
  const isPreview = mode === 'preview';
  dom.taskPreview.classList.toggle('hidden', !isPreview);
  dom.taskForm.classList.toggle('hidden', isPreview);
}

function renderTaskPreview(task) {
  currentPreviewTaskId = task.id;
  dom.taskModalTitle.textContent = 'Detalle de tarea';

  const cat = store.getCategoryById(task.categoryId);
  const sub = store.getSubcategoryById(task.categoryId, task.subcategoryId);
  const color = store.getTaskColor(task);

  dom.previewBadges.innerHTML = '';

  if (cat) {
    const catBadge = document.createElement('span');
    catBadge.className = 'preview-badge';
    catBadge.style.borderColor = cat.color || color;
    catBadge.appendChild(createCategoryIconNode(cat.icon, cat.color || color, 14));
    const catLabel = document.createElement('span');
    catLabel.textContent = cat.name;
    catBadge.appendChild(catLabel);
    dom.previewBadges.appendChild(catBadge);
  }

  if (sub) {
    const subBadge = document.createElement('span');
    subBadge.className = 'preview-badge';
    subBadge.style.borderColor = sub.color || color;
    subBadge.textContent = sub.name;
    dom.previewBadges.appendChild(subBadge);
  }

  const priorityLabels = { high: 'Alta', medium: 'Media', low: 'Baja' };
  const pBadge = document.createElement('span');
  pBadge.className = 'preview-badge';
  const pDot = document.createElement('span');
  pDot.className = `priority-dot priority-${task.priority || 'medium'}`;
  pBadge.append(pDot, `Prioridad: ${priorityLabels[task.priority || 'medium']}`);
  dom.previewBadges.appendChild(pBadge);

  const statusLabels = { pending: 'Pendiente', in_progress: 'En curso', completed: 'Completada' };
  const sBadge = document.createElement('span');
  sBadge.className = 'preview-badge';
  sBadge.textContent = `Estado: ${statusLabels[task.status || 'pending']}`;
  dom.previewBadges.appendChild(sBadge);

  dom.previewTitle.textContent = task.title;
  dom.previewTitle.classList.toggle('completed', task.status === 'completed');

  const dateText = formatTaskDateRange(task);
  dom.previewDates.textContent = task.allDay !== false
    ? `📅 ${dateText} · Todo el día`
    : `🕒 ${dateText}`;

  if (task.description && task.description.trim()) {
    dom.previewDescription.textContent = task.description;
    dom.previewDescriptionWrap.classList.remove('hidden');
  } else {
    dom.previewDescriptionWrap.classList.add('hidden');
  }

  const checklist = task.checklist || [];
  dom.previewChecklist.innerHTML = '';
  if (checklist.length > 0) {
    dom.previewChecklistWrap.classList.remove('hidden');
    checklist.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = `checklist-item${item.done ? ' done' : ''}`;

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = item.done;
      cb.addEventListener('change', async () => {
        const nextChecklist = checklist.map((c, i) => (i === idx ? { ...c, done: cb.checked } : c));
        try {
          const updated = await store.saveTask({ ...task, checklist: nextChecklist });
          renderTaskPreview(updated);
        } catch (err) {
          showToast('Error al actualizar checklist: ' + err.message, 'error');
        }
      });

      const span = document.createElement('span');
      span.textContent = item.text;
      li.append(cb, span);
      dom.previewChecklist.appendChild(li);
    });
  } else {
    dom.previewChecklistWrap.classList.add('hidden');
  }

  dom.btnPreviewToggleStatus.textContent =
    task.status === 'completed' ? '↺ Reabrir tarea' : '✓ Marcar completada';
}

function populateTaskForm(task) {
  dom.taskFormError.classList.add('hidden');
  dom.taskFormError.textContent = '';
  dom.taskModalTitle.textContent = 'Editar tarea';
  dom.taskId.value = task.id;
  dom.taskTitle.value = task.title;
  dom.taskDescription.value = task.description || '';
  dom.taskPriority.value = task.priority || 'medium';
  dom.taskStatus.value = task.status || 'pending';
  populateTaskCategorySelect(task.categoryId, task.subcategoryId || '');
  setTaskDateInputMode(task.allDay !== false, task.startDate, task.endDate);
  draftChecklist = (task.checklist || []).map((c) => ({ ...c }));
  dom.btnDeleteTask.classList.remove('hidden');
  dom.checklistNewItem.value = '';
  renderTaskChecklist();
}

function openTaskModal({ taskId = null, startDate = null, endDate = null, allDay = true } = {}) {
  dom.taskFormError.classList.add('hidden');
  dom.taskFormError.textContent = '';

  const task = taskId ? store.tasks.find((t) => t.id === taskId) : null;

  if (task) {
    renderTaskPreview(task);
    setTaskModalMode('preview');
    openModal('task-modal');
    return;
  }

  currentPreviewTaskId = null;
  dom.taskModalTitle.textContent = 'Nueva tarea';
  dom.taskId.value = '';
  dom.taskTitle.value = '';
  dom.taskDescription.value = '';
  dom.taskPriority.value = 'medium';
  dom.taskStatus.value = 'pending';

  const selectedCategoryFilter = store.filters.categoryFilters[0];
  const defaultCat = selectedCategoryFilter?.categoryId || store.categories[0]?.id || '';
  const defaultSub = selectedCategoryFilter?.subcategoryId || '';
  populateTaskCategorySelect(defaultCat, defaultSub);

  const today = getTodayISO();
  setTaskDateInputMode(allDay, startDate || today, endDate || startDate || today);
  draftChecklist = [];
  dom.btnDeleteTask.classList.add('hidden');
  dom.checklistNewItem.value = '';
  renderTaskChecklist();
  setTaskModalMode('edit');
  openModal('task-modal');
  setTimeout(() => dom.taskTitle.focus(), 40);
}

/* =========================================================
   Modal de Categorías y Subcategorías
   ========================================================= */
function renderColorSwatches(selectedColor) {
  dom.catColorSwatches.innerHTML = '';
  const lower = String(selectedColor || '').toLowerCase();
  for (const hex of COLOR_PALETTE) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `color-swatch${hex.toLowerCase() === lower ? ' selected' : ''}`;
    btn.style.backgroundColor = hex;
    btn.setAttribute('aria-label', `Color ${hex}`);
    btn.addEventListener('click', () => {
      dom.catColor.value = hex;
      dom.newSubcatColor.value = hex;
      renderColorSwatches(hex);
      renderIconPicker(dom.catIcon.value, hex);
    });
    dom.catColorSwatches.appendChild(btn);
  }
}

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function setIconDropdownOpen(open) {
  dom.catIconDropdown.classList.toggle('hidden', !open);
  dom.catIconTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) {
    dom.catIconSearch.value = '';
    renderIconPicker(dom.catIcon.value, dom.catColor.value, '');
    setTimeout(() => {
      dom.catIconSearch.focus();
    }, 20);
  }
}

function renderIconTrigger(iconId, color) {
  const icon = getIconById(iconId);
  dom.catIconTriggerPreview.innerHTML = '';
  dom.catIconTriggerPreview.appendChild(createCategoryIconNode(icon.id, color || dom.catColor.value, 17));
  const label = document.createElement('span');
  label.textContent = icon.label;
  dom.catIconTriggerPreview.appendChild(label);
}

function renderIconPicker(selectedIconId, color, query = '') {
  const normalized = normalizeIconId(selectedIconId);
  dom.catIcon.value = normalized;
  renderIconTrigger(normalized, color);

  const q = stripAccents(query.trim());
  const filtered = q
    ? ICON_BANK.filter(
        (item) => stripAccents(item.label).includes(q) || stripAccents(item.id).includes(q)
      )
    : ICON_BANK;

  dom.catIconPicker.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state-sm';
    empty.style.gridColumn = '1 / -1';
    empty.textContent = 'Sin iconos que coincidan.';
    dom.catIconPicker.appendChild(empty);
    return;
  }

  for (const item of filtered) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'option';
    btn.className = `icon-picker-item${item.id === normalized ? ' selected' : ''}`;
    btn.setAttribute('aria-selected', item.id === normalized ? 'true' : 'false');
    btn.appendChild(createCategoryIconNode(item.id, color || dom.catColor.value, 16));
    const text = document.createElement('span');
    text.textContent = item.label;
    btn.appendChild(text);

    btn.addEventListener('click', () => {
      dom.catIcon.value = item.id;
      renderIconTrigger(item.id, dom.catColor.value);
      setIconDropdownOpen(false);
    });
    dom.catIconPicker.appendChild(btn);
  }
}

function renderSubcategoriesEditor(focusSubcatId = null) {
  dom.catSubcategoriesList.innerHTML = '';
  if (draftSubcategories.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-state-sm';
    li.textContent = 'Sin subcategorías todavía.';
    dom.catSubcategoriesList.appendChild(li);
    return;
  }

  let inputToFocus = null;

  draftSubcategories.forEach((sub, idx) => {
    const li = document.createElement('li');
    li.className = 'subcat-editor-item';

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.className = 'subcat-inline-color';
    colorInput.value = sub.color || dom.catColor.value;
    colorInput.title = 'Cambiar color de subcategoría';
    colorInput.addEventListener('input', () => {
      draftSubcategories[idx].color = colorInput.value;
    });

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'subcat-inline-name';
    nameInput.maxLength = 40;
    nameInput.value = sub.name;
    nameInput.placeholder = 'Nombre de subcategoría';
    nameInput.addEventListener('input', () => {
      draftSubcategories[idx].name = nameInput.value;
    });

    if (focusSubcatId && sub.id === focusSubcatId) {
      inputToFocus = nameInput;
    }

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn-sm';
    del.innerHTML = '&times;';
    del.title = 'Eliminar subcategoría';
    del.addEventListener('click', () => {
      draftSubcategories.splice(idx, 1);
      renderSubcategoriesEditor();
    });

    li.append(colorInput, nameInput, del);
    dom.catSubcategoriesList.appendChild(li);
  });

  if (inputToFocus) {
    setTimeout(() => {
      inputToFocus.focus();
      inputToFocus.select();
    }, 50);
  }
}

function openCategoryModal(catId = null, options = false) {
  const focusSubcat = typeof options === 'boolean' ? options : Boolean(options?.focusSubcat);
  const focusSubcatId = typeof options === 'object' ? options?.focusSubcatId || null : null;

  dom.catFormError.classList.add('hidden');
  dom.catFormError.textContent = '';

  const cat = catId ? store.getCategoryById(catId) : null;
  if (cat) {
    dom.categoryModalTitle.textContent = 'Editar categoría';
    dom.catId.value = cat.id;
    dom.catIcon.value = normalizeIconId(cat.icon);
    dom.catName.value = cat.name;
    dom.catColor.value = cat.color || '#6366f1';
    dom.newSubcatColor.value = cat.color || '#6366f1';
    draftSubcategories = (cat.subcategories || []).map((s) => ({ ...s }));
    dom.btnDeleteCategory.classList.remove('hidden');
  } else {
    dom.categoryModalTitle.textContent = 'Nueva categoría';
    dom.catId.value = '';
    dom.catIcon.value = 'folder';
    dom.catName.value = '';
    dom.catColor.value = '#6366f1';
    dom.newSubcatColor.value = '#6366f1';
    draftSubcategories = [];
    dom.btnDeleteCategory.classList.add('hidden');
  }

  dom.newSubcatName.value = '';
  setIconDropdownOpen(false);
  renderColorSwatches(dom.catColor.value);
  renderIconPicker(dom.catIcon.value, dom.catColor.value);
  renderSubcategoriesEditor(focusSubcatId);
  openModal('category-modal');
  if (!focusSubcatId) {
    setTimeout(() => {
      if (focusSubcat) {
        dom.newSubcatName.focus();
      } else {
        dom.catName.focus();
      }
    }, 40);
  }
}

/* =========================================================
   Modal de Firebase Auth / Configuración
   ========================================================= */
function parseFirebaseConfigInput(rawText) {
  const trimmed = rawText.trim();
  // Intentar JSON directo primero
  try {
    return JSON.parse(trimmed);
  } catch {
    // Extraer claves clave si pegaron JS literal desde Firebase Console
    const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
    const extracted = {};
    for (const key of keys) {
      const regex = new RegExp(`${key}\\s*:\\s*["']([^"']+)["']`);
      const match = trimmed.match(regex);
      if (match) extracted[key] = match[1];
    }
    return isFirebaseConfigValid(extracted) ? extracted : null;
  }
}

function downloadJsonBackup() {
  const backup = store.exportBackup();
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mis-tareas-backup-${getTodayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(
    `Copia exportada (${backup.categories.length} categorías, ${backup.tasks.length} tareas)`,
    'success'
  );
}

function appendBackupSection(container) {
  const section = document.createElement('div');
  section.className = 'backup-section';

  const label = document.createElement('span');
  label.className = 'preview-label';
  label.textContent = 'Copia de seguridad (JSON)';

  const row = document.createElement('div');
  row.className = 'backup-actions-row';

  const exportBtn = document.createElement('button');
  exportBtn.type = 'button';
  exportBtn.className = 'btn btn-ghost btn-sm';
  exportBtn.textContent = 'Descargar copia';
  exportBtn.addEventListener('click', downloadJsonBackup);

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.className = 'hidden';
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ok = await openConfirmModal({
        title: 'Restaurar copia de seguridad',
        message: 'Se reemplazarán las categorías y tareas actuales en la cuenta activa con las del archivo seleccionado.',
        confirmText: 'Restaurar',
        danger: true,
      });
      if (!ok) {
        fileInput.value = '';
        return;
      }
      const res = await store.importBackup(parsed, { replaceAll: true });
      showToast(`Copia restaurada: ${res.categories} categorías y ${res.tasks} tareas`, 'success');
      closeModal('auth-modal');
    } catch (err) {
      showToast('Error al restaurar copia: ' + err.message, 'error');
    } finally {
      fileInput.value = '';
    }
  });

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.className = 'btn btn-ghost btn-sm';
  importBtn.textContent = 'Restaurar copia';
  importBtn.addEventListener('click', () => fileInput.click());

  row.append(exportBtn, importBtn, fileInput);
  section.append(label, row);
  container.appendChild(section);
}

function openAuthModal() {
  const body = dom.authModalBody;
  body.innerHTML = '';

  if (store.user) {
    const card = document.createElement('div');
    card.className = 'auth-card';

    const row = document.createElement('div');
    row.className = 'auth-user-row';

    if (store.user.photoURL) {
      const img = document.createElement('img');
      img.className = 'auth-avatar';
      img.src = store.user.photoURL;
      img.alt = store.user.displayName || 'Usuario';
      row.appendChild(img);
    }

    const info = document.createElement('div');
    const nameEl = document.createElement('div');
    nameEl.style.fontWeight = '700';
    nameEl.textContent = store.user.displayName || 'Usuario conectado';
    const emailEl = document.createElement('div');
    emailEl.style.fontSize = '0.8rem';
    emailEl.style.color = 'var(--text-secondary)';
    emailEl.textContent = store.user.email || '';
    info.append(nameEl, emailEl);
    row.appendChild(info);

    const statusLine = document.createElement('div');
    statusLine.style.fontSize = '0.82rem';
    statusLine.style.color = 'var(--success)';
    statusLine.textContent = '● Sincronización en tiempo real activa (Firestore)';

    card.append(row, statusLine);
    body.appendChild(card);

    if (store.hasUnsyncedLocalChanges() && store.hasLocalDraftData()) {
      const importBtn = document.createElement('button');
      importBtn.type = 'button';
      importBtn.className = 'btn btn-ghost';
      importBtn.textContent = 'Sincronizar cambios locales pendientes a Firebase';
      importBtn.addEventListener('click', async () => {
        try {
          const res = await store.migrateLocalToCloud({ replaceCategories: true, replaceTasks: true });
          showToast(`Sincronizadas ${res.categories} categorías y ${res.tasks} tareas a Firebase`, 'success');
          openAuthModal();
        } catch (err) {
          showToast('Error al sincronizar datos locales: ' + err.message, 'error');
        }
      });
      body.appendChild(importBtn);
    }

    appendBackupSection(body);

    const signOutBtn = document.createElement('button');
    signOutBtn.type = 'button';
    signOutBtn.className = 'btn btn-danger';
    signOutBtn.textContent = 'Cerrar sesión';
    signOutBtn.addEventListener('click', async () => {
      await store.signOut();
      closeModal('auth-modal');
      showToast('Sesión cerrada (modo local activo)', 'info');
    });
    body.appendChild(signOutBtn);
  } else if (store.firebaseReady) {
    const info = document.createElement('p');
    info.style.margin = '0';
    info.style.fontSize = '0.88rem';
    info.style.color = 'var(--text-secondary)';
    info.textContent =
      'Inicia sesión con tu cuenta de Google para sincronizar tus tareas y categorías en tiempo real entre localhost, móvil y GitHub Pages.';

    const googleBtn = document.createElement('button');
    googleBtn.type = 'button';
    googleBtn.className = 'btn btn-primary';
    googleBtn.textContent = 'Iniciar sesión con Google';
    googleBtn.addEventListener('click', async () => {
      try {
        await store.signInWithGoogle();
        closeModal('auth-modal');
        showToast('Sesión iniciada con Google', 'success');
      } catch (err) {
        showToast('No se pudo iniciar sesión: ' + err.message, 'error');
      }
    });

    body.append(info, googleBtn);
    appendBackupSection(body);

    if (!isFirebaseConfigValid(FIREBASE_CONFIG)) {
      const resetOverride = document.createElement('button');
      resetOverride.type = 'button';
      resetOverride.className = 'btn btn-ghost btn-sm';
      resetOverride.textContent = 'Cambiar / borrar configuración local de Firebase';
      resetOverride.addEventListener('click', () => {
        clearFirebaseConfigOverride();
        window.location.reload();
      });
      body.appendChild(resetOverride);
    }
  } else {
    const intro = document.createElement('p');
    intro.style.margin = '0';
    intro.style.fontSize = '0.86rem';
    intro.style.color = 'var(--text-secondary)';
    intro.textContent =
      'Ahora mismo estás usando el almacenamiento local del navegador. Cuando tengas tu proyecto de Firebase creado, puedes pegar aquí tu firebaseConfig para probarlo al instante o guardarlo en js/firebase-config.js para GitHub Pages.';

    const group = document.createElement('div');
    group.className = 'form-group';
    const label = document.createElement('label');
    label.textContent = 'Pega aquí tu objeto firebaseConfig (JSON o JS de Firebase Console):';
    const textarea = document.createElement('textarea');
    textarea.rows = 6;
    textarea.placeholder = `{\n  apiKey: "...",\n  authDomain: "...",\n  projectId: "...",\n  appId: "..."\n}`;
    group.append(label, textarea);

    const connectBtn = document.createElement('button');
    connectBtn.type = 'button';
    connectBtn.className = 'btn btn-primary';
    connectBtn.textContent = 'Conectar Firebase ahora';
    connectBtn.addEventListener('click', async () => {
      const parsed = parseFirebaseConfigInput(textarea.value);
      if (!parsed) {
        showToast('No se detectó un firebaseConfig válido (necesita apiKey, authDomain y projectId).', 'error');
        return;
      }
      saveFirebaseConfigOverride(parsed);
      const ok = await store.initFirebaseIfConfigured();
      if (ok) {
        showToast('Firebase conectado. Ya puedes iniciar sesión con Google.', 'success');
        openAuthModal();
      } else {
        showToast('No se pudo inicializar Firebase con esos datos.', 'error');
      }
    });

    const tip = document.createElement('div');
    tip.className = 'code-block';
    tip.textContent =
      'Recuerda en Firebase Console:\n1. Authentication -> Sign-in method -> Activar Google\n2. Authentication -> Settings -> Authorized domains -> Añadir jorgemompean.github.io\n3. Firestore Database -> Reglas: users/{userId}/{document=**} solo para request.auth.uid == userId';

    body.append(intro, group, connectBtn, tip);
  }

  openModal('auth-modal');
}

/* =========================================================
   Inicialización y Eventos DOM
   ========================================================= */
function bindEvents() {
  dom.footerYear.textContent = String(new Date().getFullYear());

  // Fecha en header
  const formattedToday = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  dom.headerDateLabel.textContent = formattedToday;

  const isMobile = window.innerWidth <= 960;
  dom.btnToggleSidebar.setAttribute('aria-expanded', String(!isMobile));
  dom.btnToggleSidebar.setAttribute(
    'aria-label',
    isMobile ? 'Abrir panel de categorías y filtros' : 'Ocultar panel de categorías y filtros'
  );

  dom.btnInstallApp.addEventListener('click', promptToInstall);
  if (deferredInstallPrompt && !isStandaloneDisplay()) {
    dom.btnInstallApp.classList.remove('hidden');
  }
  dom.btnEnableNotifications.addEventListener('click', enableDailySummary);
  dom.btnTestNotification.addEventListener('click', testNotification);
  dom.btnTestNotification.classList.toggle(
    'hidden',
    !('Notification' in window) || !('serviceWorker' in navigator)
  );
  dom.btnToggleSearch.addEventListener('click', () => {
    const isOpen = dom.topbar.classList.toggle('search-open');
    dom.btnToggleSearch.setAttribute('aria-expanded', String(isOpen));
    dom.btnToggleSearch.setAttribute(
      'aria-label',
      isOpen ? 'Cerrar búsqueda' : 'Abrir búsqueda'
    );
    if (isOpen) {
      requestAnimationFrame(() => dom.searchInput.focus());
    } else {
      dom.btnToggleSearch.focus();
    }
  });
  void updateNotificationButton();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      lastPostedTaskSnapshot = '';
      syncBackgroundTaskSnapshot();
    });
  }
  window.addEventListener('devicemotion', handleDeviceMotion);

  // Sidebar drawer on smaller screens and collapsible panel on desktop
  dom.btnToggleSidebar.addEventListener('click', toggleSidebar);
  dom.btnCloseSidebar.addEventListener('click', closeSidebar);
  dom.sidebarBackdrop.addEventListener('click', closeSidebar);
  dom.sidebar.addEventListener('transitionend', (event) => {
    if (event.target === dom.sidebar && event.propertyName === 'flex-basis') {
      calendarCtrl?.updateSize();
    }
  });

  // Cerrar modales por overlay o botón data-close-modal
  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  // Confirm Modal listeners
  dom.confirmModalOk.addEventListener('click', () => closeConfirmModal(true));
  dom.confirmModalCancel.addEventListener('click', () => closeConfirmModal(false));
  dom.confirmModalClose.addEventListener('click', () => closeConfirmModal(false));
  dom.confirmModalOverlay.addEventListener('click', () => closeConfirmModal(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (dom.topbar.classList.contains('search-open')) {
        dom.topbar.classList.remove('search-open');
        dom.btnToggleSearch.setAttribute('aria-expanded', 'false');
        dom.btnToggleSearch.setAttribute('aria-label', 'Abrir búsqueda');
        dom.btnToggleSearch.focus();
        return;
      }
      if (!dom.confirmModal.classList.contains('hidden')) {
        closeConfirmModal(false);
        return;
      }
      closeModal('task-modal');
      closeModal('category-modal');
      closeModal('auth-modal');
      closeSidebar();
    }
  });

  // Theme toggle
  dom.btnThemeToggle.addEventListener('click', () => {
    store.setTheme(store.theme === 'dark' ? 'light' : 'dark');
  });

  // Auth modal
  dom.btnAuthStatus.addEventListener('click', openAuthModal);

  // Quick filters
  dom.quickFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-chip');
    if (!btn) return;
    store.setFilter({ quick: btn.dataset.filter });
  });

  dom.btnClearCatFilter.addEventListener('click', () => {
    store.setFilter({ categoryFilters: [] });
  });

  dom.priorityFilter.addEventListener('change', () => {
    store.setFilter({ priority: dom.priorityFilter.value });
  });

  // Search
  dom.searchInput.addEventListener('input', () => {
    const val = dom.searchInput.value;
    dom.btnClearSearch.classList.toggle('hidden', val.length === 0);
    store.setFilter({ search: val });
  });

  dom.btnClearSearch.addEventListener('click', () => {
    dom.searchInput.value = '';
    dom.btnClearSearch.classList.add('hidden');
    store.setFilter({ search: '' });
  });

  // Nueva tarea
  dom.btnNewTask.addEventListener('click', () => openTaskModal());

  // Task Modal listeners (Preview + Edit)
  dom.btnPreviewEdit.addEventListener('click', () => {
    const task = store.tasks.find((t) => t.id === currentPreviewTaskId);
    if (!task) return;
    populateTaskForm(task);
    setTaskModalMode('edit');
    setTimeout(() => dom.taskTitle.focus(), 40);
  });

  dom.btnPreviewToggleStatus.addEventListener('click', async () => {
    const task = store.tasks.find((t) => t.id === currentPreviewTaskId);
    if (!task) return;
    try {
      const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
      const updated = await store.saveTask({ ...task, status: nextStatus });
      renderTaskPreview(updated);
      showToast(nextStatus === 'completed' ? 'Tarea completada' : 'Tarea reabierta', 'success');
    } catch (err) {
      showToast('Error al actualizar estado: ' + err.message, 'error');
    }
  });

  dom.btnPreviewDelete.addEventListener('click', async () => {
    const id = currentPreviewTaskId;
    if (!id) return;
    const task = store.tasks.find((t) => t.id === id);
    const ok = await openConfirmModal({
      title: 'Eliminar tarea',
      message: `¿Seguro que quieres eliminar "${task?.title || 'esta tarea'}"? Podrás deshacerlo durante unos segundos.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    try {
      if (task) await deleteTaskWithUndo(task);
      closeModal('task-modal');
    } catch (err) {
      showToast('Error al eliminar: ' + err.message, 'error');
    }
  });

  dom.btnTaskCancel.addEventListener('click', () => {
    const existingId = dom.taskId.value;
    if (existingId) {
      const task = store.tasks.find((t) => t.id === existingId);
      if (task) {
        renderTaskPreview(task);
        setTaskModalMode('preview');
        return;
      }
    }
    closeModal('task-modal');
  });

  dom.taskCategory.addEventListener('change', () => {
    populateTaskSubcategorySelect(dom.taskCategory.value, '');
  });

  dom.btnInlineNewCat.addEventListener('click', () => {
    pendingSelectCategoryForTask = true;
    openCategoryModal(null, false);
  });

  dom.btnInlineNewSubcat.addEventListener('click', () => {
    const currentCatId = dom.taskCategory.value;
    if (!currentCatId) return;
    pendingSelectCategoryForTask = true;
    openCategoryModal(currentCatId, true);
  });

  dom.taskAllday.addEventListener('change', () => {
    setTaskDateInputMode(dom.taskAllday.checked, dom.taskStart.value, dom.taskEnd.value);
  });

  const addChecklistItem = () => {
    const text = dom.checklistNewItem.value.trim();
    if (!text) return;
    draftChecklist.push({ id: generateId('chk'), text, done: false });
    dom.checklistNewItem.value = '';
    renderTaskChecklist();
  };

  dom.btnAddChecklistItem.addEventListener('click', addChecklistItem);
  dom.checklistNewItem.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addChecklistItem();
    }
  });

  dom.taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = dom.taskTitle.value.trim();
    const startDate = dom.taskStart.value;
    const endDate = dom.taskEnd.value;

    if (!title) {
      dom.taskFormError.textContent = 'El título es obligatorio.';
      dom.taskFormError.classList.remove('hidden');
      return;
    }
    if (endDate < startDate) {
      dom.taskFormError.textContent = 'La fecha final no puede ser anterior a la fecha de inicio.';
      dom.taskFormError.classList.remove('hidden');
      return;
    }

    try {
      await store.saveTask({
        id: dom.taskId.value || null,
        title,
        description: dom.taskDescription.value,
        categoryId: dom.taskCategory.value,
        subcategoryId: dom.taskSubcategory.value,
        startDate,
        endDate,
        allDay: dom.taskAllday.checked,
        priority: dom.taskPriority.value,
        status: dom.taskStatus.value,
        checklist: draftChecklist,
      });
      closeModal('task-modal');
      showToast(dom.taskId.value ? 'Tarea actualizada' : 'Tarea creada', 'success');
    } catch (err) {
      dom.taskFormError.textContent = 'Error al guardar: ' + err.message;
      dom.taskFormError.classList.remove('hidden');
    }
  });

  dom.btnDeleteTask.addEventListener('click', async () => {
    const id = dom.taskId.value;
    if (!id) return;
    const task = store.tasks.find((t) => t.id === id);
    const ok = await openConfirmModal({
      title: 'Eliminar tarea',
      message: `¿Seguro que quieres eliminar "${task?.title || 'esta tarea'}"? Podrás deshacerlo durante unos segundos.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    try {
      if (task) await deleteTaskWithUndo(task);
      closeModal('task-modal');
    } catch (err) {
      showToast('Error al eliminar: ' + err.message, 'error');
    }
  });

  // Category Modal listeners
  dom.btnNewCategory.addEventListener('click', () => {
    pendingSelectCategoryForTask = false;
    openCategoryModal(null, false);
  });

  dom.catColor.addEventListener('input', () => {
    renderColorSwatches(dom.catColor.value);
    renderIconPicker(dom.catIcon.value, dom.catColor.value, dom.catIconSearch.value);
  });

  dom.catIconTrigger.addEventListener('click', () => {
    const isClosed = dom.catIconDropdown.classList.contains('hidden');
    setIconDropdownOpen(isClosed);
  });

  dom.catIconSearch.addEventListener('input', () => {
    renderIconPicker(dom.catIcon.value, dom.catColor.value, dom.catIconSearch.value);
  });

  dom.catIconSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const firstBtn = dom.catIconPicker.querySelector('.icon-picker-item');
      if (firstBtn) firstBtn.click();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setIconDropdownOpen(false);
    }
  });

  document.addEventListener('click', (e) => {
    if (!dom.catIconSelect.contains(e.target)) {
      setIconDropdownOpen(false);
    }
  });

  const addDraftSubcat = () => {
    const name = dom.newSubcatName.value.trim();
    if (!name) return;
    draftSubcategories.push({
      id: generateId('sub'),
      name,
      color: dom.newSubcatColor.value || dom.catColor.value,
    });
    dom.newSubcatName.value = '';
    renderSubcategoriesEditor();
  };

  dom.btnAddSubcat.addEventListener('click', addDraftSubcat);
  dom.newSubcatName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addDraftSubcat();
    }
  });

  dom.categoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = dom.catName.value.trim();
    if (!name) {
      dom.catFormError.textContent = 'El nombre de la categoría es obligatorio.';
      dom.catFormError.classList.remove('hidden');
      return;
    }

    try {
      const cleanSubcats = draftSubcategories
        .map((s) => ({ ...s, name: String(s.name || '').trim() }))
        .filter((s) => s.name.length > 0);

      const saved = await store.saveCategory({
        id: dom.catId.value || null,
        name,
        icon: normalizeIconId(dom.catIcon.value),
        color: dom.catColor.value || '#6366f1',
        subcategories: cleanSubcats,
      });
      expandedCategories.add(saved.id);
      closeModal('category-modal');
      showToast('Categoría guardada', 'success');

      if (pendingSelectCategoryForTask && !dom.taskModal.classList.contains('hidden')) {
        const lastSub = saved.subcategories?.[saved.subcategories.length - 1]?.id || '';
        populateTaskCategorySelect(saved.id, lastSub);
      }
      pendingSelectCategoryForTask = false;
    } catch (err) {
      dom.catFormError.textContent = 'Error al guardar: ' + err.message;
      dom.catFormError.classList.remove('hidden');
    }
  });

  dom.btnDeleteCategory.addEventListener('click', async () => {
    const id = dom.catId.value;
    if (!id) return;
    const cat = store.getCategoryById(id);
    const ok = await openConfirmModal({
      title: 'Eliminar categoría',
      message: `¿Eliminar "${cat?.name || 'esta categoría'}"? Las tareas existentes se conservarán sin categoría.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    try {
      await store.deleteCategory(id);
      closeModal('category-modal');
      showToast('Categoría eliminada', 'info');
    } catch (err) {
      showToast('Error al eliminar categoría: ' + err.message, 'error');
    }
  });
}

async function bootstrap() {
  const loaderWatchdog = window.setTimeout(() => {
    window.showAppLoaderError?.(
      'La carga está tardando más de lo normal. Comprueba la conexión y vuelve a intentarlo.'
    );
  }, 15000);

  try {
    await loadPartials();
    dom = getDomRefs();
    bindEvents();

    calendarCtrl = new CalendarController(dom.calendarEl, store, {
      onCreateFromRange: ({ startDate, endDate, allDay }) => {
        openTaskModal({ startDate, endDate, allDay });
      },
      onEditTask: (taskId) => {
        openTaskModal({ taskId });
      },
      onMoveOrResizeTask: async (task, patch) => {
        await store.saveTask({ ...task, ...patch });
        showToast('Fechas actualizadas', 'success');
      },
    });

    calendarCtrl.init();
    store.subscribe(() => renderAll());
    await store.init();
    syncBackgroundTaskSnapshot();
    await handleNotificationLaunch();
    await waitForWindowLoad();
    window.clearTimeout(loaderWatchdog);
    dom.appLoader.classList.add('hidden');
  } catch (err) {
    window.clearTimeout(loaderWatchdog);
    console.error('No se pudo iniciar Mis Tareas:', err);
    window.showAppLoaderError?.('No se pudo cargar la aplicación. Comprueba la conexión e inténtalo de nuevo.');
  }
}

function waitForWindowLoad() {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    window.addEventListener('load', resolve, { once: true });
  });
}

async function promptToInstall() {
  if (!deferredInstallPrompt) return;
  const prompt = deferredInstallPrompt;
  deferredInstallPrompt = null;
  dom.btnInstallApp.classList.add('hidden');

  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'dismissed') {
      showToast('Puedes instalar la aplicación más tarde desde el menú del navegador.', 'info');
    }
  } catch (err) {
    console.error('No se pudo iniciar la instalación de la PWA:', err);
    showToast('No se pudo iniciar la instalación: ' + err.message, 'error');
  }
}

async function handleNotificationLaunch() {
  const url = new URL(window.location.href);
  const taskId = url.searchParams.get('taskId');
  const completeTaskId = url.searchParams.get('completeTaskId');
  if (!taskId && !completeTaskId) return;

  url.searchParams.delete('taskId');
  url.searchParams.delete('completeTaskId');
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`
  );

  const targetId = completeTaskId || taskId;
  const task = store.tasks.find((item) => item.id === targetId);
  if (!task) {
    showToast('No se encontró la tarea de la notificación.', 'error');
    return;
  }

  if (completeTaskId) {
    if (task.status !== 'completed') {
      try {
        await store.saveTask({ ...task, status: 'completed' });
        showToast('Tarea completada desde la notificación', 'success');
      } catch (err) {
        showToast('No se pudo completar la tarea: ' + err.message, 'error');
      }
    }
    return;
  }

  openTaskModal({ taskId });
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (dom.btnInstallApp && !isStandaloneDisplay()) dom.btnInstallApp.classList.remove('hidden');
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  dom.btnInstallApp?.classList.add('hidden');
  vibrateDevice([50, 30, 70]);
  showToast('¡Bienvenido! Mis Tareas ya está instalada.', 'success');
});

bootstrap();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch((error) => {
        console.error('No se pudo actualizar el service worker:', error);
      });
  });
}
