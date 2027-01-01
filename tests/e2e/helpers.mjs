import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { serve } from '../../scripts/serve.mjs';

const require = createRequire(import.meta.url);
const load = () => { try { return require('playwright'); } catch { return require(`${execSync('npm root -g').toString().trim()}/playwright`); } };

export const SHOTS = process.env.SHOTS;

export async function withApp(fn) {
  const server = await serve(0);
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await load().chromium.launch();
  const errors = [];
  const open = async (date, options = {}) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, timezoneId: 'America/Los_Angeles', locale: 'es-ES', acceptDownloads: true, ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text()) && errors.push(m.text()));
    await page.clock.install({ time: new Date(`${date}T12:00:00-08:00`) });
    await page.goto(url);
    return page;
  };
  try {
    // Publica una versión nueva: cambia el número de la app y el título de la página.
    const release = (n) => {
      server.edit = (path, body) => (path === '/sw.js' ? String(body).replace(/entreno-\d+/, `entreno-prueba${n}`)
        : path === '/' ? String(body).replace('<title>Entreno<', `<title>Entreno ${n}<`) : body);
    };
    await fn({ open, url, release });
    assert.deepEqual(errors, [], 'errores en la consola');
    console.log('PASS');
  } catch (e) {
    console.error('FAIL', e, errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
}

const click = (page, name) => page.getByRole('button', { name, exact: true }).click();

// Pasa la bienvenida rápido. `days` cambia el tipo de algunos días.
export const setup = async (page, days = {}) => {
  for (const [day, type] of Object.entries(days)) await page.getByLabel(day, { exact: true }).selectOption(type);
  await click(page, 'Siguiente');
  await click(page, 'Ahora no');
  await click(page, 'Saltar favoritos');
  await page.getByRole('navigation').waitFor();
};
export const settled = (page) => page.waitForFunction(() => document.body.ariaBusy !== 'true');
export const goTo = async (page, date) => {
  await settled(page);
  await page.clock.setSystemTime(new Date(`${date}T12:00:00-08:00`));
  await page.reload();
};
export const choose = async (page, type) => {
  await page.getByRole('button', { name: new RegExp(`^${type}`) }).click();
  await page.getByRole('heading', { name: type, exact: true, level: 2 }).waitFor();
};
export const begin = (page) => page.getByRole('button', { name: /^Empezar con/ }).click();
export const MY_WEEK = { Lunes: 'late', Martes: 'long', Viernes: 'late', Sábado: 'long', Domingo: 'long' };
export const offlineReady = (page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
export const noOverflow = async (page, where) => {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(extra <= 0, `se sale de la pantalla en ${where}: ${extra}px`);
};
export const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) : null);
