# Código fuente — Sistema de Nómina VIESFRUT

Archivos fuente del programa publicado en `../index.html`. **No contiene datos del personal**: la base de datos vive en la carpeta de Dropbox del usuario (`NOMINA_VIESFRUT_BASE.json.gz`).

## Reconstruir el programa

```
cd src
VF_GH=1 VF_OUT=../index.html python3 build.py
```

`build.py` une `template.html`, `app.css`, los módulos `*.js`, `jszip.min.js` y los catálogos `data_gh.json` en un solo `index.html`.
