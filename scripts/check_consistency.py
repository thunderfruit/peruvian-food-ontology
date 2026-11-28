"""Check the ontology with the HermiT reasoner (bundled with owlready2, needs Java).

Usage: python scripts/check_consistency.py
Writes results/consistency.txt.
"""
import tempfile
from pathlib import Path

import owlready2
from rdflib import Graph

ROOT = Path(__file__).resolve().parent.parent


def check():
    g = Graph()
    g.parse(ROOT / "ontology" / "peruvian_food.ttl")
    with tempfile.NamedTemporaryFile(suffix=".owl", delete=False) as tmp:
        g.serialize(tmp.name, format="xml")  # owlready2 does not read Turtle
    world = owlready2.World()
    onto = world.get_ontology(f"file://{tmp.name}").load()
    try:
        with onto:
            owlready2.sync_reasoner_hermit(world, infer_property_values=False, debug=0)
    except owlready2.OwlReadyInconsistentOntologyError:
        return "INCONSISTENTE"
    finally:
        Path(tmp.name).unlink()
    unsatisfiable = list(world.inconsistent_classes())
    return (f"consistente (HermiT); clases: {len(list(onto.classes()))}, "
            f"individuos: {len(list(onto.individuals()))}, clases insatisfacibles: {len(unsatisfiable)}")


if __name__ == "__main__":
    line = check()
    (ROOT / "results" / "consistency.txt").write_text(line + "\n", encoding="utf-8")
    print(line)
