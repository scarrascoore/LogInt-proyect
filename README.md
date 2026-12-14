# LogInt

**Aprende a pensar en código.**

LogInt es un entorno web interactivo para aprender lógica de programación, pensamiento computacional y diseño de algoritmos mediante pseudocódigo. Está dirigido a estudiantes, docentes y personas autodidactas que desean practicar los fundamentos de programación desde el navegador.

[![Acceder a LogInt](https://img.shields.io/badge/LogInt-Ejecutar_aplicación-0875ED?style=for-the-badge&logo=vercel&logoColor=white)](https://logint-proyect.vercel.app/)


## Propósito educativo

LogInt permite experimentar con algoritmos, observar sus resultados y desarrollar paso a paso la capacidad de expresar soluciones de forma lógica y estructurada. Su sintaxis está inspirada en PSeInt, pero LogInt no pretende ofrecer compatibilidad completa con todos sus perfiles o versiones.

## Funcionalidades

- Editor Monaco con resaltado, autocompletado y tema propios de LogInt.
- Intérprete local para variables, tipos, expresiones, arreglos y matrices.
- Condicionales, ciclos, instrucciones `Escribir` y `Leer`, y funciones integradas.
- Llamadas a subprocesos sin parámetros ni valor de retorno, con ámbitos locales y llamadas anidadas.
- Consola interactiva con salida agrupada, mensajes de error con línea, entrada de datos y cancelación.
- Creación de programas, importación de `.logint`, `.psc` y `.txt`, y exportación `.logint` (extensión provisional).
- Guardado automático del programa en el almacenamiento local del navegador.

## Tecnologías y arquitectura

- React, TypeScript y Vite.
- Monaco Editor con configuración y workers locales.
- Intérprete de pseudocódigo que se ejecuta en el navegador; LogInt no requiere un servicio de backend.
- Organización por capas inspirada en Clean Architecture y arquitectura hexagonal.
- El script `postinstall` verifica las versiones de Monaco y DOMPurify y aplica el parche de seguridad local. No omitas ese paso al instalar dependencias.
- El build copia [THIRD-PARTY-NOTICES.txt](./THIRD-PARTY-NOTICES.txt) a la raíz de `dist/` para incluir las atribuciones en la distribución generada.

El código de aplicación se organiza en `src/domain`, `src/application`, `src/infrastructure`, `src/ui` y `src/shared`. Las pruebas automatizadas del parser y el intérprete están en `tests/`.

## Instalación y ejecución

Requiere Node.js y npm compatibles con Vite 8.

```powershell
npm ci
npm run dev
```

Ejemplo de algoritmo:

```text
Algoritmo HolaMundo
  Escribir "Hola mundo"
FinAlgoritmo
```

Para comprobar el proyecto:

```powershell
npm run build
npm run lint
node --test tests/semana-11-functions.test.mjs
npm audit
npm audit --omit=dev
```

## Estado y limitaciones

LogInt está en desarrollo y ofrece un subconjunto educativo de pseudocódigo. Las declaraciones de subprogramas con parámetros o retorno se reconocen, pero las llamadas con argumentos, las funciones propias con retorno y las llamadas a funciones propias dentro de expresiones todavía no se ejecutan. La recursión se rechaza.

La sintaxis, las palabras reservadas y las reglas de ejecución conservan el comportamiento actual del intérprete; no representan una implementación completa del lenguaje PSeInt. Las mejoras de esas capacidades son posibilidades futuras, sin fecha ni compromiso de entrega.

El intérprete ejecuta pseudocódigo localmente, no como JavaScript. La ejecución usa checkpoints cooperativos, cancelación y un límite de iteraciones para ciclos; una cancelación se procesa cuando se alcanza un checkpoint. Monaco puede generar una advertencia de Vite por el tamaño de su bundle.

Los programas se guardan en `localStorage`, asociado al origen del navegador (protocolo, host y puerto). Cambiar de origen o navegador no traslada los programas y no se migran automáticamente datos guardados con claves de otras aplicaciones. Para moverlos, expórtalos e impórtalos como archivos. No guardes información sensible en el editor.

## Licencia y derechos de autor

Copyright © 2026 Shelvy Carrasco Oré.

LogInt es un proyecto tecnológico de carácter educativo, orientado al aprendizaje de la lógica de programación, el pensamiento computacional y el diseño de algoritmos.

Se reservan los derechos correspondientes sobre el código propio del software. No se concede una licencia de código abierto sobre dicho código.

La disponibilidad pública del repositorio no implica la cesión de derechos patrimoniales ni una autorización general para su explotación comercial.

LogInt contempla la posibilidad de ofrecer versiones, funcionalidades y servicios especializados para instituciones educativas mediante acuerdos de licencia independientes.

Las bibliotecas y componentes de terceros conservan sus respectivas licencias y atribuciones, documentadas en [THIRD-PARTY-NOTICES.txt](./THIRD-PARTY-NOTICES.txt).

## Desarrollador

**Shelvy Carrasco Oré**

Ingeniero de Sistemas | Desarrollador de Software | Investigador tecnológico.
