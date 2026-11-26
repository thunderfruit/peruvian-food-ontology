"""Run the test queries on the ontology and compare with the gold standard.

Usage:
  python scripts/evaluate.py                      # local file ontology/peruvian_food.ttl
  python scripts/evaluate.py --endpoint URL       # Fuseki, e.g. https://host/platos/query
  python scripts/evaluate.py --queries FILE.csv   # another query set, same columns
Writes results/metrics.csv and results/summary.md (suffixed with the file name for
another query set); the default set also writes queries/sparql/Qxx.rq.
"""
import argparse
import csv
import json
import statistics
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from build import PF, read_csv, slug, split  # noqa: E402

DEFAULT_QUERIES = ROOT / "queries" / "queries.csv"
DIET = {"vegetariano": ("vegetarian", "PlatoVegetariano"), "vegano": ("vegan", "PlatoVegano")}
PROFILE = {"PlatoBajoEnCalorias": "low_calorie", "PlatoAltoEnProteinas": "high_protein",
           "PlatoAptoParaPerdidaDePeso": "weight_loss",
           "PlatoAptoParaMantenimientoDePeso": "weight_maintenance"}


def to_sparql(q):
    lines = [f"PREFIX pf: <{PF}>", "SELECT DISTINCT ?plato WHERE {", "  ?plato a pf:Plato ."]
    if q["region"]:
        lines.append(f"  ?plato pf:region pf:{q['region'].capitalize()} .")
    if q["city"]:
        lines.append(f'  ?plato pf:ciudad "{q["city"]}" .')
    if q["diet"]:
        lines.append(f"  ?plato a pf:{DIET[q['diet']][1]} .")
    if q["profile"]:
        lines.append(f"  ?plato a pf:{q['profile']} .")
    allergens = split(q["exclude_allergens"])
    if allergens:
        values = " ".join(f"pf:alergeno_{slug(a)}" for a in allergens)
        lines.append(f"  FILTER NOT EXISTS {{ ?plato pf:contieneAlergeno ?a . VALUES ?a {{ {values} }} }}")
    lines.append("}")
    return "\n".join(lines) + "\n"


def expected_dishes(q, dishes, gold):
    excluded = set(split(q["exclude_allergens"]))
    result = set()
    for d in dishes:
        g = gold[d["id"]]
        if q["region"] and d["region"] != q["region"]:
            continue
        if q["city"] and d["city"] != q["city"]:
            continue
        if q["diet"] and g[DIET[q["diet"]][0]] != "1":
            continue
        if q["profile"] and g[PROFILE[q["profile"]]] != "1":
            continue
        if excluded & set(split(g["allergens"])):
            continue
        result.add(d["id"])
    return result


def run_local():
    from rdflib import Graph
    g = Graph()
    g.parse(ROOT / "ontology" / "peruvian_food.ttl")
    return lambda text: {str(row[0]) for row in g.query(text)}


def run_endpoint(url):
    def run(text):
        data = urllib.parse.urlencode({"query": text}).encode()
        req = urllib.request.Request(url, data=data,
                                     headers={"Accept": "application/sparql-results+json"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            rows = json.load(resp)["results"]["bindings"]
        return {r["plato"]["value"] for r in rows}
    return run


def scores(retrieved, expected, total):
    tp = len(retrieved & expected)
    fp = len(retrieved - expected)
    fn = len(expected - retrieved)
    tn = total - tp - fp - fn
    # 0/0 cases: no recommendations is only perfect when nothing was expected
    precision = tp / (tp + fp) if retrieved else (1.0 if not expected else 0.0)
    recall = tp / (tp + fn) if expected else 1.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return dict(tp=tp, fp=fp, fn=fn, tn=tn, precision=precision, recall=recall, f1=f1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--endpoint", help="URL del endpoint SPARQL")
    parser.add_argument("--queries", type=Path, default=DEFAULT_QUERIES, help="archivo CSV de consultas")
    args = parser.parse_args()

    dishes = read_csv("data/dishes.csv")
    gold = {r["dish_id"]: r for r in read_csv("data/gold_dishes.csv")}
    missing = [d["id"] for d in dishes if d["id"] not in gold]
    if missing:
        sys.exit(f"Faltan en gold_dishes.csv: {missing}")
    queries = read_csv(args.queries.resolve())  # an absolute path overrides ROOT
    default = args.queries.resolve() == DEFAULT_QUERIES
    suffix = "" if default else f"_{args.queries.stem}"

    if default:
        sparql_dir = ROOT / "queries" / "sparql"
        sparql_dir.mkdir(exist_ok=True)
        for q in queries:
            (sparql_dir / f"{q['id']}.rq").write_text(to_sparql(q), encoding="utf-8")

    run = run_endpoint(args.endpoint) if args.endpoint else run_local()
    rows = []
    for q in queries:
        retrieved = {iri.rsplit("#plato_", 1)[-1] for iri in run(to_sparql(q))}
        expected = expected_dishes(q, dishes, gold)
        if not expected:
            print(f"AVISO: {q['id']} no tiene platos esperados; revisa la consulta", file=sys.stderr)
        criteria = len(split(q["exclude_allergens"])) + sum(bool(q[k]) for k in ("diet", "profile", "region", "city"))
        rows.append(dict(query=q["id"], criteria=criteria, **scores(retrieved, expected, len(dishes)),
                         false_positives="|".join(sorted(retrieved - expected)),
                         false_negatives="|".join(sorted(expected - retrieved))))
    with open(ROOT / "results" / f"metrics{suffix}.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)

    mean = {m: statistics.mean(r[m] for r in rows) for m in ("precision", "recall", "f1")}
    total = {m: sum(r[m] for r in rows) for m in ("tp", "fp", "fn", "tn")}
    md = ["# Resultados de la evaluación", "",
          f"{len(queries)} consultas x {len(dishes)} platos = {len(queries) * len(dishes)} pares consulta-plato.", "",
          "| Precision | Recall | F1 | TP | FP | FN | TN |", "|---|---|---|---|---|---|---|",
          f"| {mean['precision']:.3f} | {mean['recall']:.3f} | {mean['f1']:.3f} | "
          f"{total['tp']} | {total['fp']} | {total['fn']} | {total['tn']} |",
          "", "## Matriz de confusión agregada (filas: real, columnas: recomendado)", "",
          "| | Recomendado | No recomendado |", "|---|---|---|",
          f"| Compatible | {total['tp']} (TP) | {total['fn']} (FN) |",
          f"| No compatible | {total['fp']} (FP) | {total['tn']} (TN) |"]
    (ROOT / "results" / f"summary{suffix}.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md))


if __name__ == "__main__":
    main()
