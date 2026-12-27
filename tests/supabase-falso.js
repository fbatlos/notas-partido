// Solo pruebas: responde como Supabase ejecutando el esquema real en PGlite.
import { PGlite } from 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite/dist/index.js';

export const ADMIN = '00000000-0000-4000-8000-00000000000a';

export async function crearDb(ruta) {
  const db = new PGlite(ruta);
  const { rows } = await db.query("select to_regnamespace('auth') is not null as ya");
  if (!rows[0].ya) {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      alter default privileges in schema public grant execute on functions to anon, authenticated;
      insert into auth.users values ('${ADMIN}');`);
  }
  await db.exec(await (await fetch('/supabase/esquema.sql')).text());
  return db;
}

export function rpc(db, nombre, args = {}, uid = null) {
  const claves = Object.keys(args);
  const lista = claves.map((k, i) => `${k} => $${i + 1}`).join(', ');
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
    await tx.query("select set_config('request.uid', $1, true)", [uid ?? '']);
    const r = await tx.query(`select public.${nombre}(${lista}) as r`, claves.map((k) => args[k]));
    return r.rows[0].r;
  });
}

const real = window.fetch.bind(window);
let db;
window.fetch = async (url, op = {}) => {
  if (!String(url).startsWith('https://falso.supabase.co')) return real(url, op);
  const json = (c, s = 200) => new Response(JSON.stringify(c), { status: s });
  const cuerpo = JSON.parse(op.body || '{}');
  if (url.includes('/auth/v1/token')) {
    return cuerpo.password === 'prueba' ? json({ access_token: ADMIN }) : json({ error_code: 'invalid_credentials' }, 400);
  }
  db ??= crearDb('idb://votacion-pruebas');
  const token = new Headers(op.headers).get('authorization')?.replace('Bearer ', '');
  try {
    const r = await rpc(await db, url.split('/rpc/')[1], cuerpo, token);
    await (await db).syncToFs(); // que sobreviva al cambio de página
    return json(r);
  } catch (e) {
    return json({ code: e.code, message: e.message }, e.code === '42501' ? 403 : 400);
  }
};
