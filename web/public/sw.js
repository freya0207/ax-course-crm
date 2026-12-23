// 앱 설치를 위한 최소 서비스 워커. 데이터는 저장하지 않고(항상 인터넷에서 가져옴) 화면 파일만 잠깐 둔다.
const CACHE = "shell-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/icons/icon-192.png"])));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return; // 데이터·구글 로그인은 건드리지 않는다
  e.respondWith(fetch(req).catch(() => caches.match(req).then((r) => r || caches.match("/"))));
});
