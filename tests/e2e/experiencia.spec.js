// RNCWEB · fluxo imersivo: intro, sincronia com o scroll, navegação, acessibilidade e reserva sem WebGL
import { test, expect } from '@playwright/test';

const pularIntro = (page) => page.addInitScript(() => sessionStorage.setItem('rncweb-intro-vista', '1'));
const esperarCena = (page) => page.waitForFunction(() => window.rncweb && window.rncweb.qualidade !== 'SVG', null, { timeout: 30_000 });
const ruidoDeGpu = /GPU stall|GL Driver|KHR_parallel_shader_compile|WebGL-0x|swiftshader/i;

test('primeira visita toca a intro e o botão pula até o hero', async ({ page }) => {
  await page.goto('/?qualidade=low');
  await esperarCena(page);
  await expect(page.locator('body')).toHaveClass(/intro-ativa/);
  await page.waitForFunction(() => window.rncweb.t > 0.05);
  await page.getByRole('button', { name: 'Pular introdução' }).click();
  await expect(page.locator('body')).not.toHaveClass(/intro-ativa/, { timeout: 5000 });
  expect(await page.evaluate(() => sessionStorage.getItem('rncweb-intro-vista'))).toBe('1');
  await expect.poll(() => page.evaluate(() => window.rncweb.t)).toBeGreaterThan(2.9);
  await expect(page.getByRole('heading', { name: /Precisão que ganha forma/ })).toBeVisible();
});

test('a intro não se repete na mesma sessão', async ({ page }) => {
  await pularIntro(page);
  await page.goto('/?qualidade=low');
  await expect(page.locator('body')).not.toHaveClass(/intro-ativa/);
});

test('carrega sem erros de console nem exceções', async ({ page }) => {
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error' && !ruidoDeGpu.test(m.text())) erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(e.message));
  await pularIntro(page);
  await page.goto('/?qualidade=low');
  await esperarCena(page);
  for (const y of [0.2, 0.45, 0.7, 1]) {
    await page.evaluate((f) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), y);
    await page.waitForTimeout(400);
  }
  expect(erros).toEqual([]);
});

test('timeline acompanha o scroll e volta exatamente ao mesmo estado', async ({ page }) => {
  await pularIntro(page);
  await page.goto('/?qualidade=low');
  await esperarCena(page);
  const tEm = async (y) => { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(150); return page.evaluate(() => window.rncweb.t); };
  const altura = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const a = await tEm(altura * 0.3);
  const b = await tEm(altura * 0.6);
  const c = await tEm(altura * 0.3);
  expect(b).toBeGreaterThan(a);
  expect(Math.abs(c - a)).toBeLessThan(1e-6);
  expect(await tEm(altura)).toBeGreaterThan(14.9);
});

test('menu leva cada capítulo ao estado certo da cena', async ({ page, isMobile }) => {
  await pularIntro(page);
  await page.goto('/?qualidade=low');
  await esperarCena(page);
  for (const [nome, t] of [['Celulares', 7], ['Acessórios', 9], ['Contato', 14]]) {
    if (isMobile) await page.locator('#menu-botao').click();
    await page.locator('#menu').getByRole('link', { name: new RegExp(nome) }).click();
    await expect.poll(() => page.evaluate(() => window.rncweb.t), { timeout: 8000 }).toBeGreaterThanOrEqual(t - 0.05);
    expect(await page.evaluate(() => window.rncweb.t)).toBeLessThan(t + 0.6);
  }
});

test('menu móvel abre e fecha com Esc', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só no celular');
  await pularIntro(page);
  await page.goto('/?qualidade=low');
  const botao = page.locator('#menu-botao');
  await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
});

test('movimento reduzido dispensa a intro e respeita a preferência', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto('/?qualidade=low');
  await expect(page.locator('body')).not.toHaveClass(/intro-ativa/);
  await expect(page.locator('#alternar-efeitos')).toHaveAttribute('aria-pressed', 'true');
  await ctx.close();
});

test('GPU emulada por software cai na arte estática', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/sem-3d/, { timeout: 15000 });
  await expect(page.locator('body')).not.toHaveClass(/intro-ativa/);
});

test('sem WebGL a página usa a arte em SVG e continua completa', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) { return /webgl/.test(tipo) ? null : original.call(this, tipo, ...resto); };
  });
  await page.goto('/?qualidade=low');
  await expect(page.locator('html')).toHaveClass(/sem-3d/);
  await expect(page.locator('#arte-reserva svg').first()).toBeAttached();
  await expect(page.locator('body')).not.toHaveClass(/intro-ativa/);
  await expect(page.locator('#produtos .produto').first()).toBeAttached();
});

test('perda de contexto WebGL não derruba a página', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await pularIntro(page);
  await page.goto('/?qualidade=low');
  await esperarCena(page);
  await page.evaluate(() => { const gl = document.getElementById('cena').getContext('webgl2'); const ext = gl.getExtension('WEBGL_lose_context'); ext.loseContext(); setTimeout(() => ext.restoreContext(), 300); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => scrollTo(0, 3000));
  await page.waitForTimeout(400);
  expect(erros).toEqual([]);
});

test('link de pular para o conteúdo e títulos navegáveis por teclado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'teclado físico');
  await pularIntro(page);
  await page.goto('/?qualidade=low');
  await page.keyboard.press('Tab');
  await expect(page.locator('.pular-conteudo')).toBeFocused();
  expect(await page.locator('h1').count()).toBe(1);
});

test('CSP de produção permite decodificar o aparelho e renderizar a cena', async ({ page }) => {
  await pularIntro(page);
  const resposta = await page.goto('/?qualidade=low');
  expect(resposta.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'");
  await esperarCena(page);
  await page.waitForFunction(() => window.rncweb.modelo === 'pronto' && window.rncweb.quadros > 2);
  await expect(page.locator('html')).not.toHaveClass(/sem-3d/);
});

test('falha dos GLB não desativa a gota nem o fluido', async ({ page }) => {
  await page.route('**/modelos/*.glb', (route) => route.abort());
  await page.goto('/?qualidade=low');
  await esperarCena(page);
  await page.waitForFunction(() => window.rncweb.modelo === 'indisponivel' && window.rncweb.quadros > 2);
  await expect(page.locator('html')).not.toHaveClass(/sem-3d/);
  await page.waitForFunction(() => window.rncweb.t > 0.05);
});
