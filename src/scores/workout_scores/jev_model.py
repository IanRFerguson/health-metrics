from __future__ import annotations

import datetime as dt
from decimal import Decimal
from typing import Any, Mapping

import polars as pl
from typesafe_sdk import Score, TypeSafeClient

#####


def _to_content(value: Any) -> Any:
    """
    Jev's `state` accepts str / int / float / bool / lists / dicts, so
    coerce anything else (dates, timedeltas, Decimals) into something it accepts.
    """

    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (dt.date, dt.datetime, dt.time, dt.timedelta)):
        return str(value)
    if isinstance(value, Mapping):
        return {str(k): _to_content(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_to_content(v) for v in value]
    return str(value)


class JevScoringModel:
    """
    Thin wrapper around a Jev `system_one` call.

    `score()` takes a single row (dict) and returns a flat dict like
    {"<question>_score": float, "<question>_confidence": float, ...}
    so it can be applied row-wise with polars `map_elements`.

    Usage:
        with JevScoringModel(questions=QUESTIONS, api_key=KEY) as model:
            scored = model.score_frame(df)
    """

    def __init__(
        self,
        questions: Mapping[str, Score],
        api_key: str | None = None,
        model: str | None = None,
        exclude_columns: tuple[str, ...] = (),
    ) -> None:
        self.questions = dict(questions)
        self.exclude_columns = set(exclude_columns)
        self.client = TypeSafeClient(api_key=api_key, model=model)

    # Context manager so the HTTP client is closed cleanly
    def __enter__(self) -> JevScoringModel:
        self.client.__enter__()
        return self

    def __exit__(self, *exc: Any) -> None:
        self.client.__exit__(*exc)

    @property
    def output_columns(self) -> list[str]:
        return [
            f"{question_id}_{field}"
            for question_id in self.questions
            for field in ("score", "confidence")
        ]

    def build_state(self, row: Mapping[str, Any]) -> dict[str, Any]:
        """The row as Jev sees it -- override this to add context or rename fields."""

        return {
            k: _to_content(v)
            for k, v in row.items()
            if k not in self.exclude_columns and v is not None
        }

    def score(self, row: Mapping[str, Any]) -> dict[str, float]:
        """Score a single row against every question in one API call."""

        response = self.client.system_one(
            state=self.build_state(row), questions=self.questions
        )

        output: dict[str, float] = {}
        for question_id, answer in response.answers.items():
            output[f"{question_id}_score"] = answer.score
            output[f"{question_id}_confidence"] = answer.confidence

        return output

    def score_frame(self, df: pl.DataFrame) -> pl.DataFrame:
        """Apply `score` to every row and append the result columns."""

        return_dtype = pl.Struct({col: pl.Float64 for col in self.output_columns})

        return df.with_columns(
            pl.struct(pl.all())
            .map_elements(self.score, return_dtype=return_dtype)
            .alias("_jev")
        ).unnest("_jev")
