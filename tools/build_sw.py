"""Scrive sw.js con l'elenco di tutti i file dell'app da tenere offline.
Uso: python3 -I build_sw.py <cartella_app>"""
import hashlib
import os
import sys

ROOT = sys.argv[1]
SKIP_DIRS = {"tools", ".git", "node_modules"}
SKIP_FILES = {"sw.js", "README.md", "foglio.json", "icon.svg"}

files, h = [], hashlib.sha1()
for d, dirs, names in os.walk(ROOT):
    dirs[:] = sorted(x for x in dirs if x not in SKIP_DIRS)
    for n in sorted(names):
        if n in SKIP_FILES or n.startswith("."):
            continue
        rel = os.path.relpath(os.path.join(d, n), ROOT).replace(os.sep, "/")
        files.append("./" + rel)
        h.update(rel.encode())
        h.update(open(os.path.join(d, n), "rb").read())
version = h.hexdigest()[:10]
files.insert(0, "./")

sw = f"""// Generato da tools/build_sw.py: non modificare a mano.
const CACHE = 'dressup-{version}';
const FILES = {files!r};

self.addEventListener('install', event => {{
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
}});

self.addEventListener('activate', event => {{
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('dressup-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
}});

// Prima la copia salvata (funziona anche senza internet), poi la rete.
self.addEventListener('fetch', event => {{
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, {{ ignoreSearch: true }}).then(hit => hit || fetch(req).then(res => {{
      if (res.ok) {{
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }}
      return res;
    }}).catch(() => caches.match('./index.html')))
  );
}});
"""
sw = sw.replace("'", "'")
open(os.path.join(ROOT, "sw.js"), "w").write(sw)
print(f"sw.js: {len(files)} file, cache {version}")
