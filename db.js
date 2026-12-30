/* 任务板共享数据层：页面与 Service Worker 共用 IndexedDB。 */
(function (global) {
  'use strict';

  const DB_NAME = 'taskboard';
  const DB_VERSION = 1;
  const STORE = 'tasks';
  const DAY_MS = 86400000;

  function openDB() {
    return new Promise(function (resolve, reject) {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('done', 'done', { unique: false });
          store.createIndex('due', 'due', { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function getAll() {
    const db = await openDB();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = function () { db.close(); resolve(req.result || []); };
      req.onerror = function () { db.close(); reject(req.error); };
    });
  }

  async function put(task) {
    const db = await openDB();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(task);
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function () { db.close(); reject(tx.error); };
      tx.onabort = function () { db.close(); reject(tx.error); };
    });
  }

  async function bulkPut(tasks) {
    const db = await openDB();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      tasks.forEach(function (task) { store.put(task); });
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function () { db.close(); reject(tx.error); };
      tx.onabort = function () { db.close(); reject(tx.error); };
    });
  }

  async function remove(id) {
    const db = await openDB();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function () { db.close(); reject(tx.error); };
    });
  }

  async function clear() {
    const db = await openDB();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function () { db.close(); reject(tx.error); };
    });
  }

  async function purgeOldCompleted(days) {
    const cutoff = Date.now() - days * DAY_MS;
    const all = await getAll();
    const old = all.filter(function (task) {
      return task && task.done && Number(task.completedAt) && Number(task.completedAt) < cutoff;
    });
    if (!old.length) return 0;

    const db = await openDB();
    await new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      old.forEach(function (task) { store.delete(task.id); });
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function () { db.close(); reject(tx.error); };
    });
    return old.length;
  }

  function todayStart() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function parseDue(due) {
    if (!due) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(due));
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function dueState(due) {
    const d = parseDue(due);
    if (!d) return { label: '无日期', cls: 'none', diff: null };
    const diff = Math.round((d.getTime() - todayStart()) / DAY_MS);
    if (diff < 0) return { label: '逾期 ' + (-diff) + ' 天', cls: 'overdue', diff: diff };
    if (diff === 0) return { label: '今天', cls: 'today', diff: diff };
    if (diff === 1) return { label: '明天', cls: 'soon', diff: diff };
    if (diff === 2) return { label: '后天', cls: 'soon', diff: diff };
    if (diff <= 7) return { label: diff + ' 天后', cls: 'soon', diff: diff };
    return { label: (d.getMonth() + 1) + '月' + d.getDate() + '日', cls: 'normal', diff: diff };
  }

  function priorityLabel(priority) {
    return priority === 3 ? '高' : priority === 1 ? '低' : '中';
  }

  function sortActive(tasks) {
    return tasks.slice().sort(function (a, b) {
      const ad = a.due || '9999-12-31';
      const bd = b.due || '9999-12-31';
      if (ad !== bd) return ad < bd ? -1 : 1;
      const ap = Number(a.priority) || 2;
      const bp = Number(b.priority) || 2;
      if (ap !== bp) return bp - ap;
      return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
    });
  }

  function sortDone(tasks) {
    return tasks.slice().sort(function (a, b) {
      return (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0);
    });
  }

  global.TaskDB = {
    DB_NAME: DB_NAME,
    STORE: STORE,
    openDB: openDB,
    getAll: getAll,
    put: put,
    bulkPut: bulkPut,
    remove: remove,
    clear: clear,
    purgeOldCompleted: purgeOldCompleted,
    parseDue: parseDue,
    dueState: dueState,
    priorityLabel: priorityLabel,
    sortActive: sortActive,
    sortDone: sortDone
  };
})(self);
