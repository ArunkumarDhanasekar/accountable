from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from datetime import date
from typing import Any

from fastapi import FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import Engine

from backend import services
from backend.db import create_db_engine, init_db
from backend.schemas import (
    ActivityCreate,
    ActivityUpdate,
    ContactCreate,
    ContactStatus,
    ContactUpdate,
    DealCreate,
    DealMoveRequest,
    DealUpdate,
    FollowUpToggleRequest,
    OrganizationCreate,
    OrganizationUpdate,
)
from backend.seed import seed_if_empty


def _register_exception_handlers(application: FastAPI) -> None:
    @application.exception_handler(services.NotFoundError)
    async def not_found_handler(
        _request: Request, exc: services.NotFoundError
    ) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @application.exception_handler(services.DomainValidationError)
    async def domain_validation_handler(
        _request: Request, exc: services.DomainValidationError
    ) -> JSONResponse:
        errors: dict[str, str] = {}
        if exc.field:
            errors[exc.field] = exc.message
        return JSONResponse(
            status_code=422,
            content={"detail": exc.message, "field_errors": errors},
        )

    @application.exception_handler(RequestValidationError)
    async def request_validation_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        field_errors: dict[str, str] = {}
        messages: list[str] = []
        for err in exc.errors():
            loc = [str(part) for part in err.get("loc", ()) if part != "body"]
            msg = str(err.get("msg", "Invalid value"))
            if msg.startswith("Value error, "):
                msg = msg[len("Value error, ") :]
            if loc:
                field_key = ".".join(loc)
                field_errors.setdefault(field_key, msg)
            messages.append(msg)
        return JSONResponse(
            status_code=422,
            content={
                "detail": messages[0] if messages else "Validation error",
                "field_errors": field_errors,
            },
        )


def _register_organization_routes(application: FastAPI, engine: Engine) -> None:
    @application.get("/api/organizations")
    def get_organizations() -> list[dict[str, Any]]:
        with engine.connect() as conn:
            return services.list_organizations(conn)

    @application.post("/api/organizations", status_code=201)
    def post_organization(payload: OrganizationCreate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.create_organization(conn, payload)

    @application.get("/api/organizations/{org_id}")
    def get_organization(org_id: int) -> dict[str, Any]:
        with engine.connect() as conn:
            return services.get_organization(conn, org_id)

    @application.put("/api/organizations/{org_id}")
    def put_organization(org_id: int, payload: OrganizationUpdate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.update_organization(conn, org_id, payload)

    @application.get("/api/organizations/{org_id}/delete-impact")
    def get_organization_delete_impact(org_id: int) -> dict[str, int]:
        with engine.connect() as conn:
            return services.get_organization_delete_impact(conn, org_id)

    @application.delete("/api/organizations/{org_id}")
    def remove_organization(org_id: int) -> dict[str, bool]:
        with engine.begin() as conn:
            services.delete_organization(conn, org_id)
        return {"deleted": True}


def _register_contact_routes(application: FastAPI, engine: Engine) -> None:
    @application.get("/api/contacts")
    def get_contacts(
        status: ContactStatus | None = Query(default=None),
    ) -> list[dict[str, Any]]:
        with engine.connect() as conn:
            return services.list_contacts(conn, status=status)

    @application.post("/api/contacts", status_code=201)
    def post_contact(payload: ContactCreate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.create_contact(conn, payload)

    @application.get("/api/contacts/{contact_id}")
    def get_contact(contact_id: int) -> dict[str, Any]:
        with engine.connect() as conn:
            return services.get_contact(conn, contact_id)

    @application.put("/api/contacts/{contact_id}")
    def put_contact(contact_id: int, payload: ContactUpdate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.update_contact(conn, contact_id, payload)

    @application.get("/api/contacts/{contact_id}/delete-impact")
    def get_contact_delete_impact(contact_id: int) -> dict[str, int]:
        with engine.connect() as conn:
            return services.get_contact_delete_impact(conn, contact_id)

    @application.delete("/api/contacts/{contact_id}")
    def remove_contact(contact_id: int) -> dict[str, bool]:
        with engine.begin() as conn:
            services.delete_contact(conn, contact_id)
        return {"deleted": True}


def _register_deal_routes(application: FastAPI, engine: Engine) -> None:
    @application.get("/api/deals")
    def get_deals(view: str = Query(default="table")) -> dict[str, Any]:
        if view not in ("table", "board"):
            raise services.DomainValidationError(
                "view must be 'table' or 'board'", field="view"
            )
        with engine.connect() as conn:
            return services.list_deals(conn, view=view)

    @application.post("/api/deals", status_code=201)
    def post_deal(payload: DealCreate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.create_deal(conn, payload)

    @application.get("/api/deals/{deal_id}")
    def get_deal(deal_id: int) -> dict[str, Any]:
        with engine.connect() as conn:
            return services.get_deal(conn, deal_id)

    @application.put("/api/deals/{deal_id}")
    def put_deal(deal_id: int, payload: DealUpdate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.update_deal(conn, deal_id, payload)

    @application.post("/api/deals/{deal_id}/move")
    def post_move_deal(deal_id: int, payload: DealMoveRequest) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.move_deal(conn, deal_id, payload)

    @application.get("/api/deals/{deal_id}/delete-impact")
    def get_deal_delete_impact(deal_id: int) -> dict[str, int]:
        with engine.connect() as conn:
            return services.get_deal_delete_impact(conn, deal_id)

    @application.delete("/api/deals/{deal_id}")
    def remove_deal(deal_id: int) -> dict[str, bool]:
        with engine.begin() as conn:
            services.delete_deal(conn, deal_id)
        return {"deleted": True}


def _register_activity_routes(application: FastAPI, engine: Engine) -> None:
    @application.post("/api/activities", status_code=201)
    def post_activity(payload: ActivityCreate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.create_activity(conn, payload)

    @application.put("/api/activities/{activity_id}")
    def put_activity(activity_id: int, payload: ActivityUpdate) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.update_activity(conn, activity_id, payload)

    @application.patch("/api/activities/{activity_id}/follow-up")
    def patch_follow_up(
        activity_id: int, payload: FollowUpToggleRequest
    ) -> dict[str, Any]:
        with engine.begin() as conn:
            return services.toggle_follow_up(conn, activity_id, payload.follow_up_done)

    @application.delete("/api/activities/{activity_id}")
    def remove_activity(activity_id: int) -> dict[str, bool]:
        with engine.begin() as conn:
            services.delete_activity(conn, activity_id)
        return {"deleted": True}


def create_app(db_path: str | None = None) -> FastAPI:
    engine: Engine = create_db_engine(db_path)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
        init_db(engine)
        seed_if_empty(engine)
        yield

    application = FastAPI(title="Accountable API", lifespan=lifespan)
    application.state.engine = engine

    _register_exception_handlers(application)

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @application.get("/api/dashboard")
    def dashboard(today: date | None = Query(default=None)) -> dict[str, Any]:
        with engine.connect() as conn:
            return services.get_dashboard(conn, today=today)

    _register_organization_routes(application, engine)
    _register_contact_routes(application, engine)
    _register_deal_routes(application, engine)
    _register_activity_routes(application, engine)

    return application


app = create_app()
