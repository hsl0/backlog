from fastapi import APIRouter, Depends, Request, Response

from util.auth import CurrentUser, csrf_protection, login_limit, password_limit, set_session_cookie, signup_limit
from util.conn import DB
from dto.account import Credentials, PasswordChange, User
from service import auth


router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(csrf_protection)])


@router.post("/register", status_code=201, dependencies=[Depends(signup_limit)])
def register(data: Credentials, request: Request, response: Response, connection: DB) -> User:
    user, token = auth.register(connection, str(data.email), data.password.get_secret_value())
    auth.logout(connection, request.cookies.get(auth.COOKIE_NAME))
    set_session_cookie(response, token)
    return User(**user)


@router.post("/login", dependencies=[Depends(login_limit)])
def login(data: Credentials, request: Request, response: Response, connection: DB) -> User:
    user, token = auth.login(connection, str(data.email), data.password.get_secret_value())
    auth.logout(connection, request.cookies.get(auth.COOKIE_NAME))
    set_session_cookie(response, token)
    return User(**user)


@router.get("/me")
def me(user: CurrentUser, response: Response) -> User:
    response.headers["Cache-Control"] = "no-store"
    return user


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, connection: DB):
    auth.logout(connection, request.cookies.get(auth.COOKIE_NAME))
    response.delete_cookie(auth.COOKIE_NAME, path="/")
    response.headers["Cache-Control"] = "no-store"


@router.put("/password", status_code=204, dependencies=[Depends(password_limit)])
def change_password(data: PasswordChange, request: Request, response: Response, connection: DB, user: CurrentUser):
    auth.change_password(connection, user.id, request.cookies[auth.COOKIE_NAME],
                         data.current_password.get_secret_value(), data.new_password.get_secret_value())
    response.delete_cookie(auth.COOKIE_NAME, path="/")
    response.headers["Cache-Control"] = "no-store"
