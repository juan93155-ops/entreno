import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withApp, settled, goTo, offlineReady, noOverflow, shot, MY_WEEK } from './helpers.mjs';

await withApp(async ({ open }) => {
  const page = await open('2027-01-04');
  let p = page;
  const see = (text) => p.getByText(text, { exact: false }).first().waitFor();
  const button = (name) => p.getByRole('button', { name, exact: true });
  const heading = (name) => p.getByRole('heading', { name, exact: true }).waitFor();

  // Bienvenida completa
  assert.equal(await page.getByRole('navigation').count(), 0);
  for (const [day, type] of Object.entries(MY_WEEK)) await page.getByLabel(day, { exact: true }).selectOption(type);
  await see('Te propongo pesas: lunes, miércoles, viernes');
  await noOverflow(page, 'semana');
  await shot(page, '1-semana');
  await button('Siguiente').click();
  await heading('Tus medidas');
  await page.getByLabel('Tengo una lesión o condición médica').check();
  await see('Consulta a un médico antes de empezar');
  await page.getByLabel('Tengo una lesión o condición médica').uncheck();
  await button('Siguiente').click();
  await see('Escribe una altura válida');
  await page.getByLabel('Altura en centímetros').fill('175');
  await page.getByLabel('Peso hoy (kg)').fill('80');
  assert.equal(await page.locator('.error').textContent(), '');
  await page.getByLabel('Tengo una lesión o condición médica').check(); // no borra lo escrito
  await page.getByLabel('Libras').check();
  assert.equal(await page.getByLabel('Peso hoy (lb)').inputValue(), '176,5');
  await page.getByLabel('Kilos').check();
  await page.getByLabel('Tengo una lesión o condición médica').uncheck();
  assert.equal(await page.getByLabel('Altura en centímetros').inputValue(), '175');
  assert.equal(await page.getByLabel('Peso hoy (kg)').inputValue(), '80');
  await shot(page, '2-medidas');
  await button('Siguiente').click();
  await heading('Tu meta');
  await see('IMC 26,1');
  const goal = page.getByLabel('Peso al que quieres llegar (kg)');
  await goal.fill('50');
  await button('Siguiente').click();
  await see('por debajo de un peso sano para tu altura. Elige 57 kg o más');
  await goal.fill('74');
  await see('A un ritmo sano, entre 6 y 12 semanas');
  await shot(page, '3-meta');
  await button('Siguiente').click();
  await heading('Tus favoritos: pecho');
  await page.getByLabel('Aperturas de pecho en polea').check();
  await page.getByLabel('Press de banca inclinado con mancuernas').check();
  await noOverflow(page, 'favoritos');
  await shot(page, '4-favoritos');
  for (const m of ['hombro', 'tríceps', 'espalda', 'bíceps', 'pierna']) { await button('Siguiente').click(); await heading(`Tus favoritos: ${m}`); }
  await button('Empezar').click();

  // Primer día: pregunta sin sugerir
  await heading('¿Qué quieres entrenar hoy?');
  assert.equal(await page.getByText('Te lo sugiero').count(), 0);
  await shot(page, '5-elegir');
  await page.getByRole('button', { name: /^Push/ }).click();
  await see('Empezar con 5 ejercicios');
  const names = page.locator('.muscle').first().locator('li');
  assert.deepEqual(await names.allTextContents(), ['Aperturas de pecho en polea', 'Press de banca inclinado con mancuernas']);

  // Reparto propio: 3 de pecho, 1 de hombro, 2 de tríceps
  await button('Añadir un ejercicio de pecho').click();
  await button('Quitar un ejercicio de hombro').click();
  await button('Añadir un ejercicio de tríceps').click();
  await see('Empezar con 6 ejercicios');
  await page.getByLabel('Equipo para tríceps').selectOption('band');
  await see('Patada de tríceps con banda elástica');
  await noOverflow(page, 'reparto');
  await shot(page, '6-reparto');
  await settled(page);
  await page.reload();
  await page.getByRole('button', { name: /^Push/ }).click();
  await see('Empezar con 6 ejercicios');

  // Dos toques en el mismo instante: ninguno se pierde.
  await page.evaluate(() => { for (const id of ['proteina', 'agua']) document.querySelector(`[data-key="goal-${id}"]`).click(); });
  await settled(page);
  await page.reload();
  for (const g of ['Agua en vez de refresco', 'Proteína en cada comida']) assert.equal(await page.getByLabel(g).isChecked(), true);

  await goTo(page, '2027-01-05');
  await heading('Descanso');
  await see('En el restaurante: plato con proteína y verdura');
  await button('Entrenar hoy').click();
  await heading('¿Qué quieres entrenar hoy?');

  // Peso semanal en día libre, sin conexión
  await goTo(page, '2027-01-14');
  await page.getByLabel('Ya caminé').check();
  await heading('Tu peso de la semana');
  await offlineReady(page);
  await settled(page);
  await page.reload();
  await page.context().setOffline(true);
  await page.reload();
  assert.equal(await page.getByLabel('Ya caminé').isChecked(), true);
  await page.getByLabel('Tu peso esta semana (kg)').fill('78,5');
  await button('Guardar peso').click();
  await page.getByRole('heading', { name: 'Tu peso de la semana' }).waitFor({ state: 'detached' });
  await button('Progreso').click();
  assert.equal((await page.locator('.stats').innerText()).replace(/\s+/g, ' '), 'Inicio 80 kg Ahora 78,5 kg Meta 74 kg Falta 4,5 kg');
  await noOverflow(page, 'progreso');
  await shot(page, '7-progreso');
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot(page, '7-progreso-oscuro');

  // Actualizar desde la versión anterior conserva el historial
  p = await open('2027-01-06');
  await p.getByRole('heading', { name: 'Empecemos' }).waitFor();
  const old = readFileSync(new URL('../unit/v1-state.json', import.meta.url), 'utf8');
  await p.evaluate((text) => new Promise((ok) => { const r = indexedDB.open('entreno'); r.onsuccess = () => { const tx = r.result.transaction('state', 'readwrite'); tx.objectStore('state').put(JSON.parse(text), 'current'); tx.oncomplete = () => { r.result.close(); ok(); }; }; }), old);
  await p.reload();
  await heading('Actualicemos tus datos');
  await see('Tu historial sigue aquí');
  assert.equal(await p.getByLabel('Martes', { exact: true }).inputValue(), 'long');
  await button('Siguiente').click();
  assert.equal(await p.getByLabel('Peso hoy (lb)').inputValue(), '176,5');
  await p.getByLabel('Altura, pies').fill('5');
  await p.getByLabel('Altura, pulgadas').fill('9');
  await button('Siguiente').click();
  await p.getByLabel('Peso al que quieres llegar (lb)').fill('165');
  await button('Siguiente').click();
  await button('Saltar favoritos').click();
  await heading('Pesas A a medias');
  await button('Continuar').click();
  await heading('Flexiones de rodillas');
  await button('Salir').click();
  await button('Progreso').click();
  await p.getByLabel('Ejercicio').selectOption('barbell-romanian-deadlift');
  await see('88 lb');
});
