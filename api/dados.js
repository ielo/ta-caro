import { config, sessaoValida, responder, falhaDeConfig } from '../lib/sessao.js';
import { lerPlanilha } from '../lib/planilha.js';

export default async function dados(req, res) {
  if (req.method !== 'GET') return responder(res, 405, { erro: 'Use GET.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  if (!sessaoValida(req, cfg)) return responder(res, 401, { erro: 'Entre com a senha.' });
  try {
    responder(res, 200, { linhas: await lerPlanilha(cfg) });
  } catch (e) {
    console.error(e.message); // só o motivo, nunca os dados
    responder(res, 502, { erro: e.recado ?? 'A planilha não respondeu.' });
  }
}
