# Votación de jugadores y MVP: diseño

**Intención:** web pública, con un enlace, donde cualquiera puntúa a los 22 jugadores de un partido entre amigos. Aprobado el 2026-12-27.

## Reglas
- Nota entera del 1 al 10 por jugador. Se puede dejar a alguien sin nota; hace falta al menos una.
- Sin registro. Un voto por dispositivo (identificador aleatorio en el navegador), corregible mientras la votación esté abierta.
- Las medias, con dos decimales, solo se ven después de enviar el voto y si el administrador las ha activado; mientras, sale «?» (cambio del 2026-12-27). Lo impone la base de datos, no solo la pantalla.
- El MVP solo aparece cuando el administrador lo activa; entonces lo ve todo el mundo. También puede ocultarlo.
- MVP: media más alta; a igualdad, más votos; si persiste, compartido. Se compara la media exacta, no la redondeada.
- Panel privado con correo y contraseña: medias en directo, abrir/cerrar votación, mostrar/ocultar MVP.

## Aspecto
Equipo 1 de negro y equipo 2 de blanco. Estilo Sofascore: campo con las dos alineaciones, notas en etiquetas de color según el valor, limpio y pensado para móvil. Sin usar su logo ni su marca.

## Enfoques
- **GitHub Pages + Supabase (elegido):** gratis y rápido; Supabase puede pausarse sin uso.
- Render: todo junto, pero arranque lento y base de datos gratuita que caduca.

## Límites aceptados
- Quien cambie de navegador puede votar otra vez.
- El repositorio es público, incluidos los nombres.

## Fuera de alcance
Varios partidos, cuentas de votantes, comentarios.

## Decisiones del constructor
HTML, CSS y JavaScript sin compilación. Las tablas no son accesibles desde fuera: todo pasa por funciones SQL. El administrador se identifica por una tabla `admins`, no por el mero hecho de haber iniciado sesión.
