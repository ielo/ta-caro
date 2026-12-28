import { config, sessao, corpoDe, responder, falhaDeConfig, falhaDaPlanilha } from '../lib/sessao.js';
import { montarLinha } from '../lib/compra.js';
import { gravarCompra } from '../lib/planilha.js';

export default async function compra(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  const quem = sessao(req, cfg);
  if (!quem) return responder(res, 401, { erro: 'Entre com a senha.' });
  const { linha, erro } = montarLinha(corpoDe(req));
  if (erro) return responder(res, 400, { erro });
  try { await gravarCompra(cfg, quem.usuario ?? undefined, linha); } catch (e) {
    // Se a resposta se perdeu, a compra pode ter entrado: repetir sem olhar criaria duas.
    if (e.name === 'TimeoutError') e.recado = 'A planilha demorou. Toque em Voltar e veja se a compra entrou antes de repetir.';
    return falhaDaPlanilha(res, e);
  }
  responder(res, 201, { ok: true });
}
