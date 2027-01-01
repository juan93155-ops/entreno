import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { withApp, setup, settled, choose, begin, MY_WEEK, goTo, offlineReady, noOverflow, shot } from './helpers.mjs';

// La app sin conexión debe incluir todos sus archivos.
const sw = readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
assert.ok(sw.includes("'fonts/archivo.woff2'"), 'falta la tipografía en sw.js');
for (const dir of ['js', 'js/core', 'js/ui', 'icons', 'data']) {
  for (const f of readdirSync(new URL(`../../app/${dir}/`, import.meta.url))) if (f.includes('.')) assert.ok(sw.includes(`'${dir}/${f}'`), `${dir}/${f} falta en sw.js`);
}

await withApp(async ({ open }) => {
  const p = await open('2027-01-04', { viewport: { width: 360, height: 740 } });
  const button = (name) => p.getByRole('button', { name, exact: true });
  const button1 = (page, name) => page.getByRole('button', { name, exact: true }).click();
  await setup(p, MY_WEEK);
  await offlineReady(p);
  await settled(p);
  await p.reload();
  await p.context().setOffline(true);

  // Hace la sesión sugerida (o push la primera vez) y devuelve el objetivo de cada ejercicio.
  const train = async (date, equipment, reps) => {
    await goTo(p, date);
    const hint = p.locator('.suggested strong');
    await p.getByRole('heading', { name: '¿Qué quieres entrenar hoy?' }).waitFor();
    const type = await hint.count() ? await hint.textContent() : 'Push';
    await choose(p, type);
    const keys = await p.locator('.muscle select').evaluateAll((all) => all.map((x) => x.dataset.key));
    for (const key of keys) await p.locator(`[data-key=${key}]`).selectOption(equipment);
    await begin(p);
    const targets = {};
    const total = Number((await p.getByText(/ejercicio 1 de/).textContent()).match(/de (\d+)$/)[1]);
    for (let ex = 1; ex <= total; ex += 1) {
      await p.getByText(`ejercicio ${ex} de ${total}`).waitFor();
      await noOverflow(p, `${date} ejercicio ${ex}`);
      targets[await p.locator('h1').textContent()] = await p.locator('.target').textContent();
      for (let n = 1; n <= 3; n += 1) {
        const weight = p.locator('.set-form label', { hasText: 'Peso' }).locator('input');
        if (await weight.count() && !(await weight.inputValue())) await weight.fill('30');
        await p.locator('[data-key=amount]').fill(String(reps));
        await button('Guardar serie').click();
        await p.waitForFunction((k) => document.querySelectorAll('.sets li').length === k, n);
      }
      await button(ex < total ? 'Siguiente' : 'Terminar entreno').click();
    }
    await p.getByRole('heading', { name: 'Hecho por hoy' }).waitFor();
    return { type, targets };
  };

  const bench = [];
  const gym = ['2027-01-04', '2027-01-06', '2027-01-08', '2027-01-11', '2027-01-13', '2027-01-15'];
  for (const [i, date] of gym.entries()) {
    const { type, targets } = await train(date, 'gym', 12);
    assert.equal(type, i % 2 ? 'Pull' : 'Push');
    if (i % 2 === 0) bench.push(targets['Press de banca con barra'].match(/con (.*) kg/)[1]);
  }
  assert.deepEqual(bench, ['20', '25', '30']);

  // Una semana de bandas: no toca el progreso del gimnasio.
  await train('2027-01-18', 'band', 20);
  const bands = await train('2027-01-20', 'band', 20);
  assert.match(bands.targets['Remo con banda elástica'], /8 a 20/);

  // De vuelta al gimnasio retoma y sube; tras un parón largo, baja un poco.
  const back = await train('2027-01-22', 'gym', 10);
  assert.match(back.targets['Press de banca con barra'], /con 40 kg/);
  const later = await train('2027-03-01', 'gym', 10);
  assert.equal(later.type, 'Pull');
  assert.match(later.targets['Jalón al pecho'], /con 30 kg/); // última vez 35 kg, menos 10 %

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
  await fresh.locator('.hero', { hasText: '10' }).waitFor();
});
