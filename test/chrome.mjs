import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
export const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
export async function open(name, o = {}) {
  const dir = mkdtempSync(path.join(process.env.TMP_DIR || os.tmpdir(), 'twinwake-')),
    [w, h] = (o.size || '1600x900').split('x').map(Number);
  const p = spawn(
    process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    [
      '--headless=new',
      '--user-data-dir=' + dir,
      '--remote-debugging-port=0',
      '--no-first-run',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      `--window-size=${w},${h}`,
      '--use-angle=d3d11',
      '--enable-gpu',
      ...(o.flags || []),
      'about:blank',
    ],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const u = await new Promise((r, j) => {
    let b = '';
    p.stderr.on('data', (d) => {
      b += d;
      const m = b.match(/ws:\/\/[^\s]+/);
      if (m) r(m[0]);
    });
    setTimeout(() => j(new Error('no chrome')), 15000);
  });
  const t = (await (await fetch(`http://127.0.0.1:${new URL(u).port}/json`)).json()).find(
      (t) => t.type === 'page',
    ),
    ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const W = new Map(),
    lines = [],
    hear = new Set(),
    t0 = Date.now(),
    put = (s) => {
      const l = ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' ' + s;
      lines.push(l);
      for (const f of hear) f(s, l);
    };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      W.get(m.id)?.(m.result);
      W.delete(m.id);
    } else if (m.method === 'Runtime.exceptionThrown')
      put(
        'EXCEPTION ' +
          (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(
            0,
            900,
          ),
      );
    else if (m.method === 'Runtime.consoleAPICalled')
      put(
        (['error', 'warning'].includes(m.params.type) ? m.params.type.toUpperCase() + ' ' : '') +
          m.params.args
            .map((a) => a.value ?? a.description ?? '')
            .join(' ')
            .slice(0, 1500),
      );
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')
      put('LOG ' + m.params.entry.text.slice(0, 400));
  };
  const cmd = (method, params = {}) =>
    new Promise((r) => {
      W.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const ev = async (x) => {
    const r = await cmd('Runtime.evaluate', {
      expression: x,
      awaitPromise: true,
      returnByValue: true,
      replMode: true,
    });
    return r?.exceptionDetails
      ? 'THROW ' + String(r.exceptionDetails.exception?.description).slice(0, 400)
      : r?.result?.value;
  };
  const until = (re, s) =>
    new Promise((r, j) => {
      re = new RegExp(re);
      const old = lines.find((l) => re.test(l));
      if (old) return r(old);
      const f = (m, l) => {
          if (re.test(m)) {
            hear.delete(f);
            clearTimeout(tm);
            r(l);
          }
        },
        tm = setTimeout(() => {
          hear.delete(f);
          j(new Error(name + ': never saw ' + re));
        }, s * 1000);
      hear.add(f);
    });
  const shot = async (f) => {
    const d = await cmd('Page.captureScreenshot', {
      format: f.endsWith('png') ? 'png' : 'jpeg',
      quality: f.endsWith('png') ? undefined : 90,
    });
    writeFileSync(f, Buffer.from(d.data, 'base64'));
  };
  const key = async (code, k, vk, ms = 60, down = true, up = true) => {
    if (down)
      await cmd('Input.dispatchKeyEvent', {
        type: 'keyDown',
        code,
        key: k,
        windowsVirtualKeyCode: vk,
        nativeVirtualKeyCode: vk,
      });
    if (down && up) await wait(ms / 1000);
    if (up)
      await cmd('Input.dispatchKeyEvent', {
        type: 'keyUp',
        code,
        key: k,
        windowsVirtualKeyCode: vk,
        nativeVirtualKeyCode: vk,
      });
  };
  const click = async (x, y) => {
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await cmd('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: type === 'mouseMoved' ? 'none' : 'left',
        clickCount: 1,
      });
      await wait(0.05);
    }
  };
  await cmd('Runtime.enable');
  await cmd('Page.enable');
  await cmd('Log.enable');
  await cmd('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
  return {
    name,
    cmd,
    ev,
    until,
    shot,
    key,
    click,
    lines,
    hear,
    go: (url) => cmd('Page.navigate', { url }),
    async close() {
      try {
        ws.close();
      } catch {}
      p.kill();
      await wait(0.6);
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 });
      } catch {}
    },
  };
}
