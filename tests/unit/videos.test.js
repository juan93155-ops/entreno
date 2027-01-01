import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVideoPack } from '../../app/js/videos.js';

const mp4 = Buffer.from('\0\0\0\x20ftypisom-datos').toString('base64');
const pack = (videos, extra = {}) => JSON.stringify({ format: 'entreno-videos', version: 1, videos, ...extra });

test('lee el archivo de videos', () => {
  const r = parseVideoPack(pack({ 'push-up': mp4 }));
  assert.equal(r.ok, true);
  assert.equal(Buffer.from(r.videos['push-up']).toString('base64'), mp4);
});

test('rechaza cualquier otro archivo', () => {
  const bad = ['', 'hola', 'null', '{}', pack({}), pack([]), pack({ inventado: mp4 }), pack({ 'push-up': 5 }), pack({ 'push-up': '***' }),
    pack({ 'push-up': Buffer.from('no es un video').toString('base64') }), pack({ 'push-up': mp4 }, { version: 2 }), '{"format":"entreno-respaldo","version":1}'];
  for (const text of bad) assert.deepEqual(parseVideoPack(text), { ok: false, error: 'Este no es el archivo de videos de la app.' }, text);
});
