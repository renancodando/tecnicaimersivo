// RNCWEB · catálogo demonstrativo, comparador, acessórios, dúvidas e orçamento via WhatsApp
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('rncweb-intro-vista', '1'));
  await page.goto('/?qualidade=low#catalogo');
});

test('filtros, estado vazio e limpar filtros', async ({ page }) => {
  const itens = page.locator('#produtos .produto:visible');
  const total = await itens.count();
  expect(total).toBeGreaterThan(5);
  await page.locator('#filtros [name="busca"]').fill('zzzz');
  await expect(page.locator('#vazio')).toBeVisible();
  await expect(page.locator('#contagem')).toContainText('0 aparelhos');
  await page.locator('[data-limpar-filtros]').click();
  await expect(page.locator('#vazio')).toBeHidden();
  await expect(itens).toHaveCount(total);
  const marca = await page.locator('#filtros [name="marca"] option').nth(1).getAttribute('value');
  await page.locator('#filtros [name="marca"]').selectOption(marca);
  await expect.poll(() => itens.count()).toBeLessThan(total);
});

test('comparador aceita até três aparelhos e abre a tabela', async ({ page }) => {
  const caixas = page.locator('#produtos [data-comparar]');
  for (let i = 0; i < 4; i++) await caixas.nth(i).check({ force: true }).catch(() => {});
  await expect(page.locator('#comparador-resumo')).toContainText(/3/);
  await expect(page.locator('#produtos [data-comparar]:checked')).toHaveCount(3);
  await page.locator('#comparador-abrir').click();
  await expect(page.locator('#dialogo')).toBeVisible();
  await expect(page.locator('#dialogo table')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#dialogo')).toBeHidden();
});

test('consultar um aparelho preenche o orçamento', async ({ page }) => {
  await page.locator('#produtos [data-consultar]').first().click();
  await expect(page.locator('#orcamento [name="servico"]')).toHaveValue('Compra de aparelho');
  await expect(page.locator('#orcamento [name="modelo"]')).not.toHaveValue('');
});

test('compatibilidade de acessórios filtra por marca', async ({ page }) => {
  const lista = page.locator('#lista-acessorios li:visible');
  const antes = await lista.count();
  const opcao = await page.locator('#compat-marca option').nth(1).getAttribute('value');
  await page.locator('#compat-marca').selectOption(opcao);
  await expect.poll(() => lista.count()).toBeLessThanOrEqual(antes);
});

test('dúvidas em acordeão acessível', async ({ page }) => {
  const botao = page.locator('.pergunta-botao').first();
  await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
});

test('orçamento valida, sanitiza e gera a mensagem em estado demonstrativo', async ({ page }) => {
  const form = page.locator('#orcamento');
  await form.getByRole('button', { name: /Gerar mensagem/ }).click();
  await expect(form.locator('[name="nome"]')).toHaveAttribute('aria-invalid', 'true');
  await form.locator('[name="nome"]').fill('Ana <b>Teste</b>');
  await form.locator('[name="marca"]').selectOption({ index: 1 });
  await form.locator('[name="modelo"]').fill('S23');
  await form.locator('[name="servico"]').selectOption({ index: 1 });
  await form.locator('[name="problema"]').selectOption({ index: 1 });
  await form.getByRole('button', { name: /Gerar mensagem/ }).click();
  const saida = page.locator('#orcamento-saida');
  await expect(saida).toContainText('S23');
  await expect(saida.locator('b:text("Teste")')).toHaveCount(0);
});
