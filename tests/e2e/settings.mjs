import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withApp, setup, settled, goTo, offlineReady, noOverflow, shot } from './helpers.mjs';

await withApp(async ({ open }) => {
  const page = await open('2027-01-04');
  let p = page;
  const button = (name) => p.getByRole('button', { name, exact: true });
  const heading = (name) => p.getByRole('heading', { name, exact: true }).waitFor();
  const see = (text) => p.getByText(text, { exact: false }).first().waitFor();
  const file = (name, text) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
  const train = async (kg, reps) => {
    await button('Empezar').click();
    await p.getByLabel('Peso', { exact: false }).waitFor();
    for (let i = 1; i <= 3; i += 1) {
      await p.getByLabel('Peso', { exact: false }).fill(kg);
      await p.getByLabel('Repeticiones').fill(reps);
      await button('Guardar serie').click();
      await p.waitForFunction((n) => document.querySelectorAll('.sets li').length === n, i);
    }
    for (let i = 0; i < 3; i += 1) await button('Siguiente').click();
    await button('Terminar entreno').click();
    await heading('Hecho por hoy');
  };
  await setup(page);
  await train('40', '12');

  // Videos
  await button('Ajustes').click();
  await see('Exercise data © MoveKit (https://movekit.com), licensed under CC BY 4.0');
  await page.getByLabel('Cargar videos').setInputFiles(file('x.json', '{}'));
  await see('Este no es el archivo de videos');
  const pack = readFileSync(new URL('../../private/videos-entreno.json', import.meta.url), 'utf8');
  await page.evaluate(() => {
    window.realPut = IDBObjectStore.prototype.put;
    let n = 0;
    IDBObjectStore.prototype.put = function put(...a) { n += 1; if (n > 2) throw new DOMException('lleno', 'QuotaExceededError'); return window.realPut.apply(this, a); };
  });
  await page.getByLabel('Cargar videos').setInputFiles(file('v.json', pack));
  await see('No hay espacio suficiente en el teléfono');
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.realPut; });
  await settled(page);
  await page.reload();
  await heading('Hecho por hoy');
  await button('Ajustes').click();
  await see('Aún no hay videos');
  await page.getByLabel('Cargar videos').setInputFiles(file('v.json', pack));
  await see('24 videos guardados');
  await offlineReady(page);
  await settled(page);
  await page.reload();
  await page.context().setOffline(true);
  await goTo(page, '2027-01-06');
  await button('Empezar').click();
  await page.waitForFunction(() => { const v = document.querySelector('video'); return v && v.readyState >= 2 && !v.error && v.currentTime > 0; });
  await button('Salir').click();

  // Cambios de semana, metas y unidades
  await button('Ajustes').click();
  await noOverflow(page, 'ajustes');
  await shot(page, 'ajustes');
  await page.getByLabel('Días de pesas: Martes').check();
  await page.getByLabel('Meta 1', { exact: true }).fill('Verdura en la cena');
  await page.getByLabel('Meta 1', { exact: true }).blur();
  await button('Añadir meta').click();
  await page.getByLabel('Meta 4', { exact: true }).waitFor();
  await page.getByLabel('Libras').check();
  await button('Hoy').click();
  await see('Verdura en la cena');
  await button('Progreso').click();
  await page.getByLabel('Ejercicio').waitFor();
  await see('88 lb');
  await page.getByLabel('Tu peso', { exact: false }).fill('176,5');
  await button('Guardar peso').click();
  await see('176,5 lb');
  await page.getByLabel('Cuánto sube', { exact: false }).fill('2,5');
  await page.getByLabel('Cuánto sube', { exact: false }).blur();
  await noOverflow(page, 'progreso');
  await shot(page, 'progreso');

  // Respaldo en un teléfono nuevo
  await button('Ajustes').click();
  const [download] = await Promise.all([page.waitForEvent('download'), button('Guardar respaldo').click()]);
  assert.match(download.suggestedFilename(), /^entreno-respaldo-2027-01-06\.json$/);
  const backup = readFileSync(await download.path(), 'utf8');
  const read = (x) => x.evaluate(() => new Promise((ok) => { const r = indexedDB.open('entreno'); r.onsuccess = () => { const g = r.result.transaction('state').objectStore('state').get('current'); g.onsuccess = () => ok(g.result); }; }));
  const original = await read(page);

  p = await open('2027-01-06');
  await setup(p);
  await button('Ajustes').click();
  await p.getByLabel('Recuperar respaldo').setInputFiles(file('b.json', backup.slice(0, 200)));
  await see('dañado');
  p.once('dialog', (d) => d.dismiss());
  await p.getByLabel('Recuperar respaldo').setInputFiles(file('b.json', backup));
  assert.equal((await read(p)).sessions.length, 0);
  p.once('dialog', (d) => d.accept());
  await p.getByLabel('Recuperar respaldo').setInputFiles(file('b.json', backup));
  await see('Respaldo recuperado');
  assert.deepEqual(await read(p), original);

  // El aumento editado se usa, y el respaldo se recuerda al mes
  assert.ok(Math.abs(original.increments['barbell-squat'] - 2.5 * 0.45359237) < 1e-9);
  p = page;
  await page.context().setOffline(false);
  await goTo(page, '2027-02-10');
  await see('Hace más de un mes que no guardas un respaldo');
});
