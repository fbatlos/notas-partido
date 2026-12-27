# Notas del partido

Web para puntuar del 1 al 10 a los jugadores de un partido. Las medias y el MVP aparecen cuando los activa el administrador; hasta entonces, quien vota ve «?».

- Votación: `index.html`
- Panel del administrador: `admin.html`

## Puesta en marcha
1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. En **Authentication > Users > Add user**, crea tu usuario con correo y contraseña, y marca **Auto Confirm User**.
3. En **SQL Editor**, pega entero `supabase/esquema.sql` y pulsa **Run**. Al final debe salir `administradores = 1`.
4. Copia la URL del proyecto y la clave **publishable** en `js/config.js`. Nunca la `secret` ni la `service_role`.
5. Publica el repositorio con GitHub Pages (rama `main`, carpeta raíz).

## Borrar todos los votos
En el SQL Editor. No se puede deshacer:

```sql
truncate votacion.votos, votacion.votantes;
```

## Límites
Hay un voto por navegador: quien use otro puede votar de nuevo. Supabase puede pausar un proyecto gratuito sin uso; se reactiva desde su panel.

## Pruebas
`node tests/servidor.mjs` abre `http://localhost:4173` con una base de datos simulada. Las pruebas del SQL están en `/tests/sql.html`.
