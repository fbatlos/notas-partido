import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const configurada = Boolean(SUPABASE_URL && SUPABASE_KEY);

async function pedir(ruta, cuerpo, token) {
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(SUPABASE_URL.replace(/\/+$/, '') + ruta, { method: 'POST', headers, body: JSON.stringify(cuerpo) });
  } catch {
    throw new Error('Sin conexión con la votación. Revisa internet y vuelve a intentarlo.');
  }
  const datos = await res.json().catch(() => null);
  if (res.ok) return datos;
  // P0001: avisos escritos por nosotros en el SQL. El resto no se enseña tal cual.
  const error = new Error(datos?.code === 'P0001' || datos?.code === '42501' ? datos.message : 'No se ha podido completar. Vuelve a intentarlo.');
  error.estado = res.status;
  error.codigo = datos?.error_code;
  throw error;
}

export const rpc = (nombre, args = {}, token) => pedir(`/rest/v1/rpc/${nombre}`, args, token);

export async function entrar(email, password) {
  try {
    return (await pedir('/auth/v1/token?grant_type=password', { email, password })).access_token;
  } catch (e) {
    if (e.codigo === 'invalid_credentials') throw new Error('Correo o contraseña incorrectos.');
    throw e;
  }
}
