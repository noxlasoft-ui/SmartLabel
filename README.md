# SmartLabel

Portal web estático para buscar productos del inventario Stellar y preparar etiquetas de precio, pared o código de barras. No requiere una base de datos de servidor: `catalogo_db.js` es el catálogo que genera el script desde el XML y que la interfaz consulta localmente.

> **Aviso de publicación:** este repositorio es público. `INVENTARIO.xml` y los datos derivados de `catalogo_db.js` son visibles para cualquiera. No subas archivos con credenciales, datos personales ni información que no deba publicarse.

## Actualizar el inventario

1. Reemplaza `INVENTARIO.xml` por la exportación más reciente de Stellar.
2. Sube y confirma ese archivo en la rama predeterminada del repositorio.
3. La acción **Publicar SmartLabel** valida el XML, regenera `catalogo_db.js`, incorpora ese catálogo al sitio y publica la versión actualizada en GitHub Pages. La acción también confirma el catálogo generado en el repositorio.

El catálogo incluye productos activos con código y descripción. Conserva los códigos como texto para mantener ceros iniciales. El precio usa `Precio1` más la suma de `Impuesto1`, `Impuesto2` e `Impuesto3`, redondeado a dos decimales; no usa `Precio2` ni `Precio3`. Los registros sin código o descripción y los productos inactivos se omiten. Los códigos duplicados o precios/impuestos inválidos detienen la actualización sin reemplazar el catálogo válido.

También puedes generarlo en tu PC con Python 3:

```powershell
python -m pip install -r requirements.txt
python exportar_inventario.py
```

Opciones del conversor: `--input ruta\INVENTARIO.xml --output ruta\catalogo_db.js`.

## Publicar el portal

En GitHub, abre **Settings → Pages** y elige **GitHub Actions** como fuente. Después de habilitar Pages, la acción publica cada cambio del portal o del inventario que llegue a la rama predeterminada. El enlace público aparece en el resumen de la ejecución y en **Settings → Pages**.

## Instalar en una PC

Abre el sitio publicado mediante HTTPS y selecciona **Instalar app**. La aplicación instalada aparecerá como **Pedidos · COISA HOGAR**, con el icono azul de lista. Chrome y Edge pueden mostrar la confirmación nativa; si el navegador no ofrece ese aviso, SmartLabel muestra instrucciones para Windows, macOS y Linux. En macOS Sonoma o posterior, Safari permite instalar desde **Archivo → Añadir al Dock**; en Linux usa Chrome, Chromium o Edge (Firefox de escritorio no ofrece instalación PWA nativa). La primera instalación requiere conexión; después, la aplicación puede abrirse sin conexión y consulta el catálogo más reciente al volver a conectarse. Para una vista local, prepara y sirve el sitio:

```powershell
python exportar_inventario.py
python scripts/build_site.py
python -m http.server 8000 --directory dist
```

Abre `http://localhost:8000`. Los service workers y la instalación requieren HTTPS o `localhost`; abrir `index.html` directamente como archivo no activa esas funciones.

## Impresión

**Imprimir lote** prepara etiquetas de 57 × 38,5 mm. Un navegador normal muestra su diálogo de impresión por seguridad. Para imprimir sin ese diálogo en Windows, descarga `smartlabel-silent-print.bat` desde el portal y ábrelo: lanza SmartLabel en una ventana de aplicación de Edge con `--kiosk-printing`, y el botón manda el lote a la impresora predeterminada. El iniciador abre un perfil local aislado de Edge para que la opción silenciosa no dependa de otras ventanas ya abiertas. Puedes pasar una URL como primer argumento si el portal usa una dirección distinta. Configura primero la impresora y el papel correcto en Windows; no uses el modo silencioso hasta verificar que esa impresora predeterminada sea la adecuada. Sin Edge o sin el iniciador, el botón vuelve al diálogo habitual del navegador.

El iniciador no instala software ni cambia la configuración de Windows; solo abre Edge con la opción de impresión desatendida. El PWA sigue disponible para uso normal e instalación.

La generación de códigos CODE 128 usa una copia local de [JsBarcode](https://github.com/lindell/JsBarcode), incluida en `vendor/` con su licencia MIT; no se necesita CDN para usar la aplicación.

## Comprobaciones

```powershell
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
python exportar_inventario.py
python scripts/build_site.py
```
