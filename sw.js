/* 任务板 Service Worker：静态缓存 + Windows 小组件生命周期。 */
importScripts('./db.js');

const CACHE_NAME = 'taskboard-v4';
const WIDGET_TAG = 'taskboard';

const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './db.js',
  './manifest.json',
  './widgets/taskboard.json',
  './widgets/data.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-48.png',
  './icons/icon-96.png',
  './icons/icon-128.png',
  './icons/icon-256.png',
  './icons/icon-maskable-512.png',
  './icons/icon-180.png',
  './icons/app-preview.png',
  './icons/widget-preview.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      if (key !== CACHE_NAME) return caches.delete(key);
    }));
    await self.clients.claim();
    await updateAllWidgets();
  })());
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  event.respondWith((async function () {
    const sameOrigin = new URL(event.request.url).origin === self.location.origin;
    /* 同源资源走网络优先：线上修复能立刻生效，断网时回退缓存。 */
    try {
      const response = await fetch(event.request);
      if (response.ok && sameOrigin) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { return cache.put(event.request, copy); }).catch(function () {});
      }
      return response;
    } catch (error) {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      const fallback = await caches.match('./index.html');
      if (fallback) return fallback;
      throw error;
    }
  })());
});

function hasWidgetsApi() {
  return !!(self.widgets && typeof self.widgets.getByTag === 'function');
}

self.addEventListener('widgetinstall', function (event) {
  event.waitUntil(renderWidget(event.widget));
});

self.addEventListener('widgetresume', function (event) {
  event.waitUntil(renderWidget(event.widget));
});

self.addEventListener('widgetuninstall', function () {
  /* 卸载后无需清理本地任务数据。 */
});

self.addEventListener('widgetclick', function (event) {
  event.waitUntil(handleWidgetClick(event));
});

self.addEventListener('message', function (event) {
  if (!event.data || event.data.type !== 'tasks-changed') return;
  const work = updateAllWidgets();
  if (event.waitUntil) event.waitUntil(work);
});

async function getWidget() {
  if (!hasWidgetsApi()) return null;
  try {
    return await self.widgets.getByTag(WIDGET_TAG);
  } catch (error) {
    console.warn('读取小组件实例失败：', error);
    return null;
  }
}

async function getTemplate() {
  const cached = await caches.match('./widgets/taskboard.json');
  if (cached) return cached.text();
  const response = await fetch('./widgets/taskboard.json', { cache: 'no-store' });
  return response.text();
}

async function buildWidgetData() {
  await TaskDB.purgeOldCompleted(30);
  const tasks = await TaskDB.getAll();
  const active = TaskDB.sortActive(tasks.filter(function (task) { return !task.done; }));
  const done = TaskDB.sortDone(tasks.filter(function (task) { return task.done; }));
  const total = tasks.length;
  const doneCount = done.length;
  const activeCount = active.length;

  const data = {
    total: total,
    doneCount: doneCount,
    activeCount: activeCount,
    progress: total ? Math.round((doneCount / total) * 100) : 0,
    isEmpty: activeCount === 0,
    hasNext: activeCount > 0,
    nextTitle: active[0] ? active[0].title : '暂无任务',
    nextMeta: active[0] ? TaskDB.dueState(active[0].due).label : '添加第一条任务',
    openUrl: self.registration.scope
  };

  for (let i = 0; i < 8; i += 1) {
    const task = active[i];
    data['has' + (i + 1)] = !!task;
    data['task' + (i + 1) + 'Id'] = task ? task.id : '';
    data['task' + (i + 1) + 'Title'] = task ? task.title : '';
    data['task' + (i + 1) + 'Meta'] = task ? TaskDB.dueState(task.due).label : '';
    data['task' + (i + 1) + 'Priority'] = task ? TaskDB.priorityLabel(task.priority) : '';
  }

  for (let i = 0; i < 3; i += 1) {
    const task = done[i];
    data['hasDone' + (i + 1)] = !!task;
    data['done' + (i + 1) + 'Id'] = task ? task.id : '';
    data['done' + (i + 1) + 'Title'] = task ? task.title : '';
  }

  return data;
}

async function renderWidget(widget) {
  if (!widget || !hasWidgetsApi()) return;
  try {
    const template = await getTemplate();
    const data = await buildWidgetData();
    await self.widgets.updateByTag(WIDGET_TAG, {
      template: template,
      data: JSON.stringify(data)
    });
  } catch (error) {
    console.warn('小组件渲染失败：', error);
  }
}

async function updateAllWidgets() {
  const widget = await getWidget();
  if (!widget) return;
  await renderWidget(widget);
}

async function setTaskDone(id, done) {
  const tasks = await TaskDB.getAll();
  const task = tasks.find(function (item) { return item.id === id; });
  if (!task) return;
  task.done = done;
  task.completedAt = done ? Date.now() : null;
  task.updatedAt = Date.now();
  await TaskDB.put(task);
  await updateAllWidgets();
  await notifyClients();
}

async function handleWidgetClick(event) {
  const action = String(event.action || '');
  let match = /^complete:(.+)$/.exec(action);
  if (match) {
    await setTaskDone(match[1], true);
    return;
  }
  match = /^restore:(.+)$/.exec(action);
  if (match) {
    await setTaskDone(match[1], false);
  }
}

async function notifyClients() {
  const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clientList.forEach(function (client) {
    client.postMessage({ type: 'tasks-changed' });
  });
}
