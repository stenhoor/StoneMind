// Assemble the app in dist/site: the app page, the capability page, the page of a panel in a tab of its own, the
// stylesheet, the compiled modules, the file, SGF, rules, goban, history, tree, session and workspace kits' modules,
// the starter set of problems, and verbatim copies of the brand files. The pages load plain ES modules; there is no bundler.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(app, '..', '..');
const site = join(app, 'dist', 'site');

rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
cpSync(join(app, 'src', 'index.html'), join(site, 'index.html'));
cpSync(join(app, 'src', 'app.css'), join(site, 'app.css'));
cpSync(join(app, 'dist', 'js'), join(site, 'js'), { recursive: true });
// The capability page (build plan, step 2) and its worker probe, a classic script copied as is.
mkdirSync(join(site, 'capabilities'), { recursive: true });
cpSync(join(app, 'src', 'capabilities', 'index.html'), join(site, 'capabilities', 'index.html'));
cpSync(join(app, 'src', 'capabilities', 'worker-probe.js'), join(site, 'js', 'capabilities', 'worker-probe.js'));
// A panel in a tab of its own (Milestone 5, step 8).
mkdirSync(join(site, 'tab'), { recursive: true });
cpSync(join(app, 'src', 'tab', 'index.html'), join(site, 'tab', 'index.html'));

// The file kit's compiled modules, which the page's import map names (its sync writer is a worker beside them).
const files = join(repo, 'packages', 'files', 'dist');
mkdirSync(join(site, 'vendor', 'files'), { recursive: true });
for (const f of readdirSync(files)) if (f.endsWith('.js')) cpSync(join(files, f), join(site, 'vendor', 'files', f));

// The engine contract (@stonemind/engine), for the page's import map; and the browser engine
// (@stonemind/engine-webgpu), which only the engine host worker loads. Workers don't take a page's import map, so the
// worker's bare (dynamic) import of the browser engine is rewritten to its copy here.
const copyJs = (from, to) => {
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (entry.isDirectory()) copyJs(join(from, entry.name), join(to, entry.name));
    else if (entry.name.endsWith('.js')) {
      mkdirSync(to, { recursive: true });
      cpSync(join(from, entry.name), join(to, entry.name));
    }
  }
};
copyJs(join(repo, 'packages', 'engine', 'dist'), join(site, 'vendor', 'engine'));
// The SGF kit (Files reads SGF root nodes with it) and the rules kit it imports, both named in the page's import map.
copyJs(join(repo, 'packages', 'sgf', 'dist'), join(site, 'vendor', 'sgf'));
copyJs(join(repo, 'packages', 'rules', 'dist'), join(site, 'vendor', 'rules'));
// The goban kit (the board and its drawing, with its stylesheet) and the history kit, for Files' board preview.
copyJs(join(repo, 'packages', 'goban', 'dist'), join(site, 'vendor', 'goban'));
cpSync(join(repo, 'packages', 'goban', 'styles', 'goban.css'), join(site, 'vendor', 'goban', 'goban.css'));
copyJs(join(repo, 'packages', 'history', 'dist'), join(site, 'vendor', 'history'));
// The tree kit and the session kit (a workspace's game session), for Play's game and the panels.
copyJs(join(repo, 'packages', 'tree', 'dist'), join(site, 'vendor', 'tree'));
cpSync(join(repo, 'packages', 'tree', 'styles', 'tree.css'), join(site, 'vendor', 'tree', 'tree.css'));
copyJs(join(repo, 'packages', 'session', 'dist'), join(site, 'vendor', 'session'));
// The workspace kit (layouts, presets, and <sm-tiles> with its stylesheet), for the desk's workspaces.
copyJs(join(repo, 'packages', 'workspace', 'dist'), join(site, 'vendor', 'workspace'));
cpSync(join(repo, 'packages', 'workspace', 'styles', 'workspace.css'), join(site, 'vendor', 'workspace', 'workspace.css'));
copyJs(join(repo, 'packages', 'engine-webgpu', 'dist'), join(site, 'vendor', 'engine-webgpu'));
const hostWorker = join(site, 'js', 'engines', 'host-worker.js');
const source = readFileSync(hostWorker, 'utf8');
const rewritten = source
  .replace(/import\('@stonemind\/engine-webgpu'\)/g, "import('../../vendor/engine-webgpu/index.js')")
  .replace(/import\('@stonemind\/engine'\)/g, "import('../../vendor/engine/index.js')");
for (const pkg of ['engine-webgpu', 'engine']) {
  if (!rewritten.includes(`import('../../vendor/${pkg}/index.js')`)) throw new Error(`assemble: the engine host worker no longer imports @stonemind/${pkg} as expected`);
}
writeFileSync(hostWorker, rewritten);

// The starter set of problems (Milestone 6, step 6), as its package bundles it: one file the app fetches when the player
// adds the set to Files. It keeps its own licence, CC BY-NC-SA 4.0, which goes with it as starter/LICENSE.
mkdirSync(join(site, 'starter'), { recursive: true });
const starter = join(repo, 'packages', 'problems-gogameguru');
cpSync(join(starter, 'dist', 'set.json'), join(site, 'starter', 'gogameguru.json'));
cpSync(join(starter, 'LICENSE'), join(site, 'starter', 'LICENSE'));

const brand = join(repo, 'packages', 'brand');
cpSync(join(brand, 'tokens', 'tokens.css'), join(site, 'brand', 'tokens.css'));
cpSync(join(brand, 'styles', 'components.css'), join(site, 'brand', 'components.css'));
cpSync(join(brand, 'logos'), join(site, 'brand', 'logos'), { recursive: true });
cpSync(join(brand, 'fonts'), join(site, 'brand', 'fonts'), { recursive: true });
console.log(`assembled ${site}`);
