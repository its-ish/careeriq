from dataclasses import dataclass
from functools import lru_cache

import spacy
from spacy.matcher import PhraseMatcher
from spacy.tokens import Span
from spacy.util import filter_spans

from app.data.skills import SKILLS

CATEGORY_BY_NAME = {name: category for name, category, _aliases in SKILLS}


@dataclass(frozen=True)
class ExtractedSkill:
    name: str
    category: str


@lru_cache
def _pipeline():
    nlp = spacy.blank("en")
    matcher = PhraseMatcher(nlp.vocab, attr="LOWER")
    for name, _category, aliases in SKILLS:
        patterns = [nlp.make_doc(term) for term in (name, *aliases)]
        matcher.add(name, patterns)
    return nlp, matcher


def extract_skills(text: str) -> list[ExtractedSkill]:
    nlp, matcher = _pipeline()
    doc = nlp.make_doc(text)
    spans = [
        Span(doc, start, end, label=match_id)
        for match_id, start, end in matcher(doc)
    ]
    found: dict[str, str] = {}
    for span in filter_spans(spans):
        found.setdefault(span.label_, CATEGORY_BY_NAME[span.label_])
    return [ExtractedSkill(name, category) for name, category in found.items()]