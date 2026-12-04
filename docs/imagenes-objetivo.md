# Cómo elegir una buena imagen objetivo

La imagen objetivo es lo que la cámara debe reconocer. De ella depende casi todo: una buena imagen se detecta al instante y sostiene el contenido firme; una mala no aparece nunca, sin importar el teléfono.

## Cómo "ve" MindAR una imagen

MindAR no compara fotos completas. Busca **puntos característicos**: esquinas y manchas pequeñas donde el brillo cambia en varias direcciones. Luego trabaja en dos etapas:

1. **Detección**: reconoce la imagen la primera vez, comparando los puntos de la cámara con los de la imagen compilada. Necesita muchos puntos, repartidos por toda la imagen.
2. **Seguimiento**: una vez detectada, sigue un grupo más pequeño de puntos de alto contraste, cuadro a cuadro. Si esos puntos son pocos o débiles, el contenido tiembla o se pierde.

La imagen se convierte a escala de grises antes de analizarla: **el color no cuenta**, solo las diferencias de claro y oscuro.

## Qué funciona

- **Mucho detalle**: fotos, ilustraciones, collages, texturas, texto variado.
- **Contraste**: bordes definidos entre zonas claras y oscuras.
- **Detalle en toda la superficie**, no solo en el centro o en una esquina.
- **Formas irregulares y únicas**: cada parte de la imagen distinta de las demás.
- **Proporciones moderadas**: entre un cuadrado y una tarjeta (hasta 2:1 aproximadamente).

## Qué no funciona

| Problema | Por qué | Arreglo |
| --- | --- | --- |
| Logos planos, fondos lisos | Casi no tienen puntos | Agrega una foto, una textura o un patrón de fondo |
| Degradados suaves | No hay bordes | Suma elementos con bordes definidos |
| Solo texto pequeño sobre blanco | Pocos puntos y mal repartidos | Agranda el texto, agrega gráficos |
| Patrones repetidos (cuadrículas, rayas, mosaicos) | Todas las zonas se parecen: la detección se confunde | Rompe la repetición con elementos únicos |
| Colores distintos con el mismo brillo (rojo sobre verde) | En grises se ven iguales | Aclara u oscurece uno de los dos |
| Grandes zonas vacías | La imagen se pierde si la cámara enfoca esa parte | Llénalas o recorta la imagen |
| Imágenes muy alargadas | Se siguen peor | Usa una sección más compacta |

## Revisarla en el Creador AR

El [Creador AR](creador.md) compila la imagen y muestra exactamente lo que usará la cámara: puntos de detección, puntos de seguimiento y zonas sin detalle. Usa esa vista para iterar: cambia el diseño, vuelve a subirlo y compara el puntaje.

Como referencia, con las imágenes de ejemplo del repositorio:

| Imagen | Detalle (puntos por escala) | Reparto | Seguimiento (puntos) | Puntaje |
| --- | --- | --- | --- | --- |
| Ilustración con fondo (`raccoon.png`) | 253 | 100 % | 22 | 92 — Excelente |
| Tarjeta con logo y texto grande (`card.png`) | 85 | 78 % | 32 | 69 — Buena |
| Tarjeta blanca con tres líneas de texto | 88 | 42 % | 15 | 44 — Aceptable |
| Círculo de color sobre blanco | 7 | 17 % | 0 | 6 — Débil |

## Tamaño y formato

- **500 px o más** por lado es suficiente. Sobre 1024 px no se gana nada: la cámara entrega cuadros mucho más pequeños.
- JPG o PNG. Evita la compresión JPG muy fuerte, que emborrona los bordes.
- Usa la imagen **tal como se va a ver impresa**: mismo recorte, sin márgenes extra. Si la tarjeta lleva un borde blanco ancho, recórtalo en el archivo.

## Al imprimir y al usar

- **Papel mate.** El brillo refleja las luces y borra los puntos justo donde hay reflejo.
- **Superficie plana.** Las imágenes curvas (botellas, tazas) o arrugadas se detectan mal: MindAR asume un plano.
- **Tamaño físico**: una tarjeta de presentación funciona a la distancia de un brazo. Para verla desde más lejos, imprímela más grande: en cámara debe ocupar una buena parte de la pantalla.
- **Buena luz**, sin sombras duras sobre la imagen.
- **Que se vea completa** al comenzar. Una vez detectada, el seguimiento tolera que quede parcialmente fuera de cuadro.

## Varias imágenes

Un archivo `.mind` puede contener varias. Ten en cuenta:

- Cada imagen extra hace la detección un poco más lenta: el teléfono compara contra todas. Prueba el conjunto completo en un teléfono de gama media antes de publicar.
- Deben ser **distintas entre sí**. Dos tarjetas que comparten el mismo fondo y solo cambian un nombre se confundirán.
- Por defecto se sigue una a la vez (`maxTrack: 1`). Seguir varias al mismo tiempo cuesta rendimiento.
