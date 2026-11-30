from datetime import datetime, date, timezone


def parse_tz(tz_str: str | date | datetime) -> date:
    if isinstance(tz_str, datetime):
        return tz_str.astimezone(timezone.utc).date()
    if isinstance(tz_str, date):
        return tz_str
    dt = datetime.fromisoformat(tz_str.replace("Z", "+00:00"))
    return dt.astimezone(timezone.utc).date()
