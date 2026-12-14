import logging
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_fastapi_instrumentator import Instrumentator
from sqlalchemy.exc import (
    DBAPIError,
    IntegrityError,
    InterfaceError,
    OperationalError,
    SQLAlchemyError,
    TimeoutError as PoolTimeoutError,
)
from starlette.exceptions import HTTPException

from controller import auth, plans, routines, tasks
from util.auth import allowed_origins, csrf_protection
from util.conn import DB, create_pool
from service.db import wait_db_connection
from service.errors import NotFoundError

logger = logging.getLogger(__name__)
load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.pool = create_pool()
    try:
        yield
    finally:
        app.state.pool.dispose()


app = FastAPI(title="Backlog API", lifespan=lifespan)
app.include_router(auth.router)
for router in (tasks.router, plans.router, routines.router):
    app.include_router(router, dependencies=[Depends(csrf_protection)])


@app.get("/health", tags=["health"])
def health(connection: DB) -> dict[str, str]:
    wait_db_connection(connection)
    return {"status": "ok"}


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"errorText": str(exc.detail)},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    message = "; ".join(
        f"{'.'.join(map(str, error['loc']))}: {error['msg']}"
        for error in exc.errors()
    )
    return JSONResponse(status_code=422, content={"errorText": message})


@app.exception_handler(NotFoundError)
async def not_found(request: Request, exc: NotFoundError):
    return JSONResponse(status_code=404, content={"errorText": str(exc)})


@app.exception_handler(SQLAlchemyError)
async def database_error(request: Request, exc: SQLAlchemyError):
    logger.exception("Database operation failed")
    if isinstance(exc, IntegrityError):
        status, message = 409, "데이터베이스 제약 조건에 위배됩니다."
    elif isinstance(exc, (OperationalError, InterfaceError, PoolTimeoutError)) or (
        isinstance(exc, DBAPIError) and exc.connection_invalidated
    ):
        status, message = 503, "데이터베이스에 연결할 수 없습니다."
    else:
        status, message = 500, "데이터베이스 작업에 실패했습니다."
    return JSONResponse(status_code=status, content={"errorText": message})


@app.exception_handler(Exception)
async def unexpected_error(request: Request, exc: Exception):
    logger.exception("Unhandled request error")
    return JSONResponse(
        status_code=500, content={"errorText": "서버 오류가 발생했습니다."}
    )


# Include CORS headers on unexpected errors produced by the outer error handler.
Instrumentator().instrument(app).expose(app, include_in_schema=False)
app = CORSMiddleware(
    app,
    allow_origins=allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type", "X-CSRF-Protection"],
)
