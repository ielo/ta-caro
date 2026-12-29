// Imita a Vercel no computador: arquivos de public/, funções de api/ e os cabeçalhos do vercel.json.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const { headers } = JSON.parse(await readFile(join(raiz, 'vercel.json'), 'utf8'));
const apis = {};
for (const n of ['entrar', 'cadastrar', 'sair', 'dados', 'compra', 'recursos', 'foto']) apis[`/api/${n}`] = (await import(`../api/${n}.js`)).default;

export const servidor = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  for (const h of headers[0].headers) res.setHeader(h.key, h.value);
  if (apis[pathname]) {
    let t = ''; for await (const p of req) t += p;
    try { req.body = t ? JSON.parse(t) : undefined; } catch { req.body = t; }
    return apis[pathname](req, res);
  }
  try {
    const arq = normalize(pathname === '/' ? '/index.html' : pathname);
    const corpo = await readFile(join(raiz, 'public', arq));
    res.setHeader('content-type', TIPOS[extname(arq)] ?? 'application/octet-stream');
    res.end(corpo);
  } catch { res.statusCode = 404; res.end('Não achei.'); }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const porta = process.env.PORT ?? 3000;
  servidor.listen(porta, () => console.log(`http://localhost:${porta}`));
}
