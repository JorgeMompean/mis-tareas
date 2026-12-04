import { getTodayISO, addDaysISO, taskCoversDay, isTaskOverdue } from './date-utils.js';
import { getEffectiveFirebaseConfig } from './firebase-config.js';

const STORAGE_KEY_TASKS = 'mis_tareas_local_tasks_v1';
const STORAGE_KEY_CATEGORIES = 'mis_tareas_local_categories_v1';
const STORAGE_KEY_THEME = 'mis_tareas_theme_v1';
const CLOUD_CACHE_PREFIX = 'mis_tareas_cloud_cache_v1_';
const LAST_UID_KEY = 'mis_tareas_last_uid_v1';
const LOCAL_DIRTY_KEY = 'mis_tareas_local_dirty_v1';

const FIREBASE_CDN_BASE = 'https://www.gstatic.com/firebasejs/11.1.0';

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultCategories() {
  const now = Date.now();
  return [
    {
      id: 'cat_trabajo',
      name: 'Trabajo',
      color: '#6366f1',
      icon: 'briefcase',
      order: 0,
      subcategories: [
        { id: 'sub_reuniones', name: 'Reuniones', color: '#818cf8' },
        { id: 'sub_entregas', name: 'Entregas', color: '#4f46e5' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cat_personal',
      name: 'Personal',
      color: '#10b981',
      icon: 'home',
      order: 1,
      subcategories: [
        { id: 'sub_gestiones', name: 'Gestiones', color: '#34d399' },
        { id: 'sub_hogar', name: 'Hogar', color: '#059669' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cat_proyectos',
      name: 'Proyectos',
      color: '#f59e0b',
      icon: 'rocket',
      order: 2,
      subcategories: [
        { id: 'sub_desarrollo', name: 'Desarrollo', color: '#fbbf24' },
        { id: 'sub_ideas', name: 'Ideas', color: '#d97706' },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cat_salud',
      name: 'Salud y Deporte',
      color: '#ec4899',
      icon: 'dumbbell',
      order: 3,
      subcategories: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createSampleTasks() {
  const today = getTodayISO();
  const now = Date.now();
  return [
    {
      id: generateId('task'),
      title: 'Planificar objetivos de la semana',
      description: 'Tarea de ejemplo. Puedes arrastrarla en el calendario o editar su fecha final.',
      categoryId: 'cat_trabajo',
      subcategoryId: 'sub_entregas',
      startDate: today,
      endDate: addDaysISO(today, 2),
      allDay: true,
      status: 'in_progress',
      priority: 'high',
      checklist: [
        { id: generateId('chk'), text: 'Revisar prioridades principales', done: true },
        { id: generateId('chk'), text: 'Configurar sincronización con Firebase', done: false },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: generateId('task'),
      title: 'Entrenamiento / Paseo',
      description: '',
      categoryId: 'cat_salud',
      subcategoryId: '',
      startDate: addDaysISO(today, 1),
      endDate: addDaysISO(today, 1),
      allDay: true,
      status: 'pending',
      priority: 'medium',
      checklist: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

class TaskStore {
  constructor() {
    this.categories = [];
    this.tasks = [];
    this.filters = {
      quick: 'all', // 'all' | 'today' | 'active' | 'overdue' | 'completed'
      categoryFilters: [],
      priority: 'all',
      search: '',
    };
    this.theme = localStorage.getItem(STORAGE_KEY_THEME) || 'dark';

    // Firebase state
    this.firebaseReady = false;
    this.firebaseError = null;
    this.user = null;
    this.syncState = 'local'; // 'local' | 'connecting' | 'synced' | 'error'
    this.cloudLoaded = false;

    this._fb = null; // { app, auth, db, modules }
    this._unsubCategories = null;
    this._unsubTasks = null;
    this._listeners = new Set();
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _notify() {
    for (const fn of this._listeners) {
      fn(this);
    }
  }

  async init() {
    const config = getEffectiveFirebaseConfig();
    if (config) {
      // Cargar caché de la última cuenta autenticada para evitar parpadeo con datos iniciales
      const lastUid = localStorage.getItem(LAST_UID_KEY);
      if (lastUid) {
        this._loadCloudCache(lastUid);
      }
      this.syncState = 'connecting';
      this._notify();
      await this.initFirebaseIfConfigured();
    } else {
      this._loadLocalData();
      this._notify();
    }
  }

  _loadCloudCache(uid) {
    try {
      const raw = localStorage.getItem(`${CLOUD_CACHE_PREFIX}${uid}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.categories)) this.categories = parsed.categories;
      if (Array.isArray(parsed.tasks)) this.tasks = parsed.tasks;
      return true;
    } catch {
      return false;
    }
  }

  _saveCloudCache(uid) {
    if (!uid) return;
    try {
      localStorage.setItem(
        `${CLOUD_CACHE_PREFIX}${uid}`,
        JSON.stringify({ categories: this.categories, tasks: this.tasks })
      );
    } catch {
      // Ignorar si localStorage está lleno
    }
  }

  _loadLocalData() {
    const rawCats = localStorage.getItem(STORAGE_KEY_CATEGORIES);
    const rawTasks = localStorage.getItem(STORAGE_KEY_TASKS);

    if (rawCats) {
      try {
        this.categories = JSON.parse(rawCats);
      } catch {
        this.categories = createDefaultCategories();
      }
    } else {
      this.categories = createDefaultCategories();
      this._saveLocalCategories();
    }

    if (rawTasks) {
      try {
        this.tasks = JSON.parse(rawTasks);
      } catch {
        this.tasks = [];
      }
    } else {
      this.tasks = createSampleTasks();
      this._saveLocalTasks();
    }
  }

  _saveLocalCategories() {
    localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(this.categories));
  }

  _saveLocalTasks() {
    localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(this.tasks));
  }

  setTheme(theme) {
    this.theme = theme === 'light' ? 'light' : 'dark';
    localStorage.setItem(STORAGE_KEY_THEME, this.theme);
    this._notify();
  }

  setFilter(patch) {
    this.filters = { ...this.filters, ...patch };
    this._notify();
  }

  getCategoryById(id) {
    return this.categories.find((c) => c.id === id) || null;
  }

  getSubcategoryById(catId, subId) {
    const cat = this.getCategoryById(catId);
    if (!cat || !subId) return null;
    return (cat.subcategories || []).find((s) => s.id === subId) || null;
  }

  getTaskColor(task) {
    const cat = this.getCategoryById(task.categoryId);
    const sub = this.getSubcategoryById(task.categoryId, task.subcategoryId);
    if (sub && sub.color) return sub.color;
    if (cat && cat.color) return cat.color;
    return '#6366f1';
  }

  getTaskCounts() {
    const today = getTodayISO();
    let todayCount = 0;
    let activeCount = 0;
    let overdueCount = 0;
    let completedCount = 0;

    for (const t of this.tasks) {
      if (t.status === 'completed') {
        completedCount++;
      } else {
        activeCount++;
        if (isTaskOverdue(t, today)) overdueCount++;
      }
      if (taskCoversDay(t, today)) todayCount++;
    }

    return {
      all: this.tasks.length,
      today: todayCount,
      active: activeCount,
      overdue: overdueCount,
      completed: completedCount,
    };
  }

  getFilteredTasks() {
    const today = getTodayISO();
    const q = this.filters.search.trim().toLowerCase();

    return this.tasks
      .filter((t) => {
        if (this.filters.quick === 'today' && !taskCoversDay(t, today)) return false;
        if (this.filters.quick === 'active' && t.status === 'completed') return false;
        if (this.filters.quick === 'overdue' && !isTaskOverdue(t, today)) return false;
        if (this.filters.quick === 'completed' && t.status !== 'completed') return false;

        if (
          this.filters.categoryFilters.length > 0 &&
          !this.filters.categoryFilters.some(
            (filter) =>
              t.categoryId === filter.categoryId &&
              (!filter.subcategoryId || t.subcategoryId === filter.subcategoryId)
          )
        ) return false;
        if (this.filters.priority !== 'all' && t.priority !== this.filters.priority) return false;

        if (q) {
          const cat = this.getCategoryById(t.categoryId);
          const sub = this.getSubcategoryById(t.categoryId, t.subcategoryId);
          const haystack = [
            t.title,
            t.description || '',
            cat?.name || '',
            sub?.name || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Pendientes primero, luego por fecha inicio ascendente
        const aDone = a.status === 'completed' ? 1 : 0;
        const bDone = b.status === 'completed' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return String(a.startDate).localeCompare(String(b.startDate));
      });
  }

  /* =========================================================
     CRUD Tareas (Local + Firestore)
     ========================================================= */
  async saveTask(taskInput) {
    const now = Date.now();
    const existing = taskInput.id ? this.tasks.find((t) => t.id === taskInput.id) : null;

    const task = {
      id: existing ? existing.id : generateId('task'),
      title: String(taskInput.title || '').trim(),
      description: String(taskInput.description || '').trim(),
      categoryId: taskInput.categoryId || (this.categories[0]?.id ?? ''),
      subcategoryId: taskInput.subcategoryId || '',
      startDate: taskInput.startDate,
      endDate: taskInput.endDate || taskInput.startDate,
      allDay: taskInput.allDay !== false,
      status: taskInput.status || 'pending',
      priority: taskInput.priority || 'medium',
      checklist: Array.isArray(taskInput.checklist) ? taskInput.checklist : [],
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    if (this._isCloudActive()) {
      const { doc, setDoc } = this._fb.firestoreMod;
      await setDoc(doc(this._fb.db, 'users', this.user.uid, 'tasks', task.id), task);
    } else {
      if (existing) {
        this.tasks = this.tasks.map((t) => (t.id === task.id ? task : t));
      } else {
        this.tasks = [...this.tasks, task];
      }
      this._saveLocalTasks();
      localStorage.setItem(LOCAL_DIRTY_KEY, '1');
      this._notify();
    }
    return task;
  }

  async deleteTask(taskId) {
    if (this._isCloudActive()) {
      const { doc, deleteDoc } = this._fb.firestoreMod;
      await deleteDoc(doc(this._fb.db, 'users', this.user.uid, 'tasks', taskId));
    } else {
      this.tasks = this.tasks.filter((t) => t.id !== taskId);
      this._saveLocalTasks();
      localStorage.setItem(LOCAL_DIRTY_KEY, '1');
      this._notify();
    }
  }

  async restoreTask(task) {
    const restored = { ...task, updatedAt: Date.now() };
    if (this._isCloudActive()) {
      const { doc, setDoc } = this._fb.firestoreMod;
      await setDoc(doc(this._fb.db, 'users', this.user.uid, 'tasks', restored.id), restored);
    } else {
      if (!this.tasks.some((existing) => existing.id === restored.id)) {
        this.tasks = [...this.tasks, restored];
      }
      this._saveLocalTasks();
      localStorage.setItem(LOCAL_DIRTY_KEY, '1');
      this._notify();
    }
    return restored;
  }

  async toggleTaskCompleted(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    await this.saveTask({ ...task, status: nextStatus });
  }

  /* =========================================================
     CRUD Categorías & Subcategorías (Local + Firestore)
     ========================================================= */
  async saveCategory(catInput) {
    const now = Date.now();
    const existing = catInput.id ? this.categories.find((c) => c.id === catInput.id) : null;

    const category = {
      id: existing ? existing.id : generateId('cat'),
      name: String(catInput.name || '').trim(),
      color: catInput.color || '#6366f1',
      icon: String(catInput.icon || '📁').trim() || '📁',
      order: existing ? existing.order : this.categories.length,
      subcategories: Array.isArray(catInput.subcategories) ? catInput.subcategories : [],
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };

    if (this._isCloudActive()) {
      const { doc, setDoc } = this._fb.firestoreMod;
      await setDoc(doc(this._fb.db, 'users', this.user.uid, 'categories', category.id), category);
    } else {
      if (existing) {
        this.categories = this.categories.map((c) => (c.id === category.id ? category : c));
      } else {
        this.categories = [...this.categories, category];
      }
      this._saveLocalCategories();
      localStorage.setItem(LOCAL_DIRTY_KEY, '1');
      this._notify();
    }
    return category;
  }

  async deleteCategory(catId) {
    this.filters.categoryFilters = this.filters.categoryFilters.filter(
      (filter) => filter.categoryId !== catId
    );

    if (this._isCloudActive()) {
      const { doc, deleteDoc } = this._fb.firestoreMod;
      await deleteDoc(doc(this._fb.db, 'users', this.user.uid, 'categories', catId));
    } else {
      this.categories = this.categories.filter((c) => c.id !== catId);
      this._saveLocalCategories();
      localStorage.setItem(LOCAL_DIRTY_KEY, '1');
      this._notify();
    }
  }

  /* =========================================================
     Firebase Integration (Auth + Firestore Real-time)
     ========================================================= */
  _isCloudActive() {
    return Boolean(this.firebaseReady && this.user && this._fb?.db);
  }

  hasUnsyncedLocalChanges() {
    return localStorage.getItem(LOCAL_DIRTY_KEY) === '1';
  }

  hasLocalDraftData() {
    try {
      const rawCats = localStorage.getItem(STORAGE_KEY_CATEGORIES);
      const rawTasks = localStorage.getItem(STORAGE_KEY_TASKS);
      const cats = rawCats ? JSON.parse(rawCats) : [];
      const tasks = rawTasks ? JSON.parse(rawTasks) : [];
      return (Array.isArray(cats) && cats.length > 0) || (Array.isArray(tasks) && tasks.length > 0);
    } catch {
      return false;
    }
  }

  async initFirebaseIfConfigured() {
    const config = getEffectiveFirebaseConfig();
    if (!config) {
      this.firebaseReady = false;
      this.syncState = 'local';
      this._notify();
      return false;
    }

    try {
      this.syncState = 'connecting';
      this.firebaseError = null;
      this._notify();

      const [appMod, authMod, firestoreMod] = await Promise.all([
        import(`${FIREBASE_CDN_BASE}/firebase-app.js`),
        import(`${FIREBASE_CDN_BASE}/firebase-auth.js`),
        import(`${FIREBASE_CDN_BASE}/firebase-firestore.js`),
      ]);

      // Evitar reinicializar app duplicada si el usuario reconfigura
      const existingApps = appMod.getApps();
      const app = existingApps.length ? existingApps[0] : appMod.initializeApp(config);
      const auth = authMod.getAuth(app);

      let db;
      try {
        db = firestoreMod.initializeFirestore(app, {
          localCache: firestoreMod.persistentLocalCache({
            tabManager: firestoreMod.persistentMultipleTabManager(),
          }),
        });
      } catch {
        db = firestoreMod.getFirestore(app);
      }

      this._fb = { app, auth, db, appMod, authMod, firestoreMod };
      this.firebaseReady = true;

      authMod.onAuthStateChanged(auth, (user) => {
        this._handleAuthState(user);
      });

      return true;
    } catch (err) {
      console.error('Error inicializando Firebase:', err);
      this.firebaseReady = false;
      this.firebaseError = err?.message || 'Error al conectar con Firebase';
      this.syncState = 'error';
      this._notify();
      return false;
    }
  }

  async _handleAuthState(user) {
    this._stopCloudListeners();
    this.user = user || null;
    this.cloudLoaded = false;

    if (!user) {
      localStorage.removeItem(LAST_UID_KEY);
      this.syncState = 'local';
      this._loadLocalData();
      this._notify();
      return;
    }

    localStorage.setItem(LAST_UID_KEY, user.uid);
    this._loadCloudCache(user.uid);
    this.syncState = 'connecting';
    this._notify();

    const { collection, onSnapshot, query, orderBy } = this._fb.firestoreMod;
    const catRef = query(
      collection(this._fb.db, 'users', user.uid, 'categories'),
      orderBy('order', 'asc')
    );
    const taskRef = collection(this._fb.db, 'users', user.uid, 'tasks');

    let gotCats = false;
    let gotTasks = false;
    let initialSeedDone = false;

    const markSyncedIfReady = async () => {
      if (!gotCats || !gotTasks) return;

      if (!initialSeedDone) {
        initialSeedDone = true;
        this.cloudLoaded = true;
        this.syncState = 'synced';

        // Si la cuenta en la nube está vacía, importar datos locales si existen, o crear iniciales
        if (this.categories.length === 0 && this.tasks.length === 0) {
          if (this.hasLocalDraftData()) {
            await this.migrateLocalToCloud({ replaceCategories: false });
          } else {
            const defaults = createDefaultCategories();
            const { doc, setDoc } = this._fb.firestoreMod;
            for (const cat of defaults) {
              await setDoc(doc(this._fb.db, 'users', user.uid, 'categories', cat.id), cat);
            }
          }
        }
      } else {
        this.cloudLoaded = true;
        this.syncState = 'synced';
      }

      this._saveCloudCache(user.uid);
      if (!this.hasUnsyncedLocalChanges()) {
        this._saveLocalCategories();
        this._saveLocalTasks();
      }
      this._notify();
    };

    this._unsubCategories = onSnapshot(
      catRef,
      (snap) => {
        this.categories = snap.docs.map((d) => d.data());
        gotCats = true;
        if (initialSeedDone) {
          this._saveCloudCache(user.uid);
          if (!this.hasUnsyncedLocalChanges()) {
            this._saveLocalCategories();
          }
        }
        markSyncedIfReady();
      },
      (err) => {
        console.error('Firestore categories error:', err);
        this.firebaseError = err.message;
        this.syncState = 'error';
        this._notify();
      }
    );

    this._unsubTasks = onSnapshot(
      taskRef,
      (snap) => {
        this.tasks = snap.docs.map((d) => d.data());
        gotTasks = true;
        if (initialSeedDone) {
          this._saveCloudCache(user.uid);
          if (!this.hasUnsyncedLocalChanges()) {
            this._saveLocalTasks();
          }
        }
        markSyncedIfReady();
      },
      (err) => {
        console.error('Firestore tasks error:', err);
        this.firebaseError = err.message;
        this.syncState = 'error';
        this._notify();
      }
    );
  }

  _stopCloudListeners() {
    if (this._unsubCategories) {
      this._unsubCategories();
      this._unsubCategories = null;
    }
    if (this._unsubTasks) {
      this._unsubTasks();
      this._unsubTasks = null;
    }
  }

  async signInWithGoogle() {
    if (!this._fb) throw new Error('Firebase no está configurado todavía.');
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = this._fb.authMod;
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(this._fb.auth, provider);
    } catch (err) {
      if (err?.code === 'auth/popup-blocked') {
        await signInWithRedirect(this._fb.auth, provider);
      } else {
        throw err;
      }
    }
  }

  async signOut() {
    if (!this._fb) return;
    await this._fb.authMod.signOut(this._fb.auth);
  }

  async migrateLocalToCloud({ replaceCategories = true, replaceTasks = true } = {}) {
    if (!this._isCloudActive()) return { categories: 0, tasks: 0 };
    const { doc, setDoc, deleteDoc, collection, getDocs } = this._fb.firestoreMod;

    const rawCats = localStorage.getItem(STORAGE_KEY_CATEGORIES);
    const rawTasks = localStorage.getItem(STORAGE_KEY_TASKS);
    let cats = [];
    let tasks = [];
    try {
      cats = rawCats ? JSON.parse(rawCats) : [];
      tasks = rawTasks ? JSON.parse(rawTasks) : [];
    } catch {
      return { categories: 0, tasks: 0 };
    }

    if (replaceCategories && rawCats !== null) {
      const localCatIds = new Set(cats.map((c) => c.id));
      const existingSnap = await getDocs(collection(this._fb.db, 'users', this.user.uid, 'categories'));
      for (const d of existingSnap.docs) {
        if (!localCatIds.has(d.id)) {
          await deleteDoc(doc(this._fb.db, 'users', this.user.uid, 'categories', d.id));
        }
      }
    }

    if (replaceTasks && rawTasks !== null) {
      const localTaskIds = new Set(tasks.map((t) => t.id));
      const existingTasksSnap = await getDocs(collection(this._fb.db, 'users', this.user.uid, 'tasks'));
      for (const d of existingTasksSnap.docs) {
        if (!localTaskIds.has(d.id)) {
          await deleteDoc(doc(this._fb.db, 'users', this.user.uid, 'tasks', d.id));
        }
      }
    }

    for (const c of cats) {
      await setDoc(doc(this._fb.db, 'users', this.user.uid, 'categories', c.id), c);
    }
    for (const t of tasks) {
      await setDoc(doc(this._fb.db, 'users', this.user.uid, 'tasks', t.id), t);
    }

    localStorage.removeItem(LOCAL_DIRTY_KEY);
    return { categories: cats.length, tasks: tasks.length };
  }

  exportBackup() {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      source: this._isCloudActive() ? 'firebase' : 'local',
      categories: this.categories,
      tasks: this.tasks,
    };
  }

  async importBackup(payload, { replaceAll = true } = {}) {
    if (!payload || !Array.isArray(payload.categories) || !Array.isArray(payload.tasks)) {
      throw new Error('El archivo de copia de seguridad no tiene un formato válido.');
    }

    const cats = payload.categories;
    const tasks = payload.tasks;

    if (this._isCloudActive()) {
      const { doc, setDoc, deleteDoc, collection, getDocs } = this._fb.firestoreMod;

      if (replaceAll) {
        const catIds = new Set(cats.map((c) => c.id));
        const taskIds = new Set(tasks.map((t) => t.id));

        const [existingCats, existingTasks] = await Promise.all([
          getDocs(collection(this._fb.db, 'users', this.user.uid, 'categories')),
          getDocs(collection(this._fb.db, 'users', this.user.uid, 'tasks')),
        ]);

        for (const d of existingCats.docs) {
          if (!catIds.has(d.id)) {
            await deleteDoc(doc(this._fb.db, 'users', this.user.uid, 'categories', d.id));
          }
        }
        for (const d of existingTasks.docs) {
          if (!taskIds.has(d.id)) {
            await deleteDoc(doc(this._fb.db, 'users', this.user.uid, 'tasks', d.id));
          }
        }
      }

      for (const c of cats) {
        await setDoc(doc(this._fb.db, 'users', this.user.uid, 'categories', c.id), c);
      }
      for (const t of tasks) {
        await setDoc(doc(this._fb.db, 'users', this.user.uid, 'tasks', t.id), t);
      }
      localStorage.removeItem(LOCAL_DIRTY_KEY);
    } else {
      this.categories = cats;
      this.tasks = tasks;
      this._saveLocalCategories();
      this._saveLocalTasks();
      this._notify();
    }

    return { categories: cats.length, tasks: tasks.length };
  }
}

export const store = new TaskStore();
