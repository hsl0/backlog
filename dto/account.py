from typing import Annotated

from pydantic import BaseModel, BeforeValidator, EmailStr, Field, SecretStr


Email = Annotated[EmailStr, BeforeValidator(lambda value: value.strip().lower() if isinstance(value, str) else value)]
Password = Annotated[SecretStr, Field(min_length=15, max_length=128)]


class Credentials(BaseModel):
    email: Email
    password: Password


class PasswordChange(BaseModel):
    current_password: Password
    new_password: Password


class User(BaseModel):
    id: int
    email: str
