/* 任务板应用界面：表单录入、排序、完成、导入导出。 */
(function () {
  'use strict';

  const $ = function (selector) { return document.querySelector(selector); };
  let tasks = [];

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 't-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function elem(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function normalizeTask(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const title = String(r.title || '').trim();
    const dueText = String(r.due || '');
    const due = /^\d{4}-\d{2}-\d{2}$/.test(dueText) ? dueText : null;
    const priorityNumber = Number(r.priority);
    const priority = priorityNumber === 1 || priorityNumber === 3 ? priorityNumber : 2;
    const done = !!r.done;
    const createdAt = Number(r.createdAt) || Date.now();
    const completedAt = done ? (Number(r.completedAt) || Date.now()) : null;
    return {
      id: String(r.id || uid()),
      title: title,
      due: due,
      priority: priority,
      done: done,
      createdAt: createdAt,
      completedAt: completedAt,
      updatedAt: Number(r.updatedAt) || Date.now()
    };
  }

  async function load() {
    tasks = await TaskDB.getAll();
  }

  async function refresh() {
    await load();
    render();
    notifySW();
  }

  function notifySW() {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'tasks-changed' });
    }
  }

  function priorityClass(priority) {
    return priority === 3 ? 'high' : priority === 1 ? 'low' : 'medium';
  }

  function renderTask(task, isDone) {
    const li = elem('li', 'task-item priority-' + priorityClass(task.priority) + (isDone ? ' is-done' : ''));

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-check';
    checkbox.checked = isDone;
    checkbox.setAttribute('aria-label', isDone ? '恢复任务' : '完成任务');
    checkbox.addEventListener('change', function () {
      toggleTask(task, checkbox.checked);
    });
    li.appendChild(checkbox);

    const main = elem('div', 'task-main');
    main.appendChild(elem('div', 'task-title', task.title));

    const meta = elem('div', 'task-meta');
    const due = TaskDB.dueState(task.due);
    meta.appendChild(elem('span', 'due ' + due.cls, due.label));
    meta.appendChild(elem('span', 'pri pri-' + priorityClass(task.priority), TaskDB.priorityLabel(task.priority)));
    main.appendChild(meta);
    li.appendChild(main);

    const del = elem('button', 'task-delete', '×');
    del.type = 'button';
    del.title = '删除';
    del.setAttribute('aria-label', '删除任务');
    del.addEventListener('click', function () {
      deleteTask(task);
    });
    li.appendChild(del);

    return li;
  }

  function render() {
    const active = TaskDB.sortActive(tasks.filter(function (task) { return !task.done; }));
    const done = TaskDB.sortDone(tasks.filter(function (task) { return task.done; }));

    const statLine = $('#statLine');
    if (active.length) {
      statLine.textContent = '剩余 ' + active.length + ' 项 · 已完成 ' + done.length + ' 项';
    } else if (done.length) {
      statLine.textContent = '全部完成 · 共 ' + done.length + ' 项';
    } else {
      statLine.textContent = '还没有任务';
    }

    const list = $('#taskList');
    list.replaceChildren();
    if (!active.length) {
      const empty = elem('li', 'empty-state', done.length ? '今天的任务都完成了。' : '暂无任务，先加一条。');
      list.appendChild(empty);
    } else {
      active.forEach(function (task) { list.appendChild(renderTask(task, false)); });
    }

    const doneCount = $('#doneCount');
    doneCount.textContent = String(done.length);
    const doneList = $('#doneList');
    doneList.replaceChildren();
    if (!done.length) {
      doneList.appendChild(elem('li', 'empty-state', '还没有已完成的任务。'));
    } else {
      done.forEach(function (task) { doneList.appendChild(renderTask(task, true)); });
    }
    const details = $('#completedSection');
    if (done.length) {
      details.removeAttribute('hidden');
    } else {
      details.setAttribute('hidden', '');
      details.open = false;
    }
  }

  async function toggleTask(task, done) {
    const updated = Object.assign({}, task, {
      done: done,
      completedAt: done ? Date.now() : null,
      updatedAt: Date.now()
    });
    await TaskDB.put(updated);
    await refresh();
  }

  async function deleteTask(task) {
    if (!window.confirm('删除「' + task.title + '」？')) return;
    await TaskDB.remove(task.id);
    await refresh();
  }

  async function addTask(event) {
    event.preventDefault();
    const titleInput = $('#titleInput');
    const title = titleInput.value.trim();
    if (!title) return;

    const task = normalizeTask({
      title: title,
      due: $('#dueInput').value || null,
      priority: $('#prioritySelect').value,
      done: false
    });
    await TaskDB.put(task);

    $('#addForm').reset();
    $('#prioritySelect').value = '2';
    await refresh();
    titleInput.focus();
  }

  function exportTasks() {
    const payload = {
      app: '任务板',
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks: tasks
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    link.href = url;
    link.download = 'taskboard-' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  async function importTasks(file) {
    let raw;
    try {
      raw = JSON.parse(await file.text());
    } catch (error) {
      window.alert('不是有效的 JSON 文件。');
      return;
    }
    const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.tasks) ? raw.tasks : null);
    if (!list) {
      window.alert('JSON 里没有 tasks 数组。');
      return;
    }
    const next = list.map(normalizeTask).filter(function (task) { return task.title; });
    if (!next.length) {
      window.alert('没有可导入的任务。');
      return;
    }
    if (!window.confirm('将用 ' + next.length + ' 条任务替换当前全部任务，继续？')) return;

    await TaskDB.clear();
    await TaskDB.bulkPut(next);
    await refresh();
    window.alert('已导入 ' + next.length + ' 条任务。');
  }

  function bindEvents() {
    $('#addForm').addEventListener('submit', addTask);
    $('#exportBtn').addEventListener('click', exportTasks);
    $('#importInput').addEventListener('change', async function (event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      await importTasks(file);
      event.target.value = '';
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) refresh();
    });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', function (event) {
        if (event.data && event.data.type === 'tasks-changed') refresh();
      });
    }
  }

  function setupInstallButton() {
    const installBtn = $('#installBtn');
    if (!installBtn) return;
    if (typeof navigator.install !== 'function') return;
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return;

    installBtn.hidden = false;
    installBtn.addEventListener('click', async function () {
      installBtn.disabled = true;
      try {
        const manifestUrl = new URL('./manifest.json?v=5', window.location.href).href;
        await navigator.install({ manifest: manifestUrl });
        installBtn.hidden = true;
      } catch (error) {
        installBtn.disabled = false;
        if (error && error.name === 'AbortError') return;
        window.alert('安装失败：' + (error && error.message ? error.message : String(error)));
      }
    });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    const register = function () {
      navigator.serviceWorker.register('./sw.js').catch(function (error) {
        console.warn('Service Worker 注册失败：', error);
      });
    };
    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }
  }

  async function init() {
    await TaskDB.purgeOldCompleted(30);
    await load();
    bindEvents();
    setupInstallButton();
    render();
    registerSW();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
