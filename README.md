# Peruvian food ontology (Trujillo, 2026)

[Español](README.es.md)

An OWL 2 ontology of Peruvian dishes (coast, highlands and jungle, with emphasis on Trujillo) that recommends dishes according to allergies, dietary restrictions and qualitative weight-control profiles. It is an ontology-based expert system: knowledge base, rule engine, an explanation for each recommendation and a web interface. It is evaluated with precision, recall and F1 over SPARQL queries. The data and the interface are in Spanish.

**Live prototype:** https://thunderfruit.github.io/peruvian-food-ontology/prototype/recommender.html

**Ontology in WebProtégé:** https://webprotege.stanford.edu/#projects/99469a5d-e3c7-441f-973f-9bf499b1798e/edit/Classes (login required)

**Status:** course project in development. **Do not use it for decisions about allergies or health.**

## Screenshot

![Compatible dishes for the chosen filters](docs/img/recommender.png)

## Structure

| Folder | Contents |
|---|---|
| `data/` | Dish and ingredient dataset |
| `ontology/` | Ontology (`.ttl`) and its inference rules |
| `queries/` | SPARQL queries |
| `scripts/` | Python programs to populate and evaluate the ontology |
| `results/` | Results per query and summary |
| `deploy/` | Apache Jena Fuseki deployment on Render |
| `prototype/` | Web interface: `recommender.html` (search) and `how.html` (how each result is obtained). It lists from a local copy (`data.js`) and confirms with the deployed service |

## Usage

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/build.py              # ontology/peruvian_food.ttl
.venv/bin/python scripts/web_data.py           # prototype/data.js and photo credits
.venv/bin/python scripts/evaluate.py           # results/metrics.csv and results/summary.md
.venv/bin/python scripts/check_consistency.py  # HermiT (needs Java): results/consistency.txt
```

Deployment: `deploy/README.md`.

## How it works

- `data/*.csv` is the only data source. `build.py` validates it, turns it into OWL individuals over `ontology/tbox.ttl` and applies the inference rules (SPARQL Update), so the result is materialized.
- **Rules**, in order: `rules/ingredients` (regional synonyms, derived ingredients through the `tieneIngrediente or tieneComponente` chain, cross-contact), `rules/core` (allergens and diets) and `rules/profiles` (profiles from cooking technique, sugar, animal fat, peanuts and tree nuts, dairy and the main protein source).
- The 30 queries are in `queries/queries.csv`.
- Data: 100 dishes (50 coast, 30 highlands, 20 jungle; 9 from Trujillo), 146 ingredients with 59 synonyms.
- **Sources:** each dish in `dishes.csv` cites at least one institutional source (INEI, PromPerú, Andina, Ministry of Culture, INS or TV Perú).

## Limitations

- The gold standard (`data/gold_dishes.csv`), like the dataset, was drafted with an AI (Claude) from the cited recipes. A blind manual annotation and validation by a specialist are still pending, so **the metrics are preliminary**.
- Profile criteria were adjusted after analyzing errors on the same test queries, so the metrics may be optimistic.

## License

[MIT](LICENSE). The dish photos in `prototype/img/` keep their own licences: see [their credits](prototype/img/README.md).
