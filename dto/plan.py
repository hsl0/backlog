from pydantic import BaseModel, ConfigDict

from dto.fields import DateTimeString, Hours


class RawPlan(BaseModel):
    # Responses always include defaulted fields, so the OpenAPI output schema marks them required.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    taskid: int
    startdate: DateTimeString
    estimated: Hours
    done: Hours | None = None


class Plan(RawPlan):
    taskname: str | None = None
