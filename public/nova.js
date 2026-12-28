// Formulário de adicionar compra. Fica aberto depois de salvar, pra lançar o cupom inteiro.
import { lerCompras, semAcento } from './calculo.js';

const $ = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let compras = [], mudou = false;

const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const unicos = (campo) => [...new Set(compras.map((c) => c[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
// "suco DE MACA" vira "Suco de maçã", pra não criar dois produtos.
const comoNaPlanilha = (campo, t) => unicos(campo).find((v) => semAcento(v) === semAcento(t.trim())) ?? t.trim();
const valor = (id) => Number($(id).value.replace(/\D/g, '')) / 100;

function opcoes() {
  for (const campo of ['produto', 'mercado', 'categoria'])
    $(`op-${campo}`).replaceChildren(...unicos(campo).map((v) => new Option('', v)));
}
function rotulos() { $('n-preco-de').textContent = $('n-un').value === 'KG' ? 'Preço do quilo' : 'Preço de cada um'; }

export function ligarNova({ linhas, aoFechar, aoSairDaConta }) {
  const fechar = () => { if ($('nova').hidden) return; $('nova').hidden = true; aoFechar(mudou); };
  $('adicionar').addEventListener('click', () => {
    compras = lerCompras(linhas()).compras; mudou = false;
    opcoes(); $('form-nova').reset(); $('n-data').value = $('n-data').max = hoje(); $('n-recado').textContent = ''; rotulos();
    $('app').hidden = true; $('nova').hidden = false; scrollTo(0, 0);
    history.pushState({ nova: true }, ''); // o gesto de voltar do iPhone fecha o formulário
  });
  $('n-voltar').addEventListener('click', () => { if (history.state?.nova) history.back(); else fechar(); });
  addEventListener('popstate', fechar);
  $('n-un').addEventListener('change', rotulos);
  for (const id of ['n-preco', 'n-desconto']) $(id).addEventListener('input', (e) => {
    const n = Number(e.target.value.replace(/\D/g, '').slice(0, 7)) / 100;
    e.target.value = n ? fmt.format(n) : '';
  });
  // Produto conhecido já traz a categoria e a unidade da última vez.
  $('n-produto').addEventListener('change', (e) => {
    const c = compras.findLast((x) => semAcento(x.produto) === semAcento(e.target.value.trim()));
    if (c) { $('n-categoria').value = c.categoria; $('n-un').value = c.un === 'KG' ? 'KG' : 'UN'; rotulos(); }
  });
  $('form-nova').addEventListener('submit', async (e) => {
    e.preventDefault();
    const produto = comoNaPlanilha('produto', $('n-produto').value);
    const compra = { data: $('n-data').value, mercado: comoNaPlanilha('mercado', $('n-mercado').value), categoria: comoNaPlanilha('categoria', $('n-categoria').value),
      produto, qtd: $('n-qtd').value, un: $('n-un').value, preco: valor('n-preco'), desconto: valor('n-desconto') };
    $('salvar').disabled = true; $('n-recado').textContent = 'Salvando…';
    try {
      const r = await fetch('/api/compra', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(compra) });
      if (r.status === 401) { $('nova').hidden = true; aoSairDaConta(); return; }
      if (!r.ok) { $('n-recado').textContent = (await r.json().catch(() => ({}))).erro || 'Não deu pra salvar agora.'; return; }
      mudou = true;
      $('n-recado').textContent = `${produto}: salvo. Pode lançar o próximo.`;
      for (const id of ['n-produto', 'n-categoria', 'n-preco', 'n-desconto']) $(id).value = '';
      $('n-qtd').value = '1'; $('n-un').value = 'UN'; rotulos(); $('n-produto').focus();
    } catch { $('n-recado').textContent = 'A conexão caiu. Toque em Voltar e veja se a compra entrou antes de repetir.'; mudou = true; } finally { $('salvar').disabled = false; }
  });
}
