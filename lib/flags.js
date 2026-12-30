// Feature flags da Harness (FME). Quem decide é o servidor; a chave nunca vai pro aparelho.
import { DONO } from './conta.js';

export const FOTO = 'foto_do_produto';
export const MERCADOS = 'onde_mais_barato';
const ESPERA = 2500;
const ate = (ms, promessa) => { let t; return Promise.race([promessa, new Promise((ok) => { t = setTimeout(ok, ms); })]).finally(() => clearTimeout(t)); };

// Na dúvida (sem chave, sem rede, flag inexistente), desligada: o app continua como sempre foi.
// Busca a flag a cada consulta, porque a Vercel congela a função entre um pedido e outro
// e uma cópia guardada poderia continuar ligada depois do "Kill".
export async function ligada(flag, usuario) {
  const chave = process.env.HARNESS_FME_CHAVE;
  if (!chave) return false;
  let cliente;
  try {
    const { SplitFactory } = await import('@splitsoftware/splitio');
    const teste = process.env.TESTE_LOCAL && process.env.FLAGS_URL;
    cliente = SplitFactory({
      core: { authorizationKey: chave, labelsEnabled: false, IPAddressesEnabled: false },
      startup: { readyTimeout: ESPERA / 1000, requestTimeoutBeforeReady: ESPERA / 1000, retriesOnFailureBeforeReady: 0 },
      streamingEnabled: false,
      ...(teste && { urls: { sdk: teste, events: teste, auth: teste, telemetry: teste } }),
    }).client();
    await cliente.whenReady();
    return cliente.getTreatment(usuario ?? DONO, flag) === 'on';
  } catch (e) {
    console.error(`flag ${flag}: a Harness não respondeu (${e?.message ?? 'sem motivo'})`);
    return false;
  } finally {
    // destroy() entrega à Harness o registro de quem viu o quê.
    if (cliente) await ate(1000, cliente.destroy().catch(() => {}));
  }
}

export const fotoLigada = async (usuario) => Boolean(process.env.ANTHROPIC_API_KEY) && ligada(FOTO, usuario);
export const mercadosLigados = (usuario) => ligada(MERCADOS, usuario);
