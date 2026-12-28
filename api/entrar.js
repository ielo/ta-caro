import { config, igual, cookieNovo, corpoDe, responder, falhaDeConfig, falhaDaPlanilha } from '../lib/sessao.js';
import { DONO, confere, nomeLimpo } from '../lib/conta.js';
import { senhaGuardada } from '../lib/planilha.js';
import { travado, errou, perdoar, RECADO } from '../lib/freio.js';

export default async function entrar(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  if (travado(req)) return responder(res, 429, { erro: RECADO });
  const { usuario = '', senha } = corpoDe(req);
  const nome = usuario === '' ? DONO : nomeLimpo(usuario);
  let certa = false;
  if (typeof senha === 'string' && senha.length <= 200 && nome) {
    try { certa = nome === DONO ? igual(senha, cfg.senha) : await confere(senha, await senhaGuardada(cfg, nome)); }
    catch (e) { return falhaDaPlanilha(res, e); }
  }
  if (!certa) { await errou(req); return responder(res, 401, { erro: 'Usuário ou senha errados.' }); }
  perdoar(req);
  responder(res, 200, { ok: true }, cookieNovo(cfg, nome === DONO ? null : nome));
}
