// FALHA PLANTADA DE PROPÓSITO, só para demonstração. NUNCA leve este arquivo para a main.
// O nome do arquivo chega de fora e vira parte de um comando do servidor (injeção de comando).
import { exec } from 'child_process';

export default function etiqueta(req, res) {
  const arquivo = req.query.arquivo ?? req.headers['x-arquivo'];
  exec('file --brief ' + arquivo, (erro, saida) => {
    res.statusCode = erro ? 500 : 200;
    res.end(erro ? 'Não consegui ler a etiqueta.' : saida);
  });
}
