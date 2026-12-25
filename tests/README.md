# Pruebas

Con Node 20 o posterior, desde la raíz del repositorio:

```sh
node --test tests/*.test.mjs
```

Usan datos inventados y una imitación de Google; no tocan la hoja real. Entre otras cosas comprueban que `apps-script/Logica.gs` es copia exacta de `js/logica.js`.
