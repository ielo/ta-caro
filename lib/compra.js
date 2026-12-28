// Confere o que veio do formulário e monta a linha A a K da aba Compras.
import { dataIso, numero } from '../public/calculo.js';

const centavos = (n) => Math.round(n * 100) / 100;
const texto = (v) => String(v ?? '').replace(/[\s\u0000-\u001f]+/g, ' ').trim();
const AMANHA = 36 * 36e5; // folga de fuso: o servidor roda em UTC

export function montarLinha(c, agora = Date.now()) {
  const data = dataIso(c.data), dia = Date.parse(`${data}T12:00:00Z`);
  if (!data || Number.isNaN(dia) || new Date(dia).toISOString().slice(0, 10) !== data || data < '2000-01-01') return { erro: 'Confira a data.' };
  if (dia > agora + AMANHA) return { erro: 'A data está no futuro.' };
  const [mercado, categoria, produto] = [c.mercado, c.categoria, c.produto].map(texto);
  if (!produto) return { erro: 'Falta o produto.' };
  if (!mercado) return { erro: 'Falta o mercado.' };
  if ([mercado, categoria, produto].some((t) => t.length > 80)) return { erro: 'Use textos de até 80 letras.' };
  const qtd = numero(c.qtd), preco = numero(c.preco), desconto = numero(c.desconto) ?? 0;
  if (!(qtd > 0 && qtd <= 999)) return { erro: 'Confira a quantidade.' };
  if (!(preco > 0 && preco <= 99999)) return { erro: 'Confira o preço.' };
  const total = centavos(qtd * preco), pago = centavos(total - desconto);
  if (!(desconto >= 0 && pago > 0)) return { erro: 'O desconto precisa ser menor que o total.' };
  return { linha: [data, mercado, categoria || 'Sem categoria', produto, qtd, c.un === 'KG' ? 'KG' : 'UN', preco, total, desconto, pago, desconto ? centavos(pago / qtd) : preco] };
}
