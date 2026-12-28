// Freio simples contra chute de senha e de convite (por instância do servidor).
const erros = new Map();
const LIMITE = 8, JANELA = 15 * 60 * 1000;

const ipDe = (req) => String(req.headers['x-real-ip'] ?? req.headers['x-forwarded-for'] ?? 'local').split(',')[0].trim();
const recentes = (ip) => (erros.get(ip) ?? []).filter((t) => Date.now() - t < JANELA);

export const travado = (req) => recentes(ipDe(req)).length >= LIMITE;
export const perdoar = (req) => erros.delete(ipDe(req));
export async function errou(req) {
  const ip = ipDe(req), lista = recentes(ip);
  if (erros.size > 1000) erros.clear();
  erros.set(ip, [...lista, Date.now()]);
  await new Promise((ok) => setTimeout(ok, 700));
}
export const RECADO = 'Muitas tentativas. Espere 15 minutos.';
