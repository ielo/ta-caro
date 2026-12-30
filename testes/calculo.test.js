import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../public/calculo.js';
// Dados inventados.
const linhas = [
  ['Data', 'Mercado', 'Categoria', 'Produto', 'Qtd', 'Un', 'x', 'x', 'x', 'x', 'x'],
  ['10/01/2026', 'Mercado A', 'Bebidas', 'Suco de maçã 1L', '2', 'UN', 'R$ 10,00', 'R$ 20,00', 'R$ 4,00', 'R$ 16,00', 'R$ 8,00'],
  ['2026-02-10', 'Mercado B', 'Bebidas', 'Suco de maçã 1L', 1, 'UN', 15, 15, 3, 12, 12],
  ['2026-02-10', 'Mercado B', 'Frete e taxas', 'Frete', 1, 'UN', 5, 5, 0, 5, 5],
  ['', '', '', '', '', '', '', '', '', '', ''],
  ['2026-02-11', 'Mercado B', 'Bebidas', 'Sem preço', 1, 'UN', '', '', '', '', ''],
];
const { compras, ignoradas } = C.lerCompras(linhas);
const [suco] = C.agruparProdutos(compras);
test('números e datas nos dois formatos', () => {
  assert.equal(C.numero('R$ 1.523,79'), 1523.79); assert.equal(C.numero('0,455'), 0.455); assert.equal(C.numero(''), null);
  assert.equal(C.dataIso('9/3/2026'), '2026-03-09'); assert.equal(C.dataIso('lixo'), null);
});
test('leitura ignora vazias, conta incompletas e tira frete da consulta', () => {
  assert.equal(compras.length, 3); assert.equal(ignoradas, 1); assert.equal(C.agruparProdutos(compras).length, 1);
});
test('média, menor e último', () => {
  assert.equal(suco.media, 10); assert.equal(suco.menor.mercado, 'Mercado A'); assert.equal(suco.ultima.unitario, 12);
});
test('busca sem acento e fora de ordem', () => assert.equal(C.buscar([suco], '1l MACA', '').length, 1));
test('veredito', () => {
  assert.equal(C.comparar(suco, 8).recorde, true); assert.equal(C.comparar(suco, 9).tom, 'bom');
  assert.equal(C.comparar(suco, 10.1).tom, 'normal'); assert.equal(C.comparar(suco, 12).tom, 'caro');
  assert.equal(C.comparar(suco, 15).descontoNoCaixa, true); assert.equal(C.comparar(suco, 20).descontoNoCaixa, false);
});
test('resumo por mês', () => { assert.equal(C.resumir(compras, '2026-02').pago, 17); assert.deepEqual(C.meses(compras), ['2026-02', '2026-01']); });
test('compara o mês com o anterior', () => {
  const ver = (hoje, lista = compras) => { const c = C.compararMeses(lista, hoje); return [c.anterior, c.pagoAnterior, c.atual, c.pagoAtual, c.diferenca]; };
  assert.deepEqual(ver('2026-02-15'), ['2026-01', 16, '2026-02', 17, 1]);
  assert.deepEqual(ver('2026-03-01'), ['2026-02', 17, '2026-03', 0, -17]);
  assert.deepEqual(ver('2026-01-31'), ['2025-12', 0, '2026-01', 16, 16]);
  assert.deepEqual(ver('2026-02-15', []), ['2026-01', 0, '2026-02', 0, 0]);
  const quebrados = [0.1, 0.2].map((pago) => ({ data: '2026-02-01', pago, desconto: 0, categoria: 'x' }));
  assert.equal(C.compararMeses([...quebrados, { data: '2026-01-01', pago: 0.3, desconto: 0, categoria: 'x' }], '2026-02-15').diferenca, 0);
});

test('último preço em cada mercado, do mais barato pro mais caro', () => {
  const c = (data, mercado, unitario) => ({ data, mercado, unitario });
  const ver = (...compras) => C.porMercado({ compras }).map((x) => [x.mercado, x.unitario]);
  assert.deepEqual(ver(c('2026-01-01', 'A', 5), c('2026-02-01', 'B', 8), c('2026-03-01', 'A', 9)), [['B', 8], ['A', 9]], 'vale o último, não o menor');
  assert.deepEqual(ver(c('2026-03-01', 'A', 9), c('2026-01-01', 'A', 5), c('2026-02-01', 'B', 8)), [['B', 8], ['A', 9]], 'planilha fora de ordem');
  assert.deepEqual(ver(c('2026-01-01', 'A', 5), c('2026-02-01', 'B', 5)), [['B', 5], ['A', 5]], 'no empate, o mais recente');
  assert.deepEqual(ver(c('2026-01-01', 'Pão', 5), c('2026-02-01', 'pao', 6)), [], 'mesmo mercado escrito diferente');
  assert.deepEqual(ver(c('2026-01-01', 'A', 5), c('2026-02-01', '', 6)), [], 'sem nome não conta');
});
test('há quanto tempo', () => {
  const ver = (d) => C.haQuanto(d, '2026-12-30');
  assert.deepEqual(['2026-12-30', '2026-12-29', '2026-12-01', '2026-11-30', '2026-10-01', '2025-12-31', '2025-12-20', '2024-06-01'].map(ver),
    ['hoje', 'ontem', 'há 29 dias', 'há 1 mês', 'há 2 meses', 'há 11 meses', 'há 1 ano', 'há 2 anos']);
});
