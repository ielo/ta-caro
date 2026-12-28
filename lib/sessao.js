import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const DIAS = 180;
const NOME = 'ta_caro';
const resumo = (t) => createHash('sha256').update(String(t)).digest();

export function config() {
  const { SENHA_APP = '', PLANILHA_URL = '', PLANILHA_CHAVE = '', CODIGO_CONVITE = '' } = process.env;
  if (SENHA_APP.length < 10) throw new Error('config: SENHA_APP precisa ter 10 caracteres ou mais');
  if (PLANILHA_CHAVE.length < 32) throw new Error('config: PLANILHA_CHAVE ausente ou curta');
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(PLANILHA_URL) && !process.env.TESTE_LOCAL)
    throw new Error('config: PLANILHA_URL precisa ser o endereço /exec do Apps Script');
  // Sem convite, o app funciona igual, só que com o cadastro fechado.
  if (CODIGO_CONVITE && CODIGO_CONVITE.length < 8) throw new Error('config: CODIGO_CONVITE precisa ter 8 caracteres ou mais');
  return { senha: SENHA_APP, url: PLANILHA_URL, chave: PLANILHA_CHAVE, convite: CODIGO_CONVITE };
}

export const igual = (a, b) => timingSafeEqual(resumo(a), resumo(b));

// A assinatura depende da senha: trocar a senha na Vercel derruba todas as sessões.
const assinar = (texto, cfg) => createHmac('sha256', `${cfg.chave}\n${cfg.senha}`).update(texto).digest('base64url');

// Dono: vence.assinatura. Conta: vence.usuario.assinatura.
export function cookieNovo(cfg, usuario = null, agora = Date.now()) {
  const vence = agora + DIAS * 864e5;
  const texto = usuario ? `${vence}.${usuario}` : String(vence);
  return `${NOME}=${texto}.${assinar(texto, cfg)}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Strict`;
}
export const cookieVazio = `${NOME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

// Devolve null se não vale, ou { usuario }, que é null pro dono.
export function sessao(req, cfg, agora = Date.now()) {
  const m = String(req.headers.cookie ?? '').match(/(?:^|;\s*)ta_caro=((\d+)(?:\.([a-z0-9_-]{3,20}))?)\.([\w-]{43})(?:;|$)/);
  if (!m || Number(m[2]) < agora || !igual(m[4], assinar(m[1], cfg))) return null;
  return { usuario: m[3] ?? null };
}

export function corpoDe(req) {
  try { return (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) ?? {}; } catch { return {}; }
}

export function responder(res, status, corpo, cookie) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'private, no-store');
  if (cookie) res.setHeader('set-cookie', cookie);
  res.end(JSON.stringify(corpo));
}

export function falhaDeConfig(res, e) {
  console.error(e.message);
  responder(res, 500, { erro: 'Falta configurar o app na hospedagem.' });
}

export function falhaDaPlanilha(res, e) {
  console.error(e.message); // só o motivo, nunca os dados
  responder(res, 502, { erro: e.recado ?? 'A planilha não respondeu.' });
}
