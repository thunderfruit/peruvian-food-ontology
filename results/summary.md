# Resultados de la evaluación

30 consultas x 100 platos = 3000 pares consulta-plato.

| Precision | Recall | F1 | TP | FP | FN | TN |
|---|---|---|---|---|---|---|
| 0.918 | 0.987 | 0.942 | 1175 | 45 | 9 | 1771 |

## Matriz de confusión agregada (filas: real, columnas: recomendado)

| | Recomendado | No recomendado |
|---|---|---|
| Compatible | 1175 (TP) | 9 (FN) |
| No compatible | 45 (FP) | 1771 (TN) |
