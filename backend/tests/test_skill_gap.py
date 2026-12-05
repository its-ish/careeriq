from app.data.related_skills import RELATED_GROUPS
from app.data.skills import SKILLS
from app.services.job_analysis import RequiredSkill
from app.services.skill_gap import analyze_gap, related_skills


def skill(name, required=True):
    return RequiredSkill(name, "Category", required)


def test_matched_skill_has_no_priority_and_no_plan_step():
    result = analyze_gap({"Python"}, [skill("Python")])

    assert result.matched[0].name == "Python"
    assert result.matched[0].priority is None
    assert result.plan == []


def test_required_skill_with_nothing_related_is_high_priority():
    result = analyze_gap(set(), [skill("Docker")])

    assert result.missing[0].status == "missing"
    assert result.missing[0].priority == "high"


def test_preferred_missing_skill_is_low_priority():
    result = analyze_gap(set(), [skill("AWS", False)])

    assert result.missing[0].priority == "low"


def test_related_skill_makes_a_required_gap_partial_and_medium():
    result = analyze_gap({"MySQL"}, [skill("PostgreSQL")])

    assert result.missing == []
    assert result.partial[0].name == "PostgreSQL"
    assert result.partial[0].priority == "medium"
    assert result.partial[0].related_skills_you_have == ["MySQL"]


def test_partial_preferred_skill_is_low_priority():
    result = analyze_gap({"Azure"}, [skill("AWS", False)])

    assert result.partial[0].priority == "low"


def test_unrelated_skills_stay_missing():
    result = analyze_gap({"Excel"}, [skill("Docker")])

    assert [item.name for item in result.missing] == ["Docker"]
    assert result.partial == []


def test_relations_work_in_both_directions():
    assert "PostgreSQL" in related_skills("MySQL")
    assert "MySQL" in related_skills("PostgreSQL")


def test_skill_in_no_group_has_no_relatives():
    assert related_skills("Git") == set()


def test_plan_is_ordered_by_priority():
    result = analyze_gap(
        {"Python", "Flask"},
        [skill("AWS", False), skill("FastAPI"), skill("Docker")],
    )

    assert [step.skill for step in result.plan] == ["Docker", "FastAPI", "AWS"]
    assert [step.order for step in result.plan] == [1, 2, 3]


def test_demand_from_other_jobs_breaks_ties():
    result = analyze_gap(set(), [skill("Docker"), skill("Terraform")], {"Terraform": 3})

    assert [item.name for item in result.missing] == ["Terraform", "Docker"]


def test_advice_mentions_the_related_skill_you_have():
    result = analyze_gap({"MySQL"}, [skill("PostgreSQL")])

    assert "MySQL" in result.plan[0].advice


def test_advice_mentions_how_many_other_jobs_want_it():
    result = analyze_gap(set(), [skill("Docker")], {"Docker": 2})

    assert "2 other job(s)" in result.plan[0].advice


def test_related_groups_only_use_known_skills():
    known = {name for name, _category, _aliases in SKILLS}

    for group, members in RELATED_GROUPS:
        assert len(members) >= 2, group
        assert set(members) <= known, group


def test_empty_job_gives_empty_analysis():
    result = analyze_gap({"Python"}, [])

    assert result.matched == result.partial == result.missing == result.plan == []