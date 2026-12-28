// Conversa com o Apps Script, que só responde com a chave certa.
class ErroDaPlanilha extends Error {
  constructor(motivo, recado) { super(`planilha: ${motivo}`); this.motivo = motivo; this.recado = recado; }
}

async function pedir(url, corpo, espera) {
  const r = await fetch(url, {
    method: 'POST', redirect: 'follow', signal: AbortSignal.timeout(espera),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo),
  });
  try { return JSON.parse(await r.text()); } catch { return null; } // página de login ou de erro do Google
}

async function chamar(cfg, pedido, espera = 13000) {
  const envio = { ...pedido, chave: cfg.chave };
  let corpo = await pedir(cfg.url, envio, espera);
  // Conta com domínio próprio gera /a/macros/dominio/s/..., que pode pedir login. O endereço geral não pede.
  const geral = cfg.url.replace(/\/a\/macros\/[^/]+\/s\//, '/macros/s/');
  if (!corpo && geral !== cfg.url) corpo = await pedir(geral, envio, espera);
  if (!corpo) throw new ErroDaPlanilha('resposta não é JSON', 'O endereço da planilha não abriu. Confira se a implantação do Apps Script está com acesso pra qualquer pessoa.');
  if (corpo.erro === 'chave') throw new ErroDaPlanilha('chave recusada', 'A chave da planilha não confere com a do Apps Script.');
  // Um Apps Script antigo ignora o usuário e devolve as compras do dono: sem esta conferência, elas vazariam.
  if (pedido.usuario && corpo.usuario !== pedido.usuario) throw new ErroDaPlanilha('Apps Script antigo', 'Falta publicar a versão nova do Apps Script.');
  return corpo;
}

export async function lerPlanilha(cfg, usuario) {
  const corpo = await chamar(cfg, { usuario });
  if (corpo.erro === 'usuario') throw new ErroDaPlanilha('conta apagada', 'Essa conta não existe mais.');
  if (!Array.isArray(corpo.linhas)) throw new ErroDaPlanilha('sem linhas', 'A planilha respondeu sem as compras.');
  return corpo.linhas;
}

export const senhaGuardada = async (cfg, usuario) => (await chamar(cfg, { acao: 'conta', usuario })).senha ?? null;

export async function gravarCompra(cfg, usuario, linha) {
  const corpo = await chamar(cfg, { acao: 'compra', usuario, linha }, 25000);
  if (corpo.gravada !== true) throw new ErroDaPlanilha('não gravou', 'A planilha não aceitou a compra. Confira se a versão nova do Apps Script foi publicada.');
}

// Devolve null se criou, ou o motivo: 'existe', 'lotado'...
export async function criarConta(cfg, usuario, senha) {
  const corpo = await chamar(cfg, { acao: 'criar', usuario, senha }, 25000);
  return corpo.criada ? null : corpo.erro ?? 'desconhecido';
}
