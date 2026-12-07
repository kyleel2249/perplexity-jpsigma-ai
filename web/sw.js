const C="hub-v1",A=["./","index.html","app.js","style.css"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A))));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||e.request.url.includes("/api/"))return;
e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))});