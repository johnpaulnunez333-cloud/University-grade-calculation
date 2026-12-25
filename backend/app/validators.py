import re
from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

FULL_NAME_RE = re.compile(r"[^\W\d_][\w .'\-]{1,79}")
SUBJECT_RE = re.compile(r"\w[\w .,&()'/:+\-]{0,79}")
TERM_RE = re.compile(r"[\w .()/\-]{1,30}")
CODE_RE = re.compile(r"\d{6}")
TARGET_RE = re.compile(r"[1-5](\.\d{1,2})?")
GRADE_STRINGS = frozenset({"1.00", "1.25", "1.50", "1.75", "2.00", "2.25", "2.50", "2.75", "3.00", "5.00"})
TWO_PLACES = Decimal("0.01")
ONE_PLACE = Decimal("0.1")


def check_password_strength(value):
    if not 8 <= len(value) <= 128:
        raise ValueError("Password must be 8 to 128 characters.")
    if not re.search(r"[a-z]", value) or not re.search(r"[A-Z]", value):
        raise ValueError("Password needs at least one uppercase and one lowercase letter.")
    if not re.search(r"\d", value):
        raise ValueError("Password needs at least one number.")
    if not re.search(r"[^\w\s]", value):
        raise ValueError("Password needs at least one special character.")
    return value


class SignupIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value):
        value = value.strip()
        if not FULL_NAME_RE.fullmatch(value):
            raise ValueError("Full name contains invalid characters.")
        return value

    @field_validator("password")
    @classmethod
    def validate_password(cls, value):
        return check_password_strength(value)


class LoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr


class ResetIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value):
        if not CODE_RE.fullmatch(value):
            raise ValueError("Recovery code must be 6 digits.")
        return value

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value):
        return check_password_strength(value)


class SubjectIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=80)
    term: Optional[str] = Field(default=None, max_length=30)
    units: Decimal = Field(ge=Decimal("0.5"), le=Decimal("10"))
    status: Literal["done", "ongoing", "inc"]
    grade: Optional[Decimal] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        value = value.strip()
        if not SUBJECT_RE.fullmatch(value):
            raise ValueError("Subject name contains invalid characters.")
        return value

    @field_validator("term")
    @classmethod
    def validate_term(cls, value):
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not TERM_RE.fullmatch(value):
            raise ValueError("Term contains invalid characters.")
        return value

    @field_validator("units")
    @classmethod
    def validate_units(cls, value):
        if (value * 2) % 1 != 0:
            raise ValueError("Units must be in steps of 0.5.")
        return value.quantize(ONE_PLACE)

    @field_validator("grade")
    @classmethod
    def validate_grade(cls, value):
        if value is None:
            return None
        normalized = value.quantize(TWO_PLACES)
        if normalized == Decimal("5.00"):
            return normalized
        hundredths = normalized * 100
        if Decimal("1.00") <= normalized <= Decimal("3.00") and hundredths % 5 == 0:
            return normalized
        raise ValueError("Grade must be 1.00 to 3.00 in steps of 0.05, or 5.00.")

    @model_validator(mode="after")
    def validate_status_and_grade(self):
        if self.status == "done" and self.grade is None:
            raise ValueError("A completed subject needs a grade.")
        if self.status != "done":
            self.grade = None
        return self
