import { config, sessao, responder, falhaDeConfig } from '../lib/sessao.js';
import { fotoLigada } from '../lib/flags.js';

// O que está ligado pra quem perguntou.
export default async function recursos(req, res) {
  if (req.method !== 'GET') return responder(res, 405, { erro: 'Use GET.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  const quem = sessao(req, cfg);
  if (!quem) return responder(res, 401, { erro: 'Entre com a senha.' });
  responder(res, 200, { foto: await fotoLigada(quem.usuario) });
}
