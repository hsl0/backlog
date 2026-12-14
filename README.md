# Backlog

FastAPI API 서버와 React 웹 클라이언트입니다. DB는 PostgreSQL이며 스키마는 Alembic
마이그레이션으로 관리합니다. 이메일 계정으로 로그인하며 할 일·일정·루틴은 계정별로 분리됩니다.

## API 서버

Python 3.11 이상이 필요합니다. 프로젝트 루트에서 실행합니다.

```bash
python3 -m venv .venv
./.venv/Scripts/python3 -m pip install -r requirements.txt
cp .env.example .env
# .env에 PostgreSQL 접속 정보를 설정합니다.
./.venv/Scripts/alembic upgrade head
./.venv/Scripts/python3 -m uvicorn backlog:app --host 127.0.0.1 --port 8000
```

`alembic upgrade head`가 `DB_*`로 지정한 빈 DB에 task, plan, routine, weekdays
및 계정·세션·인증 시도 테이블을 만듭니다. 계정 도입 마이그레이션은 기존 업무 데이터가 있으면
데이터를 보존한 채 중단합니다. 기존 데이터를 삭제하거나 임의의 계정에 배정하지 않습니다.
스키마를 바꿀 때는 `model/`을 수정하고 `alembic/versions/`에
마이그레이션을 추가합니다. Oracle의 기존 데이터는 이관하지 않습니다.
Windows에서는 `DB_HOST`에 `localhost` 대신 `127.0.0.1`을 쓰세요. `localhost`는
IPv6를 먼저 시도해 연결이 지연될 수 있습니다.

서버는 시각을 UTC로만 주고받습니다. 시간대 변환과 표시는 웹이 사용자가 설정한
시간대로 처리합니다. 자세한 형식은 [API 문서](docs/API.md)를 참고하세요.

연결 풀은 프로세스마다 생성되고 각 요청은 독립된 연결과 트랜잭션을 사용합니다.
성공 응답 전에 커밋하며 실패하면 롤백합니다. `GET /health`는 DB에 실제 질의를
보내고, API 문서는 `/docs`와 `/openapi.json`에서 확인할 수 있습니다.

다른 장치에서 접근하려면 `--host`를 해당 네트워크 인터페이스 또는 `0.0.0.0`으로
지정하고 방화벽과 `CORS_ORIGINS`를 설정합니다. 운영에서는 HTTPS를 사용하고
`COOKIE_SECURE=true`로 설정합니다(변수 생략 시에도 true). false는 localhost HTTP 개발용입니다.
웹과 API는 같은 사이트(같은 도메인 또는 하위 도메인)에 배포하세요. 로컬에서는 둘 다
`localhost` 또는 둘 다 `127.0.0.1`을 사용하며 두 호스트를 섞지 마세요.

## 계정

웹에서 누구나 이메일과 10~128자 비밀번호로 가입할 수 있습니다. 가입하면 자동으로 로그인하고,
계정 화면에서 현재 비밀번호를 확인하여 비밀번호를 변경할 수 있습니다. 이메일은 앞뒤 공백을
제거하고 소문자로 통일합니다. 비밀번호의 공백은 그대로 유지합니다.

세션은 발급 후 7일간 유지됩니다. 로그아웃은 현재 세션을 폐기하고, 비밀번호 변경은
모든 기기의 세션을 폐기합니다. 로그인·계정 전환 시 새 문서를 로드하여 이전 계정의 화면 상태를 비웁니다.
다른 탭·기기의 폐기된 세션은 다음 API 요청 시 로그인 화면으로 이동합니다.
비밀번호는 Argon2로 해시하고 세션 토큰도 DB에는 해시만 저장합니다.

로그인과 현재 비밀번호 확인은 이메일별 15분에 10회, 회원가입은 IP별 1시간에 5회까지 허용합니다.
성공한 시도도 포함하며 초과하면 `429`와 `Retry-After`를 반환합니다. 제한은 DB에 저장되어
요청 실패나 서버 재시작으로 초기화되지 않습니다. 프록시를 사용할 때는 신뢰할 수 있는 프록시만
Uvicorn의 `--forwarded-allow-ips`로 지정해야 가입 제한에 실제 클라이언트 IP를 사용할 수 있습니다.

