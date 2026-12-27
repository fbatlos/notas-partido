# Votación MVP: plan

**Goal:** web pública de notas 1-10 con medias tras votar y MVP activable por el administrador.
**Architecture:** páginas estáticas que llaman por REST a funciones SQL de Supabase. Tablas en un esquema no expuesto; los permisos viven en SQL.
**Tech Stack:** HTML/CSS/JS sin compilar, Supabase (Postgres + Auth), PGlite por CDN solo para pruebas.
**Spec:** docs/superpowers/specs/2026-12-27-votacion-mvp-design.md

## Tareas
1. `supabase/esquema.sql` con `estado(p_votante)`, `votar(p_votante, p_notas)`, `admin_estado()`, `admin_config(p_abierta, p_mvp)`. Pruebas: `tests/sql.html`.
2. `index.html` + `js/votar.js`: campo, notas, envío y resultados. `admin.html` + `js/admin.js`: acceso, interruptores, clasificación. Comunes: `js/api.js`, `js/comun.js`, `css/estilos.css`.
3. Prueba completa en navegador con `tests/servidor.mjs`, que simula Supabase con el mismo SQL.
4. README con la puesta en marcha. Publicar solo tras confirmación.

## Review Focus
- Pedir medias sin haber votado: no se devuelven.
- Notas inválidas (0, 11, 7.5, texto, jugador inexistente): rechazo sin guardar nada.
- Votar con la votación cerrada: rechazo.
- Usuario registrado que no es admin: sin acceso al panel.
- Empates y cero votos en el MVP.
