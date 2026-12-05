# CubeWorld

Juego de bloques 3D en el navegador, con un mundo enorme que se genera por chunks.

## Modos
- **Supervivencia**: vida, hambre, aire bajo el agua, caídas, día y noche. Mobs con barra de vida: cerditos, vacas, ovejas y pollos dan comida y materiales; de noche y en las cuevas aparecen zombis y arañas.
- **Creativo**: todos los bloques y se puede volar (dos toques a Saltar).
- **En línea**: partidas para construir con amigos, con las cuentas de S Juegos.

## Progreso
Madera → tablas y palos → mesa de crafteo → herramientas de madera → piedra → horno y antorchas (carbón) → hierro → oro y diamante.
Con plumas de pollo y palos se hacen **alas de plumas** para planear.

## Archivos
- `public/index.html`: la página.
- `public/js/`: el juego (`main.js` jugador y reglas, `world.js` chunks y dibujado, `mobs.js`, `inventory.js`, `ui.js`, `blocks.js` bloques/ítems/recetas, `net.js` en línea).
- `src/index.js`: servidor en Cloudflare Workers (partidas, cuentas compartidas y mundos en la nube).
- `wrangler.jsonc`: configuración de Cloudflare.

Se publica solo en Cloudflare cada vez que se sube un cambio a `main`.