이메일 인증·분실 비밀번호 복구·회원 탈퇴·소셜 로그인은 제공하지 않습니다.
이메일 소유권은 확인하지 않으며 비밀번호를 잊으면 웹에서 복구할 수 없습니다.

## 웹 클라이언트

Node.js 24 이상에서 실행합니다. 웹은 API 서버와 별도로 호스팅합니다.

```bash
cd web
npm ci
npm run dev
```

웹 클라이언트는 `/config.js`의 `globalThis.BACKLOG_API_URI`를 API 기준 경로로
사용하며 기본값은 상대 경로 `'/api'`입니다. 로컬 `npm run dev`에서는 Vite 개발 서버가
`/api/*` 요청을 `http://127.0.0.1:8000`으로 프록시합니다.

웹의 API 타입(`web/src/dto/schema.ts`)은 API 서버의 OpenAPI 스키마에서 생성합니다.
백엔드 DTO나 엔드포인트를 바꾸면 아래를 실행하고 생성된 `schema.ts`를 함께 커밋합니다.
`generate:api`는 프로젝트 루트에서 `python -m scripts.export_openapi`로 출력한 명세를 파이프로 openapi-typescript에 넘깁니다.
서버나 DB는 필요 없지만 `python`이 백엔드 가상환경을 가리켜야 합니다.
`schema.ts`는 직접 수정하지 마세요.

```powershell
.\.venv\Scripts\Activate.ps1
cd web
npm run generate:api
```

운영 웹은 `npm run build`로 생성한 `web/dist`를 정적 호스트에 배포합니다. 리버스 프록시
나 Gateway가 `/api/*`를 API 서버로 라우팅하면 기본값(`'/api'`) 그대로 동작하며, API를
별도 도메인으로 두는 경우 `/config.js`에서 `globalThis.BACKLOG_API_URI`를 지정하고
API 서버의 `CORS_ORIGINS`에 허용할 웹 출처(스킴·호스트·포트, 경로 제외)를 쉼표로 구분해 지정합니다.

## Docker 이미지

전체 스택(Postgres, 마이그레이션, API, 웹)은 Compose로 한 번에 띄웁니다.

```bash
cp .env.example .env   # DB_PASSWORD 설정
docker compose up -d --build
```

웹은 `http://localhost:8080`, API는 `http://localhost:8000`입니다. Compose는 `/config.js`로
`globalThis.BACKLOG_API_URI = 'http://localhost:8000'`을 주입합니다. `up`할 때마다 `migrate`가
`alembic upgrade head`로 남은 마이그레이션을 적용하고 끝나며, API는 그 뒤에 시작합니다. DB 데이터는 `pgdata` 볼륨에 남으며
`docker compose down -v`로 지웁니다. Compose는 `.env`의 `DB_HOST`·`CORS_ORIGINS`를 쓰지 않습니다.

이미지를 따로 쓸 때:

```bash
docker build -t backlog-api .
docker build -t backlog-web web

docker run --rm --env-file .env backlog-api alembic upgrade head
docker run -d -p 8000:8000 --env-file .env backlog-api
docker run -d -p 8080:80 -v /path/to/config.js:/usr/share/nginx/html/config.js:ro backlog-web
```

API 컨테이너에서 `DB_HOST`는 컨테이너 안에서 접근 가능한 주소여야 합니다
(같은 Docker 네트워크의 DB 컨테이너 이름, 또는 호스트 DB면 `host.docker.internal`).
웹 이미지의 `/config.js`는 실행 시점에 마운트하여 API 주소를 바꿀 수 있습니다(예: `globalThis.BACKLOG_API_URI = 'http://localhost:8000';`).
`CORS_ORIGINS`에 웹 주소(위 예시는 `http://localhost:8080`)를 넣어야 합니다.
이미지를 단독 실행할 때도 localhost HTTP라면 `COOKIE_SECURE=false`를 설정해야 로그인 쿠키를 사용할 수 있습니다.

