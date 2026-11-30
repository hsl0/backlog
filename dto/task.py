from pydantic import BaseModel, ConfigDict

from dto.fields import DateTimeString, Hours


class RawTask(BaseModel):
    # Responses always include defaulted fields, so the OpenAPI output schema marks them required.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    estimated: Hours
    id: int | None = None
    name: str | None = None
    supertaskid: int | None = None
    deadline: DateTimeString | None = None
    done: Hours = 0


class Task(RawTask):
    supertaskname: str | None = None
    planned: Hours = 0
