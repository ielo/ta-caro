// Contas do app. Sem tela e sem rede, para dar pra testar sozinho.

const CATEGORIAS_FORA_DA_CONSULTA = new Set(['Frete e taxas']);
export const FAIXA_NA_MEDIA = 0.02; // até 2% pra cima ou pra baixo conta como "na média"

// Aceita número puro (vindo do Apps Script) ou texto da planilha ("R$ 1.523,79", "0,455").
export function numero(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const t = String(v ?? '').replace(/[^\d,.-]/g, '');
  if (!/\d/.test(t)) return null;
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
  return Number.isFinite(n) ? n : null;
}

// Aceita "19/12/2026" ou "2026-12-19" e devolve sempre "2026-12-19".
export function dataIso(v) {
  const t = String(v ?? '').trim();
  let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = t.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

export const semAcento = (t) =>
  String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Linhas da aba Compras: Data, Mercado, Categoria, Produto, Qtd, Un,
// Preço etiqueta, Total etiqueta, Desconto, Total pago, Preço pago.
export function lerCompras(linhas) {
  const compras = [];
  let ignoradas = 0;
  linhas.forEach((l, ordem) => {
    if (!l || !l.some((c) => String(c ?? '').trim())) return;
    const data = dataIso(l[0]);
    if (!data && String(l[0]).trim() === 'Data') return; // cabeçalho
    const produto = String(l[3] ?? '').trim();
    const qtd = numero(l[4]);
    const pago = numero(l[9]);
    const unitario = numero(l[10]) ?? (qtd && pago !== null ? pago / qtd : null);
    if (!data || !produto || unitario === null || pago === null) { ignoradas++; return; }
    compras.push({
      ordem, data, produto,
      mercado: String(l[1] ?? '').trim(),
      categoria: String(l[2] ?? '').trim() || 'Sem categoria',
      qtd: qtd ?? 1,
      un: String(l[5] ?? 'UN').trim().toUpperCase() || 'UN',
      etiqueta: numero(l[6]) ?? unitario,
      totalEtiqueta: numero(l[7]) ?? pago,
      desconto: numero(l[8]) ?? 0,
      pago, unitario,
    });
  });
  compras.sort((a, b) => a.data.localeCompare(b.data) || a.ordem - b.ordem);
  return { compras, ignoradas };
}

// Mesma regra da aba Referência: média simples dos preços pagos em cada compra.
export function agruparProdutos(compras) {
  const mapa = new Map();
  for (const c of compras) {
    if (CATEGORIAS_FORA_DA_CONSULTA.has(c.categoria)) continue;
    const chave = `${c.produto}|${c.un}`;
    if (!mapa.has(chave)) mapa.set(chave, { chave, produto: c.produto, un: c.un, compras: [] });
    mapa.get(chave).compras.push(c);
  }
  return [...mapa.values()].map((p) => {
    const ultima = p.compras.at(-1);
    const menor = p.compras.reduce((m, c) => (c.unitario < m.unitario ? c : m));
    return {
      ...p, ultima, menor,
      categoria: ultima.categoria,
      vezes: p.compras.length,
      media: p.compras.reduce((s, c) => s + c.unitario, 0) / p.compras.length,
      busca: semAcento(`${p.produto} ${ultima.categoria}`),
    };
  }).sort((a, b) =>
    b.vezes - a.vezes || b.ultima.data.localeCompare(a.ultima.data) || a.produto.localeCompare(b.produto, 'pt-BR'));
}

export function buscar(produtos, texto, categoria) {
  const termos = semAcento(texto).split(/\s+/).filter(Boolean);
  return produtos.filter((p) =>
    (!categoria || p.categoria === categoria) && termos.every((t) => p.busca.includes(t)));
}

const centavos = (n) => Math.round(n * 100);

export function comparar(p, visto) {
  const diferenca = visto / p.media - 1;
  const tom = diferenca < -FAIXA_NA_MEDIA ? 'bom' : diferenca > FAIXA_NA_MEDIA ? 'caro' : 'normal';
  return {
    tom, diferenca,
    aMais: visto - p.media,
    recorde: tom === 'bom' && p.vezes > 1 && centavos(visto) <= centavos(p.menor.unitario),
    // O preço da gôndola pode cair no caixa. Avisa quando já aconteceu com esse produto.
    descontoNoCaixa: tom === 'caro'
      && p.ultima.etiqueta > p.ultima.unitario * 1.05
      && centavos(visto) <= centavos(p.ultima.etiqueta) * 1.02,
  };
}

// O último preço pago em cada mercado, do mais barato pro mais caro. Com um mercado só não há o que comparar.
export function porMercado(p) {
  const mapa = new Map();
  for (const c of p.compras) {
    const chave = semAcento(c.mercado), antes = mapa.get(chave);
    if (chave && (!antes || c.data >= antes.data)) mapa.set(chave, c);
  }
  if (mapa.size < 2) return [];
  return [...mapa.values()].sort((a, b) => centavos(a.unitario) - centavos(b.unitario) || b.data.localeCompare(a.data));
}

export function haQuanto(data, hoje) {
  const dias = Math.round((Date.parse(hoje) - Date.parse(data)) / 864e5);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30.44) || 1;
  if (meses < 12) return `há ${meses} ${meses === 1 ? 'mês' : 'meses'}`;
  const anos = Math.floor(meses / 12);
  return `há ${anos} ${anos === 1 ? 'ano' : 'anos'}`;
}

export function agruparIdas(compras) {
  const mapa = new Map();
  for (const c of compras) {
    const chave = `${c.data}|${c.mercado}`;
    if (!mapa.has(chave)) mapa.set(chave, { chave, data: c.data, mercado: c.mercado, itens: [], pago: 0, desconto: 0 });
    const ida = mapa.get(chave);
    ida.itens.push(c);
    ida.pago += c.pago;
    ida.desconto += c.desconto;
  }
  return [...mapa.values()].sort((a, b) => b.data.localeCompare(a.data) || b.pago - a.pago);
}

export const meses = (compras) => [...new Set(compras.map((c) => c.data.slice(0, 7)))].sort().reverse();

export function resumir(compras, mes) {
  const doPeriodo = mes ? compras.filter((c) => c.data.startsWith(mes)) : compras;
  const mapa = new Map();
  let pago = 0, desconto = 0;
  for (const c of doPeriodo) {
    pago += c.pago; desconto += c.desconto;
    mapa.set(c.categoria, (mapa.get(c.categoria) ?? 0) + c.pago);
  }
  const categorias = [...mapa].map(([nome, valor]) => ({ nome, valor, parte: pago ? valor / pago : 0 }))
    .sort((a, b) => b.valor - a.valor);
  return { pago, desconto, categorias };
}

// Este mês contra o anterior. "hoje" é aaaa-mm-dd; a diferença sai em centavos exatos.
export function compararMeses(compras, hoje) {
  const [ano, mes] = hoje.split('-').map(Number);
  const atual = hoje.slice(0, 7);
  const anterior = mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, '0')}`;
  const pagoAtual = resumir(compras, atual).pago, pagoAnterior = resumir(compras, anterior).pago;
  return { atual, anterior, pagoAtual, pagoAnterior, diferenca: (centavos(pagoAtual) - centavos(pagoAnterior)) / 100 };
}
