import { config, sessao, responder, falhaDeConfig, falhaDaPlanilha, cookieVazio } from '../lib/sessao.js';
import { lerPlanilha } from '../lib/planilha.js';

export default async function dados(req, res) {
  if (req.method !== 'GET') return responder(res, 405, { erro: 'Use GET.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  const quem = sessao(req, cfg);
  if (!quem) return responder(res, 401, { erro: 'Entre com a senha.' });
  try {
    responder(res, 200, { linhas: await lerPlanilha(cfg, quem.usuario ?? undefined) });
  } catch (e) {
    if (e.motivo === 'conta apagada') return responder(res, 401, { erro: e.recado }, cookieVazio);
    falhaDaPlanilha(res, e);
  }
}
