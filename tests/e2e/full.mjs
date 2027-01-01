import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { withApp, setup, settled, goTo, offlineReady, noOverflow, shot } from './helpers.mjs';

// La app sin conexión debe incluir todos sus archivos.
const sw = readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
for (const dir of ['js', 'js/core', 'js/ui', 'icons', 'data']) {
  for (const f of readdirSync(new URL(`../../app/${dir}/`, import.meta.url))) if (f.includes('.')) assert.ok(sw.includes(`'${dir}/${f}'`), `${dir}/${f} falta en sw.js`);
}

await withApp(async ({ open }) => {
  const p = await open('2027-01-04', { viewport: { width: 360, height: 740 } });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const button1 = (page, name) => page.getByRole('button', { name, exact: true }).click();
  await setup(p);
  await offlineReady(p);
  await settled(p);
  await p.reload();
  await p.context().setOffline(true);

  // Devuelve la línea de objetivo de cada ejercicio de la sesión.
  const train = async (date, equipment, reps) => {
    await goTo(p, date);
    const title = await p.getByRole('heading', { name: /^Pesas [AB]$/ }).textContent();
    for (const s of await p.locator('main select').all()) await s.selectOption(equipment);
    await button('Empezar').click();
    const targets = {};
    for (let ex = 1; ex <= 4; ex += 1) {
      await p.getByText(`ejercicio ${ex} de 4`).waitFor();
      await noOverflow(p, `${date} ejercicio ${ex}`);
      const target = await p.locator('.target').textContent();
      targets[await p.locator('h1').textContent()] = target;
      const amount = target.includes('segundos') ? target.match(/de (\d+) segundos/)[1] : String(reps);
      for (let n = 1; n <= 3; n += 1) {
        const weight = p.locator('.set-form label', { hasText: 'Peso' }).locator('input');
        if (await weight.count() && !(await weight.inputValue())) await weight.fill('30');
        await p.locator('[data-key=amount]').fill(amount);
        await button('Guardar serie').click();
        await p.waitForFunction((k) => document.querySelectorAll('.sets li').length === k, n);
      }
      await button(ex < 4 ? 'Siguiente' : 'Terminar entreno').click();
    }
    await p.getByRole('heading', { name: 'Hecho por hoy' }).waitFor();
    return { title, targets };
  };

  const squats = [];
  const gym = ['2027-01-04', '2027-01-06', '2027-01-08', '2027-01-11', '2027-01-13', '2027-01-15', '2027-01-18', '2027-01-20', '2027-01-22'];
  for (const [i, date] of gym.entries()) {
    const { title, targets } = await train(date, 'gym', 12);
    assert.equal(title, i % 2 ? 'Pesas B' : 'Pesas A');
    if (i % 2 === 0) squats.push(targets['Sentadilla trasera con barra'].match(/con (.*) kg/)[1]);
  }
  assert.deepEqual(squats, ['20', '25', '30', '35', '40']);

  // Una semana de bandas: no toca el progreso del gimnasio.
  await train('2027-01-25', 'band', 20);
  const bands = await train('2027-01-27', 'band', 20);
  assert.match(bands.targets['Sentadilla con banda elástica'], /8 a 20/);
  await train('2027-01-29', 'band', 20);

  // De vuelta al gimnasio retoma y sube; tras un parón largo, baja un poco.
  const back = await train('2027-02-01', 'gym', 10);
  assert.match(back.targets['Sentadilla trasera con barra'], /con 45 kg/);
  const later = await train('2027-03-01', 'gym', 10);
  assert.equal(later.title, 'Pesas B');
  assert.match(later.targets['Jalón al pecho'], /con 32,5 kg/); // última vez 37,5 kg, menos 10 %

  for (const name of ['Progreso', 'Ajustes', 'Hoy']) { await button(name).click(); await noOverflow(p, name); await shot(p, `mes-${name}`); }
  await button('Ajustes').click();
  const [download] = await Promise.all([p.waitForEvent('download'), button('Guardar respaldo').click()]);

  const fresh = await open('2027-03-02');
  await setup(fresh);
  await button1(fresh, 'Ajustes');
  fresh.once('dialog', (d) => d.accept());
  await fresh.getByLabel('Recuperar respaldo').setInputFiles(await download.path());
  await fresh.getByText('Respaldo recuperado').waitFor();
  await button1(fresh, 'Progreso');
  await fresh.locator('.hero', { hasText: '14' }).waitFor();
});
