import assert from 'node:assert/strict';
import { withApp, setup, settled, choose, begin } from './helpers.mjs';

const button = (p, name) => p.getByRole('button', { name, exact: true });
const see = (p, text) => p.getByText(text, { exact: false }).first().waitFor();
const logSet = async (p, n) => {
  await p.locator('[data-key=amount]').fill('10');
  await button(p, 'Guardar serie').click();
  await p.waitForFunction((k) => document.querySelectorAll('.sets li').length === k, n);
};
const read = (p) => settled(p).then(() => p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('entreno'); r.onsuccess = () => { const g = r.result.transaction('state').objectStore('state').get('current'); g.onsuccess = () => { r.result.close(); ok(g.result); }; }; })));
const show = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

const cases = {
  async 'si compartir falla, descarga el respaldo'({ open }) {
    const p = await open('2027-01-04', { hasTouch: true, isMobile: true });
    await setup(p);
    await p.evaluate(() => { navigator.canShare = () => true; navigator.share = async () => { throw new DOMException('no', window.fail); }; });
    await button(p, 'Ajustes').click();
    await p.evaluate(() => { window.fail = 'AbortError'; });
    await button(p, 'Guardar respaldo').click();
    await see(p, 'Guarda tu historial en un archivo'); // cancelar no cuenta como respaldo
    await p.evaluate(() => { window.fail = 'NotAllowedError'; });
    await Promise.all([p.waitForEvent('download'), button(p, 'Guardar respaldo').click()]);
    await see(p, 'Último respaldo');
  },
  async 'recupera la conexión perdida y avisa si no puede guardar'({ open }) {
    const p = await open('2027-01-04');
    await p.evaluate(() => {
      const real = IDBDatabase.prototype.transaction;
      window.mode = null;
      IDBDatabase.prototype.transaction = function transaction(...a) {
        if (window.mode === 'drop') { window.mode = null; this.close(); }
        if (window.mode === 'dead') throw new DOMException('cerrada', 'InvalidStateError');
        return real.apply(this, a);
      };
    });
    await setup(p);
    await choose(p, 'Push');
    await begin(p);
    await p.evaluate(() => { window.mode = 'drop'; });
    await logSet(p, 1);
    assert.equal((await read(p)).active.items[0].sets.length, 1);
    await p.evaluate(() => { window.mode = 'dead'; });
    await p.locator('[data-key=amount]').fill('10');
    await button(p, 'Guardar serie').click();
    await see(p, 'No se pudo guardar');
    assert.equal(await p.locator('.sets li').count(), 1);
  },
  async 'dos ventanas abiertas no se pisan'({ open, url }) {
    const a = await open('2027-01-04');
    await setup(a);
    const b = await a.context().newPage();
    await b.clock.install({ time: new Date('2027-01-04T12:00:00-08:00') });
    await b.goto(url);
    await choose(b, 'Push');
    await begin(b);
    await logSet(b, 1);
    await button(a, 'Ajustes').click();
    await a.getByLabel('Tengo una lesión').click();
    await see(a, 'otra ventana');
    await button(a, 'Hoy').click();
    await see(a, 'Llevas 1 serie guardada');
    assert.equal((await read(a)).active.items[0].sets.length, 1);
    await button(a, 'Ajustes').click();
    await a.getByLabel('Tengo una lesión').check();
    await settled(a);
    await show(b);
    await logSet(b, 2);
    assert.deepEqual((await read(b)).settings.injury, true);
  },
  async 'tras descartar se empieza por el primer ejercicio'({ open }) {
    const p = await open('2027-01-04');
    await setup(p);
    await choose(p, 'Push');
    await begin(p);
    await button(p, 'Siguiente').click();
    await button(p, 'Siguiente').click();
    p.once('dialog', (d) => d.accept());
    await button(p, 'Descartar entreno').click();
    await choose(p, 'Push');
    await begin(p);
    await see(p, 'ejercicio 1 de 5');
  },
  async 'el peso corporal usa la fecha en que se guarda'({ open }) {
    const p = await open('2027-01-10');
    await setup(p);
    await button(p, 'Progreso').click();
    const save = async (v) => { await p.getByLabel('Tu peso', { exact: false }).fill(v); await button(p, 'Guardar peso').click(); await see(p, `${v} kg`); };
    await save('80');
    await p.clock.setSystemTime(new Date('2027-01-12T12:00:00-08:00'));
    await save('79');
    assert.deepEqual((await read(p)).bodyWeights, [{ date: '2027-01-10', kg: 80 }, { date: '2027-01-12', kg: 79 }]);
  },
  async 'editar un texto no se come el siguiente toque'({ open }) {
    const p = await open('2027-01-04');
    await setup(p);
    await choose(p, 'Push');
    await begin(p);
    await logSet(p, 1);
    for (let i = 0; i < 4; i += 1) await button(p, 'Siguiente').click();
    await button(p, 'Terminar entreno').click();
    await button(p, 'Progreso').click();
    await p.getByLabel('Cuánto sube', { exact: false }).fill('5');
    await button(p, 'Hoy').click();
    await p.getByRole('heading', { name: 'Hecho por hoy' }).waitFor();
    assert.equal((await read(p)).increments['barbell-bench-press'], 5);
  },
  async 'un entreno adelantado termina en «Hecho por hoy»'({ open }) {
    const p = await open('2027-01-05');
    await setup(p, { Martes: 'long' });
    await button(p, 'Entrenar hoy').click();
    await choose(p, 'Push');
    await begin(p);
    await logSet(p, 1);
    for (let i = 0; i < 4; i += 1) await button(p, 'Siguiente').click();
    await button(p, 'Terminar entreno').click();
    await p.getByRole('heading', { name: 'Hecho por hoy' }).waitFor();
  },
};

await withApp(async (app) => {
  const results = await Promise.allSettled(Object.values(cases).map((run) => run(app)));
  const failed = Object.keys(cases).filter((_, i) => results[i].status === 'rejected');
  results.forEach((r) => r.reason && console.error(r.reason.message.split('\n')[0]));
  assert.deepEqual(failed, []);
});
