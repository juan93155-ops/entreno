import assert from 'node:assert/strict';
import { withApp, setup, settled, goTo, offlineReady, noOverflow, shot } from './helpers.mjs';

await withApp(async ({ open }) => {
  const page = await open('2027-01-04');
  const see = (text) => page.getByText(text, { exact: false }).first().waitFor();

  assert.equal(await page.getByRole('navigation').count(), 0);
  await page.getByLabel('Tengo una lesión o condición médica').check();
  await see('Consulta a un médico antes de empezar');
  await page.getByLabel('Días de turno largo: Martes').check();
  await shot(page, 'primer-uso');
  await setup(page);

  await page.getByRole('heading', { name: 'Pesas A' }).waitFor();
  for (const m of ['Piernas', 'Pecho', 'Espalda']) assert.equal(await page.getByLabel(m, { exact: true }).inputValue(), 'gym');
  await page.getByLabel('Pecho', { exact: true }).selectOption('band');
  await noOverflow(page, 'hoy');
  await shot(page, 'hoy-lunes');

  // Dos toques en el mismo instante: ninguno se pierde.
  await page.evaluate(() => { for (const id of ['proteina', 'agua']) document.querySelector(`[data-key="goal-${id}"]`).click(); });
  await settled(page);
  await page.reload();
  await page.getByRole('heading', { name: 'Pesas A' }).waitFor();
  assert.equal(await page.getByLabel('Agua en vez de refresco').isChecked(), true);
  assert.equal(await page.getByLabel('Proteína en cada comida').isChecked(), true);
  assert.equal(await page.getByLabel('Pecho', { exact: true }).inputValue(), 'band');

  await goTo(page, '2027-01-05');
  await page.getByRole('heading', { name: 'Descanso' }).waitFor();
  await see('En el restaurante: plato con proteína y verdura');
  await page.getByRole('button', { name: 'Adelantar pesas' }).click();
  await page.getByLabel('Piernas', { exact: true }).waitFor();

  await goTo(page, '2027-01-07');
  await page.getByLabel('Ya caminé').check();
  await shot(page, 'hoy-jueves');

  await offlineReady(page);
  await settled(page);
  await page.reload();
  await page.context().setOffline(true);
  await settled(page);
  await page.reload();
  await page.getByLabel('Ya caminé').waitFor();
  assert.equal(await page.getByLabel('Ya caminé').isChecked(), true);

  if (process.env.SHOTS) { await page.emulateMedia({ colorScheme: 'dark' }); await shot(page, 'hoy-oscuro'); }
});
