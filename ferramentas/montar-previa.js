// Gera a prévia privada no claude.ai: a mesma tela, lendo a planilha pela conexão Google Sheets de quem abre.
// Uso: node ferramentas/montar-previa.js ID_DA_PLANILHA saida.html
import { readFile, writeFile } from 'node:fs/promises';
const [, , id, saida] = process.argv;
const ler = (n, c = 'utf8') => readFile(new URL(`../public/${n}`, import.meta.url), c);
const html = await ler('index.html');
const corpo = html.split('<!-- tela:inicio -->')[1].split('<!-- tela:fim -->')[0]
  .replace('<button type="button" id="sair">Sair</button>', '').replace('<button type="button" id="adicionar">Adicionar compra</button>', '').replace('<div id="app" hidden>', '<div id="app">');
const css = (await ler('estilo.css')).replace('url(archivo.woff2)', `url(data:font/woff2;base64,${(await ler('archivo.woff2', null)).toString('base64')})`);
const js = [await ler('calculo.js'), await ler('tela.js')].join('\n')
  .replace(/^import \{[\s\S]*?\} from '[^']+';\n/gm, '').replace(/^export /gm, '');
await writeFile(saida, `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Tá caro?</title>
<meta name="claude:search" content="App de celular para comparar o preço da gôndola com a média já paga, em amarelo e preto como etiqueta de supermercado. A pessoa busca o produto, digita o preço e vê verde ou vermelho. Também mostra compras por data e total por categoria.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>${css}</style></head><body>${corpo}
<script type="module">
${js}
const PEDIDO = { spreadsheetId: ${JSON.stringify(id)}, range: 'Compras!A1:K5000' };
const RECADOS = {
  needs_reauth: 'O Google Sheets precisa ser reconectado na sua conta Claude.',
  server_not_connected: 'O Google Sheets não está conectado na sua conta Claude.',
  consent_required: 'Falta você permitir a leitura do Google Sheets nesta página.',
  approval_required: 'Falta você permitir a leitura do Google Sheets nesta página.',
  not_granted: 'Falta você permitir a leitura do Google Sheets nesta página.',
};
let mcp = null, parar = null, temDados = false;
function receber(ev) {
  if (ev.type === 'error') {
    avisar((RECADOS[ev.error.code] ?? 'A planilha não respondeu.') + (temDados ? '' : ' Toque em Atualizar pra tentar de novo.'));
    return;
  }
  let p = ev.result.payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch {} }
  const linhas = p?.values ?? p?.content?.values;
  if (!Array.isArray(linhas)) { avisar('A planilha respondeu num formato que não reconheci.'); return; }
  temDados = true; mostrarDados(linhas);
  avisar('Planilha lida às ' + new Date(ev.result.cache?.storedAt ?? Date.now()).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.');
}
async function lerAgora() {
  avisar('Buscando na planilha…');
  mcp ??= await claude.use('mcp');
  if (!mcp) { avisar('Abra esta página no claude.ai, com a sua conta, pra ler a planilha.'); return; }
  parar?.();
  parar = mcp.watchTool('Google Sheets', 'get_values', PEDIDO, receber);
}
ligarTela({ historico: false });
$('atualizar').addEventListener('click', lerAgora);
const hot = globalThis.claude?.hot;
$('busca').value = hot?.data?.busca ?? '';
hot?.snapshot?.(() => ({ busca: $('busca').value }));
lerAgora();
</script></body></html>
`);
