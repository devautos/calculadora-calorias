'use strict';
// Service worker: guarda só os arquivos da própria página (uso offline e instalação).
var CACHE = 'calculadora-calorias-v2';
var ARQUIVOS = [
  './',
  './index.html',
  './comum.js',
  './manifest.webmanifest',
  './pc/',
  './pc/index.html',
  './pc/manifest.webmanifest',
  './mobile/',
  './mobile/index.html',
  './mobile/manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(ARQUIVOS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (chaves) {
      return Promise.all(chaves.map(function (chave) {
        return chave === CACHE ? null : caches.delete(chave);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // nada externo entra no cache
  event.respondWith(
    caches.match(event.request).then(function (cacheado) {
      var rede = fetch(event.request).then(function (resposta) {
        if (resposta && resposta.ok) {
          var copia = resposta.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copia); });
        }
        return resposta;
      }).catch(function () { return cacheado; });
      return cacheado || rede;
    })
  );
});
