// Foto do produto: diminui a imagem aqui no aparelho, manda ler e abre o veredito.
import { lerCompras, agruparProdutos } from './calculo.js';
import { abrirDaFoto, procurarDaFoto } from './tela.js';

const $ = (id) => document.getElementById(id);
const LADO = 1400;
let vez = 0;

async function diminuir(arquivo) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, LADO / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
  return c.toDataURL('image/jpeg', 0.8).split(',')[1]; // o canvas também tira o local da foto (EXIF)
}

export function mostrarFoto(ligada) { $('foto').hidden = !ligada; if (!ligada) esquecerFoto(); }
// Descarta uma leitura em andamento, por exemplo ao sair da conta.
function esquecerFoto() { vez++; $('foto-recado').textContent = ''; $('fotografar').disabled = false; }

export function ligarFoto({ linhas, aoSairDaConta }) {
  $('fotografar').addEventListener('click', () => $('foto-arquivo').click());
  $('foto-arquivo').addEventListener('change', async (e) => {
    const arquivo = e.target.files[0]; e.target.value = '';
    if (!arquivo) return;
    const esta = ++vez, dizer = (t) => { $('foto-recado').textContent = t; };
    $('fotografar').disabled = true; dizer('Lendo a foto…');
    try {
      let imagem;
      try { imagem = await diminuir(arquivo); } catch { if (esta === vez) dizer('Não consegui abrir essa foto.'); return; }
      const produtos = agruparProdutos(lerCompras(linhas()).compras);
      const r = await fetch('/api/foto', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ imagem, produtos: produtos.map((p) => ({ nome: p.produto, un: p.un })) }) });
      const lido = await r.json().catch(() => ({}));
      if (esta !== vez) return;
      if (r.status === 401) return aoSairDaConta();
      if (!r.ok) { if (lido.desligada) mostrarFoto(false); return dizer(lido.erro || 'Não consegui ler a foto agora.'); }
      if (!lido.achou) return dizer('Não achei um produto nessa foto. Chegue mais perto da etiqueta.');
      dizer('');
      // Se a pessoa já foi pra outra tela, não puxa ela de volta.
      if ($('app').hidden || $('consultar').hidden) return;
      if (lido.indice !== null) abrirDaFoto(produtos[lido.indice].chave, lido.preco);
      else dizer(procurarDaFoto(lido.nome, lido.preco));
    } catch { if (esta === vez) dizer('Sem conexão. Tente de novo.'); } finally { if (esta === vez) $('fotografar').disabled = false; }
  });
}
