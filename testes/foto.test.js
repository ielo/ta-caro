import test, { before, after, beforeEach } from 'node:test'; import assert from 'node:assert/strict';
import { planilhaFalsa } from '../ferramentas/planilha-falsa.js'; import { servidor } from '../ferramentas/servidor-local.js';
import { harnessFalsa, claudeFalsa } from '../ferramentas/servicos-falsos.js';
import { arrumar } from '../lib/foto.js';
// Dados inventados.
const g = planilhaFalsa([['2026-01-10', 'Mercado A', 'Bebidas', 'Suco', 1, 'UN', 10, 10, 2, 8, 8]]), h = harnessFalsa(), c = claudeFalsa();
const PRODUTOS = [{ nome: 'Suco', un: 'UN' }, { nome: 'Queijo', un: 'KG' }], IMAGEM = '/9j/AAAA';
let base, dono, maria; const ouvir = (s) => new Promise((ok) => s.listen(0, () => ok(`http://localhost:${s.address().port}`)));
const enviar = (rota, corpo, cookie = '') => fetch(`${base}/api/${rota}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie, 'x-real-ip': 'f' }, body: JSON.stringify(corpo) });
const cookieDe = (r) => r.headers.get('set-cookie').split(';')[0];
const recursos = async (cookie) => (await (await fetch(`${base}/api/recursos`, { headers: { cookie } })).json()).foto;
const foto = (cookie, mais) => enviar('foto', { imagem: IMAGEM, produtos: PRODUTOS, ...mais }, cookie);
before(async () => {
  Object.assign(process.env, { TESTE_LOCAL: '1', PLANILHA_URL: `${await ouvir(g.srv)}/exec`, PLANILHA_CHAVE: g.chave, SENHA_APP: 'senha de teste 1', CODIGO_CONVITE: 'convite-teste',
    FLAGS_URL: await ouvir(h.srv), ANTHROPIC_BASE_URL: await ouvir(c.srv) });
  base = await ouvir(servidor);
  dono = cookieDe(await enviar('entrar', { senha: 'senha de teste 1' }));
  maria = cookieDe(await enviar('cadastrar', { usuario: 'maria', senha: 'senha do teste', convite: 'convite-teste' }));
});
after(() => { for (const s of [g.srv, h.srv, c.srv, servidor]) { s.close(); s.closeAllConnections(); } });
beforeEach(() => {
  Object.assign(process.env, { HARNESS_FME_CHAVE: 'chave-de-teste', ANTHROPIC_API_KEY: 'chave-de-teste' });
  Object.assign(h, { alvos: ['ta-caro'], alvosMercados: [], morta: false, fora: false, impressoes: [] });
  Object.assign(c, { resposta: { achou: true, nome: 'Suco', indice: 0, centavos: 990, unidade: 'UN' }, parada: 'end_turn', status: 200, pedidos: [] });
});

test('sem entrar, nem foto nem recursos', async () => {
  assert.equal((await foto('')).status, 401); assert.equal((await fetch(`${base}/api/recursos`)).status, 401); assert.equal(c.pedidos.length, 0);
});
test('a flag liga só pra quem é alvo, e o Kill desliga na consulta seguinte', async () => {
  assert.equal(await recursos(dono), true); assert.equal(await recursos(maria), false);
  h.alvos = ['ta-caro', 'maria']; assert.equal(await recursos(maria), true);
  h.morta = true; assert.equal(await recursos(dono), false);
  const r = await foto(dono); assert.equal(r.status, 403); assert.equal((await r.json()).desligada, true); assert.equal(c.pedidos.length, 0);
});
test('a flag dos mercados é independente da foto', async () => {
  const mercados = async (cookie) => (await (await fetch(`${base}/api/recursos`, { headers: { cookie } })).json()).mercados;
  assert.equal(await mercados(dono), false);
  h.alvosMercados = ['maria']; assert.equal(await mercados(maria), true); assert.equal(await mercados(dono), false); assert.equal(await recursos(maria), false);
  h.fora = true; assert.equal(await mercados(maria), false);
});
test('a Harness fica sabendo quem viu a flag', async () => {
  await recursos(dono); const visto = h.impressoes.find((x) => x.f === 'foto_do_produto').i[0]; assert.equal(visto.k, 'ta-caro'); assert.equal(visto.t, 'on');
});
test('sem chave ou com a Harness fora do ar, fica desligada', async () => {
  h.fora = true; assert.equal(await recursos(dono), false); h.fora = false;
  delete process.env.HARNESS_FME_CHAVE; assert.equal(await recursos(dono), false);
  process.env.HARNESS_FME_CHAVE = 'x'; delete process.env.ANTHROPIC_API_KEY; assert.equal(await recursos(dono), false);
});
test('lê a foto e casa com o produto da lista', async () => {
  const r = await foto(dono); assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { achou: true, nome: 'Suco', indice: 0, preco: 9.9, un: 'UN' });
  const [{ corpo, beta }] = c.pedidos; assert.equal(corpo.messages[0].content[0].source.data, IMAGEM); assert.match(corpo.messages[0].content[1].text, /1: Queijo \(KG\)/); assert.match(beta, /server-side-fallback/);
});
test('palpite estranho da IA não vira resposta', () => {
  const l = { achou: true, nome: 'X', indice: 0, centavos: 100, unidade: 'UN' };
  assert.equal(arrumar({ ...l, indice: 9 }, PRODUTOS).indice, null); assert.equal(arrumar({ ...l, indice: -1 }, PRODUTOS).indice, null);
  assert.equal(arrumar({ ...l, centavos: 0 }, PRODUTOS).preco, null);
  assert.equal(arrumar({ ...l, indice: 1 }, PRODUTOS).preco, null, 'preço por unidade não se compara com média por quilo');
  assert.deepEqual(arrumar({ ...l, achou: false }, PRODUTOS), { achou: false });
});
test('foto inválida, IA com erro ou leitura cortada viram recado', async () => {
  assert.equal((await foto(dono, { imagem: 'PHN2Zz4=' })).status, 400); assert.equal((await foto(dono, { imagem: undefined })).status, 400); assert.equal((await foto(dono, { produtos: 'x' })).status, 400);
  assert.equal(c.pedidos.length, 0);
  c.status = 400; assert.equal((await foto(dono)).status, 502); c.status = 200;
  c.parada = 'refusal'; const r = await foto(dono); assert.equal(r.status, 502); assert.match((await r.json()).erro, /Busque pelo nome/);
});
