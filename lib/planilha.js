// Pede as linhas da aba Compras ao Apps Script, que só responde com a chave certa.
export async function lerPlanilha(cfg) {
  const r = await fetch(cfg.url, {
    method: 'POST', redirect: 'follow', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chave: cfg.chave }),
  });
  const texto = await r.text();
  let corpo;
  try { corpo = JSON.parse(texto); } catch { throw new Error(`planilha: resposta ${r.status} não é JSON`); }
  if (!r.ok || !Array.isArray(corpo.linhas)) throw new Error(`planilha: ${corpo.erro ?? r.status}`);
  return corpo.linhas;
}
