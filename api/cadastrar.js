import { config, igual, cookieNovo, corpoDe, responder, falhaDeConfig, falhaDaPlanilha } from '../lib/sessao.js';
import { DONO, SENHA_MINIMA, embaralhar, nomeLimpo } from '../lib/conta.js';
import { criarConta } from '../lib/planilha.js';
import { travado, errou, RECADO } from '../lib/freio.js';

const JA_EXISTE = 'Esse usuário já existe. Escolha outro.';

// Cada conta cria um arquivo no Drive do dono, então só cadastra quem tem o convite.
export default async function cadastrar(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  let cfg; try { cfg = config(); } catch (e) { return falhaDeConfig(res, e); }
  if (!cfg.convite) return responder(res, 403, { erro: 'O cadastro está fechado.' });
  if (travado(req)) return responder(res, 429, { erro: RECADO });
  const { usuario, senha, convite } = corpoDe(req);
  if (typeof convite !== 'string' || !igual(convite.trim(), cfg.convite)) { await errou(req); return responder(res, 403, { erro: 'Código de convite errado.' }); }
  const nome = nomeLimpo(usuario);
  if (!nome) return responder(res, 400, { erro: 'Use de 3 a 20 letras ou números no usuário, sem espaço.' });
  if (typeof senha !== 'string' || senha.length < SENHA_MINIMA || senha.length > 200) return responder(res, 400, { erro: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` });
  if (nome === DONO) return responder(res, 409, { erro: JA_EXISTE });
  let motivo; try { motivo = await criarConta(cfg, nome, await embaralhar(senha)); } catch (e) { return falhaDaPlanilha(res, e); }
  if (motivo === 'existe') return responder(res, 409, { erro: JA_EXISTE });
  if (motivo) { console.error(`cadastro: ${motivo}`); return responder(res, 503, { erro: 'Não deu pra criar a conta agora. Fale com quem te convidou.' }); }
  responder(res, 201, { ok: true }, cookieNovo(cfg, nome));
}
