// 每個程式檔都不能用到沒宣告的變數：這種錯語法檢查抓不到，玩到那裡畫面才會定住。
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url), self = fileURLToPath(import.meta.url);
const files = (dir = '') => readdirSync(new URL(dir || './', root), { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'dev' || e.name === 'node_modules' ? [] : files(dir + e.name + '/')) : /\.m?js$/.test(e.name) ? [dir + e.name] : []);

function scan() {
  const acorn = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
  const known = new Set([...Object.getOwnPropertyNames(globalThis), 'undefined', 'arguments', 'window', 'document', 'navigator', 'location', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'addEventListener', 'removeEventListener', 'dispatchEvent',
    'requestAnimationFrame', 'cancelAnimationFrame', 'localStorage', 'sessionStorage', 'Image', 'Audio', 'AudioContext', 'AudioBuffer', 'webkitAudioContext', 'OfflineAudioContext', 'HTMLElement', 'HTMLCanvasElement', 'HTMLImageElement', 'KeyboardEvent', 'MouseEvent', 'PointerEvent',
    'FontFace', 'Path2D', 'OffscreenCanvas', 'ImageBitmap', 'createImageBitmap', 'ImageData', 'matchMedia', 'getComputedStyle', 'history', 'screen', 'alert', 'confirm', 'self', 'visualViewport', 'IntersectionObserver', 'ResizeObserver', 'MutationObserver', 'requestIdleCallback', 'PeriodicWave', 'GPUShaderStage', 'caches', 'indexedDB', 'DOMException', 'scrollTo', 'speechSynthesis', 'WebGL2RenderingContext', 'Element', 'Node', 'PerformanceObserver', 'CSS', 'NodeFilter', 'open', 'close', 'focus', 'parent', 'top', 'isSecureContext', 'outerWidth', 'outerHeight', 'WebGLRenderingContext', 'DOMMatrix', 'DOMPoint', 'print', 'name', 'origin', 'Text', 'Event', 'CustomEvent']);
  const out = [];
  for (const f of files()) {
    const src = readFileSync(new URL(f, root), 'utf8'); let ast;
    try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); } catch (e) { out.push(`${f} 讀不懂 ${e.message}`); continue; }
    const bind = (p, s) => { if (!p) return; switch (p.type) { case 'Identifier': s.add(p.name); break; case 'ObjectPattern': p.properties.forEach(q => bind(q.value || q.argument, s)); break; case 'ArrayPattern': p.elements.forEach(q => bind(q, s)); break; case 'AssignmentPattern': bind(p.left, s); break; case 'RestElement': bind(p.argument, s); } };
    const fn = n => /Function/.test(n.type), kids = n => Object.entries(n).flatMap(([k, v]) => k === 'loc' ? [] : Array.isArray(v) ? v.filter(x => x?.type) : v?.type ? [v] : []);
    const vars = (n, s) => { if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(d => bind(d.id, s)); for (const k of kids(n)) if (!fn(k)) vars(k, s); };
    const lex = (list, s) => { for (let n of list) { if (/^Export(Named|Default)/.test(n.type) && n.declaration) n = n.declaration; if (n.type === 'VariableDeclaration') n.declarations.forEach(d => bind(d.id, s)); else if (/^(Function|Class)Declaration$/.test(n.type) && n.id) s.add(n.id.name); else if (n.type === 'ImportDeclaration') n.specifiers.forEach(q => s.add(q.local.name)); } };
    const seen = new Set();
    const use = (n, sc) => { if (sc.some(s => s.has(n.name)) || known.has(n.name) || seen.has(n.name + n.loc.start.line)) return; seen.add(n.name + n.loc.start.line); out.push(`${f}:${n.loc.start.line} ${n.name}`); };
    const pat = (p, sc) => { if (!p) return; if (p.type === 'ObjectPattern') p.properties.forEach(q => { if (q.computed) go(q.key, sc); pat(q.value || q.argument, sc); }); else if (p.type === 'ArrayPattern') p.elements.forEach(q => pat(q, sc)); else if (p.type === 'AssignmentPattern') { pat(p.left, sc); go(p.right, sc); } else if (p.type === 'RestElement') pat(p.argument, sc); else if (p.type !== 'Identifier') go(p, sc); };
    const go = (n, sc) => {
      if (!n) return;
      switch (n.type) {
        case 'Identifier': return use(n, sc);
        case 'Program': { const s = new Set(); lex(n.body, s); vars(n, s); return n.body.forEach(k => go(k, [s])); }
        case 'ImportDeclaration': case 'ExportAllDeclaration': return;
        case 'ExportNamedDeclaration': if (n.declaration) go(n.declaration, sc); else if (!n.source) n.specifiers.forEach(q => go(q.local, sc)); return;
        case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': { const s = new Set(n.id ? [n.id.name] : []); n.params.forEach(p => bind(p, s)); if (n.body.type === 'BlockStatement') vars(n.body, s); const q = [s, ...sc]; n.params.forEach(p => pat(p, q)); return go(n.body, q); }
        case 'BlockStatement': case 'StaticBlock': { const s = new Set(); lex(n.body, s); return n.body.forEach(k => go(k, [s, ...sc])); }
        case 'SwitchStatement': { const s = new Set(); n.cases.forEach(c => lex(c.consequent, s)); go(n.discriminant, sc); return n.cases.forEach(c => { go(c.test, [s, ...sc]); c.consequent.forEach(k => go(k, [s, ...sc])); }); }
        case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const s = new Set(), i = n.init || n.left; if (i) lex([i], s); return kids(n).forEach(k => go(k, [s, ...sc])); }
        case 'CatchClause': { const s = new Set(); bind(n.param, s); return go(n.body, [s, ...sc]); }
        case 'VariableDeclarator': pat(n.id, sc); return go(n.init, sc);
        case 'MemberExpression': go(n.object, sc); if (n.computed) go(n.property, sc); return;
        case 'Property': case 'PropertyDefinition': case 'MethodDefinition': if (n.computed) go(n.key, sc); return go(n.value, sc);
        case 'LabeledStatement': return go(n.body, sc);
        case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': return;
        case 'UnaryExpression': if (n.operator === 'typeof' && n.argument.type === 'Identifier') return; return go(n.argument, sc);
        case 'ClassDeclaration': case 'ClassExpression': { const s = new Set(n.id ? [n.id.name] : []); go(n.superClass, sc); return go(n.body, [s, ...sc]); }
        default: return kids(n).forEach(k => go(k, sc));
      }
    };
    go(ast, []);
  }
  return out;
}

if (process.env.MECH_SCAN) console.log(JSON.stringify(scan()));
else test('所有程式檔都沒有用到沒宣告的變數', () => {
  const r = spawnSync(process.execPath, ['--expose-internals', self], { env: { ...process.env, MECH_SCAN: '1' }, encoding: 'utf8', maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, r.stderr); assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').at(-1)), []);
});
