/* NameSince service worker. build.mjs copies this file to /sw.js and fills in the version.
   Same-origin GET only: googletagmanager, analytics and Google Fonts requests are never touched or cached.
   HTML navigations: network first, cached copy if offline, else /offline/.
   /assets/* and /data/*.json: stale while revalidate. Old caches are deleted on activate. */
'use strict';
var VERSION = '__NS_VERSION__';
var SHELL = 'ns-shell-' + VERSION;
var PAGES = 'ns-pages-' + VERSION;
var FILES = 'ns-files-' + VERSION;
var OFFLINE = '/offline/';
var PRECACHE = ['/', OFFLINE, '/assets/style.css', '/assets/app.js', '/assets/icons/favicon-32.png', '/assets/manifest.webmanifest'];
var LIMITS = {};
LIMITS[PAGES] = 60;
LIMITS[FILES] = 150;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) {
    return c.addAll(PRECACHE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf('ns-') === 0 && k !== SHELL && k !== PAGES && k !== FILES;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function trim(name) {
  var max = LIMITS[name];
  if (!max) return;
  caches.open(name).then(function (c) {
    return c.keys().then(function (keys) {
      var extra = keys.length - max;
      for (var i = 0; i < extra; i++) c.delete(keys[i]);
    });
  }).catch(function () {});
}

// Precached files are refreshed in the shell cache itself, so caches.match never finds an older copy first.
function bucket(path, name) { return PRECACHE.indexOf(path) !== -1 ? SHELL : name; }

function put(name, req, res) {
  if (!res || !res.ok || res.redirected || res.type !== 'basic') return;
  var copy = res.clone();
  caches.open(name).then(function (c) { return c.put(req, copy); }).then(function () { trim(name); }).catch(function () {});
}

function page(e) {
  var req = e.request;
  return fetch(req).then(function (res) {
    var path = new URL(req.url).pathname;
    put(bucket(path, PAGES), new Request(path), res);
    return res;
  }).catch(function () {
    var path = new URL(req.url).pathname;
    return caches.match(path, { ignoreSearch: true }).then(function (hit) {
      return hit || caches.match(OFFLINE);
    }).then(function (hit) {
      return hit || new Response('<!DOCTYPE html><meta charset="utf-8"><title>Offline | NameSince</title><p>You are offline. Connect to the internet and try again.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    });
  });
}

function file(e) {
  var req = e.request;
  return caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (res) { put(bucket(new URL(req.url).pathname, FILES), req, res); return res; });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(page(e)); return; }
  if (url.pathname.indexOf('/assets/') === 0 || (url.pathname.indexOf('/data/') === 0 && /\.json$/.test(url.pathname))) {
    e.respondWith(file(e));
  }
});
