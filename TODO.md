# ✅ 당신이 해야 할 작업 목록

프로젝트 파일들이 준비되었습니다. 아래 순서대로 진행하세요.

---

## 🔴 1단계: PostgreSQL 설치 및 설정 (가장 중요!)

### PostgreSQL 설치

```bash
# Windows 다운로드
https://www.enterprisedb.com/downloads/postgres-postgresql-downloads

# 설치 시 주의사항:
- Password 설정 (잊지 말 것!)
- Port: 5432 (기본값)
- Locale: Korean, Korea
```

### 데이터베이스 생성

```bash
# 방법 1: 명령줄 (PowerShell)
# 1. PostgreSQL 설치 경로로 이동
cd "C:\Program Files\PostgreSQL\16\bin"

# 2. psql 실행
.\psql -U postgres

# 3. 데이터베이스 생성
CREATE DATABASE routine_coach_db;

# 4. 종료
\q

# 방법 2: pgAdmin4 사용 (더 쉬움)
# 1. pgAdmin4 실행 (PostgreSQL과 함께 설치됨)
# 2. 왼쪽 트리에서 "PostgreSQL 16" → "Databases" 우클릭
# 3. "Create" → "Database..."
# 4. Database 이름: routine_coach_db
# 5. Save
```

### 스키마 생성

```bash
# PowerShell에서 실행
cd "C:\Program Files\PostgreSQL\16\bin"

.\psql -U postgres -d routine_coach_db -f "c:\Users\taeyu\바탕 화면\software\database\schema.sql"

# 비밀번호 입력 후 "INSERT 0 6" 메시지가 나오면 성공!
```

---

## 🟡 2단계: OpenAI API 키 발급

### 1. OpenAI 계정 생성
```
https://platform.openai.com/signup
```

### 2. 결제 수단 등록
```
Settings → Billing → Add payment method
최소 $5 충전 권장
```

### 3. API 키 생성
```
API keys → Create new secret key
→ 키 복사 (sk-proj-... 형태)
⚠️ 한 번만 표시되니 안전한 곳에 저장!
```

---

## 🟢 3단계: 환경 변수 설정 (.env 파일)

```bash
# 1. .env.example을 .env로 복사
cd "c:\Users\taeyu\바탕 화면\software"
copy .env.example .env

# 2. .env 파일 편집 (메모장 또는 VS Code)
notepad .env
```

### .env 파일 내용 수정:

```env
PORT=3000

# ⚠️ 아래 값들을 실제 값으로 변경!
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=여기에_PostgreSQL_비밀번호_입력
DB_NAME=routine_coach_db
DB_PORT=5432

# ⚠️ OpenAI API 키 입력!
OPENAI_API_KEY=sk-proj-여기에_실제_API_키_붙여넣기

# 아무 복잡한 문자열로 변경
JWT_SECRET=abc123xyz!@#$%my-secret-key-여기에_아무거나_복잡하게

MAX_IMAGE_SIZE=10485760
UPLOAD_DIR=uploads
```

---

## 🔵 4단계: 의존성 설치

### 백엔드 패키지 설치

```bash
# 1. 프로젝트 루트로 이동
cd "c:\Users\taeyu\바탕 화면\software"

# 2. 새 package.json 사용
copy package-new.json package.json

# 3. 패키지 설치 (5~10분 소요)
npm install

# 4. sharp 설치 확인 (중요!)
npm install sharp --save
```

### 프론트엔드 패키지 설치

```bash
# routine-app 폴더로 이동
cd routine-app

# 패키지 설치
npm install
```

---

## 🟣 5단계: 서버 파일 교체

```bash
# 프로젝트 루트로 이동
cd "c:\Users\taeyu\바탕 화면\software"

# 기존 server.js 백업
copy server.js server-old.js

# 새 서버 사용
copy server-new.js server.js
```

---

## 🚀 6단계: 실행!

### 백엔드 서버 실행

```bash
# 터미널 1번
cd "c:\Users\taeyu\바탕 화면\software"
node server.js
```

**✅ 성공 메시지 확인:**
```
✅ PostgreSQL DB에 성공적으로 연결되었습니다!
🚀 서버가 포트 3000에서 실행 중입니다.
```

### 프론트엔드 앱 실행

```bash
# 터미널 2번 (새 창)
cd "c:\Users\taeyu\바탕 화면\software\routine-app"
npm start
```

**브라우저가 자동으로 열리면 성공!**

---

## ⚠️ 문제 발생 시

### PostgreSQL 연결 실패

```
❌ MySQL DB 연결 오류
```

**해결:**
1. PostgreSQL 서비스 실행 확인
   - Windows 검색 → "services.msc"
   - "postgresql-x64-16" 서비스 찾아서 "시작"
2. `.env` 파일의 DB_PASSWORD 다시 확인
3. psql 명령으로 직접 접속 테스트

### OpenAI API 오류

```
❌ AI 분석 중 오류
```

**해결:**
1. `.env` 파일의 OPENAI_API_KEY 확인
2. OpenAI 계정에 결제 수단 등록 확인
3. API 사용량 한도 확인

### 포트 충돌

```
❌ Port 3000 is already in use
```

**해결:**
```bash
# 사용 중인 프로세스 찾기
netstat -ano | findstr :3000

# 해당 프로세스 종료
taskkill /PID [숫자] /F
```

---

## 📝 체크리스트

작업 완료 시 체크하세요:

- [ ] PostgreSQL 설치 완료
- [ ] routine_coach_db 데이터베이스 생성
- [ ] schema.sql 실행 완료
- [ ] OpenAI API 키 발급
- [ ] .env 파일 생성 및 수정
- [ ] npm install (루트 디렉토리)
- [ ] npm install (routine-app 디렉토리)
- [ ] server.js 교체
- [ ] 백엔드 서버 실행 성공
- [ ] 프론트엔드 앱 실행 성공
- [ ] 브라우저에서 http://localhost:3000 접속 확인

---

## 🎯 최종 확인

### 1. 회원가입 테스트

브라우저에서:
1. http://localhost:3000 접속
2. 회원가입 버튼 클릭
3. 정보 입력 후 가입

### 2. 식단 분석 테스트

1. 로그인
2. "식사 사진 업로드" 클릭
3. 음식 사진 업로드
4. "AI 분석 시작" 클릭
5. 결과 확인 (10~20초 소요)

**⚠️ 주의**: 첫 API 호출은 느릴 수 있습니다.

---

## 💰 예상 비용

- **PostgreSQL**: 무료
- **Node.js/React**: 무료
- **OpenAI API**: 
  - 이미지 분석 1회: $0.01~$0.03
  - 루틴 생성 1회: $0.005~$0.01
  - 하루 10명 사용 기준: $1~$2/일

---

## 📞 다음 단계

모든 설정이 완료되었다면:

1. ✅ 기본 기능 테스트
2. ✅ 설문 조사 기능 추가 (이미 DB에 있음)
3. ✅ 루틴 생성 기능 테스트
4. ✅ 포인트 시스템 확인
5. 🔜 모바일 앱 개발 (React Native)

**성공을 기원합니다!** 🎉

---

## 📚 참고 문서

- `SETUP_GUIDE.md` - 상세 설치 가이드
- `database/schema.sql` - 데이터베이스 구조
- `server-new.js` - 백엔드 API 문서
- `routine-app/src/services/api.js` - API 사용 예제
