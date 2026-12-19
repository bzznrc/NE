import fs from 'node:fs';
import { protectPage } from './login.mjs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseMasterScript, scriptSourceHash } from './script-source.mjs';
import { applyIdentity } from '../src/core/identity.ts';

const require = createRequire(import.meta.url);
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Relative TypeScript modules and the single master YAML, without a second game. */
export function bundle(entry) {
  const modules = new Map();

  function visit(file) {
    const id = path.relative(root, file).replaceAll('\\', '/');
    if (modules.has(id)) return id;
    modules.set(id, '');
    const source = fs.readFileSync(file, 'utf8');

    if (file.endsWith('.yaml')) {
      modules.set(id, `exports.default=${JSON.stringify(parseMasterScript(source, file))};exports.sourceHash=${JSON.stringify(scriptSourceHash(source))};`);
      return id;
    }

    let code = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, strict: true },
    }).outputText;
    code = code.replace(/require\(["']([^"']+)["']\)/g, (_match, importPath) => {
      if (!importPath.startsWith('.')) throw new Error(`Portable build cannot bundle ${importPath}`);
      const filename = importPath.endsWith('.yaml') ? importPath : importPath + '.ts';
      const dependency = visit(path.resolve(path.dirname(file), filename));
      return `__require(${JSON.stringify(dependency)})`;
    });
    modules.set(id, code);
    return id;
  }

  const entryId = visit(path.resolve(root, entry));
  const definitions = [...modules].map(([id, code]) =>
    `${JSON.stringify(id)}:function(module,exports,__require){\n${code}\n}`).join(',\n');
  return `(function(){'use strict';const modules={${definitions}};const cache={};function __require(id){if(cache[id])return cache[id].exports;const module=cache[id]={exports:{}};modules[id](module,module.exports,__require);return module.exports;}return __require(${JSON.stringify(entryId)});})()`;
}

/** The same HTML shell as Vite, with local assets and the shared standalone host. */
function portableParts() {
  const { assets: assetPaths } = vm.runInNewContext(bundle('src/content/scenes.ts'));
  const assets = Object.fromEntries(Object.entries(assetPaths).map(([id, file]) => {
    const mime = file.endsWith('.webp') ? 'image/webp' : file.endsWith('.png') ? 'image/png' : null;
    if (!mime) throw new Error(`Unsupported runtime image format: ${file}`);
    return [id, `data:${mime};base64,` + fs.readFileSync(path.join(root, 'public', file)).toString('base64')];
  }));
  const code = bundle('src/platform/standalone.ts').replaceAll('</script', '<\\/script');
  const stylesheet = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8').trimStart();
  const template = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const rootElement = '<div id="game-root"></div>';
  const entryScript = '<script type="module" src="/src/main.ts"></script>';
  if (!template.includes(rootElement) || !template.includes(entryScript)) {
    throw new Error('The shared HTML shell must contain its game root and developer entry.');
  }
  const shell = applyIdentity(template)
    .replace('</head>', () => `<style>${stylesheet}</style></head>`)
    .replace(rootElement, '<div id="game-root"><canvas id="game" width="1672" height="941"></canvas></div>');
  return { shell, entryScript, program: `window.NE_ASSETS=${JSON.stringify(assets)};${code};` };
}

export function protectedGame(format) {
  return protectPage(portableParts(), format, bundle);
}

export async function buildPortable() {
  const { html } = await protectedGame('portable');
  const file = path.join(root, 'preview/PLAY.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return { file, bytes: Buffer.byteLength(html) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { bytes } = await buildPortable();
  console.log(`Built preview/PLAY.html (${(bytes / 1024 / 1024).toFixed(2)} MiB). Self-contained, offline.`);
}
