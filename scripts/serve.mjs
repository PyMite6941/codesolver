// Local web server: npm start, then open http://localhost:8000/
// Sends the same redirect and security headers as Vercel, so a blocked file shows up here first.
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) =>
  [key, value.replace('; upgrade-insecure-requests', '')])); // there is no https on localhost
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.gz': 'application/gzip',
};
const port = Number(process.env.PORT) || 8000;

createServer((req, res) => {
  const fail = (code) => res.writeHead(code, headers).end(String(code));
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { return fail(400); }
  const redirect = config.redirects.find((r) => r.source === path);
  if (redirect) return res.writeHead(307, { location: redirect.destination }).end();
  const file = resolve(root, `.${path}`, path.endsWith('/') ? 'index.html' : '');
  // Stay inside the project, and never serve hidden files such as .git or .env.
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || /(^|[\\/])\./.test(file.slice(root.length))) return fail(404);
  try { if (!statSync(file).isFile()) return fail(404); } catch { return fail(404); }
  res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Code Solver: http://localhost:${port}/`));
