/**
 * Ponte entre as planilhas de compras e o app Tá caro?
 * Só responde a quem manda a chave certa. Lê compras e acrescenta linhas novas, sem nunca alterar ou apagar as que existem.
 * Cada conta nova ganha uma planilha própria.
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
  if (!pedido.usuario) return json_(atender_(pedido, SpreadsheetApp.getActiveSpreadsheet()));
  // Daqui pra baixo a resposta sempre diz de quem é, pro servidor conferir.
  var conta = conta_(pedido.usuario);
  if (!conta) return json_({ usuario: pedido.usuario, erro: 'usuario' });
  if (pedido.acao === 'conta') return json_({ usuario: pedido.usuario, senha: conta.senha });
  var resposta = atender_(pedido, SpreadsheetApp.openById(conta.planilha));
  resposta.usuario = pedido.usuario;
  return json_(resposta);
}

function atender_(pedido, planilha) {
  if (pedido.acao !== 'compra') return { linhas: lerLinhas_(planilha) };
  var l = pedido.linha;
  if (!Array.isArray(l) || l.length !== CABECALHO.length) return { erro: 'pedido' };
  var d = String(l[0]).split('-');
  planilha.getSheetByName(ABA).appendRow([new Date(d[0], d[1] - 1, d[2], 12)].concat(l.slice(1).map(celula_)));
  return { gravada: true };
}

/** Texto que não começa com letra ganha apóstrofo, pra não virar fórmula nem data. */
function celula_(v) {
  return typeof v === 'string' && !/^[a-zÀ-ÿ]/i.test(v) ? "'" + v : v;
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
