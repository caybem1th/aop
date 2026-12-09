const fromScope = value => new URL(value.replace(/^\/+/, ''), self.registration.scope);
importScripts(fromScope('__CONTROLLER_SW__').href);

const VIRTUAL_PREFIX = fromScope('__PREFIX__').pathname;
const VIRTUAL_WASM = '__VIRTUAL_WASM__';
const STATIC_WASM = fromScope('__STATIC_WASM__').pathname;

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

addEventListener('fetch', e => {
  const requestUrl = new URL(e.request.url);
  const requestPath = requestUrl.pathname;
  if (requestPath.startsWith(VIRTUAL_PREFIX) && requestPath.endsWith(`/${VIRTUAL_WASM}`)) {
    e.respondWith(
      (async () => {
        if (!self.__wasmPayload) {
          const res = await fetch(STATIC_WASM);
          if (!res.ok) return new Response('', { status: res.status });
          const bytes = new Uint8Array(await res.arrayBuffer());
          let bin = '';
          const step = 0x8000;
          for (let i = 0; i < bytes.length; i += step) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
          }
          self.__wasmPayload = `self.WASM = '${btoa(bin)}';`;
        }
        return new Response(self.__wasmPayload, {
          status: 200,
          headers: {
            'content-type': 'application/javascript; charset=utf-8',
            'cache-control': 'no-store',
          },
        });
      })()
    );
    return;
  }
  const internal =
    requestUrl.origin === self.location.origin && !requestPath.startsWith(VIRTUAL_PREFIX);
  if (!internal && $scramjetController.shouldRoute(e)) {
    e.respondWith($scramjetController.route(e));
  }
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});
