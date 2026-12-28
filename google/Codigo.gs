/**
 * Ponte entre as planilhas de compras e o app Tá caro?
 * Só responde a quem manda a chave certa. A planilha do dono é só lida; cada conta nova ganha uma planilha própria.
 * Precisa da permissão geral de planilhas do Google pra criar e abrir as das contas.
 */
var ABA = 'Compras';
var MAX_CONTAS = 20;
var CABECALHO = ['Data', 'Mercado', 'Categoria', 'Produto', 'Qtd', 'Un', 'Preço etiqueta', 'Total etiqueta', 'Desconto', 'Total pago', 'Preço pago'];

/** Rode uma vez, e de novo quando este código mudar: é aqui que o Google pede as permissões. */
function configurar() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('CHAVE')) {
    p.setProperty('CHAVE', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  Logger.log('PLANILHA_CHAVE=' + p.getProperty('CHAVE'));
  Logger.log('Linhas lidas: ' + lerLinhas_(SpreadsheetApp.getActiveSpreadsheet()).length);
}

function doPost(e) {
  var chave = PropertiesService.getScriptProperties().getProperty('CHAVE');
  var pedido = {};
  try { pedido = JSON.parse(e.postData.contents) || {}; } catch (erro) {}
  if (!chave || pedido.chave !== chave) return json_({ erro: 'chave' });
  if (pedido.acao === 'criar') return json_(criarConta_(pedido));
  if (!pedido.usuario) return json_({ linhas: lerLinhas_(SpreadsheetApp.getActiveSpreadsheet()) });
  // Daqui pra baixo a resposta sempre diz de quem é, pro servidor conferir.
  var conta = conta_(pedido.usuario);
  if (!conta) return json_({ usuario: pedido.usuario, erro: 'usuario' });
  if (pedido.acao === 'conta') return json_({ usuario: pedido.usuario, senha: conta.senha });
  return json_({ usuario: pedido.usuario, linhas: lerLinhas_(SpreadsheetApp.openById(conta.planilha)) });
}

function conta_(usuario) {
  var t = PropertiesService.getScriptProperties().getProperty('CONTA_' + usuario);
  return t ? JSON.parse(t) : null;
}

/** Recebe a senha já embaralhada pelo servidor: a senha de verdade nunca chega aqui. */
function criarConta_(pedido) {
  if (!/^[a-z0-9_-]{3,20}$/.test(pedido.usuario) || !pedido.senha) return { erro: 'pedido' };
  var trava = LockService.getScriptLock();
  trava.waitLock(10000);
  try {
    var p = PropertiesService.getScriptProperties();
    if (conta_(pedido.usuario)) return { usuario: pedido.usuario, erro: 'existe' };
    var contas = p.getKeys().filter(function (k) { return k.indexOf('CONTA_') === 0; }).length;
    if (contas >= MAX_CONTAS) return { usuario: pedido.usuario, erro: 'lotado' };
    var nova = SpreadsheetApp.create('Tá caro? - ' + pedido.usuario);
    nova.setSpreadsheetLocale('pt_BR');
    nova.setSpreadsheetTimeZone(SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone());
    nova.getSheets()[0].setName(ABA).appendRow(CABECALHO);
    p.setProperty('CONTA_' + pedido.usuario, JSON.stringify({ planilha: nova.getId(), senha: pedido.senha }));
    return { usuario: pedido.usuario, criada: true };
  } finally { trava.releaseLock(); }
}

function lerLinhas_(planilha) {
  var aba = planilha.getSheetByName(ABA);
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  var fuso = planilha.getSpreadsheetTimeZone();
  return aba.getRange(2, 1, ultima - 1, 11).getValues()
    .filter(function (l) { return l[3] !== ''; })
    .map(function (l) {
      if (l[0] instanceof Date) l[0] = Utilities.formatDate(l[0], fuso, 'yyyy-MM-dd');
      return l;
    });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
