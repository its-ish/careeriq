from datetime import date

import pytest

from app.services.analytics import (
    MIN_APPLICATIONS,
    STATUSES,
    AppRecord,
    compute_analytics,
    wilson,
)


def record(
    status="Applied",
    reached=None,
    applied=date(2026, 11, 1),
    company="Acme",
    skills=(),
    job_type=None,
):
    stages = set(reached) if reached is not None else set()
    stages.add(status)
    return AppRecord(status, frozenset(stages), applied, company, frozenset(skills), job_type)


def filler(count, **kwargs):
    return [record(**kwargs) for _ in range(count)]


def test_status_counts_include_zeros_in_pipeline_order():
    result = compute_analytics(
        [record("Applied"), record("Applied"), record("Rejected", {"Applied", "Rejected"})]
    )

    assert list(result.by_status) == STATUSES
    assert result.by_status["Applied"] == 2
    assert result.by_status["Rejected"] == 1
    assert result.by_status["Wishlist"] == 0


def test_wishlist_only_applications_are_not_submitted():
    result = compute_analytics([record("Wishlist"), record("Applied")])

    assert result.total == 2
    assert result.submitted == 1


def test_interview_rate_counts_interviews_and_offers():
    result = compute_analytics(
        [
            record("Applied"),
            record("Interview", {"Applied", "Interview"}),
            record("Offer Received", {"Applied", "Offer Received"}),
            record("Wishlist"),
        ]
    )

    assert result.interview_rate.count == 2
    assert result.interview_rate.total == 3


def test_shortlist_rate_uses_history():
    result = compute_analytics(
        [record("Interview", {"Applied", "Shortlisted", "Interview"}), record("Applied")]
    )

    assert result.shortlist_rate.count == 1
    assert result.shortlist_rate.total == 2
    assert result.shortlist_rate.rate == 0.5


def test_rejection_rate_counts_applications_ever_rejected():
    result = compute_analytics([record("Rejected", {"Applied", "Rejected"}), record("Applied")])

    assert result.rejection_rate.count == 1
    assert result.rejection_rate.total == 2


def test_rates_are_empty_without_submitted_applications():
    result = compute_analytics([record("Wishlist")])

    assert result.interview_rate.total == 0
    assert result.interview_rate.rate is None
    assert result.interview_rate.low is None


def test_two_of_five_has_a_wide_plausible_range():
    rate = wilson(2, 5)

    assert rate.rate == 0.4
    assert rate.low == pytest.approx(0.118, abs=0.002)
    assert rate.high == pytest.approx(0.769, abs=0.002)


def test_zero_successes_still_leaves_a_plausible_range():
    rate = wilson(0, 5)

    assert rate.low == pytest.approx(0.0, abs=1e-9)
    assert rate.high == pytest.approx(0.434, abs=0.002)


def test_monthly_series_fills_months_with_no_applications():
    result = compute_analytics(
        [record(applied=date(2026, 9, 15)), record(applied=date(2026, 11, 2))]
    )

    assert result.monthly == [("2026-09", 1), ("2026-10", 0), ("2026-11", 1)]


def test_applications_without_a_date_are_counted_separately():
    result = compute_analytics([record(applied=None), record()])

    assert result.without_date == 1
    assert sum(count for _month, count in result.monthly) == 1


def test_companies_are_ordered_by_applications_and_capped():
    records = [record(company=f"C{number:02d}") for number in range(12)]
    records += filler(3, company="Big")

    companies = compute_analytics(records).companies

    assert companies[0].company == "Big"
    assert companies[0].applications == 3
    assert len(companies) == 10


def test_top_skills_count_every_application():
    result = compute_analytics(
        [record(skills=("Python", "Docker")), record(skills=("Python",))]
    )

    assert result.top_skills == [("Python", 2), ("Docker", 1)]


def test_insights_are_hidden_below_the_minimum():
    result = compute_analytics(filler(MIN_APPLICATIONS - 1, skills=("Python",), job_type="Internship"))

    assert result.insights_available is False
    assert result.skill_outcomes == []
    assert result.job_type_outcomes == []
    assert result.top_skills == [("Python", MIN_APPLICATIONS - 1)]


def test_skill_outcomes_need_enough_applications_per_skill():
    records = [
        record("Interview", {"Applied", "Interview"}, skills=("Python",)),
        record("Interview", {"Applied", "Interview"}, skills=("Python",)),
        *filler(2, skills=("Python",)),
        *filler(3, skills=("Docker",)),
        *filler(MIN_APPLICATIONS - 7),
    ]

    result = compute_analytics(records)

    assert result.insights_available is True
    assert [outcome.skill for outcome in result.skill_outcomes] == ["Python"]
    outcome = result.skill_outcomes[0]
    assert outcome.applications == 4
    assert (outcome.interview.count, outcome.interview.total) == (2, 4)
    assert outcome.shortlisted.count == 0


def test_job_type_outcomes_are_grouped_and_need_enough_applications():
    records = [
        record("Interview", {"Applied", "Interview"}, job_type="Internship"),
        record("Interview", {"Applied", "Interview"}, job_type="Internship"),
        *filler(2, job_type="Internship"),
        *filler(4, job_type="Full-time"),
        *filler(MIN_APPLICATIONS - 8),
    ]

    result = compute_analytics(records)

    assert [group.name for group in result.job_type_outcomes] == ["Full-time", "Internship"]
    internship = result.job_type_outcomes[1]
    assert (internship.interview.count, internship.interview.total) == (2, 4)


def test_empty_input_gives_empty_analytics():
    result = compute_analytics([])

    assert result.total == 0
    assert result.submitted == 0
    assert result.monthly == []
    assert result.companies == []
    assert result.top_skills == []
    assert result.insights_available is False