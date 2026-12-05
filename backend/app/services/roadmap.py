from dataclasses import dataclass

from app.data.learning_resources import RESOURCES
from app.services.skill_gap import GapAnalysis


@dataclass(frozen=True)
class ResourceLink:
    title: str
    url: str
    level: str
    note: str


@dataclass(frozen=True)
class RoadmapItem:
    order: int
    skill: str
    priority: str
    advice: str
    path: list[str]
    resources: list[ResourceLink]
    has_curated_resources: bool


def build_roadmap(analysis: GapAnalysis) -> list[RoadmapItem]:
    items = []
    for step in analysis.plan:
        entry = RESOURCES.get(step.skill)
        if entry is None:
            items.append(
                RoadmapItem(step.order, step.skill, step.priority, step.advice, [], [], False)
            )
            continue
        links = [ResourceLink(*link) for link in entry["links"]]
        items.append(
            RoadmapItem(
                step.order,
                step.skill,
                step.priority,
                step.advice,
                list(entry["path"]),
                links,
                True,
            )
        )
    return items