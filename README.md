# Ontología gastronómica peruana (Trujillo, 2026)

Ontología OWL 2 de platos de la cocina peruana (costa, sierra y selva, con énfasis en Trujillo) que recomienda platos según alergias, restricciones alimentarias y perfiles nutricionales cualitativos de control de peso. Es un sistema experto basado en ontología: base de conocimiento, motor de reglas, explicación de cada recomendación e interfaz web. Se evalúa con Precision, Recall y F1 sobre consultas SPARQL.

**Prototipo:** https://thunderfruit.github.io/peruvian-food-ontology/prototype/recommender.html

**Ontología en WebProtégé:** https://webprotege.stanford.edu/#projects/99469a5d-e3c7-441f-973f-9bf499b1798e/edit/Classes (requiere iniciar sesión)

## Estructura

| Carpeta | Contenido |
|---|---|
| `data/` | Conjunto de datos de platos e ingredientes |
| `ontology/` | Ontología (`.ttl` / `.owl`) y sus reglas de inferencia |
| `queries/` | Consultas SPARQL y conjunto esperado (gold standard) |
| `scripts/` | Programas en Python: poblado de la ontología y evaluación |
| `results/` | Resultados por consulta y resumen |
| `deploy/` | Despliegue de Apache Jena Fuseki en Render |
| `prototype/` | Interfaz web del recomendador (`recommender.html`), consulta el servicio desplegado |

## Uso

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/build.py            # ontology/peruvian_food.ttl
.venv/bin/python scripts/evaluate.py         # results/metrics.csv y results/summary.md
.venv/bin/python scripts/check_consistency.py  # HermiT (necesita Java): results/consistency.txt
```

Despliegue: `deploy/README.md`.

## Cómo funciona

- `data/*.csv` es la única fuente de datos. `build.py` la valida, la convierte en individuos OWL sobre `ontology/tbox.ttl` y aplica las reglas de inferencia (SPARQL Update), con lo que el resultado queda materializado.
- **Reglas**, en orden: `rules/ingredients` (sinónimos regionales, ingredientes derivados con la cadena `tieneIngrediente o tieneComponente`, contaminación cruzada), `rules/core` (alérgenos de los ingredientes, dietas) y `rules/profiles` (perfiles según técnica, azúcar, grasa animal, maní y frutos secos, lácteos y fuente proteica principal). Los criterios de perfil se ajustaron al analizar errores sobre las mismas consultas de prueba, así que esas métricas pueden ser optimistas.
- Las consultas (`queries/queries.csv`) son 30. El gold standard sale de `data/gold_dishes.csv`, que se anota a mano, plato por plato, sin mirar la ontología, y todavia no lo ha validado un especialista en nutricion.
- Datos: 100 platos (50 costa, 30 sierra, 20 selva; 9 de Trujillo), 146 ingredientes con 59 sinónimos, 30 consultas (12, 12 y 6 criterios).
- **Fuentes:** cada plato de `dishes.csv` cita en `source` al menos una fuente institucional (INEI, PromPerú, Andina, Ministerio de Cultura, INS o TV Perú); la receta citada define sus ingredientes.
- **Pendiente del equipo:** `gold_dishes.csv` lo anotó el equipo a partir de esas recetas; falta validarlo con especialistas en nutrición. Si cambian los datos, se vuelven a correr todos los scripts.
