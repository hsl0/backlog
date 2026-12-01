from pydantic import BaseModel, ConfigDict

from dto.day import Day
from dto.fields import DateString, Hours, StartOffset


class Routine(BaseModel):
    # Responses always include defaulted fields, so the OpenAPI output schema marks them required.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    day: Day
    starttime: StartOffset
    estimated: Hours
    id: int | None = None
    name: str | None = None
    startdate: DateString | None = None
    enddate: DateString | None = None
