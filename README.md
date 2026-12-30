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

## Onde está mais barato

Na tela do produto, mostra o último preço pago em cada mercado, do mais barato pro mais caro, e há quanto tempo foi. Só aparece com dois mercados ou mais. Fica atrás da feature flag `onde_mais_barato` (tratamentos `on` e `off`), que usa a mesma `HARNESS_FME_CHAVE` e segue as mesmas regras: na dúvida, desligada.

## Colocar no ar

1. Na planilha (no computador): Extensões > Apps Script, cole `google/Codigo.gs`, salve, rode `configurar` e autorize. Copie a chave do registro.
2. Implantar > Nova implantação > App da Web, executar como **você**, acesso **qualquer pessoa**. Copie o endereço que termina em `/exec`.
3. Na Vercel: crie o projeto a partir do repositório e preencha as variáveis de `.env.example` em Production, com o tipo **Secret**. `SENHA_APP` tem no mínimo 10 caracteres e `CODIGO_CONVITE`, 8.
4. No iPhone: abra o endereço no Safari, Compartilhar > Adicionar à Tela de Início.

Trocar `SENHA_APP` ou `PLANILHA_CHAVE` e reimplantar derruba todos os aparelhos.
Ao mudar arquivos de `public/`, suba o número em `VERSAO` no `sw.js`.

## Do código à produção, com a Harness

O pipeline fica em `.harness/orgs/sandbox/projects/ielo_sandemo/pipelines/pipeline_4320.yaml` e roda em máquinas Linux do Harness Cloud. Todo push na `main` dispara um Run.

    chamado no Jira -> PR com TC-número -> Verify -> Security -> aprovação -> deploy -> smoke test -> chamado resolvido

1. **Verify:** usa o template `ci_node`, versão `Version1`. Roda testes de código e de navegador, com o resultado na aba Tests. O passo Coverage (`ferramentas/cobertura.sh`) envia a cobertura pra Harness. Não recebe nenhum segredo da Vercel.
2. **Security:** usa o template `ci_seguro`, versão `Version1`, guardado na Harness. Procura segredos (Gitleaks) e código inseguro (Semgrep e Harness Code) e lista os componentes do app (SBOM) e os de IA (AIBOM).
3. **Deploy**, só na `main`:
   - espera a aprovação de uma pessoa;
   - chama o template `cd_vercel`, versão `Version1`, que anota a versão que está no ar e publica a nova com a CLI da Vercel;
   - `ferramentas/fumaca.sh` confere que o app abre e que `/api/dados` responde 401 sem senha. Se falhar, volta pra versão anterior e o Run termina em erro;
   - muda o chamado do Jira pra Resolvido, e o próprio Jira avisa quem pediu.

Uma política (OPA), também guardada na Harness, exige os scanners e a aprovação humana antes de qualquer passo que publique.

O deploy automático da Vercel está desligado em `vercel.json` (`git.deploymentEnabled: false`), então só o pipeline publica.

### Ligar uma entrega a um chamado

Comece o **título do PR** com o número: `TC-1 Compara o mês com o anterior`. No merge, o GitHub leva o título pro commit, e a própria Harness tira o número dali (`<+codebase.commitMessage>`). Vale um chamado por PR. Sem número, o passo do Jira é pulado. Falha no Jira ou no envio da cobertura aparece no passo, mas não barra nem desfaz o deploy.

### O que precisa existir

| Onde | O quê |
| --- | --- |
| Harness, segredos | `vercel_token` (limitado a este projeto), `vercel_org_id`, `vercel_project_id` |
| Harness, conectores | `my_github` e `jira_demo` |
| Harness, outros | templates `ci_node`, `ci_seguro` e `cd_vercel`, política, gatilho de push na `main` e as flags `foto_do_produto` e `onde_mais_barato` |
| Vercel | `SENHA_APP`, `PLANILHA_URL`, `PLANILHA_CHAVE`, `CODIGO_CONVITE`, `HARNESS_FME_CHAVE`, `ANTHROPIC_API_KEY`, como Secret: o `vercel pull` não devolve esses valores, então eles não passam pela Harness |

### Bom saber

- **Mudou o próprio pipeline?** O primeiro Run depois do merge pode usar o YAML antigo. Aborte, use Reload from Git e inicie um Run novo, não um Re-run.
- **Demonstrar a volta automática:** rode com `SIMULAR_FALHA` igual a `sim`. Publica de verdade e volta em seguida.
- As branches `demo/*` têm falhas de propósito. Não mescle.

## Testar

`npm ci` e `npm test`. Os testes usam dados inventados, rodam o `Codigo.gs` de verdade numa planilha falsa e os SDKs da Harness e da Claude contra servidores falsos.

Testes de navegador, em `testes/navegador/`: `npx playwright install chromium webkit` na primeira vez e `npm run test:navegador`. Abrem o app como iPhone (motor do Safari) e Android (Chrome), com planilha, Harness e IA de mentira. São poucos de propósito: detalhe de conta se testa em `testes/`. Ao mudar a versão do `@playwright/test`, mude junto a imagem do passo `browser_tests` no pipeline.
