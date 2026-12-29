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
  expect(await atualizar()).toEqual({ foto: false });
  await expect(foto).toBeHidden();
  mundo.harness.alvos = ['ta-caro'];
  await atualizar();
  await expect(foto).toBeVisible();
  mundo.harness.morta = true; // o Kill
  await atualizar();
  await expect(foto).toBeHidden();
});
