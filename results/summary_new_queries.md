# Resultados de la evaluación

24 consultas x 100 platos = 2400 pares consulta-plato.

| Precision | Recall | F1 | TP | FP | FN | TN |
|---|---|---|---|---|---|---|
| 0.993 | 0.995 | 0.994 | 1659 | 8 | 4 | 729 |

## Matriz de confusión agregada (filas: real, columnas: recomendado)

| | Recomendado | No recomendado |
|---|---|---|
| Compatible | 1659 (TP) | 4 (FN) |
| No compatible | 8 (FP) | 729 (TN) |
