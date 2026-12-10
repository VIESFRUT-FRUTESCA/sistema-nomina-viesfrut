# Sistema de Nómina VIESFRUT

Sistema de labores, cumplimiento y nómina del grupo VIESHOLD (VIESFRUT, FRUTESCA, Ximena Viteri, Rodrigo Viteri, PRODUBAVI).

Este repositorio contiene **solo el programa**. No incluye datos del personal.

## Dónde se guardan los datos
La base de datos es un archivo (`NOMINA_VIESFRUT_BASE.json.gz`) que vive en una carpeta de **Dropbox** de la empresa
(por ejemplo `VIESFRUT SA Dropbox/RECURSOS HUMANO`). Dropbox lo sincroniza entre las computadoras.
Cada día, antes del primer cambio, el sistema guarda una copia en la subcarpeta `RESPALDOS BASE` (se conservan los últimos 30 días).

## Cómo usarlo
1. Abra la página publicada en **Google Chrome** o **Microsoft Edge** en una computadora con Dropbox instalado.
2. La primera vez pulse **Elegir la carpeta de Dropbox** y seleccione la carpeta de la base. El navegador pedirá permiso para ver y guardar archivos.
3. Si la carpeta aún no tiene la base, cargue el respaldo (`.zip`) descargado del sistema anterior (Datos → Descargar respaldo de la base).
4. Las siguientes veces solo pulse **Abrir la carpeta** e inicie sesión.

Si dos personas guardan a la vez desde equipos distintos, el sistema avisa y permite recargar la versión de la carpeta o sobrescribirla.

## Usuarios

En el primer ingreso se crea el **SUPERUSUARIO** (acceso total). Desde **Accesos y seguridad → Usuarios** se crean, editan y eliminan los demás usuarios (🗑 Eliminar). Siempre debe quedar al menos un superusuario activo.

## Código fuente

La carpeta `src/` contiene los módulos del programa; `src/build.py` reconstruye `index.html`.
