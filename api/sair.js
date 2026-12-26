import { cookieVazio, responder } from '../lib/sessao.js';
export default function sair(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  responder(res, 200, { ok: true }, cookieVazio);
}
