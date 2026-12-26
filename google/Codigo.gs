/**
 * Ponte entre a planilha de compras e o app Tá caro?
 * Só lê a aba Compras, e só responde a quem manda a chave certa.
 * @OnlyCurrentDoc
 */
var ABA = 'Compras';

/** Rode uma vez. Cria a chave e mostra no registro o que colar na Vercel. */
function configurar() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('CHAVE')) {
    p.setProperty('CHAVE', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  Logger.log('PLANILHA_CHAVE=' + p.getProperty('CHAVE'));
  Logger.log('Linhas lidas: ' + lerLinhas_().length);
}

function doPost(e) {
  var chave = PropertiesService.getScriptProperties().getProperty('CHAVE');
  var enviada = '';
  try { enviada = JSON.parse(e.postData.contents).chave; } catch (erro) {}
  if (!chave || enviada !== chave) return json_({ erro: 'chave' });
  return json_({ linhas: lerLinhas_() });
}

function lerLinhas_() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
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