## Kubernetes (Helm)

`charts/backlog` 차트로 PostgreSQL 17, Alembic 마이그레이션, API, 웹을 배포할 수 있습니다.
내장 PostgreSQL(`StatefulSet`)을 기본으로 사용하며, `gateway.enabled=true`로 Gateway API `HTTPRoute`(`/` → web, `/api` → api)를 생성합니다.

```bash
# 1) 기본 설치 (내장 PostgreSQL + Gateway API)
helm install backlog charts/backlog \
  --set db.password=change-me \
  --set gateway.enabled=true \
  --set gateway.parentRefs[0].name=main-gateway \
  --set gateway.parentRefs[0].namespace=gateway-system \
  --set gateway.hostname=backlog.example.com

# 2) 별도 API 도메인 분리 (예: api.backlog.example.com의 /로 API 라우팅)
helm install backlog charts/backlog \
  --set db.password=change-me \
  --set gateway.enabled=true \
  --set gateway.parentRefs[0].name=main-gateway \
  --set gateway.hostname=backlog.example.com \
  --set gateway.apiHostname=api.backlog.example.com

# 3) 외부 PostgreSQL + 기존 Secret 사용
helm install backlog charts/backlog \
  --set postgresql.enabled=false \
  --set db.host=pg.example.internal \
  --set db.existingSecret=backlog-db-secret
```

Alembic 마이그레이션은 Helm 훅 Job(`post-install`, `pre-upgrade`)으로 실행됩니다.
기본으로 각 Pod(`api:8000/metrics`, `web:9113/metrics`, `db:9187/metrics`)에 Prometheus 메트릭이 활성화되며, `metrics.enabled=false`로 끌 수 있습니다.
자세한 옵션은 [values.yaml](charts/backlog/values.yaml)을 참고하세요.

패키징된 차트는 [GitHub Releases](https://github.com/hsl0/backlog/releases)에 `backlog-<version>.tgz`로 배포되며,
`helm/v<version>` Git 태그를 푸시하면(`git tag helm/v0.1.0 && git push origin helm/v0.1.0`) 새 릴리스가 자동으로 생성됩니다.

```bash
# GitHub Release에서 직접 설치
helm install backlog https://github.com/hsl0/backlog/releases/download/helm%2Fv0.1.0/backlog-0.1.0.tgz \
  --set db.password=change-me \
  --set gateway.enabled=true \
  --set gateway.parentRefs[0].name=main-gateway \
  --set gateway.hostname=backlog.example.com
```

## 검증

```bash
./.venv/Scripts/python3 -m pip install -r requirements-dev.txt
./.venv/Scripts/python3 -m pytest
cd web
npm test
npm run build
npm run lint
```

기본 테스트는 DB 연결을 대체하며 실제 DB에 접근하지 않습니다. 실제 PostgreSQL에서
쿼리와 제약을 확인하려면 마이그레이션한 테스트 DB를 `TEST_DATABASE_URL`로 지정합니다.
각 테스트는 롤백되어 데이터를 남기지 않습니다.

```bash
docker run -d --rm --name backlog-pg-test -e POSTGRES_USER=backlog -e POSTGRES_PASSWORD=test -e POSTGRES_DB=backlog -p 55432:5432 postgres:17
DB_HOST='127.0.0.1'
DB_PORT='55432'
DB_NAME='backlog'
DB_USER='backlog'
DB_PASSWORD='test'
./.venv/Scripts/alembic upgrade head
TEST_DATABASE_URL='postgresql+psycopg://backlog:test@127.0.0.1:55432/backlog'
./.venv/Scripts/python3 -m pytest
```

계정 통합 테스트는 지정한 테스트 DB에 임시 스키마를 만들고 종료 시 해당 스키마를 제거합니다.
마이그레이션, 두 계정의 접근 분리, 세션 폐기, 가입 경쟁, 비밀번호 변경 경쟁, 인증 시도 제한을 확인합니다.

REST 계약과 기존 RPC 대응표는 [API 문서](docs/API.md)에 있습니다.
