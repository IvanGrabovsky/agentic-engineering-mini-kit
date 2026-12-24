// Shared test plumbing: point every suite at the fixture tree, and start the app on a free port.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
export const fixtureHome = join(repoRoot, 'fixtures', 'claude-home');

// Tests must never inherit a caller's personal Claude directory.
process.env.CLAUDE_HOME = fixtureHome;

export async function startServer() {
  const { app } = await import('../server.js');
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    get: (path, options = {}) => new Promise((resolve, reject) => {
      const url = new URL(base + path);
      const request = http.request(url, {
        method: options.method || 'GET',
        headers: options.headers,
      }, (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          resolve({
            status: response.statusCode,
            text: async () => body,
            json: async () => JSON.parse(body),
          });
        });
      });
      request.on('error', reject);
      request.end();
    }),
    json: async (path) => (await fetch(base + path)).json(),
    text: async (path) => (await fetch(base + path)).text(),
    close: () => new Promise((r) => server.close(r)),
  };
}
