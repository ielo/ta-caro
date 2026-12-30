import { test, expect } from './ambiente.js';

test('entra com a senha e vê os produtos', async ({ app }) => {
  await expect(app.locator('#entrada')).toBeHidden();
  await expect(app.locator('#lista')).toContainText('Café 500g');
  await expect(app.locator('#lista')).toContainText('média de 2 compras');
});

test('digita o preço da etiqueta e vê o veredito', async ({ app }) => {
  await app.getByRole('searchbox').fill('cafe');
  await app.getByRole('button', { name: /Café 500g/ }).click();
  const preco = app.getByLabel('Preço que você está vendo'), veredito = app.locator('#veredito');
  await preco.fill('2590');
  await expect(preco).toHaveValue('25,90');
  await expect(veredito).toContainText('23% mais caro');
  await preco.fill('1890');
  await expect(veredito).toContainText('Menor preço até hoje');
});

test('adiciona uma compra e ela aparece na lista', async ({ app }) => {
  await app.getByRole('button', { name: 'Compras', exact: true }).click();
  await app.getByRole('button', { name: 'Adicionar compra' }).click();
  await app.getByLabel('Produto', { exact: true }).fill('Arroz 5kg');
  await app.getByLabel('Preço de cada um').fill('2790');
  await app.getByLabel('Mercado').fill('Mercado A');
  await app.getByRole('button', { name: 'Salvar' }).click();
  await expect(app.locator('#n-recado')).toContainText('Arroz 5kg: salvo');
  await app.getByRole('button', { name: 'Voltar' }).click();
  await app.getByRole('button', { name: 'Consultar' }).click();
  await expect(app.locator('#lista')).toContainText('Arroz 5kg');
});

test('a flag mostra e esconde a foto do produto', async ({ app, mundo }) => {
  const foto = app.getByRole('button', { name: 'Tirar foto do produto' });
  const atualizar = async () => {
    const resposta = app.waitForResponse('**/api/recursos');
    await app.getByRole('button', { name: 'Atualizar' }).click();
    return (await resposta).json();
  };
  expect(await atualizar()).toEqual({ foto: false, mercados: false });
  await expect(foto).toBeHidden();
  mundo.harness.alvos = ['ta-caro'];
  await atualizar();
  await expect(foto).toBeVisible();
  mundo.harness.morta = true; // o Kill
  await atualizar();
  await expect(foto).toBeHidden();
});

test('o resumo compara o mês com o anterior', async ({ app }) => {
  const comparacao = app.getByRole('group', { name: 'Este mês e o anterior' });
  const em = async (data) => {
    await app.clock.setFixedTime(new Date(`${data}T12:00:00`));
    const resposta = app.waitForResponse('**/api/dados');
    await app.getByRole('button', { name: 'Atualizar' }).click();
    await resposta;
  };
  await app.getByRole('button', { name: 'Resumo' }).click();
  await em('2026-12-15');
  await expect(comparacao).toContainText(/nov.*R\$\s20,00.*dez, até agora.*R\$\s52,00/s);
  await expect(comparacao).toContainText(/R\$\s32,00 a mais que em nov/);
  await em('2027-01-05');
  await expect(comparacao).toContainText(/dez 26.*R\$\s52,00.*jan, até agora.*R\$\s0,00/s);
  await expect(comparacao).toContainText(/R\$\s52,00 a menos que em dez 26/);
});

test('a lista diz há quanto tempo foi a última compra, e o produto mostra a data', async ({ app }) => {
  const apoios = app.locator('#lista .apoio');
  const em = async (data) => {
    await app.clock.setFixedTime(new Date(`${data}T12:00:00`));
    const resposta = app.waitForResponse('**/api/dados');
    await app.getByRole('button', { name: 'Atualizar' }).click();
    await resposta;
  };
  await em('2026-12-10');
  await expect(apoios).toHaveText(['média de 2 compras, última hoje', '1 compra, última hoje']);
  await em('2026-12-15');
  await expect(apoios).toHaveText(['média de 2 compras, última há 5 dias', '1 compra, última há 5 dias']);
  await app.locator('#lista').getByRole('button', { name: /Café 500g/ }).click();
  await expect(app.locator('#p-fatos')).toContainText('Mercado B, 10/12');
  await expect(app.locator('#p-historico .quando')).toHaveText(['10/12', '10/11']);
});

test('a contagem de produtos acompanha a busca e a categoria', async ({ app }) => {
  const contagem = app.locator('#quantos'), busca = app.getByRole('searchbox');
  const categoria = (nome) => app.locator('#chips').getByRole('button', { name: nome }).click();
  await expect(contagem).toHaveText('2 produtos');
  await busca.fill('cafe');
  await expect(contagem).toHaveText('1 produto');
  await busca.fill('feijão');
  await expect(contagem).toBeHidden();
  await busca.fill('');
  await categoria('Pet');
  await expect(contagem).toHaveText('1 produto');
  await categoria('Tudo');
  await expect(contagem).toHaveText('2 produtos');
  const linhas = Array.from({ length: 12 }, (_, i) => ['2026-12-10', 'Mercado A', 'Mercearia', `Produto ${i + 1}`, 1, 'UN', 10, 10, 0, 10, 10]);
  await app.route('**/api/dados', (rota) => rota.fulfill({ json: { linhas } }));
  await app.getByRole('button', { name: 'Atualizar' }).click();
  await expect(contagem).toHaveText('12 produtos');
});

test('a flag mostra onde está mais barato', async ({ app, mundo }) => {
  const onde = app.getByRole('region', { name: 'Onde está mais barato' });
  const atualizar = async () => {
    const resposta = app.waitForResponse('**/api/recursos');
    await app.getByRole('button', { name: 'Atualizar' }).click();
    await (await resposta).finished();
  };
  const abrir = (nome) => app.locator('#lista').getByRole('button', { name: nome }).click();
  await app.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
  await atualizar();
  await abrir(/Café 500g/);
  await expect(app.locator('#p-historico li')).toHaveCount(2);
  await expect(onde).toBeHidden();
  await app.getByRole('button', { name: 'Voltar' }).click();
  mundo.harness.alvosMercados = ['ta-caro'];
  await atualizar();
  await abrir(/Café 500g/);
  await expect(onde.getByRole('listitem')).toHaveText([/Mercado A.*R\$\s20,00.*há 1 mês/s, /Mercado B.*R\$\s22,00.*há 5 dias/s]);
  await app.getByRole('button', { name: 'Voltar' }).click();
  await abrir(/Ração/);
  await expect(app.locator('#p-historico li')).toHaveCount(1);
  await expect(onde).toBeHidden();
});
