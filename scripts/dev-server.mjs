import { createServer } from 'vite';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GAME_NAME, GAME_SLUG } from '../src/core/identity.ts';
import { randomBytes } from 'node:crypto';

// Development tooling only. A private token lets VS Code stop exactly the server
// it started without killing another process that happens to own port 5173.
const stateFile = path.resolve('.tools/dev-server.json');
const shutdownPath = `/__${GAME_SLUG}_dev_stop`;
const shutdownHeader = `x-${GAME_SLUG}-dev-token`;
if (process.argv.includes('--stop')) {
  try {
    const state = JSON.parse(await fs.readFile(stateFile, 'utf8'));
    const response = await fetch(`http://127.0.0.1:5173${shutdownPath}`, {
      method: 'POST', headers: { [shutdownHeader]: state.token },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw Error(`Server refused shutdown (${response.status})`);
    console.log(`Stopped ${GAME_NAME} dev server.`);
  } catch (error) {
    console.log(`No managed dev server stopped: ${error.message}`);
  }
} else {
  const token = randomBytes(24).toString('hex');
  const server = await createServer({
    plugins: [{
      name: `${GAME_SLUG}-development-lifecycle`,
      configureServer(vite) {
        // Install before Vite's SPA fallback/404 handlers, including restarts.
        vite.middlewares.use(shutdownPath, (request, response, next) => {
          if (request.method !== 'POST' || request.headers[shutdownHeader] !== token) return next();
          response.end('Stopping');
          setImmediate(() => stop().then(() => process.exit(0)));
        });
      },
    }],
  });
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    await server.close();
    try {
      const state = JSON.parse(await fs.readFile(stateFile, 'utf8'));
      if (state.token === token) await fs.unlink(stateFile);
    } catch { /* Another server's state is never removed. */ }
  }
  process.once('SIGINT', () => stop().then(() => process.exit(0)));
  process.once('SIGTERM', () => stop().then(() => process.exit(0)));
  await server.listen(); // strictPort refuses occupied/stale listeners.
  await fs.mkdir(path.dirname(stateFile), { recursive: true });
  await fs.writeFile(stateFile, JSON.stringify({ token, pid: process.pid }));
  console.log(`${GAME_NAME} development server ready`);
  server.printUrls();
}
