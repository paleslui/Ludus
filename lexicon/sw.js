/* sw.js — offline shell + daily notification.
 * Bump CACHE when you change any cached file so clients pick it up. */
importScripts('js/engine.js', 'js/idb.js');

var CACHE = 'vocab-v1';
var SHELL = [
  './',
  'index.html',
  'css/style.css',
  'js/engine.js',
  'js/idb.js',
  'js/app.js',
  'data/words.json',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Cache-first for the shell; network fallback keeps words.json fresh when online.
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      var net = fetch(e.request).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});

// Daily background check (Chromium, installed PWA). Best-effort by design.
self.addEventListener('periodicsync', function (e) {
  if (e.tag === 'daily-word') e.waitUntil(maybeNotify());
});

function maybeNotify() {
  return Promise.all([
    fetch('data/words.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return null; }),
    self.VocabIDB ? self.VocabIDB.get('config').catch(function () { return null; }) : Promise.resolve(null)
  ]).then(function (res) {
    var data = res[0], cfg = res[1] || {};
    if (!data || cfg.notif === false) return;
    var todayKey = self.VocabEngine.dateKey();
    if (cfg.lastCompleted === todayKey) return; // already studied today — stay quiet

    var picks = self.VocabEngine.pickForDay(data, self.VocabEngine.dayNumber());
    var body = (data.languages || []).map(function (l) {
      return l.toUpperCase() + ' ' + (picks[l] ? picks[l].w : '');
    }).join('  \u00b7  ');

    return self.registration.showNotification('Today\u2019s words', {
      body: body,
      tag: 'vocab-daily',
      renotify: true,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: { url: './' }
    });
  });
}

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ('focus' in list[i]) return list[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
