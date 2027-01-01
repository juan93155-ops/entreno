import assert from 'node:assert/strict';
import { withApp, setup, settled, choose, begin, offlineReady } from './helpers.mjs';

await withApp(async ({ open, url, release }) => {
  const title = (p, n) => p.waitForFunction((t) => document.title === t, `Entreno ${n}`);
  const waiting = (p) => p.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r.waiting));
  const button = (p, name) => p.getByRole('button', { name, exact: true });
  const loads = (p) => { let n = 0; p.on('load', () => { n += 1; }); return () => n; };
  const resume = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

  let p = await open('2027-01-04');
  const first = loads(p);
  await offlineReady(p);
  await setup(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(first(), 0, 'la primera instalación no recarga');
  await settled(p);

  // Al abrir con internet se pone al día sola, una sola vez
  release(1);
  await p.close();
  p = await p.context().newPage();
  p.setDefaultTimeout(5000);
  await p.clock.install({ time: new Date('2027-01-04T12:00:00-08:00') });
  const count = loads(p);
  await p.goto(url);
  await title(p, 1);
  await p.getByText('App actualizada').waitFor();
  await p.waitForTimeout(400);
  assert.equal(count(), 2);

  // En pleno entreno espera, y no se pierde nada
  await choose(p, 'Push');
  await begin(p);
  await p.locator('[data-key=amount]').fill('5');
  release(2);
  await resume(p);
  await waiting(p);
  await p.waitForTimeout(400);
  assert.equal(await p.title(), 'Entreno 1');
  assert.equal(await p.locator('[data-key=amount]').inputValue(), '5');
  await button(p, 'Guardar serie').click();
  await p.locator('.sets li').waitFor();
  await button(p, 'Salir').click();
  await title(p, 2);
  await p.getByText('Llevas 1 serie guardada').waitFor();

  // Con algo a medio escribir en Ajustes también espera, hasta volver a Hoy
  await button(p, 'Ajustes').click();
  await p.getByLabel('Altura en centímetros').fill('175');
  release(3);
  await resume(p);
  await waiting(p);
  await p.waitForTimeout(400);
  assert.equal(await p.getByLabel('Altura en centímetros').inputValue(), '175');
  await button(p, 'Hoy').click();
  await title(p, 3);

  // Al volver a la app sin haberla cerrado, también
  release(4);
  await resume(p);
  await title(p, 4);

  // Con el peso a medio escribir en Hoy no se recarga
  await p.evaluate(() => { const i = document.createElement('input'); i.type = 'text'; i.value = '78'; i.id = 'medio'; document.getElementById('screen').append(i); });
  await button(p, 'Hoy').focus();
  await p.keyboard.press('Shift');
  release(5);
  await resume(p);
  await waiting(p);
  await p.waitForTimeout(300);
  assert.equal(await p.locator('#medio').inputValue(), '78');
  await button(p, 'Hoy').click();
  await title(p, 5);

  // Sin internet sigue funcionando
  await p.context().setOffline(true);
  await p.reload();
  await button(p, 'Continuar').waitFor();
  assert.equal(await p.title(), 'Entreno 5');
});
