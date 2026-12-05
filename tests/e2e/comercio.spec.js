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

test('pedido de aparelho leva modelo, armazenamento, cor e valor ao WhatsApp oficial', async ({ page }) => {
  const item = page.locator('#produtos .produto').filter({ has: page.locator('[data-capacidade="1"]') }).first();
  await item.locator('[data-capacidade="1"]').click();
  await item.locator('[data-cor="1"]').click();
  const href = await item.locator('[data-whats-produto]').getAttribute('href');
  expect(href).toMatch(/^https:\/\/wa\.me\/5528992745086\?text=/);
  const texto = decodeURIComponent(href.split('text=')[1]);
  const cor = await item.locator('.cor-nome').textContent();
  const gb = await item.locator('[data-capacidade="1"]').textContent();
  expect(texto).toContain(cor);
  expect(texto).toContain(gb);
  expect(texto).toContain(await item.locator('.preco-valor').textContent());
});

test('pedido de acessório leva quantidade e aparelho compatível', async ({ page }) => {
  await page.locator('#compat-marca').selectOption('Samsung');
  const item = page.locator('#lista-acessorios li:visible').first();
  await item.locator('[data-quantidade]').fill('3');
  const href = decodeURIComponent((await item.locator('[data-whats-acessorio]').getAttribute('href')).split('text=')[1]);
  expect(href).toContain('*Quantidade:* 3');
  expect(href).toContain('Samsung');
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

test('orçamento valida, sanitiza e abre o WhatsApp oficial com os dados', async ({ page, context }) => {
  const form = page.locator('#orcamento');
  await form.getByRole('button', { name: /Gerar mensagem/ }).click();
  await expect(form.locator('[name="nome"]')).toHaveAttribute('aria-invalid', 'true');
  await form.locator('[name="nome"]').fill('Ana <b>Teste</b>');
  await form.locator('[name="marca"]').selectOption({ index: 1 });
  await form.locator('[name="modelo"]').fill('S23');
  await form.locator('[name="servico"]').selectOption({ index: 1 });
  await form.locator('[name="problema"]').selectOption({ index: 1 });
  const aba = context.waitForEvent('page');
  await form.getByRole('button', { name: /Gerar mensagem/ }).click();
  const url = decodeURIComponent((await aba).url());
  expect(url).toContain('5528992745086');
  expect(url).toContain('S23');
  expect(url).not.toContain('<b>');
  const saida = page.locator('#orcamento-saida');
  await expect(saida).toContainText('+55 (28) 99274-5086');
  await expect(saida.locator('b:text("Teste")')).toHaveCount(0);
});
