from app.data.learning_resources import RESOURCES
from app.data.skills import SKILLS
from app.services.job_analysis import RequiredSkill
from app.services.roadmap import build_roadmap
from app.services.skill_gap import analyze_gap


def skill(name, required=True):
    return RequiredSkill(name, "Category", required)


def test_every_resource_skill_is_a_known_skill():
    known = {name for name, _category, _aliases in SKILLS}

    assert set(RESOURCES) <= known


def test_every_entry_has_a_path_and_links():
    for name, entry in RESOURCES.items():
        assert len(entry["path"]) >= 3, name
        assert len(entry["links"]) >= 1, name


def test_links_are_https_and_not_repeated():
    for name, entry in RESOURCES.items():
        urls = [link[1] for link in entry["links"]]
        assert all(url.startswith("https://") for url in urls), name
        assert len(urls) == len(set(urls)), name
        assert all(link[0].strip() and link[3].strip() for link in entry["links"]), name


def test_levels_are_valid():
    for name, entry in RESOURCES.items():
        assert {link[2] for link in entry["links"]} <= {"beginner", "intermediate"}, name


def test_roadmap_follows_the_plan_order():
    analysis = analyze_gap(
        set(), [skill("AWS", False), skill("Terraform"), skill("Docker")]
    )

    roadmap = build_roadmap(analysis)

    assert [item.skill for item in roadmap] == ["Docker", "Terraform", "AWS"]
    assert [item.order for item in roadmap] == [1, 2, 3]


def test_covered_skill_gets_a_path_and_resources():
    roadmap = build_roadmap(analyze_gap(set(), [skill("Docker")]))

    item = roadmap[0]
    assert item.has_curated_resources is True
    assert len(item.path) >= 3
    assert item.resources[0].url.startswith("https://")


def test_uncovered_skill_is_flagged_not_invented():
    roadmap = build_roadmap(analyze_gap(set(), [skill("Terraform")]))

    item = roadmap[0]
    assert item.has_curated_resources is False
    assert item.path == []
    assert item.resources == []


def test_partial_skill_also_gets_a_path():
    roadmap = build_roadmap(analyze_gap({"MySQL"}, [skill("PostgreSQL")]))

    assert roadmap[0].skill == "PostgreSQL"
    assert roadmap[0].priority == "medium"
    assert roadmap[0].has_curated_resources is True


def test_no_gaps_gives_an_empty_roadmap():
    assert build_roadmap(analyze_gap({"Python"}, [skill("Python")])) == []