import { config, senhaCerta, cookieNovo, responder, falhaDeConfig } from '../lib/sessao.js';

// Freio simples contra chute de senha (por instância do servidor).
const erros = new Map();
const LIMITE = 8, JANELA = 15 * 60 * 1000;

export default async function entrar(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  const ip = String(req.headers['x-real-ip'] ?? req.headers['x-forwarded-for'] ?? 'local').split(',')[0].trim();
  const agora = Date.now();
  const recentes = (erros.get(ip) ?? []).filter((t) => agora - t < JANELA);
  if (recentes.length >= LIMITE) return responder(res, 429, { erro: 'Muitas tentativas. Espere 15 minutos.' });
  let senha = '';
  try { senha = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body)?.senha; } catch {}
  if (typeof senha !== 'string' || !senhaCerta(senha, cfg)) {
    if (erros.size > 1000) erros.clear();
    erros.set(ip, [...recentes, agora]);
    await new Promise((ok) => setTimeout(ok, 700));
    return responder(res, 401, { erro: 'Senha errada.' });
  }
  erros.delete(ip);
  responder(res, 200, { ok: true }, cookieNovo(cfg));
}
