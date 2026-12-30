// Entrada do PWA: senha, busca dos dados no servidor e cópia offline neste aparelho.
import { ligarTela, mostrarDados, avisar, limparTela, mostrarMercados } from './tela.js';
import { ligarNova } from './nova.js';
import { ligarFoto, mostrarFoto } from './foto.js';

const $ = (id) => document.getElementById(id);
const CHAVE = 'ta-caro:dados';
const VALIDADE = 5 * 60 * 1000;
let atual = null, buscando = false;

const guardado = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };
const guardar = (d) => { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch {} };
const hora = (ms) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function mostrarApp() { $('entrada').hidden = true; if ($('produto').hidden && $('nova').hidden) $('app').hidden = false; }
function pedirSenha() {
  atual = null;
  try { localStorage.removeItem(CHAVE); } catch {}
  limparTela(); mostrarFoto(false); mostrarMercados(false);
  $('app').hidden = $('produto').hidden = $('nova').hidden = true; $('entrada').hidden = false;
}

// Pergunta à parte, sem segurar a tela: flag que não responde é flag desligada.
async function verRecursos() {
  const deQuem = atual;
  let ligados = {};
  try { const r = await fetch('/api/recursos', { cache: 'no-store' }); if (r.ok) ligados = await r.json(); } catch {}
  if (!atual || atual !== deQuem) return;
  mostrarFoto(ligados.foto === true); mostrarMercados(ligados.mercados === true);
}

async function atualizar() {
  if (buscando) return;
  buscando = true; $('atualizar').disabled = true; avisar('Buscando na planilha…');
  try {
    const r = await fetch('/api/dados', { cache: 'no-store' });
    if (r.status === 401) { avisar(''); pedirSenha(); return; }
    const corpo = await r.json();
    if (!r.ok) throw new Error(corpo.erro || 'O servidor não respondeu direito.');
    atual = { linhas: corpo.linhas, em: Date.now() };
    guardar(atual); mostrarApp(); mostrarDados(atual.linhas);
    avisar(`Planilha lida em ${hora(atual.em)}.`);
    verRecursos();
  } catch (e) {
    mostrarApp();
    const motivo = navigator.onLine && !(e instanceof TypeError) ? e.message : 'Sem conexão.';
    avisar(atual ? `${motivo} Mostrando os preços de ${hora(atual.em)}.` : `${motivo} Toque em Atualizar pra tentar de novo.`);
  } finally { buscando = false; $('atualizar').disabled = false; }
}

// O mesmo formulário entra ou cadastra.
let cadastrando = false;
function modo(cadastro) {
  cadastrando = cadastro;
  $('so-cadastro').hidden = !cadastro;
  $('usuario').required = $('convite').required = cadastro;
  $('senha').minLength = cadastro ? 8 : 0;
  $('senha').autocomplete = cadastro ? 'new-password' : 'current-password';
  $('entrar').textContent = cadastro ? 'Criar conta' : 'Entrar';
  $('trocar').textContent = cadastro ? 'Já tenho conta' : 'Criar minha conta';
  $('erro').textContent = '';
}
$('trocar').addEventListener('click', () => modo(!cadastrando));

$('entrada').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('entrar').disabled = true; $('erro').textContent = cadastrando ? 'Criando sua planilha, leva alguns segundos…' : '';
  try {
    const r = await fetch(cadastrando ? '/api/cadastrar' : '/api/entrar', {
      method: 'POST', headers: { 'content-type': 'application/json' }, 
      body: JSON.stringify({ usuario: $('usuario').value, senha: $('senha').value, ...(cadastrando && { convite: $('convite').value }) }),
    });
    if (!r.ok) { $('erro').textContent = (await r.json().catch(() => ({}))).erro || 'Não deu pra entrar agora.'; return; }
    $('senha').value = $('convite').value = ''; $('senha').blur(); modo(false);
    await atualizar();
  } catch { $('erro').textContent = 'Sem conexão. Tente de novo.'; } finally { $('entrar').disabled = false; }
});
$('sair').addEventListener('click', async () => {
  try {
    const r = await fetch('/api/sair', { method: 'POST' });
    if (!r.ok) throw 0;
    pedirSenha();
  } catch { avisar('Precisa de internet pra sair.'); }
});
$('atualizar').addEventListener('click', atualizar);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && atual && Date.now() - atual.em > VALIDADE) atualizar();
});
addEventListener('online', () => { if (atual) atualizar(); });

ligarTela();
ligarFoto({ linhas: () => atual?.linhas ?? [], aoSairDaConta: pedirSenha });
ligarNova({ linhas: () => atual?.linhas ?? [], aoSairDaConta: pedirSenha, aoFechar: (mudou) => { if (!$('entrada').hidden) return; mostrarApp(); if (mudou) atualizar(); } });
atual = guardado();
if (atual?.linhas) { mostrarApp(); mostrarDados(atual.linhas); } else atual = null;
atualizar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
