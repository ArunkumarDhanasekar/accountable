from datetime import date, datetime
from typing import Literal
from urllib.parse import urlparse

from email_validator import EmailNotValidError, validate_email
from pydantic import BaseModel, Field, field_validator, model_validator

ContactStatus = Literal["lead", "qualified", "customer"]
DealStage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
UserActivityType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]

DEAL_STAGES: tuple[DealStage, ...] = (
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
)

STAGE_DEFAULT_PROBABILITY: dict[DealStage, int] = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}

OPEN_STAGES: tuple[DealStage, ...] = ("New", "Qualified", "Proposal", "Negotiation")
MAX_SQLITE_INT = 2**63 - 1


def _clean_optional_str(value: str | None, max_len: int | None = None) -> str | None:
    if value is None:
        return None
    trimmed = value.strip()
    if not trimmed:
        return None
    if max_len is not None and len(trimmed) > max_len:
        raise ValueError(f"Must be at most {max_len} characters")
    return trimmed


def _clean_required_str(value: str, max_len: int | None = None) -> str:
    trimmed = value.strip()
    if not trimmed:
        raise ValueError("This field is required")
    if max_len is not None and len(trimmed) > max_len:
        raise ValueError(f"Must be at most {max_len} characters")
    return trimmed


def _validate_whole_int(
    value: object, min_val: int = 0, max_val: int | None = None
) -> int:
    if isinstance(value, bool):
        raise ValueError("Must be a whole number")
    if isinstance(value, float):
        raise ValueError("Must be a whole number (no decimals)")
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            raise ValueError("This field is required")
        try:
            parsed = int(stripped)
        except ValueError as exc:
            raise ValueError("Must be a whole number") from exc
        value = parsed
    if not isinstance(value, int):
        raise ValueError("Must be a whole number")
    if value < min_val:
        raise ValueError(f"Must be at least {min_val}")
    if max_val is not None and value > max_val:
        raise ValueError(f"Must be at most {max_val}")
    return value


class OrganizationCreate(BaseModel):
    name: str
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        return _clean_required_str(v, 200)

    @field_validator("website")
    @classmethod
    def validate_website(cls, v: str | None) -> str | None:
        cleaned = _clean_optional_str(v, 500)
        if cleaned is None:
            return None
        parsed = urlparse(cleaned)
        if (
            parsed.scheme not in ("http", "https")
            or not parsed.netloc
            or "." not in parsed.netloc
        ):
            raise ValueError("Enter a valid URL starting with http:// or https://")
        return cleaned

    @field_validator("industry")
    @classmethod
    def validate_industry(cls, v: str | None) -> str | None:
        return _clean_optional_str(v, 100)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, v: str | None) -> str | None:
        return _clean_optional_str(v)


class OrganizationUpdate(OrganizationCreate):
    pass


class ContactCreate(BaseModel):
    name: str
    status: ContactStatus = "lead"
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        return _clean_required_str(v, 200)

    @field_validator("email")
    @classmethod
    def validate_email_field(cls, v: str | None) -> str | None:
        cleaned = _clean_optional_str(v, 255)
        if cleaned is None:
            return None
        try:
            info = validate_email(cleaned, check_deliverability=False)
        except EmailNotValidError as exc:
            raise ValueError("Enter a valid email address") from exc
        return info.normalized

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        return _clean_optional_str(v, 50)

    @field_validator("job_title")
    @classmethod
    def validate_job_title(cls, v: str | None) -> str | None:
        return _clean_optional_str(v, 120)


class ContactUpdate(ContactCreate):
    pass


class DealCreate(BaseModel):
    name: str
    organization_id: int
    contact_id: int | None = None
    stage: DealStage = "New"
    value_usd: int
    probability: int | None = None
    close_date: date | None = None
    today: date | None = None
    target_position: int | None = Field(default=None, ge=0)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        return _clean_required_str(v, 200)

    @field_validator("value_usd", mode="before")
    @classmethod
    def validate_value_usd(cls, v: object) -> int:
        return _validate_whole_int(v, min_val=0, max_val=MAX_SQLITE_INT)

    @field_validator("probability", mode="before")
    @classmethod
    def validate_probability(cls, v: object) -> int | None:
        if v is None:
            return None
        return _validate_whole_int(v, min_val=0, max_val=100)


class DealUpdate(BaseModel):
    name: str
    organization_id: int
    contact_id: int | None = None
    stage: DealStage
    value_usd: int
    probability: int
    close_date: date | None = None
    today: date | None = None
    target_position: int | None = Field(default=None, ge=0)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        return _clean_required_str(v, 200)

    @field_validator("value_usd", mode="before")
    @classmethod
    def validate_value_usd(cls, v: object) -> int:
        return _validate_whole_int(v, min_val=0, max_val=MAX_SQLITE_INT)

    @field_validator("probability", mode="before")
    @classmethod
    def validate_probability(cls, v: object) -> int:
        return _validate_whole_int(v, min_val=0, max_val=100)


class DealMoveRequest(BaseModel):
    stage: DealStage
    target_index: int = Field(ge=0)
    today: date | None = None


class ActivityCreate(BaseModel):
    type: UserActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: str
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False

    @field_validator("description")
    @classmethod
    def validate_description(cls, v: str) -> str:
        return _clean_required_str(v)

    @model_validator(mode="after")
    def require_contact_or_deal(self) -> "ActivityCreate":
        if self.contact_id is None and self.deal_id is None:
            raise ValueError("Select a contact or a deal for this activity")
        return self


class ActivityUpdate(ActivityCreate):
    pass


class FollowUpToggleRequest(BaseModel):
    follow_up_done: bool
