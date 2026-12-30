// Imitam a Harness FME e a API da Claude, pra testar os SDKs de verdade sem rede nem custo.
import http from 'node:http';

export function harnessFalsa() {
  const f = { alvos: [], alvosMercados: [], morta: false, fora: false, impressoes: [] };
  const flag = (name, whitelist) => ({ name, trafficTypeName: 'user', status: 'ACTIVE', killed: f.morta, defaultTreatment: 'off', changeNumber: 1, algo: 2, seed: 1, trafficAllocation: 100, trafficAllocationSeed: 1, configurations: {}, sets: [],
    conditions: [
      { conditionType: 'WHITELIST', label: 'alvo', partitions: [{ treatment: 'on', size: 100 }], matcherGroup: { combiner: 'AND', matchers: [{ matcherType: 'WHITELIST', negate: false, whitelistMatcherData: { whitelist } }] } },
      { conditionType: 'ROLLOUT', label: 'resto', partitions: [{ treatment: 'on', size: 0 }, { treatment: 'off', size: 100 }], matcherGroup: { combiner: 'AND', matchers: [{ matcherType: 'ALL_KEYS', negate: false }] } }] });
  f.srv = http.createServer(async (req, res) => {
    let t = ''; for await (const p of req) t += p;
    if (f.fora) { res.statusCode = 500; return res.end(); }
    if (req.url.includes('/testImpressions/bulk')) f.impressoes.push(...JSON.parse(t));
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(req.url.startsWith('/splitChanges') ? { ff: { s: -1, t: 1, d: [flag('foto_do_produto', f.alvos), flag('onde_mais_barato', f.alvosMercados)] }, rbs: { s: -1, t: -1, d: [] } } : {}));
  });
  return f;
}

export function claudeFalsa() {
  const f = { resposta: {}, parada: 'end_turn', status: 200, pedidos: [] };
  f.srv = http.createServer(async (req, res) => {
    let t = ''; for await (const p of req) t += p;
    f.pedidos.push({ url: req.url, beta: req.headers['anthropic-beta'], corpo: JSON.parse(t) });
    res.statusCode = f.status; res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(f.status === 200
      ? { id: 'msg_1', type: 'message', role: 'assistant', model: 'x', stop_reason: f.parada, content: [{ type: 'text', text: JSON.stringify(f.resposta) }], usage: { input_tokens: 1, output_tokens: 1 } }
      : { type: 'error', error: { type: 'invalid_request_error', message: 'x' } }));
  });
  return f;
}
