// Sobe o app de verdade com planilha, Harness e IA de mentira. Cada teste ganha dados novos.
import { test as base, expect } from '@playwright/test';
import https from 'node:https';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planilhaFalsa } from '../../ferramentas/planilha-falsa.js';
import { harnessFalsa, claudeFalsa } from '../../ferramentas/servicos-falsos.js';
import { servidor } from '../../ferramentas/servidor-local.js';

const SENHA = 'senha de teste 1';
// Dados inventados.
const COMPRAS = [
  ['2026-11-10', 'Mercado A', 'Mercearia', 'Café 500g', 1, 'UN', 20, 20, 0, 20, 20],
  ['2026-12-10', 'Mercado B', 'Mercearia', 'Café 500g', 1, 'UN', 22, 22, 0, 22, 22],
  ['2026-12-10', 'Mercado B', 'Pet', 'Ração', 1, 'KG', 30, 30, 0, 30, 30],
];
const ouvir = (s) => new Promise((ok) => s.listen(0, () => ok(s.address().port)));
const parar = (s) => new Promise((ok) => { s.close(ok); s.closeAllConnections(); });

export const test = base.extend({
  // O cookie do app é Secure, e o Safari só o aceita em HTTPS. O certificado é criado na hora e jogado fora.
  site: [async ({}, usar) => {
    const pasta = mkdtempSync(join(tmpdir(), 'ta-caro-'));
    const chave = join(pasta, 'chave.pem'), cert = join(pasta, 'cert.pem');
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', chave, '-out', cert], { stdio: 'ignore' });
    const srv = https.createServer({ key: readFileSync(chave), cert: readFileSync(cert) }, servidor.listeners('request')[0]);
    rmSync(pasta, { recursive: true });
    await usar(`https://localhost:${await ouvir(srv)}`);
    await parar(srv);
  }, { scope: 'worker' }],
  mundo: async ({ site }, usar) => {
    const planilha = planilhaFalsa(COMPRAS), harness = harnessFalsa(), claude = claudeFalsa();
    Object.assign(process.env, {
      TESTE_LOCAL: '1', SENHA_APP: SENHA, PLANILHA_CHAVE: planilha.chave, HARNESS_FME_CHAVE: 'de-teste', ANTHROPIC_API_KEY: 'de-teste',
      PLANILHA_URL: `http://localhost:${await ouvir(planilha.srv)}/exec`,
      FLAGS_URL: `http://localhost:${await ouvir(harness.srv)}`, ANTHROPIC_BASE_URL: `http://localhost:${await ouvir(claude.srv)}`,
    });
    await usar({ site, harness, claude });
    for (const { srv } of [planilha, harness, claude]) await parar(srv);
  },
  // Já dentro do app, como dono. Um erro de JavaScript na página derruba o teste.
  app: async ({ mundo, page }, usar) => {
    const erros = []; page.on('pageerror', (e) => erros.push(e.message));
    await page.goto(mundo.site);
    await page.getByLabel('Senha').fill(SENHA);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.locator('#lista li')).toHaveCount(2);
    await usar(page);
    expect(erros).toEqual([]);
  },
});
export { expect };
