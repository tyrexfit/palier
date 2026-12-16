// Tests des écrans : ouvre tests/ui.html dans Chrome sans fenêtre, qui charge l'app et clique dedans.
// Aucune dépendance : Chrome et Python (serveur local) suffisent. Ignoré si Chrome n'est pas installé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFile } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));

test('écrans de l’app', { skip: !CHROME && 'Chrome introuvable', timeout: 120000 }, async () => {
  const port = 8400 + Math.floor(Math.random() * 500);
  const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  const prof = mkdtempSync(join(tmpdir(), 'dinokal-ui-'));
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/tests/ui.html`); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const { stdout, stderr } = await new Promise((ok, ko) => execFile(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${prof}`,
      '--enable-logging=stderr', '--v=0', '--virtual-time-budget=90000', '--window-size=420,900', '--dump-dom', `http://127.0.0.1:${port}/tests/ui.html`],
      { maxBuffer: 1 << 26, timeout: 110000 }, (e, so, se) => e && !so ? ko(e) : ok({ stdout: so, stderr: se })));
    const m = stdout.match(/<pre id="out">([\s\S]*?)<\/pre>/);
    assert.ok(m && m[1], 'la page de test n’a pas fini');
    const res = JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
    const load = [...stderr.matchAll(/CONSOLE.*?"(Uncaught[^"]*)"/g)].map(x => x[1]);
    const bad = res.filter(r => !r.ok).map(r => `${r.name} : ${r.err}`).concat(load.map(x => 'console : ' + x));
    for (const r of res) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ' — ' + r.err}`);
    assert.deepEqual(bad, []);
    assert.ok(res.length >= 6, 'tous les scénarios ont tourné');
  } finally { srv.kill(); rmSync(prof, { recursive: true, force: true }); }
});
