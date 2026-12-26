// Pede as linhas da aba Compras ao Apps Script, que só responde com a chave certa.
class ErroDaPlanilha extends Error {
  constructor(motivo, recado) { super(`planilha: ${motivo}`); this.recado = recado; }
}

async function pedir(url, chave) {
  const r = await fetch(url, {
    method: 'POST', redirect: 'follow', signal: AbortSignal.timeout(13000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chave }),
  });
  try { return JSON.parse(await r.text()); } catch { return null; } // página de login ou de erro do Google
}

export async function lerPlanilha(cfg) {
  let corpo = await pedir(cfg.url, cfg.chave);
  // Conta com domínio próprio gera /a/macros/dominio/s/..., que pode pedir login. O endereço geral não pede.
  const geral = cfg.url.replace(/\/a\/macros\/[^/]+\/s\//, '/macros/s/');
  if (!corpo && geral !== cfg.url) corpo = await pedir(geral, cfg.chave);
  if (!corpo) throw new ErroDaPlanilha('resposta não é JSON', 'O endereço da planilha não abriu. Confira se a implantação do Apps Script está com acesso pra qualquer pessoa.');
  if (corpo.erro === 'chave') throw new ErroDaPlanilha('chave recusada', 'A chave da planilha não confere com a do Apps Script.');
  if (!Array.isArray(corpo.linhas)) throw new ErroDaPlanilha('sem linhas', 'A planilha respondeu sem as compras.');
  return corpo.linhas;
}
