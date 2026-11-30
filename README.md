# Backlog

FastAPI API 서버와 React 웹 클라이언트입니다. 기존 Oracle SQL과 날짜 처리,
조회 조건, DB 삭제 제약을 유지합니다. 계정·인증은 아직 제공하지 않습니다.

## API 서버

Python 3.11 이상이 필요합니다. 프로젝트 루트에서 실행합니다.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# .env에 별도로 준비한 Oracle DB 접속 정보를 설정합니다.
.\.venv\Scripts\python.exe -m uvicorn backlog:app --host 127.0.0.1 --port 8000
```

`DB_NAME`은 Oracle 서비스 이름입니다. 기존 task, plan, routine 테이블과
task_plan 뷰 및 ID 생성·외래 키 설정을 갖춘 DB가 필요합니다. 서버는 스키마를
생성하거나 기존 데이터를 이관하지 않습니다.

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

자동 테스트는 Oracle 연결을 대체하며 실제 DB에 접근하지 않습니다. 실제 Oracle
CRUD와 DB 제약 동작은 별도 테스트 DB에서 확인해야 합니다.

현재 전체 린트에는 변경하지 않은 화면 파일의 오류 4개와 경고 3개가 남아 있습니다.
이번에 변경한 프런트엔드 파일의 린트와 프로덕션 빌드는 통과했습니다.

REST 계약과 기존 RPC 대응표는 [API 문서](docs/API.md)에 있습니다.
