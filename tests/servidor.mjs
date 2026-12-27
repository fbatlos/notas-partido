// Servidor local de pruebas: node tests/servidor.mjs  (la web real no lo usa)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const raiz = join(import.meta.dirname, '..');
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.sql': 'text/plain' };
createServer(async (req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (ruta === '/') ruta = '/index.html';
  const archivo = normalize(join(raiz, ruta));
  try {
    if (!archivo.startsWith(raiz)) throw 0;
    let datos = await readFile(archivo);
    if (ruta === '/js/config.js') datos = "export const SUPABASE_URL = 'https://falso.supabase.co';\nexport const SUPABASE_KEY = 'sb_publishable_prueba';\n";
    if (ruta === '/index.html' || ruta === '/admin.html') {
      datos = String(datos).replace('<script type="module"', '<script type="module" src="/tests/supabase-falso.js"></script>\n<script type="module"');
    }
    res.writeHead(200, { 'content-type': (tipos[extname(archivo)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' });
    res.end(datos);
  } catch { res.writeHead(404).end('No encontrado'); }
}).listen(4173, '127.0.0.1', () => console.log('http://localhost:4173'));
