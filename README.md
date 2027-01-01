# Entreno

App personal de pesas progresivas y metas de comida. Funciona en el teléfono y sin internet.

## Probarla en una computadora
Necesitas Node 22 o más reciente.

```bash
npm start
```

Abre http://127.0.0.1:4173 en el navegador.

## Instalarla en el teléfono
Hace falta que la carpeta `app/` esté en una dirección web segura (https). **Nunca subas ahí la carpeta `private/`.**

- **iPhone:** abre la dirección en Safari, toca Compartir y luego «Añadir a pantalla de inicio».
- **Android:** ábrela en Chrome, toca el menú ⋮ y luego «Instalar aplicación».

## Cargar los videos
1. Pasa `private/videos-entreno.json` a tu teléfono.
2. Abre la app **desde su icono**, ya instalada (en iPhone, lo que registres en Safari no aparece en la app instalada), y ve a Ajustes > Cargar videos.
3. Elige el archivo. Solo hay que repetirlo si la app añade ejercicios.

Los videos son de MoveKit y solo se permiten para uso privado: no los publiques ni compartas.

## Respaldar tu historial
Tu historial vive solo en el teléfono. En Ajustes > Guardar respaldo obtienes un archivo; en un teléfono nuevo, instala la app y usa Recuperar respaldo.

## Para quien programe
- Pruebas: `bash tests/run-all.sh` (las de navegador necesitan Playwright instalado y `private/videos-entreno.json`).
- Regenerar ejercicios y videos: `node scripts/build-data.mjs <clon de hasaneyldrm/exercises-dataset>`.
- Al cambiar cualquier archivo de `app/`, sube el número de `CACHE` en `app/sw.js`.

Tipografía: Archivo, © The Archivo Project Authors, licencia SIL OFL 1.1 (`app/fonts/LICENSE.txt`).

Exercise data © MoveKit (https://movekit.com), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
