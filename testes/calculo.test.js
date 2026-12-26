import test, { describe } from 'node:test'; import assert from 'node:assert/strict';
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
// O grupo vira <testsuite> no relatório JUnit; sem ele a Harness conta 0 testes.
describe('contas', () => {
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
});
