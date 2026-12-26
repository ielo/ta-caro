import test, { before, after } from 'node:test'; import assert from 'node:assert/strict';
import { planilhaFalsa } from '../ferramentas/planilha-falsa.js'; import { servidor } from '../ferramentas/servidor-local.js';
const g = planilhaFalsa([['2026-01-10', 'Mercado A', 'Bebidas', 'Suco', 1, 'UN', 10, 10, 2, 8, 8]]);
let base; const ouvir = (s) => new Promise((ok) => s.listen(0, () => ok(`http://localhost:${s.address().port}`)));
before(async () => { process.env.TESTE_LOCAL = '1'; process.env.PLANILHA_URL = `${await ouvir(g.srv)}/exec`; process.env.PLANILHA_CHAVE = g.chave; process.env.SENHA_APP = 'senha de teste 1'; base = await ouvir(servidor); });
after(() => { g.srv.close(); servidor.close(); });
const entrar = (senha, ip = '1') => fetch(`${base}/api/entrar`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip }, body: JSON.stringify({ senha }) });
test('sem senha não sai dado nenhum', async () => { const r = await fetch(`${base}/api/dados`); assert.equal(r.status, 401); assert.equal('linhas' in await r.json(), false); });
test('cookie forjado ou adulterado não entra', async () => {
  const bom = (await entrar('senha de teste 1')).headers.get('set-cookie').split(';')[0];
  for (const c of ['ta_caro=99999999999999.abc', bom.replace(/=(\d)/, '=9$1'), 'ta_caro=']) assert.equal((await fetch(`${base}/api/dados`, { headers: { cookie: c } })).status, 401);
});
test('senha certa lê a planilha pelo Codigo.gs', async () => {
  const r = await entrar('senha de teste 1'); const sc = r.headers.get('set-cookie');
  assert.match(sc, /HttpOnly; Secure; SameSite=Strict/);
  const d = await fetch(`${base}/api/dados`, { headers: { cookie: sc.split(';')[0] } }); const j = await d.json();
  assert.equal(d.status, 200); assert.match(d.headers.get('cache-control'), /no-store/); assert.deepEqual(j.linhas[0].slice(0, 4), ['2026-01-10', 'Mercado A', 'Bebidas', 'Suco']);
});
test('trocar a senha derruba a sessão', async () => {
  const c = (await entrar('senha de teste 1')).headers.get('set-cookie').split(';')[0];
  process.env.SENHA_APP = 'outra senha 22'; assert.equal((await fetch(`${base}/api/dados`, { headers: { cookie: c } })).status, 401); process.env.SENHA_APP = 'senha de teste 1';
});
test('senha errada e freio de tentativas', async () => {
  for (let i = 0; i < 8; i++) assert.equal((await entrar('x', '9')).status, 401);
  assert.equal((await entrar('senha de teste 1', '9')).status, 429);
});
test('a ponte recusa chave errada', async () => {
  const r = await fetch(process.env.PLANILHA_URL, { method: 'POST', body: '{"chave":"x"}' }); assert.deepEqual(await r.json(), { erro: 'chave' });
});
test('sem configuração, o app não abre', async () => { const u = process.env.SENHA_APP; process.env.SENHA_APP = ''; assert.equal((await entrar('')).status, 500); process.env.SENHA_APP = u; });
