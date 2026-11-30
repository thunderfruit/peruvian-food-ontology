# Ontología gastronómica peruana (Trujillo, 2026)

[English](README.md)

Ontología OWL 2 de platos de la cocina peruana (costa, sierra y selva, con énfasis en Trujillo) que recomienda platos según alergias, restricciones alimentarias y perfiles nutricionales cualitativos de control de peso. Es un sistema experto basado en ontología: base de conocimiento, motor de reglas, explicación de cada recomendación e interfaz web. Se evalúa con Precision, Recall y F1 sobre consultas SPARQL.

**Prototipo:** https://thunderfruit.github.io/peruvian-food-ontology/prototype/recommender.html

**Ontología en WebProtégé:** https://webprotege.stanford.edu/#projects/99469a5d-e3c7-441f-973f-9bf499b1798e/edit/Classes (requiere iniciar sesión)

**Estado:** proyecto de curso en desarrollo; no usar para decisiones sobre alergias o salud.

## Captura

![Platos compatibles según los filtros](docs/img/recommender.png)

## Estructura

| Carpeta | Contenido |
|---|---|
| `data/` | Conjunto de datos de platos e ingredientes |
| `ontology/` | Ontología (`.ttl`) y sus reglas de inferencia |
| `queries/` | Consultas SPARQL |
| `scripts/` | Programas en Python: poblado de la ontología y evaluación |
| `results/` | Resultados por consulta y resumen |
| `deploy/` | Despliegue de Apache Jena Fuseki en Render |
| `prototype/` | Interfaz web: `recommender.html` (búsqueda) y `how.html` (cómo se obtiene cada resultado). Lista desde una copia local (`data.js`) y confirma con el servicio desplegado |

## Uso

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/build.py              # ontology/peruvian_food.ttl
.venv/bin/python scripts/web_data.py           # prototype/data.js y créditos de las fotos
.venv/bin/python scripts/evaluate.py           # results/metrics.csv y results/summary.md
.venv/bin/python scripts/check_consistency.py  # HermiT (necesita Java): results/consistency.txt
```

Despliegue: `deploy/README.md`.

## Cómo funciona

- `data/*.csv` es la única fuente de datos. `build.py` la valida, la convierte en individuos OWL sobre `ontology/tbox.ttl` y aplica las reglas de inferencia (SPARQL Update), con lo que el resultado queda materializado.
- **Reglas**, en orden: `rules/ingredients` (sinónimos regionales, ingredientes derivados con la cadena `tieneIngrediente o tieneComponente`, contaminación cruzada), `rules/core` (alérgenos y dietas) y `rules/profiles` (perfiles según técnica, azúcar, grasa animal, maní y frutos secos, lácteos y fuente proteica principal).
- Las 30 consultas están en `queries/queries.csv`.
- Datos: 100 platos (50 costa, 30 sierra, 20 selva; 9 de Trujillo), 146 ingredientes con 59 sinónimos.
- **Fuentes:** cada plato de `dishes.csv` cita en `source` al menos una fuente institucional (INEI, PromPerú, Andina, Ministerio de Cultura, INS o TV Perú).

## Limitaciones

- El gold standard (`data/gold_dishes.csv`), igual que el conjunto de datos, se redactó con una IA (Claude) a partir de las recetas citadas. Faltan la anotación manual a ciegas y la validación de un especialista, así que **las métricas son preliminares**.
- Los criterios de perfil se ajustaron al analizar errores sobre las mismas consultas de prueba, así que las métricas pueden ser optimistas.

## Licencia

[MIT](LICENSE). Las fotos de `prototype/img/` conservan su propia licencia: ver [sus créditos](prototype/img/README.md).
