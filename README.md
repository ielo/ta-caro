# Tá caro?

PWA que compara o preço da gôndola com o que já foi pago. A planilha do Google é o banco de dados.

    celular -> Vercel (senha) -> /api/dados -> Apps Script (chave) -> aba "Compras"

- `public/`: a tela. `calculo.js` faz as contas, `tela.js` desenha, `app.js` cuida de senha, rede e cópia offline.
- `api/` e `lib/`: servidor. Nenhum dado de compra fica no código nem no navegador de quem não entrou.
- `google/Codigo.gs`: a ponte colada na planilha. Só lê, e só com a chave.
- `ferramentas/montar-previa.js`: gera a mesma tela como página privada no claude.ai.

O repositório é público: chave, senha, endereço do Apps Script e dados de compra ficam só nas variáveis da Vercel e na planilha, nunca aqui.

A aba Compras é lida pelas colunas A a K, na ordem atual. Mudar a ordem quebra o app.

## Colocar no ar

1. Na planilha (no computador): Extensões > Apps Script, cole `google/Codigo.gs`, salve, rode `configurar` e autorize. Copie a chave do registro.
2. Implantar > Nova implantação > App da Web, executar como **você**, acesso **qualquer pessoa**. Copie o endereço que termina em `/exec`.
3. Na Vercel: crie o projeto a partir do repositório e preencha as três variáveis de `.env.example` em Production, com o tipo **Secret**. `SENHA_APP` tem no mínimo 10 caracteres.
4. No iPhone: abra o endereço no Safari, Compartilhar > Adicionar à Tela de Início.

Trocar `SENHA_APP` ou `PLANILHA_CHAVE` e reimplantar derruba todos os aparelhos.
Ao mudar arquivos de `public/`, suba o número em `VERSAO` no `sw.js`.

## CI/CD com Harness

`.harness/ta-caro.yaml`, em máquinas Linux do Harness Cloud:

1. **Verificar** (todo push na main e todo PR): testes, com o resultado na aba Tests. Não recebe nenhum segredo.
2. **Publicar** (só na main): `vercel pull`, `vercel build --prod`, `vercel deploy --prebuilt --prod`, e depois `ferramentas/fumaca.sh` confere que o app abre e que `/api/dados` responde 401 sem senha.

Por enquanto quem publica é a própria Vercel, a cada push na main. No mesmo commit em que o pipeline da Harness entrar em uso, `vercel.json` ganha `"git": { "deploymentEnabled": false }`, e só a Harness publica. Os dois nunca ficam ligados juntos.

| Onde | O quê |
| --- | --- |
| Harness | `vercel_token` (limitado a este projeto), `vercel_org_id`, `vercel_project_id`, conector GitHub `github_ielo` |
| Vercel | `SENHA_APP`, `PLANILHA_URL`, `PLANILHA_CHAVE`, como Secret: o `vercel pull` não devolve esses valores, então eles não passam pela Harness |

Falta criar na Harness: projeto `ta_caro`, conector, segredos, pipeline remoto apontando pra este arquivo e dois gatilhos (push na main e PR). Como o repositório é público, o gatilho de PR só deve aceitar PRs do dono.

Depois: prévia por PR, busca de segredos e vulnerabilidades, aprovação antes de publicar, volta automática (`vercel rollback`) se a conferência falhar, aviso no celular.

## Testar

`npm test` (sem instalar nada). Os testes usam dados inventados e rodam o `Codigo.gs` de verdade numa planilha falsa.
