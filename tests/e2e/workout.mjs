import assert from 'node:assert/strict';
import { withApp, setup, settled, goTo, noOverflow, shot, choose, begin } from './helpers.mjs';

await withApp(async ({ open }) => {
  const page = await open('2027-01-04');
  const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const see = (text) => page.getByText(text, { exact: false }).first().waitFor();
  const save = async (reps, weight) => {
    if (weight !== undefined) await page.getByLabel(/^Peso en/).fill(weight);
    await page.getByLabel(/Repeticiones|Segundos/).fill(reps);
    await button('Guardar serie').click();
  };
  const sets = (n) => page.waitForFunction((k) => document.querySelectorAll('.sets li').length === k, n);

  await setup(page);
  await choose(page, 'Push');
  await button('Añadir un ejercicio de abdomen').click();
  await page.getByLabel('Equipo para abdomen').selectOption('none');
  await begin(page);
  await heading('Press de banca con barra');
  assert.equal(await page.getByLabel(/^Peso en/).inputValue(), '20');
  await see('Lleva las escápulas'); // sin videos se ven los pasos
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
  await see('Descanso 3:00');
  await see('Serie 2 de 3');
  await see('Hiciste más de 6: para la siguiente serie sube a 25 kg');
  assert.equal(await page.getByLabel(/^Peso en/).inputValue(), '25');
  await save('9');
  await sets(2);
  await noOverflow(page, 'entreno');
  await shot(page, '8-entreno');

  await settled(page);
  await page.reload();
  await heading('Push a medias');
  await see('Llevas 2 series guardadas');
  await button('Continuar').click();
  await sets(2);
  await button('Deshacer última serie').click();
  await sets(1);
  await save('9'); await save('8');
  await see('Ejercicio completo');
  await button('Siguiente').click();

  // Segundo ejercicio: cambiar de ejercicio, de equipo y versión suave
  await heading('Press de banca inclinado con mancuernas');
  await see('de cada mancuerna');
  await save('10', '14');
  const swap = page.getByLabel('Cambiar ejercicio');
  assert.ok(!(await swap.locator('option').allTextContents()).includes('Press de banca con barra')); // ya está en la sesión
  await swap.selectOption('machine-pec-fly');
  await heading('Aperturas de pecho en máquina');
  await see('Press de banca inclinado con mancuernas: 14 kg × 10');
  await save('10', '30');
  await page.getByLabel('Equipo para pecho').selectOption('none');
  await heading('Flexiones');
  await button('Versión suave').click();
  await heading('Flexiones de rodillas');
  await button('Volver a la versión normal').click();
  await heading('Flexiones');
  await save('10');
  for (let i = 0; i < 4; i += 1) await button('Siguiente').click();
  await see('ejercicio 6 de 6');
  await heading('Plancha frontal sobre antebrazos');
  await save('20');
  await button('Terminar entreno').click();
  await heading('Hecho por hoy');
  await see('te sugiero Pull');

  await goTo(page, '2027-01-06');
  await see('Te lo sugiero');
  await choose(page, 'Pull');
  await button('Hoy solo 5 min').click();
  await heading('Remo con mochila');
  await save('12');
  await see('Ejercicio completo');
  await button('Siguiente').click();
  await heading('Curl con mochila');
  await button('Terminar entreno').click();
  await heading('Hecho por hoy');
  await goTo(page, '2027-01-08');
  assert.match(await page.locator('.suggested').textContent(), /^Pull/); // la corta no cambia el turno

  // El descanso sigue la hora real aunque la pantalla se bloquee.
  await choose(page, 'Pierna');
  await begin(page);
  await heading('Sentadilla trasera con barra');
  await save('10', '40');
  await see('Descanso 3:00');
  await page.clock.fastForward(181000);
  await see('Descanso terminado');
});
