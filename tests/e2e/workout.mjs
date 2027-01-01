import assert from 'node:assert/strict';
import { withApp, setup, settled, goTo, noOverflow, shot } from './helpers.mjs';

await withApp(async ({ open }) => {
  const page = await open('2027-01-04');
  const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const see = (text) => page.getByText(text, { exact: false }).first().waitFor();
  const save = async (reps, weight) => {
    if (weight !== undefined) await page.getByLabel('Peso', { exact: false }).fill(weight);
    await page.getByLabel(/Repeticiones|Segundos/).fill(reps);
    await button('Guardar serie').click();
  };
  const sets = (n) => page.waitForFunction((k) => document.querySelectorAll('.sets li').length === k, n);

  await setup(page);
  await button('Empezar').click();
  await heading('Sentadilla trasera con barra');
  assert.equal(await page.getByLabel('Peso', { exact: false }).inputValue(), '20');
  await see('Agarra la barra con las manos'); // sin videos se ven los pasos
  await see('Para si sientes dolor agudo');

  await save('');
  await see('Escribe un número');
  await save('-3');
  await see('Escribe un número');
  await save('10', '');
  await see('Escribe un número');
  await sets(0);

  await save('10', '22,5');
  await sets(1);
  await see('22,5 kg × 10');
  await see('Descanso');
  assert.equal(await page.getByLabel('Peso', { exact: false }).inputValue(), '22,5');
  await save('9');
  await sets(2);
  await noOverflow(page, 'entreno');
  await shot(page, 'entreno');

  await settled(page);
  await page.reload();
  await see('Llevas 2 series guardadas');
  await button('Continuar').click();
  await sets(2);
  await button('Deshacer última serie').click();
  await sets(1);
  await save('9'); await save('8');
  await see('Ejercicio completo');
  await button('Siguiente').click();

  await heading('Press de banca con barra');
  await save('10', '30');
  await page.getByLabel('Pecho').selectOption('dumbbell');
  await heading('Press en el suelo con mancuernas');
  await see('Press de banca con barra: 30 kg × 10');
  await save('10', '12');
  await page.getByLabel('Pecho').selectOption('none');
  await heading('Flexiones');
  await button('Versión suave').click();
  await heading('Flexiones de rodillas');
  await save('10');
  await button('Siguiente').click();
  await heading('Remo inclinado con barra');
  await button('Siguiente').click();
  await heading('Plancha frontal sobre antebrazos');
  await save('20');
  await button('Terminar entreno').click();
  await heading('Hecho por hoy');
  await see('tocan pesas B');

  await goTo(page, '2027-01-06');
  await heading('Pesas B');
  await button('Hoy solo 5 min').click();
  await heading('Puente de glúteo a una pierna');
  await save('12');
  await see('Ejercicio completo');
  await button('Siguiente').click();
  await button('Siguiente').click();
  await button('Siguiente').click();
  await button('Terminar entreno').click();
  await heading('Hecho por hoy');
  await goTo(page, '2027-01-08');
  await heading('Pesas B');

  // El descanso sigue la hora real aunque la pantalla se bloquee.
  await button('Empezar').click();
  await save('10', '40');
  await see('Descanso 2:00');
  await page.clock.fastForward(121000);
  await see('Descanso terminado');
});
