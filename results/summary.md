# Resultados de la evaluación

30 consultas x 100 platos = 3000 pares consulta-plato.

| Precision | Recall | F1 | TP | FP | FN | TN |
|---|---|---|---|---|---|---|
| 0.918 | 0.970 | 0.934 | 1175 | 45 | 35 | 1745 |

## Matriz de confusión agregada (filas: real, columnas: recomendado)

| | Recomendado | No recomendado |
|---|---|---|
| Compatible | 1175 (TP) | 35 (FN) |
| No compatible | 45 (FP) | 1745 (TN) |
