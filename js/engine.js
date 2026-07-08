/* engine.js — pure, dependency-free day-selection logic.
 * Loaded both in the page (<script>) and the service worker (importScripts),
 * so the notification and the on-screen card always resolve to the same word.
 * No DOM, no window references — uses the global object only. */
(function (global) {
  'use strict';

  // Integer day index from a date, based on its LOCAL calendar day.
  // Using local Y/M/D avoids the word flipping at UTC midnight instead of yours.
  function dayNumber(date) {
    date = date || new Date();
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  }

  // 'YYYY-MM-DD' for the local day — used as the "have I done today?" key.
  function dateKey(date) {
    date = date || new Date();
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  // Small deterministic PRNG (mulberry32) seeded from a string.
  function seedFrom(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Deterministic Fisher–Yates permutation of [0..n-1] for a given seed.
  function permutation(n, seedStr) {
    var idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    var rnd = mulberry32(seedFrom(seedStr));
    for (var j = n - 1; j > 0; j--) {
      var k = Math.floor(rnd() * (j + 1));
      var tmp = idx[j]; idx[j] = idx[k]; idx[k] = tmp;
    }
    return idx;
  }

  // Pick this language's word for a given day. Each full pass through the bank
  // reshuffles, so you see every word once before any repeat, and the order
  // differs each cycle. Languages are seeded separately so they don't march in lockstep.
  function pickIndex(lang, bankLength, dayNum) {
    if (bankLength <= 0) return 0;
    var cycle = Math.floor(dayNum / bankLength);
    var within = ((dayNum % bankLength) + bankLength) % bankLength;
    var perm = permutation(bankLength, lang + '#' + cycle);
    return perm[within];
  }

  // Resolve the full set of today's entries from the loaded word data.
  function pickForDay(data, dayNum) {
    var out = {};
    (data.languages || []).forEach(function (lang) {
      var bank = (data.entries && data.entries[lang]) || [];
      if (!bank.length) return;
      var entry = bank[pickIndex(lang, bank.length, dayNum)];
      out[lang] = Object.assign({ lang: lang }, entry);
    });
    return out;
  }

  global.VocabEngine = {
    dayNumber: dayNumber,
    dateKey: dateKey,
    pickIndex: pickIndex,
    pickForDay: pickForDay
  };
})(typeof self !== 'undefined' ? self : this);
