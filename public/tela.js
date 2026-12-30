// Tudo que aparece na tela. Não sabe de onde os dados vêm: recebe as linhas prontas.
import {
  lerCompras, agruparProdutos, buscar, comparar, agruparIdas, meses, resumir, compararMeses, porMercado, haQuanto,
} from './calculo.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const reais = (n) => `R$\u00a0${fmt.format(n)}`;
const qtdFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const NOMES_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const anoAtual = () => String(new Date().getFullYear());
const dia = (iso) => { const [a, m, d] = iso.split('-'); return a === anoAtual() ? `${d}/${m}` : `${d}/${m}/${a.slice(2)}`; };
const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mesNome = (am) => { const [a, m] = am.split('-'); return NOMES_MES[m - 1] + (a === anoAtual() ? '' : ` ${a.slice(2)}`); };
const porUn = (un) => (un === 'KG' ? 'o kg' : 'a unidade');
const curto = (un) => (un === 'KG' ? '/kg' : '');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const estado = { compras: [], produtos: [], categoria: '', mes: '', aberto: null, visto: 0, aba: 'consultar', rolagem: 0, historico: true, mercados: false };

export function mostrarDados(linhas) {
  const { compras, ignoradas } = lerCompras(linhas);
  estado.compras = compras;
  estado.produtos = agruparProdutos(compras);
  $('ignoradas').hidden = !ignoradas;
  $('ignoradas').textContent = ignoradas
    ? `${plural(ignoradas, 'linha da planilha ficou', 'linhas da planilha ficaram')} de fora por falta de data, produto ou preço.` : '';
  desenharChips(); desenharLista(); desenharCompras(); desenharResumo();
  if (estado.aberto) {
    estado.aberto = estado.produtos.find((p) => p.chave === estado.aberto.chave) ?? null;
    estado.aberto ? desenharProduto() : fechar();
  }
}

// Atrás da feature flag onde_mais_barato: nasce escondida.
export function mostrarMercados(ligado) { estado.mercados = ligado; if (estado.aberto) desenharMercados(); }

export function avisar(texto) { $('aviso').textContent = texto; }

function chip(id, valor, texto, ligado) {
  return `<button type="button" id="${id}" data-valor="${esc(valor)}" aria-pressed="${ligado}">${esc(texto)}</button>`;
}

