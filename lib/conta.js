import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);
export const DONO = 'ta-caro'; // entra com SENHA_APP e vê a planilha original
export const SENHA_MINIMA = 8;

// "João " e "joao" são a mesma pessoa. Devolve null se o nome não serve.
export function nomeLimpo(t) {
  const n = String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  return /^[a-z0-9_-]{3,20}$/.test(n) ? n : null;
}

export async function embaralhar(senha, sal = randomBytes(16).toString('hex')) {
  return `${sal}:${(await derivar(senha, sal, 32)).toString('hex')}`;
}

// Sem conta também faz a conta toda, pra demora não revelar quem existe.
export async function confere(senha, guardada) {
  const alvo = guardada ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`;
  const feita = await embaralhar(senha, alvo.split(':')[0]);
  return feita.length === alvo.length && timingSafeEqual(Buffer.from(feita), Buffer.from(alvo)) && guardada !== null;
}
