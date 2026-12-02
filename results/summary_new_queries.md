# Resultados de la evaluación

24 consultas x 100 platos = 2400 pares consulta-plato.

| Precision | Recall | F1 | TP | FP | FN | TN |
|---|---|---|---|---|---|---|
| 0.993 | 0.998 | 0.995 | 1659 | 8 | 2 | 731 |

## Matriz de confusión agregada (filas: real, columnas: recomendado)

| | Recomendado | No recomendado |
|---|---|---|
| Compatible | 1659 (TP) | 2 (FN) |
| No compatible | 8 (FP) | 731 (TN) |
