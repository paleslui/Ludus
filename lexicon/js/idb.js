/* idb.js — tiny IndexedDB key/value store.
 * The service worker can't read localStorage, so the page mirrors the bits the
 * worker needs (reminder settings + last-completed day) into IndexedDB here. */
(function (global) {
  'use strict';
  var DB = 'vocab', STORE = 'kv', VER = 1;

  function open() {
    return new Promise(function (resolve, reject) {
      var req = global.indexedDB.open(DB, VER);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbGet(key) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly');
        var r = tx.objectStore(STORE).get(key);
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }

  function idbSet(key, val) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(val, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  global.VocabIDB = { get: idbGet, set: idbSet };
})(typeof self !== 'undefined' ? self : this);
