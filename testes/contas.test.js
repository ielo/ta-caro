import test, { before, after, beforeEach } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import { planilhaFalsa } from '../ferramentas/planilha-falsa.js'; import { servidor } from '../ferramentas/servidor-local.js';
// Dados inventados.
const g = planilhaFalsa([['2026-01-10', 'Mercado A', 'Bebidas', 'Suco do dono', 1, 'UN', 10, 10, 2, 8, 8]]);
let base, ip = 0; const ouvir = (s) => new Promise((ok) => s.listen(0, () => ok(`http://localhost:${s.address().port}`)));
before(async () => { Object.assign(process.env, { TESTE_LOCAL: '1', PLANILHA_URL: `${await ouvir(g.srv)}/exec`, PLANILHA_CHAVE: g.chave, SENHA_APP: 'senha de teste 1', CODIGO_CONVITE: 'convite-teste' }); base = await ouvir(servidor); });
after(() => { g.srv.close(); servidor.close(); });
beforeEach(() => { ip++; });
const enviar = (rota, corpo) => fetch(`${base}/api/${rota}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': `c${ip}` }, body: JSON.stringify(corpo) });
const cadastrar = (usuario, mais = {}) => enviar('cadastrar', { usuario, senha: 'senha do teste', convite: 'convite-teste', ...mais });
const cookie = (r) => r.headers.get('set-cookie').split(';')[0];
const dados = async (c) => { const r = await fetch(`${base}/api/dados`, { headers: { cookie: c } }); return [r.status, await r.json()]; };
const conta = (n) => JSON.parse(g.props[`CONTA_${n}`]);

test('conta nova começa vazia e só vê a própria planilha', async () => {
  const r = await cadastrar('João'); assert.equal(r.status, 201); const joao = cookie(r);
  assert.deepEqual(await dados(joao), [200, { linhas: [] }]);
  const maria = cookie(await cadastrar('maria'));
  g.criadas.get(conta('joao').planilha).todas.push(['2026-02-01', 'Mercado B', 'Pet', 'Ração', 1, 'UN', 90, 90, 0, 90, 90]);
  assert.equal((await dados(joao))[1].linhas[0][3], 'Ração');
  assert.deepEqual((await dados(maria))[1].linhas, []);
  const dono = cookie(await enviar('entrar', { usuario: 'ta-caro', senha: 'senha de teste 1' }));
  assert.deepEqual((await dados(dono))[1].linhas.map((l) => l[3]), ['Suco do dono']);
});
test('entra com a própria senha, e só com ela', async () => {
  await cadastrar('ana');
  assert.equal((await enviar('entrar', { usuario: 'Ana ', senha: 'senha do teste' })).status, 200);
  for (const [usuario, senha] of [['ana', 'outra senha'], ['ana', 'senha de teste 1'], ['ninguem', 'senha do teste'], ['ta-caro', 'senha do teste'], ['', 'senha do teste']])
    assert.equal((await enviar('entrar', { usuario, senha })).status, 401, usuario);
});
test('trocar o nome no cookie não abre a planilha do outro', async () => {
  const c = cookie(await cadastrar('bia')); await cadastrar('leo');
  for (const falso of [c.replace('.bia.', '.leo.'), c.replace('.bia.', '.')]) assert.equal((await dados(falso))[0], 401);
});
test('senha não é guardada legível', async () => {
  await cadastrar('caio'); assert.match(conta('caio').senha, /^[0-9a-f]{32}:[0-9a-f]{64}$/); assert.equal(JSON.stringify(g.props).includes('senha do teste'), false);
});
test('sem convite certo não cria nada', async () => {
  const antes = g.criadas.size;
  for (const convite of ['errado', '', undefined]) assert.equal((await cadastrar('intruso', { convite })).status, 403);
  process.env.CODIGO_CONVITE = ''; assert.equal((await cadastrar('intruso', { convite: '' })).status, 403); process.env.CODIGO_CONVITE = 'convite-teste';
  assert.equal(g.criadas.size, antes);
});
test('chutar convite também cai no freio', async () => {
  for (let i = 0; i < 8; i++) assert.equal((await cadastrar('robo', { convite: 'x' })).status, 403);
  assert.equal((await cadastrar('robo')).status, 429);
});
test('recusa nome repetido, reservado ou inválido e senha curta', async () => {
  await cadastrar('duda'); const antes = g.criadas.size;
  for (const [n, mais, s] of [['duda', {}, 409], ['Tá-Caro', {}, 409], ['a b', {}, 400], ['x', {}, 400], [undefined, {}, 400], ['novo', { senha: '1234567' }, 400]]) assert.equal((await cadastrar(n, mais)).status, s, n);
  assert.equal(g.criadas.size, antes);
});
test('conta apagada perde o acesso na hora', async () => {
  const c = cookie(await cadastrar('gil')); delete g.props.CONTA_gil; assert.equal((await dados(c))[0], 401);
});
test('para no limite de contas', async () => {
  const falsas = Array.from({ length: 20 }, (_, i) => `CONTA_x${i}`); for (const k of falsas) g.props[k] = '{}';
  assert.equal((await cadastrar('demais')).status, 503); for (const k of falsas) delete g.props[k];
});
test('Apps Script antigo não entrega as compras do dono a uma conta', async () => {
  const c = cookie(await cadastrar('rui')); const u = process.env.PLANILHA_URL;
  const velho = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end('{"linhas":[["2026-01-10","A","B","Suco do dono"]]}'); });
  process.env.PLANILHA_URL = `${await ouvir(velho)}/exec`;
  const [s, corpo] = await dados(c); process.env.PLANILHA_URL = u; velho.close();
  assert.equal(s, 502); assert.equal('linhas' in corpo, false);
});

const COMPRA = { data: '2026-02-03', mercado: 'Mercado B', categoria: 'Pet', produto: 'Ração 10kg', qtd: '2', un: 'UN', preco: 90, desconto: 20 };
const gravar = (c, mais = {}) => fetch(`${base}/api/compra`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c }, body: JSON.stringify({ ...COMPRA, ...mais }) });
test('compra entra só na planilha de quem lançou, com as contas certas', async () => {
  const a = cookie(await cadastrar('compra-a')), b = cookie(await cadastrar('compra-b'));
  const antes = (await dados(cookie(await enviar('entrar', { senha: 'senha de teste 1' }))))[1].linhas.length;
  assert.equal((await gravar(a)).status, 201);
  assert.deepEqual((await dados(a))[1].linhas, [['2026-02-03', 'Mercado B', 'Pet', 'Ração 10kg', 2, 'UN', 90, 180, 20, 160, 80]]);
  assert.deepEqual((await dados(b))[1].linhas, []);
  const dono = cookie(await enviar('entrar', { senha: 'senha de teste 1' }));
  assert.equal((await dados(dono))[1].linhas.length, antes);
  await gravar(dono); const l = (await dados(dono))[1].linhas; assert.equal(l.length, antes + 1); assert.equal(l[0][3], 'Suco do dono');
});
test('sem entrar não grava, e compra inválida é recusada', async () => {
  assert.equal((await gravar('')).status, 401); const c = cookie(await cadastrar('compra-c'));
  for (const m of [{ produto: ' ' }, { mercado: '' }, { data: '2026-02-31' }, { data: '2999-01-01' }, { data: 'x' }, { qtd: '0' }, { qtd: 'x' }, { preco: 0 }, { preco: -1 }, { desconto: 180 }, { desconto: -5 }, { produto: 'x'.repeat(81) }]) assert.equal((await gravar(c, m)).status, 400, JSON.stringify(m));
  assert.deepEqual((await dados(c))[1].linhas, []);
});
test('texto com cara de fórmula ou de data entra como texto', async () => {
  const c = cookie(await cadastrar('compra-d')); const crus = []; const todas = g.criadas.get(conta('compra-d').planilha).todas;
  for (const produto of ['=IMPORTRANGE("x";"y")', '+1', '10/12', '@a']) { assert.equal((await gravar(c, { produto })).status, 201); crus.push(g.celula(produto)); }
  assert.ok(crus.every((t) => t.startsWith("'"))); assert.equal(g.celula('Água'), 'Água'); assert.equal(todas.at(-1)[3], '@a');
});
test('Apps Script antigo não finge que gravou', async () => {
  const velho = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end('{"linhas":[]}'); });
  const dono = cookie(await enviar('entrar', { senha: 'senha de teste 1' })); const u = process.env.PLANILHA_URL;
  process.env.PLANILHA_URL = `${await ouvir(velho)}/exec`; const r = await gravar(dono); process.env.PLANILHA_URL = u; velho.close();
  assert.equal(r.status, 502);
});
