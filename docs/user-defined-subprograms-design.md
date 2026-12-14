# Subprogramas definidos por usuario en LogInt

Este documento describe el comportamiento actual cubierto por `node --test tests/semana-11-functions.test.mjs`. No implica compatibilidad completa con PSeInt.

## Comportamiento implementado

- El parser recoge declaraciones `SubProceso` y `Funcion` antes o después del algoritmo principal y conserva sus líneas de origen.
- El registro de subprogramas se crea por ejecución, resuelve nombres sin distinguir mayúsculas y rechaza duplicados, palabras reservadas y colisiones con funciones integradas.
- Las llamadas a subprocesos sin parámetros se ejecutan con ámbito local para variables, arreglos y matrices. Las llamadas anidadas están permitidas.
- Las entradas `Leer`, la salida y los checkpoints de planificación/cancelación se comparten con la ejecución raíz.
- La recursión directa e indirecta se rechaza de forma explícita.

## Límites actuales

El parser reconoce parámetros y variables de retorno, pero no se pueden invocar subprogramas con argumentos ni ejecutar funciones propias con retorno. Las llamadas a funciones propias dentro de expresiones tampoco están implementadas. Esos casos se rechazan explícitamente; las funciones integradas mantienen su evaluación actual.

La gramática, las palabras reservadas, los operadores y las reglas de tipos no se modifican como parte de la identidad LogInt. Cualquier ampliación de estas capacidades debe conservar aislamiento de ámbitos, líneas de origen, cancelación cooperativa y errores explícitos, y añadir pruebas de regresión.