function desenharChips() {
  const cats = [...new Set(estado.produtos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (!cats.includes(estado.categoria)) estado.categoria = '';
  $('chips').innerHTML = [['', 'Tudo'], ...cats.map((c) => [c, c])]
    .map(([v, t], i) => chip(`cat-${i}`, v, t, v === estado.categoria)).join('');
}

function desenharLista() {
  const texto = $('busca').value.trim();
  const achados = buscar(estado.produtos, texto, estado.categoria);
  const hoje = hojeLocal();
  $('limpar').hidden = !texto;
  $('quantos').hidden = !achados.length;
  $('quantos').textContent = plural(achados.length, 'produto', 'produtos');
  $('lista').innerHTML = achados.map((p) => `
    <li><button type="button" data-chave="${esc(p.chave)}">
      <span class="nome">${esc(p.produto)}</span>
      <span class="preco">${reais(p.media)}<small>${curto(p.un)}</small></span>
      <span class="apoio">${p.vezes === 1 ? '1 compra' : `média de ${p.vezes} compras`}, última ${haQuanto(p.ultima.data, hoje)}</span>
    </button></li>`).join('');
  $('vazio').hidden = achados.length > 0;
  $('vazio').textContent = !estado.produtos.length ? 'Nenhuma compra na sua planilha ainda.' : texto
    ? `Você ainda não comprou nada com "${texto}"${estado.categoria ? ` em ${estado.categoria}` : ''}.`
    : 'Nada nessa categoria ainda.';
}

function desenharProduto() {
  const p = estado.aberto;
  $('p-nome').textContent = p.produto;
  $('p-un').textContent = p.un === 'KG' ? 'Preço do quilo que você está vendo' : 'Preço que você está vendo';
  const linha = (rotulo, valor, apoio) =>
    `<div><dt>${rotulo}</dt><dd><b>${reais(valor)}</b><span>${esc(apoio)}</span></dd></div>`;
  $('p-fatos').innerHTML =
    linha('Média paga', p.media, p.vezes === 1 ? 'só 1 compra até agora' : `em ${p.vezes} compras`)
    + linha('Menor', p.menor.unitario, `${p.menor.mercado}, ${dia(p.menor.data)}`)
    + linha('Último', p.ultima.unitario, `${p.ultima.mercado}, ${dia(p.ultima.data)}`);
  desenharMercados();
  const teto = Math.max(...p.compras.map((c) => c.etiqueta), p.media);
  $('p-historico').innerHTML = [...p.compras].reverse().map((c) => `
    <li><span class="quando">${dia(c.data)}</span>
      <span class="barra"><i class="cheia" style="width:${(c.etiqueta / teto) * 100}%"></i><i style="width:${(c.unitario / teto) * 100}%"></i></span>
      <span class="valor">${reais(c.unitario)}</span>
      <span class="apoio">${esc(c.mercado)}${c.etiqueta - c.unitario >= 0.01 ? `, etiqueta ${reais(c.etiqueta)}` : ''}</span></li>`).join('');
  desenharVeredito();
}

function desenharMercados() {
  const mercados = estado.mercados ? porMercado(estado.aberto) : [];
  $('p-mercados').hidden = !mercados.length;
  $('p-onde').innerHTML = mercados.map((c) => `
    <li><span class="nome">${esc(c.mercado)}</span><span class="preco">${reais(c.unitario)}<small>${curto(c.un)}</small></span>
      <span class="apoio">${haQuanto(c.data, hojeLocal())}</span></li>`).join('');
}

function desenharVeredito() {
  const p = estado.aberto, v = $('veredito');
  if (!estado.visto) {
    v.dataset.tom = 'espera';
    v.innerHTML = `<strong>Seu normal é ${reais(p.media)}</strong><span>Digite o preço da etiqueta pra comparar.</span>`;
    return;
  }
  const r = comparar(p, estado.visto);
  const pct = Math.round(Math.abs(r.diferenca) * 100);
  const titulo = r.tom === 'normal' ? 'Na média'
    : r.tom === 'bom' ? (r.recorde ? 'Menor preço até hoje' : `${pct}% mais barato`) : `${pct}% mais caro`;
  const dif = reais(Math.abs(r.aMais));
  let apoio = r.tom === 'normal' ? `Seu normal é ${reais(p.media)} ${porUn(p.un)}.`
    : `${dif} ${r.tom === 'bom' ? 'a menos' : 'a mais'} que sua média de ${reais(p.media)}.`;
  if (r.descontoNoCaixa) {
    apoio += ` Em ${dia(p.ultima.data)} a etiqueta era ${reais(p.ultima.etiqueta)} e no caixa saiu ${reais(p.ultima.unitario)}, então veja se tem desconto hoje.`;
  } else if (p.vezes === 1) apoio += ' É só 1 compra de base.';
  v.dataset.tom = r.tom;
  v.innerHTML = `<strong>${titulo}</strong><span>${esc(apoio)}</span>`;
}

function desenharCompras() {
  $('idas').innerHTML = agruparIdas(estado.compras).map((g) => `
    <details><summary><span class="nome">${esc(g.mercado)}</span><span class="preco">${reais(g.pago)}</span>
      <span class="apoio">${dia(g.data)}, ${plural(g.itens.length, 'produto', 'produtos')}${g.desconto >= 0.01 ? `, ${reais(g.desconto)} de desconto` : ''}</span></summary>
      <ul>${g.itens.map((c) => `<li><span class="nome">${esc(c.produto)}</span><span class="preco">${reais(c.pago)}</span>
        <span class="apoio">${qtdFmt.format(c.qtd)} ${c.un === 'KG' ? 'kg' : 'un'} a ${reais(c.unitario)}</span></li>`).join('')}</ul>
    </details>`).join('');
}

function desenharComparacao() {
  const c = compararMeses(estado.compras, hojeLocal());
  $('c-anterior').textContent = mesNome(c.anterior); $('c-pago-anterior').textContent = reais(c.pagoAnterior);
  $('c-atual').textContent = `${mesNome(c.atual)}, até agora`; $('c-pago-atual').textContent = reais(c.pagoAtual);
  $('c-diferenca').textContent = !c.diferenca ? 'Os dois meses estão iguais'
    : `${reais(Math.abs(c.diferenca))} a ${c.diferenca > 0 ? 'mais' : 'menos'} que em ${mesNome(c.anterior)}`;
}

function desenharResumo() {
  desenharComparacao();
  const ms = meses(estado.compras);
  if (!ms.includes(estado.mes)) estado.mes = '';
  $('meses').innerHTML = [['', 'Tudo'], ...ms.map((m) => [m, mesNome(m)])]
    .map(([v, t], i) => chip(`mes-${i}`, v, t, v === estado.mes)).join('');
  const r = resumir(estado.compras, estado.mes);
  $('r-total').textContent = reais(r.pago);
  $('r-desconto').textContent = `${reais(r.desconto)} de desconto no período`;
  const maior = r.categorias[0]?.valor || 1;
  $('r-categorias').innerHTML = r.categorias.map((c) => `
    <li><span class="nome">${esc(c.nome)}</span><span class="preco">${reais(c.valor)}</span>
      <span class="barra"><i style="width:${Math.max(0.5, (c.valor / maior) * 100)}%"></i></span>
      <span class="parte">${c.parte < 0.01 ? 'menos de 1%' : `${Math.round(c.parte * 100)}%`}</span></li>`).join('');
}

function irPara(aba) {
  estado.aba = aba;
  for (const s of ['consultar', 'compras', 'resumo']) $(s).hidden = s !== aba;
  for (const b of $('abas').children) b.setAttribute('aria-current', b.dataset.aba === aba ? 'page' : 'false');
  scrollTo(0, 0);
}

function abrir(chave, preco = 0) {
  estado.aberto = estado.produtos.find((p) => p.chave === chave);
  if (!estado.aberto) return;
  estado.rolagem = scrollY;
  estado.visto = preco; $('visto').value = preco ? fmt.format(preco) : '';
  $('p-foto').hidden = true;
  desenharProduto();
  $('app').hidden = true; $('produto').hidden = false;
  scrollTo(0, 0);
  if (!preco) $('visto').focus(); // dentro do toque, então o iPhone já abre o teclado
  if (estado.historico) history.pushState({ produto: true }, ''); // deixa o gesto de voltar do iPhone fechar o produto
}

function fechar() {
  estado.aberto = null;
  $('produto').hidden = true; $('app').hidden = false;
  scrollTo(0, estado.rolagem);
}

// A leitura da foto é um palpite: a pessoa vê o que foi lido e corrige se precisar.
export function abrirDaFoto(chave, preco) {
  abrir(chave, preco ?? 0);
  if (!estado.aberto) return;
  $('p-foto').textContent = preco ? 'Lido da foto. Confira o produto e o preço.' : 'Achei o produto, mas não o preço. Digite o da etiqueta.';
  $('p-foto').hidden = false;
}

// Produto que não está nas compras: mostra os parecidos pela primeira palavra que der resultado.
export function procurarDaFoto(nome, preco) {
  const palavra = nome.split(/\s+/).filter((t) => t.length > 2)
    .find((t) => buscar(estado.produtos, t, '').length);
  $('busca').value = palavra ?? '';
  estado.categoria = ''; desenharChips(); desenharLista();
  return `Li "${nome}"${preco ? ` por ${reais(preco)}` : ''}. Não achei nas suas compras.${palavra ? ' Veja os parecidos.' : ''}`;
}

export function limparTela() {
  if (estado.aberto) fechar();
  $('busca').value = '';
  mostrarDados([]);
  $('vazio').hidden = true; // ainda não se sabe se a planilha está vazia
}

export function ligarTela({ historico = true } = {}) {
  estado.historico = historico;
  $('busca').addEventListener('input', () => { desenharLista(); });
  $('limpar').addEventListener('click', () => { $('busca').value = ''; desenharLista(); $('busca').focus(); });
  $('procurar').addEventListener('submit', (e) => { e.preventDefault(); $('busca').blur(); });
  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    estado.categoria = b.dataset.valor;
    for (const c of $('chips').children) c.setAttribute('aria-pressed', c === b);
    desenharLista();
  });
  $('meses').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    estado.mes = b.dataset.valor; desenharResumo();
  });
  $('lista').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) abrir(b.dataset.chave); });
  $('abas').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) irPara(b.dataset.aba); });
  // Digita só os números, igual app de banco: 1290 vira 12,90.
  $('visto').addEventListener('input', (e) => {
    const n = Number(e.target.value.replace(/\D/g, '').slice(0, 8)) / 100;
    estado.visto = n;
    e.target.value = n ? fmt.format(n) : '';
    e.target.setSelectionRange?.(e.target.value.length, e.target.value.length);
    desenharVeredito();
  });
  $('voltar').addEventListener('click', () => { if (estado.historico && history.state?.produto) history.back(); else fechar(); });
  addEventListener('popstate', () => { if (estado.aberto) fechar(); });
}
