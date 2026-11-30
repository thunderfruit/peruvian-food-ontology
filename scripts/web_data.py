"""Write the web data (prototype/data.js and photo credits) from the ontology.

Usage: python scripts/web_data.py   (run it after build.py)
"""
import json
from pathlib import Path

from rdflib import RDF, RDFS, Graph, Namespace

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "prototype"
PF = Namespace("https://thunderfruit.github.io/peruvian-food-ontology/ontology#")

g = Graph().parse(ROOT / "ontology/peruvian_food.ttl")
photos = json.loads((WEB / "img/credits.json").read_text(encoding="utf-8"))


def name(node):
    return str(g.value(node, RDFS.label) or node.split("#")[-1])


def local(node):
    return str(node).split("#")[-1]


def allergens(subject, predicate):
    return sorted(local(a).removeprefix("alergeno_") for a in g.objects(subject, predicate))


def dish(node):
    ingredients = set(g.objects(node, PF.tieneIngrediente))
    parents = {}
    for i in ingredients:
        for component in g.objects(i, PF.tieneComponente):
            parents.setdefault(component, []).append(name(i))
    photo = photos.get(name(node), {})
    return {
        "n": name(node),
        "region": local(g.value(node, PF.region)),
        "city": str(g.value(node, PF.ciudad) or ""),
        "tech": local(g.value(node, PF.tecnicaDeCoccion)).removeprefix("tecnica_").replace("_", " "),
        "src": str(g.value(node, PF.fuente) or ""),
        "classes": sorted(local(c) for c in g.objects(node, RDF.type)),
        "alg": allergens(node, PF.contieneAlergeno),
        "cross": allergens(node, PF.puedeContener),
        "ing": sorted(
            ({"n": name(i), "alg": allergens(i, PF.contieneAlergeno), "via": sorted(parents.get(i, [])),
              "same": ", ".join(sorted(name(c) for c in g.objects(i, PF.sinonimoDe))),
              "type": str(g.value(i, PF.tipoDeAlimento) or "")} for i in ingredients),
            key=lambda x: x["n"].lower()),
        "img": photo.get("file", ""),
        "credit": photo.get("page", ""),
        "author": photo.get("author", ""),
        "license": photo.get("license", ""),
    }


dishes = sorted((dish(d) for d in g.subjects(RDF.type, PF.Plato)), key=lambda d: d["n"])

# self-check: an alias with its own allergens would be hidden in the dish detail
assert not [i for d in dishes for i in d["ing"] if i["same"] and i["alg"]], "alias with allergens"
unknown = set(photos) - {d["n"] for d in dishes}
assert not unknown, f"photo credits for unknown dishes: {unknown}"
files = [p["file"] for p in photos.values()]
assert len(files) == len(set(files)), "two dishes share a photo file"
assert not [f for f in files if not (WEB / "img" / f).is_file()], "missing photo file"
assert all(p["license"] and p["page"] for p in photos.values()), "photo without license or source"

(WEB / "data.js").write_text(
    f"const TRIPLES={len(g)};\nconst DISHES={json.dumps(dishes, ensure_ascii=False)};\n", encoding="utf-8")
rows = "\n".join(f"| {n} | `{p['file']}` | {p['author'].replace('|', '/') or 'ver fuente'} | {p['license']} | [fuente]({p['page']}) |"
                 for n, p in sorted(photos.items()))
(WEB / "img/README.md").write_text(
    "# Créditos de las fotos\n\nLas fotos no están cubiertas por la licencia MIT del proyecto: cada una conserva la suya.\n"
    "Se redujeron de tamaño y la interfaz las muestra recortadas.\n\n"
    f"| Plato | Archivo | Autor | Licencia | Fuente |\n|---|---|---|---|---|\n{rows}\n", encoding="utf-8")
print(f"{len(dishes)} dishes, {len(photos)} photos, {len(g)} triples")
