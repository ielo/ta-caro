# Tá caro?

PWA que compara o preço da gôndola com o que já foi pago. A planilha do Google é o banco de dados.

    celular -> Vercel (senha) -> /api/dados -> Apps Script (chave) -> aba "Compras"

- `public/`: a tela. `calculo.js` faz as contas, `tela.js` desenha, `nova.js` cuida do formulário de compra, `foto.js` da foto, `app.js` cuida de senha, rede e cópia offline.
- `api/` e `lib/`: servidor. Nenhum dado de compra fica no código nem no navegador de quem não entrou.
- `google/Codigo.gs`: a ponte colada na planilha. Só responde com a chave. Lê compras, cria a planilha de cada conta e acrescenta linhas; nunca altera nem apaga as que existem.
- `ferramentas/montar-previa.js`: gera a mesma tela como página privada no claude.ai.

O repositório é público: chave, senha, endereço do Apps Script e dados de compra ficam só nas variáveis da Vercel e na planilha, nunca aqui.

A aba Compras é lida pelas colunas A a K, na ordem atual. Mudar a ordem quebra o app.

## Contas

- **Dono:** entra com o usuário `ta-caro` (ou em branco) e a `SENHA_APP`. Vê a planilha original.
- **Convidados:** tocam em "Criar minha conta" e informam o código de convite. Cada um ganha uma planilha vazia, "Tá caro? - nome", no Drive do dono, e só vê a dele.
- Sem `CODIGO_CONVITE` na Vercel, o cadastro fica fechado. São no máximo 20 contas (`MAX_CONTAS`).
- As senhas ficam embaralhadas (scrypt) nas propriedades do Apps Script. Pra apagar uma conta, remova `CONTA_nome` em Configurações do projeto > Propriedades do script; a planilha continua no Drive.

Ao mudar o `Codigo.gs`: cole a versão nova, rode `configurar` pra autorizar e use Implantar > Gerenciar implantações > Editar > Nova versão. Assim o endereço continua o mesmo.

## Foto do produto

O botão "Tirar foto do produto" lê a etiqueta com a API da Claude e abre a comparação com o preço preenchido, pra pessoa conferir. Fica atrás da feature flag `foto_do_produto` (Harness FME, tratamentos `on` e `off`), avaliada no servidor em `lib/flags.js`.

- Variáveis na Vercel: `HARNESS_FME_CHAVE` (SDK API key do tipo server-side, do ambiente de produção) e `ANTHROPIC_API_KEY`. Sem uma delas, ou se a Harness não responder, o recurso fica desligado e o resto funciona igual.
- A chave de cada pessoa na flag é o usuário do app; o dono é `ta-caro`.
- Pra API da Claude vão a foto reduzida, sem localização, e os nomes dos produtos já comprados. Preços, mercados e datas não vão. Pra Harness vão o usuário e o tratamento que ele recebeu.

## Colocar no ar

1. Na planilha (no computador): Extensões > Apps Script, cole `google/Codigo.gs`, salve, rode `configurar` e autorize. Copie a chave do registro.
2. Implantar > Nova implantação > App da Web, executar como **você**, acesso **qualquer pessoa**. Copie o endereço que termina em `/exec`.
3. Na Vercel: crie o projeto a partir do repositório e preencha as variáveis de `.env.example` em Production, com o tipo **Secret**. `SENHA_APP` tem no mínimo 10 caracteres e `CODIGO_CONVITE`, 8.
4. No iPhone: abra o endereço no Safari, Compartilhar > Adicionar à Tela de Início.

Trocar `SENHA_APP` ou `PLANILHA_CHAVE` e reimplantar derruba todos os aparelhos.
Ao mudar arquivos de `public/`, suba o número em `VERSAO` no `sw.js`.

## CI/CD com Harness

`.harness/ta-caro.yaml`, em máquinas Linux do Harness Cloud:

1. **Verificar** (todo push na main e todo PR): testes, com o resultado na aba Tests. Não recebe nenhum segredo.
2. **Publicar** (só na main): `vercel pull`, `vercel build --prod`, `vercel deploy --prebuilt --prod`, e depois `ferramentas/fumaca.sh` confere que o app abre e que `/api/dados` responde 401 sem senha.

O deploy automático da Vercel está desligado em `vercel.json` (`git.deploymentEnabled: false`), então só o pipeline da Harness publica.

| Onde | O quê |
| --- | --- |
| Harness | `vercel_token` (limitado a este projeto), `vercel_org_id`, `vercel_project_id`, conector GitHub `github_ielo` |
| Vercel | `SENHA_APP`, `PLANILHA_URL`, `PLANILHA_CHAVE`, `CODIGO_CONVITE`, como Secret: o `vercel pull` não devolve esses valores, então eles não passam pela Harness |

Falta criar na Harness: projeto `ta_caro`, conector, segredos, pipeline remoto apontando pra este arquivo e dois gatilhos (push na main e PR). Como o repositório é público, o gatilho de PR só deve aceitar PRs do dono.

Depois: prévia por PR, busca de segredos e vulnerabilidades, aprovação antes de publicar, volta automática (`vercel rollback`) se a conferência falhar, aviso no celular.

## Testar

`npm ci` e `npm test`. Os testes usam dados inventados, rodam o `Codigo.gs` de verdade numa planilha falsa e os SDKs da Harness e da Claude contra servidores falsos.


Testes de navegador, em `testes/navegador/`: `npx playwright install chromium webkit` na primeira vez e `npm run test:navegador`. Abrem o app como iPhone (motor do Safari) e Android (Chrome), com planilha, Harness e IA de mentira. São poucos de propósito: detalhe de conta se testa em `testes/`. Ao mudar a versão do `@playwright/test`, mude junto a imagem do passo `browser_tests` no pipeline.
