# Sistema de Nómina VIESFRUT

Sistema de labores, cumplimiento y nómina del grupo VIESHOLD (VIESFRUT, FRUTESCA, Ximena Viteri, Rodrigo Viteri, PRODUBAVI).

Este repositorio contiene **solo el programa**. No incluye datos del personal.

## Dónde se guardan los datos

La base de datos vive en la **nube de Dropbox** de la empresa, en la carpeta de la aplicación `Aplicaciones/Nomina VIESFRUT` (archivo `NOMINA_VIESFRUT_BASE.json.gz`). Cada día, antes del primer cambio, se guarda una copia en `RESPALDOS BASE` (últimos 30 días).

## Cómo entrar

- **Equipo ya conectado:** abre directo en la pantalla de usuario y clave.
- **Equipo nuevo:** escriba una sola vez la **clave de empresa** (la define el superusuario en *Accesos y seguridad → 🔑 Llave de empresa*). El archivo `llave.json` de este sitio contiene el acceso a Dropbox **cifrado** con esa clave.
- **Propietario de la cuenta de Dropbox:** puede usar «Conectar con la cuenta de Dropbox».

## Usuarios

En el primer ingreso se crea el **SUPERUSUARIO** (acceso total). Desde **Accesos y seguridad → Usuarios** se crean, editan y eliminan los demás usuarios (🗑 Eliminar). Siempre debe quedar al menos un superusuario activo.

## Código fuente

La carpeta `src/` contiene los módulos del programa; `src/build.py` reconstruye `index.html`.
