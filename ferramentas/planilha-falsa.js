// Roda o google/Codigo.gs de verdade com uma planilha de mentira, incluindo o redirecionamento do Google.
import http from 'node:http'; import vm from 'node:vm'; import { readFileSync } from 'node:fs'; import { randomUUID } from 'node:crypto';
export function planilhaFalsa(linhas) {
  const props = {}, registro = [], criadas = new Map();
  // Guarda as linhas como o Google: a primeira é o cabeçalho.
  const planilha = (id, todas) => {
    const aba = { setName: () => aba, appendRow: (l) => { todas.push(l.map((v) => (typeof v === 'string' ? v.replace(/^'/, '') : v))); return aba; }, getLastRow: () => todas.length, getRange: () => ({ getValues: () => ctx.montar(todas.slice(1)) }) };
    return { todas, getId: () => id, getSheets: () => [aba], getSheetByName: () => aba, getSpreadsheetTimeZone: () => 'UTC', setSpreadsheetTimeZone() {}, setSpreadsheetLocale() {} };
  };
  const original = planilha('dono', [['Data'], ...linhas]);
  const ctx = vm.createContext({ Logger: { log: (t) => registro.push(t) },
    Utilities: { getUuid: randomUUID, formatDate: (d) => d.toISOString().slice(0, 10) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, getKeys: () => Object.keys(props), setProperty: (k, v) => { props[k] = v; } }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => original, openById: (id) => criadas.get(id),
      create: () => { const p = planilha(randomUUID(), []); criadas.set(p.getId(), p); return p; } } });
  ctx.montar = vm.runInContext(`(ls)=>JSON.parse(JSON.stringify(ls)).map(l=>{ if(l[0]) l[0]=new Date(l[0].slice(0,10)+'T12:00:00Z'); return l })`, ctx);
  vm.runInContext(readFileSync(new URL('../google/Codigo.gs', import.meta.url), 'utf8'), ctx);
  ctx.configurar();
  const respostas = new Map();
  const srv = http.createServer(async (req, res) => {
    if (req.method === 'GET') { res.setHeader('content-type', 'application/json'); return res.end(respostas.get(req.url) ?? '{}'); }
    let t = ''; for await (const p of req) t += p;
    const id = `/echo/${randomUUID()}`; respostas.set(id, ctx.doPost({ postData: { contents: t } }).t);
    res.writeHead(302, { location: id }).end();
  });
  return { srv, chave: props.CHAVE, registro, props, criadas, celula: ctx.celula_ };
}
