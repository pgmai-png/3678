// Copia la web de 3678% (carpeta superior) dentro de la app de iPhone (www/).
// Apple rechaza apps que solo cargan una web remota: aquí la web va empaquetada y solo habla con Supabase.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const www = join(here, '..', 'www');
const FILES = ['app.js', 'styles.css', 'config.js', 'manifest.json', 'icon.svg', 'icon-180.png', 'icon-192.png',
  'icon-512.png', 'privacidad.html', 'borrar-cuenta.html', 'legal.css', 'legal.js'];

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
for (const f of FILES) {
  if (!existsSync(join(root, f))) throw new Error('Falta ' + f);
  cpSync(join(root, f), join(www, f));
}
cpSync(join(here, '..', 'native', 'native-ios.js'), join(www, 'native-ios.js'));
// Capacitor sin empaquetador: el núcleo en JS para registerPlugin()
cpSync(join(here, '..', 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js'), join(www, 'capacitor.js'));

// index.html: el puente nativo se carga antes que la app
let html = readFileSync(join(root, 'index.html'), 'utf8');
const tag = html.match(/<script src="app\.js[^"]*"><\/script>/);
if (!tag) throw new Error('No encuentro <script src="app.js"> en index.html');
html = html.replace(tag[0], '<script src="capacitor.js"></script>\n<script src="native-ios.js"></script>\n' + tag[0]);
writeFileSync(join(www, 'index.html'), html);
console.log('Web copiada en ios-app/www (' + (FILES.length + 3) + ' archivos)');
