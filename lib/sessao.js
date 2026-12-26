import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const DIAS = 180;
const NOME = 'ta_caro';
const resumo = (t) => createHash('sha256').update(String(t)).digest();

export function config() {
  const { SENHA_APP = '', PLANILHA_URL = '', PLANILHA_CHAVE = '' } = process.env;
  if (SENHA_APP.length < 10) throw new Error('config: SENHA_APP precisa ter 10 caracteres ou mais');
  if (PLANILHA_CHAVE.length < 32) throw new Error('config: PLANILHA_CHAVE ausente ou curta');
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(PLANILHA_URL) && !process.env.TESTE_LOCAL)
    throw new Error('config: PLANILHA_URL precisa ser o endereço /exec do Apps Script');
  return { senha: SENHA_APP, url: PLANILHA_URL, chave: PLANILHA_CHAVE };
}

export const senhaCerta = (tentativa, cfg) => timingSafeEqual(resumo(tentativa), resumo(cfg.senha));

// A assinatura depende da senha: trocar a senha na Vercel derruba todas as sessões.
const assinar = (texto, cfg) => createHmac('sha256', `${cfg.chave}\n${cfg.senha}`).update(texto).digest('base64url');

export function cookieNovo(cfg, agora = Date.now()) {
  const vence = String(agora + DIAS * 864e5);
  return `${NOME}=${vence}.${assinar(vence, cfg)}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Strict`;
}
export const cookieVazio = `${NOME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

export function sessaoValida(req, cfg, agora = Date.now()) {
  const m = String(req.headers.cookie ?? '').match(new RegExp(`(?:^|;\\s*)${NOME}=(\\d+)\\.([\\w-]+)`));
  if (!m || Number(m[1]) < agora) return false;
  return timingSafeEqual(resumo(m[2]), resumo(assinar(m[1], cfg)));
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
