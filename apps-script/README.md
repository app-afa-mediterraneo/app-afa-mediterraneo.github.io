# Servidor de la app (Google Apps Script)

- `Codigo.gs`: servicio web, hoja de cálculo, Drive, correo y tareas diarias.
- `Logica.gs`: reglas de la app. Es idéntico a `js/logica.js`: si cambias uno, copia el otro.
- `appsscript.json`: permisos y configuración del proyecto.

## Cómo se publica

- **Servidor:** subir un cambio aquí **no lo publica**. Hay que pegarlo en el editor de Apps Script y crear una versión nueva de la implementación.
- **Web:** la raíz de este repositorio es la web. **Todo cambio en la rama principal se publica solo** y llega a las familias. Trabaja en una rama y pide revisión antes de unirla.

Repositorio público: no subas datos de familias, cuentas, claves ni enlaces de grupos.

## Montar tu propia copia para probar

Usa tu cuenta de Google (mejor una de pruebas) y **solo datos inventados**. No toca la app real.

1. Entra en <https://sheets.new> y llama a la hoja `AFA App pruebas`.
2. En la hoja: `Extensiones > Apps Script`.
   - Borra lo que haya en `Código.gs` y pega `Codigo.gs`.
   - `+ > Secuencia de comandos`, llámala `Logica` y pega `Logica.gs`. Guarda.
3. Abre `Código.gs`, elige la función `instalar` arriba y pulsa `Ejecutar`.
   - Acepta los permisos. Si avisa de que la app no está verificada: `Configuración avanzada > Ir a…`.
   - Recarga la hoja: verás el menú **App AFA**. En tu Drive habrá una carpeta **APP AFA**.
   - Tu cuenta queda como Presidencia.
4. `Implementar > Nueva implementación > Aplicación web`.
   - Ejecutar como: **Yo**. Acceso: **Cualquier usuario**.
   - Copia la dirección que acaba en `/exec`.
5. Clona este repositorio. En **tu copia local**, pon esa dirección en `apiUrl` de `js/config.js`.
6. En la carpeta del repositorio: `python3 -m http.server 8000`. Abre <http://localhost:8000> y entra con tu correo.

**No subas tu `js/config.js`.** Si llega a la rama principal, la app de las familias pasa a usar tu servidor.

Para ver la app sin montar nada: <https://app-afa-mediterraneo.github.io/beta/> (datos inventados).
Tras cambiar el servidor, crea una versión nueva: `Implementar > Gestionar implementaciones > lápiz > Versión nueva`.
