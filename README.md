# Backlog

FastAPI API 서버와 React 웹 클라이언트입니다. DB는 PostgreSQL이며 스키마는 Alembic
마이그레이션으로 관리합니다. 계정·인증은 아직 제공하지 않습니다.

## API 서버

Python 3.11 이상이 필요합니다. 프로젝트 루트에서 실행합니다.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# .env에 PostgreSQL 접속 정보를 설정합니다.
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m uvicorn backlog:app --host 127.0.0.1 --port 8000
```

`alembic upgrade head`가 `DB_*`로 지정한 빈 DB에 task, plan, routine, weekdays
테이블을 만듭니다. 스키마를 바꿀 때는 `model/`을 수정하고 `alembic/versions/`에
마이그레이션을 추가합니다. Oracle의 기존 데이터는 이관하지 않습니다.
Windows에서는 `DB_HOST`에 `localhost` 대신 `127.0.0.1`을 쓰세요. `localhost`는
IPv6를 먼저 시도해 연결이 지연될 수 있습니다.

서버는 시각을 UTC로만 주고받습니다. 시간대 변환과 표시는 웹이 사용자가 설정한
시간대로 처리합니다. 자세한 형식은 [API 문서](docs/API.md)를 참고하세요.

연결 풀은 프로세스마다 생성되고 각 요청은 독립된 연결과 트랜잭션을 사용합니다.
성공 응답 전에 커밋하며 실패하면 롤백합니다. `GET /health`는 DB에 실제 질의를
보내고, API 문서는 `/docs`와 `/openapi.json`에서 확인할 수 있습니다.

다른 장치에서 접근하려면 `--host`를 해당 네트워크 인터페이스 또는 `0.0.0.0`으로
지정하고 방화벽과 `CORS_ORIGINS`를 설정합니다. CORS는 인증을 대신하지 않으므로
인증 도입 전에는 신뢰할 수 있는 네트워크에서만 실행하세요.

## 웹 클라이언트

Node.js 24 이상에서 실행합니다. 웹은 API 서버와 별도로 호스팅합니다.

```powershell
cd web
npm install --package-lock=false
Copy-Item .env.example .env
# VITE_API_URL을 브라우저에서 접근 가능한 API 서버 주소로 설정합니다.
npm run dev
```

웹의 API 타입(`web/src/dto/schema.ts`)은 API 서버의 OpenAPI 스키마에서 생성합니다.
백엔드 DTO나 엔드포인트를 바꾸면 로컬 API 서버(`http://localhost:8000`)를 실행한 상태에서
`npm run generate:api`를 실행하고 생성된 파일을 함께 커밋합니다. 직접 수정하지 마세요.

`VITE_API_URL`은 빌드 시 적용됩니다. 운영 웹은 `npm run build`로 생성한
`web/dist`를 정적 호스트에 배포합니다. API 서버의 `CORS_ORIGINS`에는 허용할 웹
출처를 쉼표로 구분해 지정합니다. 출처에는 스킴·호스트·포트가 포함되며 경로는 없습니다.

현재 저장소의 lockfile에는 일부 전이 의존성이 누락되어 `npm ci`가 실패합니다.
위 설치 명령은 기존 lockfile을 수정하지 않고 필요한 의존성을 설치합니다.

## 검증

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest
cd web
npm test
npm run build
npm run lint
```

기본 테스트는 DB 연결을 대체하며 실제 DB에 접근하지 않습니다. 실제 PostgreSQL에서
쿼리와 제약을 확인하려면 마이그레이션한 테스트 DB를 `TEST_DATABASE_URL`로 지정합니다.
각 테스트는 롤백되어 데이터를 남기지 않습니다.

```powershell
docker run -d --rm --name backlog-pg-test -e POSTGRES_USER=backlog -e POSTGRES_PASSWORD=test -e POSTGRES_DB=backlog -p 55432:5432 postgres:17
$env:DB_HOST='127.0.0.1'; $env:DB_PORT='55432'; $env:DB_NAME='backlog'; $env:DB_USER='backlog'; $env:DB_PASSWORD='test'
.\.venv\Scripts\alembic.exe upgrade head
$env:TEST_DATABASE_URL='postgresql+psycopg://backlog:test@127.0.0.1:55432/backlog'
.\.venv\Scripts\python.exe -m pytest
```

현재 전체 린트에는 변경하지 않은 화면 파일의 오류 4개와 경고 3개가 남아 있습니다.
이번에 변경한 프런트엔드 파일의 린트와 프로덕션 빌드는 통과했습니다.

REST 계약과 기존 RPC 대응표는 [API 문서](docs/API.md)에 있습니다.
