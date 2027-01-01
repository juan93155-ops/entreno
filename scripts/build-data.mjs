// Uso: node scripts/build-data.mjs <clon de hasaneyldrm/exercises-dataset>
// Escribe los textos en app/data y el archivo PRIVADO de videos en private/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { allSlugs } from '../app/js/core/catalog.js';

const COMMIT = 'c461d622fa3788ce51f6ace7cfb3131d110ecdc7';
const clone = process.argv[2];
if (!clone) throw new Error('Falta la ruta del clon');
const show = (path) => execFileSync('git', ['-C', clone, 'show', `${COMMIT}:${path}`], { maxBuffer: 64 * 1024 * 1024 });

const es = JSON.parse(show('data/i18n/es.json')).exercises;
const data = new Map(JSON.parse(show('data/exercises.json')).map((e) => [e.slug, e]));
const texts = {};
const videos = {};
for (const slug of allSlugs()) {
  if (!es[slug]) throw new Error(`Sin textos: ${slug}`);
  texts[slug] = { name: es[slug].name, instructions: es[slug].instructions };
  if (data.get(slug).equipment.includes('Dumbbell') && data.get(slug).implementsNeeded === 2) texts[slug].pair = true;
  videos[slug] = show(`videos/${slug}.mp4`).toString('base64');
}
const root = new URL('..', import.meta.url);
mkdirSync(new URL('private/', root), { recursive: true });
writeFileSync(new URL('app/data/exercises.json', root), `${JSON.stringify(texts, null, 1)}\n`);
writeFileSync(new URL('private/videos-entreno.json', root), JSON.stringify({ format: 'entreno-videos', version: 1, videos }));
console.log(`${allSlugs().length} ejercicios listos`);
