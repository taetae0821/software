# 🏥 생활습관병 예방 헬스케어 앱 - 설치 및 실행 가이드

## 📋 목차
1. [필수 요구사항](#필수-요구사항)
2. [데이터베이스 설정](#데이터베이스-설정)
3. [백엔드 설정](#백엔드-설정)
4. [프론트엔드 설정](#프론트엔드-설정)
5. [실행 방법](#실행-방법)
6. [문제 해결](#문제-해결)

---

## 1️⃣ 필수 요구사항

### 소프트웨어 설치

```bash
# 1. Node.js 설치 (v18 이상)
# https://nodejs.org/ 에서 다운로드

# 2. PostgreSQL 설치 (v14 이상)
# https://www.postgresql.org/download/ 에서 다운로드
# 또는 Windows용:
# https://www.enterprisedb.com/downloads/postgres-postgresql-downloads

# 3. Git (선택사항)
# https://git-scm.com/downloads
```

### OpenAI API 키 발급

1. https://platform.openai.com/ 접속
2. 회원가입 / 로그인
3. API Keys 메뉴에서 새 키 생성
4. 키를 안전한 곳에 복사 (한 번만 표시됨)

**💰 비용**: GPT-4 Vision 사용 시 이미지당 약 $0.01~$0.03

---

## 2️⃣ 데이터베이스 설정

### PostgreSQL 데이터베이스 생성

```bash
# 1. PostgreSQL 관리자 계정으로 로그인
psql -U postgres

# 2. 데이터베이스 생성
CREATE DATABASE routine_coach_db;

# 3. 사용자 생성 (선택사항)
CREATE USER routine_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE routine_coach_db TO routine_user;

# 4. 종료
\q
```

### 스키마 생성

```bash
# 프로젝트 루트 디렉토리에서 실행
cd "c:\Users\taeyu\바탕 화면\software"

# Windows (PowerShell)
psql -U postgres -d routine_coach_db -f database/schema.sql

# 또는 pgAdmin4 사용:
# 1. pgAdmin4 실행
# 2. routine_coach_db 데이터베이스 선택
# 3. Query Tool 열기
# 4. database/schema.sql 파일 내용 복사하여 실행
```

---

## 3️⃣ 백엔드 설정

### 1. 환경 변수 설정

```bash
# .env.example 파일을 .env로 복사
copy .env.example .env

# .env 파일 편집 (메모장 또는 VS Code)
notepad .env
```

**.env 파일 내용 (실제 값으로 변경):**

```env
# Server
PORT=3000

# Database
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=routine_coach_db
DB_PORT=5432

# OpenAI API
OPENAI_API_KEY=sk-your-openai-api-key-here

# JWT Secret (아무 문자열이나 복잡하게)
JWT_SECRET=my-super-secret-jwt-key-change-this-12345!@#$%

# Image Upload
MAX_IMAGE_SIZE=10485760
UPLOAD_DIR=uploads
```

### 2. 의존성 설치

```bash
# 기존 node_modules 폴더가 있다면 삭제
Remove-Item -Recurse -Force node_modules

# 새 package.json 사용
copy package-new.json package.json

# 의존성 설치
npm install
```

**설치되는 패키지:**
- express: 웹 서버
- pg: PostgreSQL 클라이언트
- openai: OpenAI API 클라이언트
- bcryptjs: 비밀번호 암호화
- jsonwebtoken: JWT 토큰
- multer: 파일 업로드
- sharp: 이미지 처리
- cors: CORS 설정
- dotenv: 환경 변수

### 3. 서버 파일 교체

```bash
# 기존 server.js 백업
copy server.js server-old.js

# 새 서버 파일 사용
copy server-new.js server.js
```

---

## 4️⃣ 프론트엔드 설정

### routine-app 의존성 설치

```bash
cd routine-app
npm install
```

**설치되는 패키지:**
- react: UI 라이브러리
- react-router-dom: 라우팅
- axios: HTTP 클라이언트

---

## 5️⃣ 실행 방법

### 백엔드 서버 실행

```bash
# 프로젝트 루트 디렉토리에서
cd "c:\Users\taeyu\바탕 화면\software"

# 서버 시작
node server.js

# 또는 개발 모드 (자동 재시작)
npm run dev
```

**성공 메시지:**
```
✅ PostgreSQL DB에 성공적으로 연결되었습니다!
🚀 서버가 포트 3000에서 실행 중입니다.
🌐 접속 주소: http://localhost:3000
```

### 프론트엔드 앱 실행

```bash
# 새 터미널 창에서
cd "c:\Users\taeyu\바탕 화면\software\routine-app"

# React 앱 시작
npm start
```

**브라우저 자동 실행**: http://localhost:3000

---

## 6️⃣ 문제 해결

### ❌ PostgreSQL 연결 오류

```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**해결 방법:**
1. PostgreSQL 서비스가 실행 중인지 확인
   - Windows: `services.msc` → PostgreSQL 서비스 확인
2. `.env` 파일의 DB 정보 확인
3. 방화벽 설정 확인

### ❌ OpenAI API 오류

```
Error: Invalid API key
```

**해결 방법:**
1. `.env` 파일의 `OPENAI_API_KEY` 확인
2. OpenAI 계정 결제 수단 등록 확인
3. API 사용량 한도 확인

### ❌ 포트 이미 사용 중

```
Error: Port 3000 is already in use
```

**해결 방법:**

```bash
# 사용 중인 프로세스 찾기
netstat -ano | findstr :3000

# 프로세스 종료
taskkill /PID [프로세스ID] /F

# 또는 .env에서 포트 변경
PORT=3001
```

### ❌ 이미지 업로드 오류

```
Error: File too large
```

**해결 방법:**
1. 이미지 크기를 10MB 이하로 줄이기
2. `.env`에서 `MAX_IMAGE_SIZE` 조정

---

## 🧪 테스트 방법

### 1. 회원가입 테스트

```bash
# PowerShell에서 실행
Invoke-WebRequest -Uri "http://localhost:3000/api/signup" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"name":"테스트","email":"test@test.com","password":"test1234"}'
```

### 2. 로그인 테스트

```bash
Invoke-WebRequest -Uri "http://localhost:3000/api/login" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"email":"test@test.com","password":"test1234"}'
```

### 3. 데이터베이스 확인

```bash
psql -U postgres -d routine_coach_db

# 사용자 목록 조회
SELECT * FROM users;

# 테이블 목록 조회
\dt

# 종료
\q
```

---

## 📊 데이터베이스 구조

```
users                    - 사용자 정보
health_profiles          - 건강 프로필
survey_templates         - 설문 템플릿
user_survey_responses    - 설문 응답
user_risk_assessments    - 위험도 평가
activity_logs            - 활동 기록
meal_logs                - 식단 기록
user_routines            - 사용자 루틴
routine_completions      - 루틴 완료 기록
points_history           - 포인트 히스토리
user_points              - 사용자 포인트
```

---

## 🔐 보안 주의사항

1. **절대 공개 금지:**
   - `.env` 파일
   - OpenAI API 키
   - 데이터베이스 비밀번호

2. **Git에서 제외:**
```bash
# .gitignore 파일에 추가
.env
uploads/
node_modules/
```

3. **프로덕션 배포 시:**
   - HTTPS 필수
   - JWT_SECRET 강력하게 변경
   - 데이터베이스 원격 접근 제한

---

## 💡 개발 팁

### 로그 확인

```bash
# 백엔드 로그
node server.js

# 프론트엔드 로그
# 브라우저 개발자 도구 (F12) → Console 탭
```

### 데이터베이스 리셋

```bash
# 모든 데이터 삭제 후 재생성
psql -U postgres -d routine_coach_db -f database/schema.sql
```

### API 테스트 도구

- **Postman**: https://www.postman.com/
- **Thunder Client** (VS Code 확장)

---

## 📞 추가 도움

문제가 계속되면:
1. 터미널 오류 메시지 확인
2. `.env` 파일 재확인
3. PostgreSQL 서비스 재시작
4. `node_modules` 삭제 후 `npm install` 재실행

**성공하면 이 파일을 참고해서 계속 개발하세요!** 🚀
