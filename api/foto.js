import { config, sessao, corpoDe, responder, falhaDeConfig } from '../lib/sessao.js';
import { fotoLigada } from '../lib/flags.js';
import { conferir, lerFoto } from '../lib/foto.js';

// Cada foto custa dinheiro: até 40 por hora por pessoa (por instância do servidor).
const usos = new Map();
const LIMITE = 40, JANELA = 60 * 60 * 1000;
function gastou(quem) {
  const lista = (usos.get(quem) ?? []).filter((t) => Date.now() - t < JANELA);
  if (lista.length >= LIMITE) return true;
  usos.set(quem, [...lista, Date.now()]);
  return false;
}

export default async function foto(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  const quem = sessao(req, cfg);
  if (!quem) return responder(res, 401, { erro: 'Entre com a senha.' });
  const pedido = conferir(corpoDe(req));
  if (pedido.erro) return responder(res, 400, { erro: pedido.erro });
  // Esconder o botão não basta: quem está com a tela aberta também para na hora do "Kill".
  if (!await fotoLigada(quem.usuario)) return responder(res, 403, { erro: 'A foto está desligada no momento.', desligada: true });
  if (gastou(quem.usuario ?? '')) return responder(res, 429, { erro: 'Muitas fotos seguidas. Espere um pouco.' });
  try { responder(res, 200, await lerFoto(pedido)); } catch (e) {
    console.error(`foto: ${e.status ?? ''} ${e.name} ${e.status ? '' : e.message}`); // nunca a foto
    responder(res, 502, { erro: 'Não consegui ler a foto agora. Busque pelo nome.' });
  }
}
