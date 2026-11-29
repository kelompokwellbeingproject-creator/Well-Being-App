'use strict';
// Pengganti Express minimal untuk menjalankan route server di dalam browser (versi demo statis).
function compile(path) {
  const keys = [];
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')).replace(/\/$/, '') + '/?$');
  return { re, keys };
}
function Router() {
  const stack = [];
  function handle(req, res, done) {
    let i = 0;
    const next = (err) => {
      if (res.finished) return;
      const layer = stack[i++];
      if (!layer) return done(err);
      try {
        if (layer.kind === 'use') {
          const p = req.path;
          if (layer.prefix && !(p === layer.prefix || p.startsWith(layer.prefix + '/'))) return next(err);
          const sub = layer.prefix ? p.slice(layer.prefix.length) || '/' : p;
          let j = 0;
          const run = (e) => {
            const fn = layer.fns[j++];
            if (!fn) { req.path = p; return next(e); }
            req.path = sub;
            if (e) { if (fn.length === 4) return fn(e, req, res, run); return run(e); }
            if (fn.length === 4) return run();
            return fn(req, res, run);
          };
          return run(err);
        }
        if (err || layer.method !== req.method) return next(err);
        const m = req.path.match(layer.re);
        if (!m) return next();
        req.params = Object.fromEntries(layer.keys.map((k, n) => [k, decodeURIComponent(m[n + 1])]));
        let j = 0;
        const run = (e) => { if (e) return next(e); const fn = layer.fns[j++]; if (!fn) return next(); return fn(req, res, run); };
        return run();
      } catch (e) { return next(e); }
    };
    next();
  }
  const r = (req, res, next) => handle(req, res, next);
  r.use = (a, ...fns) => { if (typeof a === 'string') stack.push({ kind: 'use', prefix: a.replace(/\/$/, ''), fns }); else stack.push({ kind: 'use', prefix: '', fns: [a, ...fns] }); return r; };
  for (const m of ['get', 'post', 'put', 'delete']) r[m] = (path, ...fns) => { stack.push({ kind: 'route', method: m.toUpperCase(), ...compile(path), fns }); return r; };
  r.handle = handle;
  return r;
}
module.exports = { Router };
