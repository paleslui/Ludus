/* app.js — UI, state, and notification wiring. Vanilla JS, no framework. */
(function () {
  'use strict';

  var LS = 'vocab.state.v1';
  var LABELS = { it: 'Italiano', de: 'Deutsch', en: 'English', fr: 'Français' };
  var $ = function (sel, root) { return (root || document).querySelector(sel); };

  var state = loadState();
  var data = null;
  var today = null;      // { it:{}, de:{}, ... }
  var todayKey = VocabEngine.dateKey();

  function loadState() {
    try {
      var s = JSON.parse(localStorage.getItem(LS) || '{}');
      s.notif = !!s.notif;
      if (typeof s.hour !== 'number') s.hour = 20;
      if (typeof s.minute !== 'number') s.minute = 0;
      s.learned = s.learned || {};           // { 'YYYY-MM-DD': true }
      s.streak = s.streak || 0;
      s.lastCompleted = s.lastCompleted || null;
      return s;
    } catch (e) {
      return { notif: false, hour: 20, minute: 0, learned: {}, streak: 0, lastCompleted: null };
    }
  }

  function saveState() {
    localStorage.setItem(LS, JSON.stringify(state));
    mirrorToIDB();
  }

  // Give the service worker what it needs to decide whether to nudge you.
  function mirrorToIDB() {
    if (!window.VocabIDB) return;
    VocabIDB.set('config', {
      notif: state.notif,
      hour: state.hour,
      minute: state.minute,
      lastCompleted: state.lastCompleted
    }).catch(function () {});
  }

  function fmtDate(d) {
    try {
      return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    } catch (e) { return VocabEngine.dateKey(d); }
  }

  // ---- Rendering -----------------------------------------------------------

  function entryCard(e) {
    var card = document.createElement('article');
    card.className = 'entry';
    card.style.setProperty('--accent', 'var(--' + e.lang + ')');

    var head = document.createElement('div');
    head.className = 'entry-head';
    head.innerHTML =
      '<span class="lang">' + LABELS[e.lang] + '</span>' +
      '<span class="pos">' + escapeHtml(e.pos || '') + '</span>';

    var word = document.createElement('h2');
    word.className = 'word';
    word.textContent = e.w;
    word.setAttribute('lang', e.lang);

    var def = document.createElement('p');
    def.className = 'def';
    def.setAttribute('lang', e.lang);
    def.textContent = e.def;

    var ex = document.createElement('p');
    ex.className = 'ex';
    ex.setAttribute('lang', e.lang);
    ex.textContent = e.ex;

    var tr = document.createElement('dl');
    tr.className = 'tr';
    Object.keys(e.tr || {}).forEach(function (k) {
      var dt = document.createElement('dt'); dt.textContent = k.toUpperCase();
      var dd = document.createElement('dd'); dd.textContent = e.tr[k]; dd.setAttribute('lang', k);
      tr.appendChild(dt); tr.appendChild(dd);
    });

    card.appendChild(head);
    card.appendChild(word);
    card.appendChild(def);
    card.appendChild(ex);
    card.appendChild(tr);
    return card;
  }

  function render() {
    var host = $('#entries');
    host.innerHTML = '';
    (data.languages || []).forEach(function (lang) {
      if (today[lang]) host.appendChild(entryCard(today[lang]));
    });

    $('#date').textContent = fmtDate(new Date());
    $('#streak').textContent = state.streak > 0 ? (state.streak + '-day streak') : 'No streak yet';

    var done = !!state.learned[todayKey];
    var btn = $('#done-btn');
    btn.textContent = done ? 'Learned today \u2713' : 'Got it \u2014 mark today learned';
    btn.classList.toggle('is-done', done);
    btn.disabled = done;
    $('#status').textContent = done
      ? 'Nicely done. Come back tomorrow for four new words.'
      : '';
  }

  function markLearned() {
    if (state.learned[todayKey]) return;
    state.learned[todayKey] = true;
    // Streak: increment if yesterday was completed, else reset to 1.
    var y = new Date(); y.setDate(y.getDate() - 1);
    var yKey = VocabEngine.dateKey(y);
    state.streak = (state.lastCompleted === yKey || state.lastCompleted === todayKey)
      ? (state.streak || 0) + (state.lastCompleted === todayKey ? 0 : 1)
      : 1;
    state.lastCompleted = todayKey;
    saveState();
    render();
  }

  // ---- Notifications -------------------------------------------------------

  function updateNotifUI() {
    var supported = ('Notification' in window);
    var toggle = $('#notif-toggle');
    var note = $('#notif-note');
    toggle.checked = state.notif && supported && Notification.permission === 'granted';
    if (!supported) {
      toggle.disabled = true;
      note.textContent = 'This browser does not support notifications.';
    } else if (Notification.permission === 'denied') {
      toggle.disabled = true;
      note.textContent = 'Notifications are blocked for this site. Re-enable them in your browser\u2019s site settings, then reload.';
    } else {
      toggle.disabled = false;
      note.textContent = state.notif
        ? 'A daily word will arrive around your chosen time. Timing is approximate on a website \u2014 see the README if you want it exact.'
        : 'Get one push a day with the day\u2019s words, plus a nudge if you haven\u2019t studied yet.';
    }
  }

  function enableNotifications() {
    if (!('Notification' in window)) return;
    Notification.requestPermission().then(function (perm) {
      if (perm === 'granted') {
        state.notif = true; saveState();
        registerPeriodicSync();
      } else {
        state.notif = false; saveState();
        $('#notif-toggle').checked = false;
      }
      updateNotifUI();
    });
  }

  function registerPeriodicSync() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then(function (reg) {
      if (!('periodicSync' in reg)) return; // Chromium-only; app still works without it
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: 'periodic-background-sync' }).then(function (st) {
          if (st.state === 'granted') {
            reg.periodicSync.register('daily-word', { minInterval: 12 * 60 * 60 * 1000 })
              .catch(function () {});
          }
        }).catch(function () {});
      }
    });
  }

  // Fire a notification right now, from the page, using today's words.
  function testNotification() {
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      enableNotifications(); return;
    }
    navigator.serviceWorker.ready.then(function (reg) {
      var body = (data.languages || []).map(function (l) {
        return l.toUpperCase() + ' ' + (today[l] ? today[l].w : '');
      }).join('  \u00b7  ');
      reg.showNotification('Today\u2019s words', {
        body: body,
        tag: 'vocab-daily',
        icon: 'icons/icon-192.png',
        badge: 'icons/icon-192.png',
        data: { url: './' }
      });
    });
  }

  // ---- Boot ----------------------------------------------------------------

  function bindEvents() {
    $('#done-btn').addEventListener('click', markLearned);
    $('#settings-btn').addEventListener('click', function () {
      var p = $('#settings'); var open = p.hasAttribute('hidden');
      if (open) p.removeAttribute('hidden'); else p.setAttribute('hidden', '');
      this.setAttribute('aria-expanded', String(open));
    });
    $('#notif-toggle').addEventListener('change', function () {
      if (this.checked) enableNotifications();
      else { state.notif = false; saveState(); updateNotifUI(); }
    });
    $('#test-btn').addEventListener('click', testNotification);

    var hour = $('#hour');
    for (var h = 0; h < 24; h++) {
      var o = document.createElement('option');
      o.value = h; o.textContent = String(h).padStart(2, '0') + ':00';
      hour.appendChild(o);
    }
    hour.value = state.hour;
    hour.addEventListener('change', function () {
      state.hour = parseInt(this.value, 10) || 0; saveState();
    });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then(function () {
      if (state.notif && Notification.permission === 'granted') registerPeriodicSync();
    }).catch(function () {});
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  fetch('data/words.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (json) {
      data = json;
      today = VocabEngine.pickForDay(data, VocabEngine.dayNumber());
      bindEvents();
      updateNotifUI();
      render();
      registerSW();
      mirrorToIDB();
    })
    .catch(function () {
      $('#entries').innerHTML =
        '<p class="error">Could not load the word list. If you just deployed, give it a moment and reload.</p>';
    });
})();
