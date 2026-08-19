from datetime import date, datetime
from decimal import Decimal
from typing import Any

import pyodbc

from app.db.connection import get_connection


def _scalar(cursor: pyodbc.Cursor, sql: str) -> int | float:
    return cursor.execute(sql).fetchone()[0] or 0


def get_dashboard_context() -> dict[str, Any]:
    """Return aggregate data only; personal records never leave SQL Server."""
    with get_connection() as connection:
        cursor = connection.cursor()
        context = {
            "students": {
                "total": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Student"),
                "active": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Student WHERE IsActive = 1"),
                "online": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Student WHERE LOWER(ISNULL(StudyMode, '')) = 'online'"),
                "offline": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Student WHERE LOWER(ISNULL(StudyMode, '')) = 'offline'"),
                "english_medium": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Student WHERE LOWER(ISNULL(Medium, '')) = 'english'"),
                "tamil_medium": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Student WHERE LOWER(ISNULL(Medium, '')) = 'tamil'"),
                "fee_total_inr": _scalar(cursor, "SELECT SUM(ISNULL(CourseFees, 0) + ISNULL(HostelFees, 0)) FROM dbo.Student"),
            },
            "teachers": {
                "total": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Teacher"),
                "active": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Teacher WHERE IsActive = 1"),
                "salary_credited": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Teacher WHERE IsSalaryCredited = 1"),
            },
            "classes": {
                "total": _scalar(cursor, "SELECT COUNT(*) FROM dbo.[Class]"),
                "active": _scalar(cursor, "SELECT COUNT(*) FROM dbo.[Class] WHERE IsActive = 1"),
            },
            "exams": {
                "total": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Exam"),
                "upcoming": _scalar(cursor, "SELECT COUNT(*) FROM dbo.Exam WHERE ExamDate >= CAST(GETDATE() AS date)"),
            },
        }
        recent = cursor.execute(
            "SELECT TOP 5 Action, Module, ActionDate FROM dbo.ActivityLog ORDER BY ActionDate DESC, Id DESC"
        ).fetchall()
        context["recent_activity"] = [
            {"action": row.Action, "module": row.Module, "at": _serialize(row.ActionDate)}
            for row in recent
        ]
        return context


def _serialize(value: Any) -> str:
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return str(value)