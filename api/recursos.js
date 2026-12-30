import { config, sessao, responder, falhaDeConfig } from '../lib/sessao.js';
import { fotoLigada, mercadosLigados } from '../lib/flags.js';

// O que está ligado pra quem perguntou.
export default async function recursos(req, res) {
  if (req.method !== 'GET') return responder(res, 405, { erro: 'Use GET.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  const quem = sessao(req, cfg);
  if (!quem) return responder(res, 401, { erro: 'Entre com a senha.' });
  const [foto, mercados] = await Promise.all([fotoLigada(quem.usuario), mercadosLigados(quem.usuario)]);
  responder(res, 200, { foto, mercados });
}
