const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OpenAI } = require('openai');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// OpenAI 클라이언트 초기화
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// DB 연결 테스트 및 프로필 컬럼 추가
pool.getConnection()
  .then(async connection => {
    console.log('✅ MySQL DB에 성공적으로 연결되었습니다!');
    
    // 프로필 컬럼 추가 (없으면)
    try {
      await connection.query(`ALTER TABLE users ADD COLUMN profile_image VARCHAR(255) DEFAULT NULL`);
      console.log('✅ profile_image 컬럼이 추가되었습니다.');
    } catch (err) {
      if (err.message.includes('Duplicate column')) {
        console.log('ℹ️ profile_image 컬럼이 이미 존재합니다.');
      }
    }
    
    try {
      await connection.query(`ALTER TABLE users ADD COLUMN profile_banner INT DEFAULT NULL`);
      console.log('✅ profile_banner 컬럼이 추가되었습니다.');
    } catch (err) {
      if (err.message.includes('Duplicate column')) {
        console.log('ℹ️ profile_banner 컬럼이 이미 존재합니다.');
      }
    }

    // user_diseases 테이블 생성 (없으면)
    try {
      await connection.query(`
        CREATE TABLE IF NOT EXISTS user_diseases (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          diseases JSON NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY unique_user (user_id),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      console.log('✅ user_diseases 테이블이 생성되었습니다.');
    } catch (err) {
      if (err.message.includes('already exists')) {
        console.log('ℹ️ user_diseases 테이블이 이미 존재합니다.');
      } else {
        console.error('⚠️ user_diseases 테이블 생성 오류:', err.message);
      }
    }
    
    connection.release();
  })
  .catch(err => {
    console.error('❌ MySQL DB 연결 오류:', err.message);
    console.error('💡 .env 파일을 확인하고 MySQL이 실행 중인지 확인하세요.');
  });

// Multer 설정 (이미지 업로드)
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_DIR || 'uploads';
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'meal-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: parseInt(process.env.MAX_IMAGE_SIZE) || 10485760 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('이미지 파일만 업로드 가능합니다.'));
    }
  }
});

// 프로필 이미지용 Multer 설정
const profileStorage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = 'uploads/profiles';
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadProfile = multer({
  storage: profileStorage,
  limits: { fileSize: 5242880 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('이미지 파일만 업로드 가능합니다.'));
    }
  }
});

// JWT 인증 미들웨어
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ success: false, message: '인증 토큰이 필요합니다.' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ success: false, message: '유효하지 않은 토큰입니다.' });
    }
    req.user = user;
    next();
  });
};

// ==================== 기본 라우트 ====================

// 루트 경로
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'main.html'));
});

// ==================== 인증 API ====================

// 회원가입
app.post('/api/signup', async (req, res) => {
  const { name, email, password, age, gender } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: '필수 정보를 입력해주세요.' });
  }

  try {
    // 비밀번호 해싱
    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      'INSERT INTO users (email, password_hash, name, age, gender) VALUES (?, ?, ?, ?, ?)',
      [email, passwordHash, name, age, gender]
    );

    const userId = result.insertId;

    // 포인트 초기화
    await pool.query(
      'INSERT INTO user_points (user_id, total_points, level) VALUES (?, 0, 1)',
      [userId]
    );

    // JWT 토큰 생성 (자동 로그인)
    const token = jwt.sign(
      { id: userId, email: email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      message: '회원가입이 완료되었습니다.',
      token,
      user: { id: userId, name: name, email: email }
    });

  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') { // Unique violation
      return res.status(409).json({ success: false, message: '이미 존재하는 이메일입니다.' });
    }
    console.error('회원가입 오류:', error);
    res.status(500).json({ success: false, message: '회원가입 중 오류가 발생했습니다.' });
  }
});

// 로그인
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: '이메일과 비밀번호를 입력해주세요.' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, password_hash FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: '이메일 또는 비밀번호가 일치하지 않습니다.' });
    }

    const user = rows[0];
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: '이메일 또는 비밀번호가 일치하지 않습니다.' });
    }

    // JWT 토큰 생성
    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: '로그인 성공',
      token,
      user: { id: user.id, name: user.name, email: user.email }
    });

  } catch (error) {
    console.error('로그인 오류:', error);
    res.status(500).json({ success: false, message: '로그인 중 오류가 발생했습니다.' });
  }
});

// ==================== 설문 API ====================

// 설문 템플릿 조회
app.get('/api/survey/templates', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM survey_templates ORDER BY category, order_num'
    );

    res.json({
      success: true,
      data: rows
    });

  } catch (error) {
    console.error('설문 조회 오류:', error);
    res.status(500).json({ success: false, message: '설문을 불러오는 중 오류가 발생했습니다.' });
  }
});

// 설문 응답 저장 및 분석
app.post('/api/survey/submit', authenticateToken, async (req, res) => {
  const { responses, totalScore, difficulty, diseases } = req.body;
  const userId = req.user.id;

  if (!responses || !Array.isArray(responses)) {
    return res.status(400).json({ success: false, message: '설문 응답이 올바르지 않습니다.' });
  }

  try {
    const connection = await pool.getConnection();
    
    try {
      await connection.beginTransaction();

      // 기존 응답 및 루틴 삭제
      await connection.query('DELETE FROM user_survey_responses WHERE user_id = ?', [userId]);
      await connection.query('DELETE FROM user_routines WHERE user_id = ?', [userId]);

    // 새 응답 저장
    for (const response of responses) {
      await connection.query(
        'INSERT INTO user_survey_responses (user_id, question_id, answer) VALUES (?, ?, ?)',
        [userId, response.questionId, JSON.stringify(response.answer)]
      );
    }

    // 질병 정보 저장
    if (diseases) {
      const diseaseList = [];
      if (diseases.hypertension) diseaseList.push('고혈압');
      if (diseases.diabetes) diseaseList.push('당뇨병');
      if (diseases.hyperlipidemia) diseaseList.push('고지혈증');
      if (diseases.heartDisease) diseaseList.push('심장질환');
      if (diseases.stroke) diseaseList.push('뇌졸중');
      if (diseases.other) diseaseList.push(diseases.other);

      await connection.query(`
        INSERT INTO user_diseases (user_id, diseases)
        VALUES (?, ?)
        ON DUPLICATE KEY UPDATE diseases = ?, updated_at = CURRENT_TIMESTAMP
      `, [userId, JSON.stringify(diseaseList), JSON.stringify(diseaseList)]);
      
      console.log(`✅ 질병 정보 저장: ${diseaseList.join(', ') || '없음'}`);
    }

    // 프론트엔드에서 계산한 점수 사용 (riskScore 6-30 범위)
    const healthScore = Math.round(((totalScore - 6) / 24) * 100);

    // 위험도 단계 결정 (위험 점수 기준, 높을수록 위험)
    let riskLevel;
    if (healthScore >= 60) riskLevel = 'high';  // 위험 점수 60점 이상 = 위험 높음
    else if (healthScore >= 40) riskLevel = 'moderate';  // 40-59점 = 중간
    else riskLevel = 'low';  // 40점 미만 = 위험 낮음

        // 사용자 질병 정보 조회
        const [diseaseRows] = await connection.query(
          'SELECT diseases FROM user_diseases WHERE user_id = ?',
          [userId]
        );
        
        // MySQL의 JSON 타입은 자동으로 파싱되므로 JSON.parse() 불필요
        let userDiseases = [];
        if (diseaseRows.length > 0) {
          const diseases = diseaseRows[0].diseases;
          // 문자열인 경우만 파싱
          userDiseases = typeof diseases === 'string' ? JSON.parse(diseases) : diseases;
        }
        const hasDiseases = userDiseases.length > 0;
        
        console.log(`사용자 질병 정보: ${hasDiseases ? userDiseases.join(', ') : '없음'}`);

        // 난이도별 맞춤 루틴 생성 (미리 정의된 루틴)
        const routineTemplates = {
          easy: [
            { name: '아침 기상', description: '천천히 일어나서 스트레칭 3분', timeStart: '07:00', category: 'morning' },
            { name: '아침 혈압 측정', description: '기상 후 혈압 측정 및 기록', timeStart: '07:10', category: 'morning' },
            { name: '아침 식사', description: hasDiseases ? '저염식 아침 식사 (죽, 토스트 등)' : '가벼운 아침 식사 (죽, 토스트 등)', timeStart: '07:30', category: 'morning' },
            { name: '의자 스트레칭', description: '의자에 앉아서 팔, 다리 스트레칭 5분', timeStart: '09:00', category: 'morning' },
            { name: '점심 식사', description: hasDiseases ? '저염식 점심 식사 (나트륨 주의)' : '영양가 있는 점심 식사', timeStart: '12:00', category: 'afternoon' },
            { name: '실내 산책', description: '집 안이나 복도를 천천히 5분 걷기', timeStart: '14:00', category: 'afternoon' },
            { name: '오후 혈압 체크', description: '오후 혈압 측정 및 기록', timeStart: '15:00', category: 'afternoon' },
            { name: '저녁 식사', description: hasDiseases ? '저염식 저녁 식사 (과식 금지)' : '가벼운 저녁 식사', timeStart: '18:00', category: 'evening' },
            { name: '심호흡 운동', description: '깊게 숨쉬기 3회 반복', timeStart: '20:00', category: 'evening' },
            { name: '취침 준비', description: '편안한 자세로 휴식', timeStart: '21:30', category: 'evening' }
          ],
          medium: [
            { name: '아침 기상', description: '일어나서 가벼운 스트레칭', timeStart: '07:00', category: 'morning' },
            { name: '아침 혈압 측정', description: '기상 후 혈압 측정 및 기록', timeStart: '07:10', category: 'morning' },
            { name: '아침 식사', description: hasDiseases ? '저염식 균형잡힌 식사 (채소 위주)' : '균형잡힌 아침 식사', timeStart: '07:30', category: 'morning' },
            { name: '아침 산책', description: hasDiseases ? '15분 가볍게 걷기 (무리하지 않기)' : '15-20분 가볍게 걷기', timeStart: '08:30', category: 'morning' },
            { name: '점심 식사', description: hasDiseases ? '저염식 점심 (채소 많이, 나트륨 적게)' : '영양가 있는 점심 식사 (채소 포함)', timeStart: '12:00', category: 'afternoon' },
            { name: '계단 오르기', description: hasDiseases ? '천천히 1층만 오르내리기 (숨차면 중단)' : '1-2층 계단 오르내리기 10분', timeStart: '14:00', category: 'afternoon' },
            { name: '오후 혈압 체크', description: '오후 혈압 측정 및 기록', timeStart: '15:00', category: 'afternoon' },
            { name: '저녁 식사', description: hasDiseases ? '저염식 가벼운 저녁 (과식 금지)' : '가벼운 저녁 식사', timeStart: '18:00', category: 'evening' },
            { name: '가벼운 스쿼트', description: hasDiseases ? '벽을 잡고 스쿼트 5회 (무리하지 않기)' : '벽을 잡고 스쿼트 10회', timeStart: '19:00', category: 'evening' },
            { name: '스트레칭', description: '전신 스트레칭 10분', timeStart: '20:30', category: 'evening' }
          ],
          hard: [
            { name: '아침 기상', description: '활기차게 일어나기', timeStart: '06:30', category: 'morning' },
            { name: '아침 혈압 측정', description: '기상 후 혈압 측정 및 기록', timeStart: '06:45', category: 'morning' },
            { name: '아침 식사', description: hasDiseases ? '저염식 고단백 식사 (채소+단백질)' : '단백질과 채소 위주 식사', timeStart: '07:00', category: 'morning' },
            { name: '아침 조깅', description: hasDiseases ? '20-30분 빠르게 걷기 (조깅은 의사 상담 후)' : '30분 빠르게 걷기 또는 조깅', timeStart: '08:00', category: 'morning' },
            { name: '점심 식사', description: hasDiseases ? '저염식 균형잡힌 점심' : '균형잡힌 점심 식사', timeStart: '12:00', category: 'afternoon' },
            { name: '점심 후 걷기', description: hasDiseases ? '15-20분 빠른 걸음 (무리하지 않기)' : '20분 빠른 걸음으로 걷기', timeStart: '13:00', category: 'afternoon' },
            { name: '오후 혈압 체크', description: '오후 혈압 측정', timeStart: '15:00', category: 'afternoon' },
            { name: '저녁 식사', description: hasDiseases ? '저염식 고단백 저녁 (과식 금지)' : '저칼로리 고단백 식사', timeStart: '18:00', category: 'evening' },
            { name: '근력 운동', description: hasDiseases ? '스쿼트 20회, 벽 푸시업 15회 (천천히)' : '스쿼트 30회, 푸시업 20회', timeStart: '19:00', category: 'evening' },
            { name: '플랭크', description: hasDiseases ? '플랭크 30초 유지 (무리하지 않기)' : '플랭크 자세 1분 유지', timeStart: '20:00', category: 'evening' }
          ],
          expert: [
            { name: '아침 기상', description: '활기차게 기상 및 준비운동', timeStart: '06:00', category: 'morning' },
            { name: '아침 혈압 측정', description: '기상 후 혈압 측정 및 기록', timeStart: '06:15', category: 'morning' },
            { name: '아침 식사', description: hasDiseases ? '저염식 고단백 식사 (계란, 닭가슴살, 채소)' : '고단백 식사 (계란, 닭가슴살)', timeStart: '06:30', category: 'morning' },
            { name: '아침 런닝', description: hasDiseases ? '40-50분 런닝 (고강도 운동은 의사 상담 후)' : '1시간 런닝 또는 자전거', timeStart: '07:30', category: 'morning' },
            { name: '점심 식사', description: hasDiseases ? '저염식 고단백 점심 (나트륨 주의)' : '균형잡힌 점심 (단백질+채소)', timeStart: '12:00', category: 'afternoon' },
            { name: 'HIIT 운동', description: hasDiseases ? '중강도 인터벌 운동 15분 (고강도는 주의)' : '고강도 인터벌 트레이닝 20분', timeStart: '14:00', category: 'afternoon' },
            { name: '오후 혈압 체크', description: '오후 혈압 측정', timeStart: '15:30', category: 'afternoon' },
            { name: '저녁 식사', description: hasDiseases ? '저염식 고단백 저녁' : '저칼로리 고단백 식사', timeStart: '18:00', category: 'evening' },
            { name: '헬스장 운동', description: hasDiseases ? '중급 웨이트 트레이닝 40분 (무리한 중량 금지)' : '웨이트 트레이닝 1시간', timeStart: '19:00', category: 'evening' },
            { name: '코어 운동', description: hasDiseases ? '플랭크, 크런치 각 2세트 (무리하지 않기)' : '플랭크, 크런치 각 3세트', timeStart: '20:30', category: 'evening' }
          ]
        };

        // 질병별 추가 주의사항 루틴 추가
        if (hasDiseases) {
          console.log(`⚠️ 질병 보유자 루틴 생성: ${userDiseases.join(', ')}`);
          // 모든 난이도에 질병 관리 루틴 추가
          const diseaseManagementRoutine = {
            name: '질병 관리 체크',
            description: `${userDiseases.join(', ')} 관리 - 약 복용 확인, 증상 체크`,
            timeStart: '21:00',
            category: 'evening'
          };
          
          // 각 난이도 템플릿에 질병 관리 루틴 추가
          Object.keys(routineTemplates).forEach(level => {
            routineTemplates[level].push(diseaseManagementRoutine);
          });
        }

        const routineData = { routines: routineTemplates[difficulty] || routineTemplates['medium'] };

        console.log(`✅ ${difficulty} 난이도 루틴 생성 완료 (${routineData.routines.length}개)`);

        // 새 루틴 저장
        if (routineData.routines && Array.isArray(routineData.routines)) {
          for (const routine of routineData.routines) {
            await connection.query(
              `INSERT INTO user_routines 
               (user_id, routine_name, description, scheduled_time, difficulty_level, routine_type) 
               VALUES (?, ?, ?, ?, ?, ?)`,
              [userId, routine.name, routine.description, routine.timeStart, difficulty, routine.category]
            );
          }
        }

      await connection.commit();
      connection.release();

      res.json({
        success: true,
        data: {
          riskLevel,
          score: healthScore,
          difficulty,
          routines: routineData.routines || [],
          disclaimer: "본 평가는 의학적 진단이 아닌 참고용 자가 평가입니다. 건강 문제가 있다면 의료 전문가와 상담하세요."
        }
      });

    } catch (innerError) {
      await connection.rollback();
      connection.release();
      throw innerError;
    }

  } catch (error) {
    console.error('설문 분석 오류:', error);
    res.status(500).json({ success: false, message: '설문 분석 중 오류가 발생했습니다.' });
  }
});

// 내 루틴 조회
app.get('/api/routines/my', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const [routines] = await pool.query(
      `SELECT id, routine_name as name, description, 
              TIME_FORMAT(scheduled_time, '%H:%i') as timeStart, 
              difficulty_level, routine_type as category
       FROM user_routines 
       WHERE user_id = ? AND is_active = TRUE
       ORDER BY scheduled_time`,
      [userId]
    );

    if (routines.length === 0) {
      return res.json({ success: true, routines: [] });
    }

    // timeEnd 계산 (timeStart + 2시간)
    const formattedRoutines = routines.map((routine, index) => {
      const [hours, minutes] = routine.timeStart.split(':');
      const endHour = (parseInt(hours) + 2) % 24;
      const timeEnd = `${endHour.toString().padStart(2, '0')}:${minutes}`;
      
      return {
        id: index + 1,
        name: routine.name,
        description: routine.description,
        timeStart: routine.timeStart,
        timeEnd: timeEnd,
        category: routine.category,
        emoji: getCategoryEmoji(routine.category)
      };
    });

    res.json({ success: true, routines: formattedRoutines });
  } catch (error) {
    console.error('루틴 조회 오류:', error);
    res.status(500).json({ success: false, message: '루틴을 불러오는 중 오류가 발생했습니다.' });
  }
});

// 카테고리별 이모지
function getCategoryEmoji(category) {
  const emojiMap = {
    morning: '🌅',
    afternoon: '☀️',
    evening: '🌆',
    night: '🌙'
  };
  return emojiMap[category] || '📋';
}

// 혈압/혈당 기록 저장
app.post('/api/health/record', authenticateToken, async (req, res) => {
  const { routineId, routineName, systolic, diastolic, bloodSugar, recordedAt } = req.body;
  const userId = req.user.id;

  try {
    // ISO 문자열을 MySQL datetime 형식으로 변환
    const mysqlDatetime = recordedAt 
      ? new Date(recordedAt).toISOString().slice(0, 19).replace('T', ' ')
      : new Date().toISOString().slice(0, 19).replace('T', ' ');

    // health_records 테이블이 없으면 생성
    await pool.query(`
      CREATE TABLE IF NOT EXISTS health_records (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        routine_id INT,
        routine_name VARCHAR(100),
        systolic INT COMMENT '수축기 혈압',
        diastolic INT COMMENT '이완기 혈압',
        blood_sugar INT COMMENT '혈당',
        recorded_at DATETIME,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_date (user_id, recorded_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 건강 기록 저장
    await pool.query(
      `INSERT INTO health_records (user_id, routine_id, routine_name, systolic, diastolic, blood_sugar, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, routineId, routineName, systolic || null, diastolic || null, bloodSugar || null, mysqlDatetime]
    );

    console.log(`✅ [건강 기록 저장] 사용자 ${userId}: ${routineName} - 혈압: ${systolic}/${diastolic}, 혈당: ${bloodSugar}`);

    // 수치 분석 및 메시지 생성
    let analysisMessage = '';
    let status = 'normal';

    if (systolic && diastolic) {
      // 혈압 분석
      if (systolic >= 140 || diastolic >= 90) {
        status = 'high';
        analysisMessage = '⚠️ 혈압이 높습니다! 병원 방문을 권장합니다.\n수축기 140 이상 또는 이완기 90 이상은 고혈압 범위입니다.';
      } else if (systolic >= 130 || diastolic >= 85) {
        status = 'caution';
        analysisMessage = '⚠️ 혈압이 약간 높습니다. 주의가 필요합니다.\n정상 범위: 수축기 120 미만, 이완기 80 미만';
      } else if (systolic < 90 || diastolic < 60) {
        status = 'low';
        analysisMessage = '⚠️ 혈압이 낮습니다. 어지러움이 있다면 병원 방문을 권장합니다.';
      } else {
        analysisMessage = '✅ 혈압이 정상 범위입니다. 건강 관리 잘하고 계시네요! 👏';
      }
    }

    if (bloodSugar) {
      // 혈당 분석
      if (bloodSugar >= 126) {
        status = 'high';
        analysisMessage += (analysisMessage ? '\n\n' : '') + '⚠️ 혈당이 매우 높습니다! 당뇨 위험이 있으니 병원 방문을 권장합니다.\n공복 혈당 126 이상은 당뇨병 진단 범위입니다.';
      } else if (bloodSugar >= 100) {
        status = status === 'normal' ? 'caution' : status;
        analysisMessage += (analysisMessage ? '\n\n' : '') + '⚠️ 혈당이 약간 높습니다. 식이조절이 필요합니다.\n정상 공복 혈당: 100 미만';
      } else if (bloodSugar < 70) {
        status = status === 'normal' ? 'low' : status;
        analysisMessage += (analysisMessage ? '\n\n' : '') + '⚠️ 혈당이 낮습니다. 저혈당 증상(어지러움, 식은땀)이 있다면 당분을 섭취하세요.';
      } else {
        if (!systolic && !diastolic) {
          analysisMessage = '✅ 혈당이 정상 범위입니다. 건강 관리 잘하고 계시네요! 👏';
        } else if (status === 'normal') {
          analysisMessage += '\n✅ 혈당도 정상입니다!';
        }
      }
    }

    res.json({ 
      success: true, 
      message: analysisMessage || '건강 기록이 저장되었습니다.',
      status: status,
      data: {
        routineId,
        routineName,
        bloodPressure: (systolic && diastolic) ? `${systolic}/${diastolic}` : null,
        bloodSugar: bloodSugar || null,
        recordedAt: mysqlDatetime
      }
    });
  } catch (error) {
    console.error('❌ 건강 기록 저장 오류:', error);
    console.error('오류 상세:', error.message);
    console.error('사용자 ID:', userId);
    console.error('루틴 정보:', { routineId, routineName, systolic, diastolic, bloodSugar });
    res.status(500).json({ 
      success: false, 
      message: '기록 저장 중 오류가 발생했습니다.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ==================== 식단 분석 API ====================

// 식사 사진 분석
app.post('/api/analyze-meal', authenticateToken, upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: '이미지를 업로드해주세요.' });
  }

  const userId = req.user.id;
  const filePath = req.file.path;

  try {
    // 이미지 최적화
    const optimized = await sharp(filePath)
      .resize(1024, 1024, { fit: 'inside' })
      .jpeg({ quality: 85 })
      .toBuffer();

    const base64Image = optimized.toString('base64');

    // ⚠️ OpenAI API 할당량 문제로 임시 Mock 데이터 사용
    // 실제 사용 시 아래 주석을 해제하고 Mock 데이터를 삭제하세요
    const USE_MOCK_DATA = true; // false로 변경하면 실제 OpenAI API 사용

    let analysis;

    if (USE_MOCK_DATA) {
      // 테스트용 가짜 응답
      console.log('⚠️ [테스트 모드] Mock 데이터 사용 중');
      analysis = {
        foods: ["밥", "된장찌개", "김치", "계란후라이"],
        estimatedCalories: {
          min: 500,
          max: 700,
          average: 600
        },
        nutrients: {
          carbs: 50,
          protein: 25,
          fat: 25
        },
        portionSize: "1인분",
        confidence: "중간",
        warnings: ["이미지 기반 추정치입니다. 정확한 정보는 영양사와 상담하세요."],
        disclaimer: "본 분석 결과는 AI 추정치로, 의학적·영양학적 진단이 아닙니다. 정확한 영양 정보는 영양사와 상담하세요."
      };
    } else {
      // OpenAI Vision API 호출
    const prompt = `당신은 영양 분석 보조 AI입니다.

사진 속 음식을 분석하여 아래 형식으로 JSON 응답하세요:

{
  "foods": ["음식1", "음식2"],
  "estimatedCalories": {
    "min": 최소 칼로리(숫자),
    "max": 최대 칼로리(숫자),
    "average": 평균 칼로리(숫자)
  },
  "nutrients": {
    "carbs": 탄수화물 비율(%),
    "protein": 단백질 비율(%),
    "fat": 지방 비율(%)
  },
  "portionSize": "1인분 / 2인분 / 추정 불가",
  "confidence": "높음 / 중간 / 낮음",
  "warnings": ["주의사항"]
}

⚠️ 중요:
- 음식의 정확한 양을 알 수 없으므로 칼로리는 "범위"로 제공
- confidence가 낮으면 warnings에 "사진이 불명확하여 추정이 어렵습니다" 추가
- 의학적 진단이 아닌 참고용임을 명시`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{
        role: "user",
        content: [
          { type: "text", text: prompt },
          {
            type: "image_url",
            image_url: {
              url: `data:image/jpeg;base64,${base64Image}`
            }
          }
        ]
      }],
      max_tokens: 1000
    });

      try {
        const content = response.choices[0].message.content;
        // JSON 추출 (GPT가 markdown으로 감싼 경우 처리)
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        analysis = JSON.parse(jsonMatch ? jsonMatch[0] : content);
      } catch (e) {
        analysis = {
          foods: ["음식 인식 실패"],
          estimatedCalories: { min: 0, max: 0, average: 0 },
          confidence: "낮음",
          warnings: ["사진 분석에 실패했습니다. 다시 촬영해주세요."]
        };
      }

      analysis.disclaimer = "본 분석 결과는 AI 추정치로, 의학적·영양학적 진단이 아닙니다. 정확한 영양 정보는 영양사와 상담하세요.";
    }

    // DB 저장
    await pool.query(
      'INSERT INTO meal_logs (user_id, image_url, ai_analysis, meal_type) VALUES (?, ?, ?, ?)',
      [userId, filePath, JSON.stringify(analysis), req.body.mealType || 'snack']
    );

    // 포인트 지급
    await awardPoints(userId, 'meal_logged', 5, '식단 기록 완료');

    res.json({
      success: true,
      data: analysis
    });

  } catch (error) {
    console.error('❌ [식단 분석 오류] 상세 정보:');
    console.error('오류 메시지:', error.message);
    console.error('오류 스택:', error.stack);
    console.error('사용자 ID:', userId);
    console.error('파일 경로:', filePath);
    
    // OpenAI API 오류인 경우
    if (error.response) {
      console.error('OpenAI API 응답 오류:', error.response.status);
      console.error('OpenAI API 오류 데이터:', error.response.data);
    }
    
    // 파일 정리
    try {
      await fs.unlink(filePath);
    } catch (e) {
      console.error('파일 삭제 실패:', e.message);
    }
    
    // 구체적인 오류 메시지 전달
    let errorMessage = 'AI 분석 중 오류가 발생했습니다.';
    if (error.message.includes('API key')) {
      errorMessage = 'OpenAI API 키 오류입니다. 서버 관리자에게 문의하세요.';
    } else if (error.message.includes('rate limit')) {
      errorMessage = 'API 호출 한도 초과. 잠시 후 다시 시도해주세요.';
    } else if (error.message.includes('timeout')) {
      errorMessage = 'AI 응답 시간 초과. 다시 시도해주세요.';
    }
    
    res.status(500).json({ 
      success: false, 
      message: errorMessage,
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ==================== 루틴 API ====================

// 맞춤 루틴 생성
app.post('/api/routine/generate', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    // 사용자 데이터 수집
    const [userRows] = await pool.query(
      'SELECT u.*, hp.* FROM users u LEFT JOIN health_profiles hp ON u.id = hp.user_id WHERE u.id = ?',
      [userId]
    );

    const [assessmentRows] = await pool.query(
      'SELECT * FROM user_risk_assessments WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    const [activityRows] = await pool.query(
      'SELECT AVG(steps) as avg_steps FROM activity_logs WHERE user_id = ? AND date > DATE_SUB(NOW(), INTERVAL 7 DAY)',
      [userId]
    );

    // 질병 정보 조회
    const [diseaseRows] = await pool.query(
      'SELECT diseases FROM user_diseases WHERE user_id = ?',
      [userId]
    );

    const user = userRows[0];
    const assessment = assessmentRows[0];
    const avgSteps = activityRows[0]?.avg_steps || 0;
    const userDiseases = diseaseRows.length > 0 ? JSON.parse(diseaseRows[0].diseases) : [];

    // 질병별 추천 루틴
    let diseaseSpecificAdvice = '';
    if (userDiseases.length > 0) {
      diseaseSpecificAdvice = `\n\n보유 질병: ${userDiseases.join(', ')}
이 질병들을 관리하고 개선하는데 도움이 되는 루틴을 생성해주세요:`;
      
      if (userDiseases.includes('고혈압')) {
        diseaseSpecificAdvice += '\n- 고혈압: 유산소 운동(걷기, 수영), 저염식, 스트레스 관리, 규칙적인 혈압 측정';
      }
      if (userDiseases.includes('당뇨병')) {
        diseaseSpecificAdvice += '\n- 당뇨병: 규칙적인 운동, 혈당 체크, 식사량 조절, 저당 식단';
      }
      if (userDiseases.includes('고지혈증')) {
        diseaseSpecificAdvice += '\n- 고지혈증: 유산소 운동, 저지방 식단, 채소 섭취 증가, 금연';
      }
      if (userDiseases.includes('심장질환')) {
        diseaseSpecificAdvice += '\n- 심장질환: 가벼운 유산소 운동, 저염식, 체중 관리, 충분한 휴식';
      }
      if (userDiseases.includes('뇌졸중')) {
        diseaseSpecificAdvice += '\n- 뇌졸중: 혈압 관리, 가벼운 스트레칭, 균형 운동, 저염식';
      }
    }

    // OpenAI로 루틴 생성
    const prompt = `다음 사용자를 위한 주간 루틴을 생성하세요:

사용자 정보:
- 나이: ${user.age || '미제공'}세
- 위험도: ${assessment?.risk_level || 'unknown'}
- 평균 걸음 수: ${avgSteps}보/일
- 취약 영역: ${assessment?.categories || '{}'}${diseaseSpecificAdvice}

요청사항:
1. 월~일 7일 루틴 (요일별 다름)
2. 각 루틴: 운동, 식습관, 생활습관 포함
3. 스트레칭: 난이도 단계 포함 (초급/중급/고급)
4. 실천 시간 15~30분
5. "완치", "치료", "진단" 표현 금지, "개선", "관리", "예방"만 사용

JSON 형식:
{
  "routines": [
    {
      "day": "월요일",
      "exercises": [
        {
          "name": "목 스트레칭",
          "duration": 60,
          "difficulty": "초급",
          "description": "천천히 목을 좌우로 10회 회전"
        }
      ],
      "lifestyle": ["물 2L 마시기"],
      "diet": ["아침 식사 거르지 않기"]
    }
  ],
  "weekly_goal": "주간 목표 설명"
}`;

    const aiResponse = await openai.chat.completions.create({
      model: "gpt-4-turbo-preview",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.8,
      response_format: { type: "json_object" }
    });

    const routine = JSON.parse(aiResponse.choices[0].message.content);

    // DB 저장
    await pool.query(
      'INSERT INTO user_routines (user_id, routine_data, is_active) VALUES (?, ?, true)',
      [userId, JSON.stringify(routine)]
    );

    res.json({
      success: true,
      data: routine
    });

  } catch (error) {
    console.error('루틴 생성 오류:', error);
    res.status(500).json({ success: false, message: '루틴 생성 중 오류가 발생했습니다.' });
  }
});

// 커스텀 루틴 검증
app.post('/api/routine/validate-custom', authenticateToken, async (req, res) => {
  const { customRoutine } = req.body;
  const userId = req.user.id;

  try {
    const [profileRows] = await pool.query(
      'SELECT * FROM user_risk_assessments WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    const profile = profileRows[0];

    const prompt = `다음 커스텀 루틴을 검증하세요:

사용자 프로필:
- 위험도: ${profile?.risk_level || 'unknown'}
- 취약 영역: ${JSON.stringify(profile?.categories || {})}

커스텀 루틴:
${JSON.stringify(customRoutine)}

규칙:
- 과도한 운동, 위험한 행동 → 거부
- 의학적 효과 주장 → 거부
- 일반적인 건강 습관 → 승인

JSON 응답:
{
  "approved": true/false,
  "reason": "승인/거부 이유",
  "suggestions": ["개선 제안"],
  "risk_warnings": ["주의사항"]
}`;

    const aiResponse = await openai.chat.completions.create({
      model: "gpt-4-turbo-preview",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" }
    });

    const result = JSON.parse(aiResponse.choices[0].message.content);

    if (result.approved) {
      await pool.query(
        'INSERT INTO user_routines (user_id, routine_data, is_custom) VALUES (?, ?, true)',
        [userId, JSON.stringify(customRoutine)]
      );

      res.json({
        success: true,
        message: '✅ 커스텀 루틴이 승인되어 추가되었습니다.',
        data: result
      });
    } else {
      res.json({
        success: false,
        message: '❌ 커스텀 루틴이 거부되었습니다.',
        data: result
      });
    }

  } catch (error) {
    console.error('루틴 검증 오류:', error);
    res.status(500).json({ success: false, message: '루틴 검증 중 오류가 발생했습니다.' });
  }
});

// 루틴 완료 기록
app.post('/api/routine/complete', authenticateToken, async (req, res) => {
  const { routineId, durationSeconds, feedback } = req.body;
  const userId = req.user.id;

  try {
    await pool.query(
      'INSERT INTO routine_completions (user_id, routine_id, duration_seconds, feedback) VALUES (?, ?, ?, ?)',
      [userId, routineId, durationSeconds, feedback]
    );

    // 포인트 지급
    await awardPoints(userId, 'routine_complete', 10, '루틴 완료');

    res.json({
      success: true,
      message: '루틴이 완료되었습니다. 10포인트를 획득했습니다!'
    });

  } catch (error) {
    console.error('루틴 완료 기록 오류:', error);
    res.status(500).json({ success: false, message: '루틴 완료 기록 중 오류가 발생했습니다.' });
  }
});

// ==================== 활동 API ====================

// 걸음 수 동기화
app.post('/api/activity/sync', authenticateToken, async (req, res) => {
  const { date, steps, distance, caloriesBurned, activeMinutes } = req.body;
  const userId = req.user.id;

  try {
    await pool.query(
      `INSERT INTO activity_logs (user_id, date, steps, distance, calories_burned, active_minutes) 
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE 
       steps = ?, distance = ?, calories_burned = ?, active_minutes = ?`,
      [userId, date, steps, distance, caloriesBurned, activeMinutes, steps, distance, caloriesBurned, activeMinutes]
    );

    // 10,000보 달성 시 포인트
    if (steps >= 10000) {
      await awardPoints(userId, 'steps_goal', 15, '만보 달성');
    }

    res.json({
      success: true,
      message: '활동 데이터가 동기화되었습니다.'
    });

  } catch (error) {
    console.error('활동 동기화 오류:', error);
    res.status(500).json({ success: false, message: '활동 동기화 중 오류가 발생했습니다.' });
  }
});

// ==================== 포인트 API ====================

// 포인트 지급 함수
async function awardPoints(userId, actionType, points, description) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await connection.query(
      'INSERT INTO points_history (user_id, points, action_type, description) VALUES (?, ?, ?, ?)',
      [userId, points, actionType, description]
    );

    await connection.query(
      'UPDATE user_points SET total_points = total_points + ? WHERE user_id = ?',
      [points, userId]
    );

    const [rows] = await connection.query(
      'SELECT total_points, level FROM user_points WHERE user_id = ?',
      [userId]
    );

    const userPoints = rows[0];
    const newLevel = Math.floor(userPoints.total_points / 1000) + 1;

    if (newLevel > userPoints.level) {
      await connection.query(
        'UPDATE user_points SET level = ? WHERE user_id = ?',
        [newLevel, userId]
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    console.error('포인트 지급 오류:', error);
  } finally {
    connection.release();
  }
}

// 포인트 조회
app.get('/api/points', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const [rows] = await pool.query(
      'SELECT * FROM user_points WHERE user_id = ?',
      [userId]
    );

    res.json({
      success: true,
      data: rows[0] || { total_points: 0, level: 1, badges: [] }
    });

  } catch (error) {
    console.error('포인트 조회 오류:', error);
    res.status(500).json({ success: false, message: '포인트 조회 중 오류가 발생했습니다.' });
  }
});

// ==================== 출석 체크 API ====================

// 출석 체크
app.post('/api/attendance/check', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    // attendance_logs 테이블이 없으면 생성
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        check_date DATE NOT NULL,
        points_earned INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_date (user_id, check_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 오늘 출석 체크 여부 확인
    const today = new Date().toISOString().split('T')[0];
    const [existing] = await pool.query(
      'SELECT * FROM attendance_logs WHERE user_id = ? AND check_date = ?',
      [userId, today]
    );

    if (existing.length > 0) {
      return res.json({
        success: false,
        message: '오늘은 이미 출석 체크를 완료했습니다!',
        data: {
          alreadyChecked: true,
          pointsEarned: existing[0].points_earned,
          checkDate: existing[0].check_date
        }
      });
    }

    // 랜덤 포인트 생성 (1-10)
    const randomPoints = Math.floor(Math.random() * 10) + 1;

    // 출석 기록 저장
    await pool.query(
      'INSERT INTO attendance_logs (user_id, check_date, points_earned) VALUES (?, ?, ?)',
      [userId, today, randomPoints]
    );

    // 포인트 지급
    await awardPoints(userId, 'daily_attendance', randomPoints, `출석 체크 (+${randomPoints}P)`);

    // 연속 출석 일수 계산
    const [attendanceHistory] = await pool.query(
      'SELECT check_date FROM attendance_logs WHERE user_id = ? ORDER BY check_date DESC LIMIT 30',
      [userId]
    );

    let consecutiveDays = 1;
    for (let i = 0; i < attendanceHistory.length - 1; i++) {
      const current = new Date(attendanceHistory[i].check_date);
      const previous = new Date(attendanceHistory[i + 1].check_date);
      const diffDays = Math.floor((current - previous) / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        consecutiveDays++;
      } else {
        break;
      }
    }

    // 연속 출석 보너스 (7일, 30일)
    let bonusMessage = '';
    if (consecutiveDays === 7) {
      await awardPoints(userId, 'attendance_bonus', 50, '7일 연속 출석 보너스');
      bonusMessage = '\n🎉 7일 연속 출석 달성! 보너스 +50P';
    } else if (consecutiveDays === 30) {
      await awardPoints(userId, 'attendance_bonus', 200, '30일 연속 출석 보너스');
      bonusMessage = '\n🎉 30일 연속 출석 달성! 보너스 +200P';
    }

    res.json({
      success: true,
      message: `✅ 출석 체크 완료! +${randomPoints} 포인트 획득${bonusMessage}`,
      data: {
        pointsEarned: randomPoints,
        consecutiveDays: consecutiveDays,
        totalAttendance: attendanceHistory.length
      }
    });

  } catch (error) {
    console.error('출석 체크 오류:', error);
    res.status(500).json({ success: false, message: '출석 체크 중 오류가 발생했습니다.' });
  }
});

// 출석 현황 조회
app.get('/api/attendance/status', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const today = new Date().toISOString().split('T')[0];
    
    // 오늘 출석 여부
    const [todayCheck] = await pool.query(
      'SELECT * FROM attendance_logs WHERE user_id = ? AND check_date = ?',
      [userId, today]
    );

    // 이번 달 출석 일수
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const [monthCount] = await pool.query(
      'SELECT COUNT(*) as count FROM attendance_logs WHERE user_id = ? AND check_date >= ?',
      [userId, startOfMonth]
    );

    res.json({
      success: true,
      data: {
        checkedToday: todayCheck.length > 0,
        todayPoints: todayCheck.length > 0 ? todayCheck[0].points_earned : 0,
        monthlyCount: monthCount[0].count
      }
    });

  } catch (error) {
    console.error('출석 현황 조회 오류:', error);
    res.status(500).json({ success: false, message: '출석 현황 조회 중 오류가 발생했습니다.' });
  }
});

// ==================== 상점 API ====================

// 상점 아이템 목록
app.get('/api/shop/items', authenticateToken, async (req, res) => {
  try {
    // shop_items 테이블이 없으면 생성
    await pool.query(`
      CREATE TABLE IF NOT EXISTS shop_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        item_type VARCHAR(50) NOT NULL COMMENT 'banner, theme, badge',
        price INT NOT NULL,
        image_url VARCHAR(500),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 기본 아이템이 없으면 추가
    const [existing] = await pool.query('SELECT COUNT(*) as count FROM shop_items');
    if (existing[0].count === 0) {
      await pool.query(`
        INSERT INTO shop_items (name, description, item_type, price) VALUES
        ('🌸 봄꽃 배너', '상쾌한 봄 분위기의 배너', 'banner', 100),
        ('🌊 바다 배너', '시원한 바다 풍경 배너', 'banner', 100),
        ('🍂 가을 배너', '따뜻한 가을 감성 배너', 'banner', 100),
        ('❄️ 겨울 배너', '포근한 겨울 분위기 배너', 'banner', 100),
        ('🌈 무지개 배너', '화려한 무지개 배너', 'banner', 150),
        ('⭐ 별빛 배너', '반짝이는 별밤 배너', 'banner', 150),
        ('🏆 챔피언 배지', '루틴 마스터 배지', 'badge', 300),
        ('💪 건강왕 배지', '건강 관리 전문가 배지', 'badge', 300),
        ('🔥 연속 출석 배지', '30일 연속 출석 배지', 'badge', 500)
      `);
    }

    const [items] = await pool.query('SELECT * FROM shop_items WHERE is_active = true ORDER BY item_type, price');

    res.json({
      success: true,
      data: items
    });

  } catch (error) {
    console.error('상점 아이템 조회 오류:', error);
    res.status(500).json({ success: false, message: '상점 아이템 조회 중 오류가 발생했습니다.' });
  }
});

// 아이템 구매
app.post('/api/shop/purchase', authenticateToken, async (req, res) => {
  const { itemId } = req.body;
  const userId = req.user.id;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // user_purchases 테이블이 없으면 생성
    await connection.query(`
      CREATE TABLE IF NOT EXISTS user_purchases (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        item_id INT NOT NULL,
        purchase_price INT NOT NULL,
        is_equipped BOOLEAN DEFAULT false,
        purchased_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 아이템 정보 조회
    const [items] = await connection.query('SELECT * FROM shop_items WHERE id = ?', [itemId]);
    if (items.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: '아이템을 찾을 수 없습니다.' });
    }

    const item = items[0];

    // 이미 구매했는지 확인
    const [purchased] = await connection.query(
      'SELECT * FROM user_purchases WHERE user_id = ? AND item_id = ?',
      [userId, itemId]
    );

    if (purchased.length > 0) {
      await connection.rollback();
      return res.json({ success: false, message: '이미 구매한 아이템입니다.' });
    }

    // 포인트 확인
    const [userPoints] = await connection.query(
      'SELECT total_points FROM user_points WHERE user_id = ?',
      [userId]
    );

    if (!userPoints[0] || userPoints[0].total_points < item.price) {
      await connection.rollback();
      return res.json({ 
        success: false, 
        message: `포인트가 부족합니다. (필요: ${item.price}P, 보유: ${userPoints[0]?.total_points || 0}P)` 
      });
    }

    // 포인트 차감
    await connection.query(
      'UPDATE user_points SET total_points = total_points - ? WHERE user_id = ?',
      [item.price, userId]
    );

    // 포인트 히스토리 기록
    await connection.query(
      'INSERT INTO points_history (user_id, points, action_type, description) VALUES (?, ?, ?, ?)',
      [userId, -item.price, 'shop_purchase', `${item.name} 구매`]
    );

    // 구매 기록
    await connection.query(
      'INSERT INTO user_purchases (user_id, item_id, purchase_price) VALUES (?, ?, ?)',
      [userId, itemId, item.price]
    );

    await connection.commit();

    res.json({
      success: true,
      message: `✅ ${item.name} 구매 완료!`,
      data: {
        item: item,
        remainingPoints: userPoints[0].total_points - item.price
      }
    });

  } catch (error) {
    await connection.rollback();
    console.error('아이템 구매 오류:', error);
    res.status(500).json({ success: false, message: '아이템 구매 중 오류가 발생했습니다.' });
  } finally {
    connection.release();
  }
});

// 내 아이템 목록
app.get('/api/shop/my-items', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const [items] = await pool.query(`
      SELECT up.*, si.name, si.description, si.item_type, si.image_url
      FROM user_purchases up
      JOIN shop_items si ON up.item_id = si.id
      WHERE up.user_id = ?
      ORDER BY up.purchased_at DESC
    `, [userId]);

    res.json({
      success: true,
      data: items
    });

  } catch (error) {
    console.error('내 아이템 조회 오류:', error);
    res.status(500).json({ success: false, message: '내 아이템 조회 중 오류가 발생했습니다.' });
  }
});

// 아이템 장착/해제
app.post('/api/shop/equip', authenticateToken, async (req, res) => {
  const { purchaseId } = req.body;
  const userId = req.user.id;

  try {
    // 해당 아이템의 타입 확인
    const [purchase] = await pool.query(`
      SELECT up.*, si.item_type
      FROM user_purchases up
      JOIN shop_items si ON up.item_id = si.id
      WHERE up.id = ? AND up.user_id = ?
    `, [purchaseId, userId]);

    if (purchase.length === 0) {
      return res.status(404).json({ success: false, message: '아이템을 찾을 수 없습니다.' });
    }

    const itemType = purchase[0].item_type;

    // 같은 타입의 다른 아이템은 모두 해제
    await pool.query(`
      UPDATE user_purchases up
      JOIN shop_items si ON up.item_id = si.id
      SET up.is_equipped = false
      WHERE up.user_id = ? AND si.item_type = ?
    `, [userId, itemType]);

    // 선택한 아이템 장착
    await pool.query(
      'UPDATE user_purchases SET is_equipped = true WHERE id = ?',
      [purchaseId]
    );

    res.json({
      success: true,
      message: '✅ 아이템이 장착되었습니다!'
    });

  } catch (error) {
    console.error('아이템 장착 오류:', error);
    res.status(500).json({ success: false, message: '아이템 장착 중 오류가 발생했습니다.' });
  }
});

// ==================== 프로필 API ====================

// 프로필 정보 조회
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const [users] = await pool.query(
      'SELECT id, email, name, profile_image, profile_banner FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: '사용자를 찾을 수 없습니다.' });
    }

    res.json({
      success: true,
      profile: users[0]
    });
  } catch (error) {
    console.error('프로필 조회 오류:', error);
    res.status(500).json({ success: false, message: '프로필 조회 중 오류가 발생했습니다.' });
  }
});

// 프로필 이미지 업로드
app.post('/api/profile/upload-image', authenticateToken, uploadProfile.single('image'), async (req, res) => {
  try {
    const userId = req.user.id;
    
    if (!req.file) {
      return res.status(400).json({ success: false, message: '이미지 파일이 필요합니다.' });
    }

    const imagePath = req.file.path.replace(/\\/g, '/');

    // 기존 프로필 이미지 삭제
    const [users] = await pool.query('SELECT profile_image FROM users WHERE id = ?', [userId]);
    if (users[0].profile_image) {
      try {
        await fs.unlink(users[0].profile_image);
      } catch (err) {
        console.log('기존 이미지 삭제 실패:', err.message);
      }
    }

    // DB에 새 이미지 경로 저장
    await pool.query(
      'UPDATE users SET profile_image = ? WHERE id = ?',
      [imagePath, userId]
    );

    res.json({
      success: true,
      message: '프로필 이미지가 업로드되었습니다.',
      imagePath: imagePath
    });
  } catch (error) {
    console.error('프로필 이미지 업로드 오류:', error);
    res.status(500).json({ success: false, message: '이미지 업로드 중 오류가 발생했습니다.' });
  }
});

// 프로필 배너 설정 (구매한 배너 중 선택)
app.post('/api/profile/set-banner', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { itemId } = req.body;

    if (!itemId) {
      return res.status(400).json({ success: false, message: '배너 아이템 ID가 필요합니다.' });
    }

    // 사용자가 해당 배너를 구매했는지 확인
    const [purchases] = await pool.query(`
      SELECT up.*, si.item_type, si.name 
      FROM user_purchases up
      JOIN shop_items si ON up.item_id = si.id
      WHERE up.user_id = ? AND up.item_id = ? AND si.item_type = 'banner'
    `, [userId, itemId]);

    if (purchases.length === 0) {
      return res.status(403).json({ success: false, message: '구매하지 않은 배너입니다.' });
    }

    // 프로필 배너 설정
    await pool.query(
      'UPDATE users SET profile_banner = ? WHERE id = ?',
      [itemId, userId]
    );

    res.json({
      success: true,
      message: '프로필 배너가 설정되었습니다.',
      bannerName: purchases[0].name
    });
  } catch (error) {
    console.error('배너 설정 오류:', error);
    res.status(500).json({ success: false, message: '배너 설정 중 오류가 발생했습니다.' });
  }
});

// 구매한 배너 목록 조회
app.get('/api/profile/my-banners', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const [banners] = await pool.query(`
      SELECT si.id, si.name, si.description, si.image_url, up.purchased_at
      FROM user_purchases up
      JOIN shop_items si ON up.item_id = si.id
      WHERE up.user_id = ? AND si.item_type = 'banner'
      ORDER BY up.purchased_at DESC
    `, [userId]);

    res.json({
      success: true,
      banners: banners
    });
  } catch (error) {
    console.error('배너 목록 조회 오류:', error);
    res.status(500).json({ success: false, message: '배너 목록 조회 중 오류가 발생했습니다.' });
  }
});

// ==================== 질병 정보 API ====================

// 질병 정보 테이블 생성
pool.query(`
  CREATE TABLE IF NOT EXISTS user_diseases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    diseases JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`).then(() => {
  console.log('✅ user_diseases 테이블이 확인되었습니다.');
}).catch(err => {
  console.log('ℹ️ user_diseases 테이블:', err.message);
});

// 질병 정보 저장
app.post('/api/diseases/save', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { diseases } = req.body;

    if (!diseases || typeof diseases !== 'object') {
      return res.status(400).json({ success: false, message: '질병 정보가 올바르지 않습니다.' });
    }

    // 질병 목록 생성
    const diseaseList = [];
    if (diseases.hypertension) diseaseList.push('고혈압');
    if (diseases.diabetes) diseaseList.push('당뇨병');
    if (diseases.hyperlipidemia) diseaseList.push('고지혈증');
    if (diseases.heartDisease) diseaseList.push('심장질환');
    if (diseases.stroke) diseaseList.push('뇌졸중');
    if (diseases.other) diseaseList.push(diseases.other);

    // DB에 저장
    await pool.query(`
      INSERT INTO user_diseases (user_id, diseases)
      VALUES (?, ?)
      ON DUPLICATE KEY UPDATE diseases = ?, updated_at = CURRENT_TIMESTAMP
    `, [userId, JSON.stringify(diseaseList), JSON.stringify(diseaseList)]);

    res.json({
      success: true,
      message: '질병 정보가 저장되었습니다.',
      diseases: diseaseList
    });
  } catch (error) {
    console.error('질병 정보 저장 오류:', error);
    res.status(500).json({ success: false, message: '질병 정보 저장 중 오류가 발생했습니다.' });
  }
});

// 질병 정보 조회
app.get('/api/diseases', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      'SELECT diseases FROM user_diseases WHERE user_id = ?',
      [userId]
    );

    res.json({
      success: true,
      diseases: rows.length > 0 ? JSON.parse(rows[0].diseases) : []
    });
  } catch (error) {
    console.error('질병 정보 조회 오류:', error);
    res.status(500).json({ success: false, message: '질병 정보 조회 중 오류가 발생했습니다.' });
  }
});

// ==================== 걸음수 API ====================

// 걸음수 기록 테이블 생성
pool.query(`
  CREATE TABLE IF NOT EXISTS daily_steps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    date DATE NOT NULL,
    steps INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_date (user_id, date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )
`).then(() => {
  console.log('✅ daily_steps 테이블이 확인되었습니다.');
}).catch(err => {
  console.log('ℹ️ daily_steps 테이블:', err.message);
});

// 오늘의 걸음수 조회
app.get('/api/steps/today', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    const [rows] = await pool.query(
      'SELECT steps FROM daily_steps WHERE user_id = ? AND date = ?',
      [userId, today]
    );

    res.json({
      success: true,
      steps: rows.length > 0 ? rows[0].steps : 0,
      date: today
    });
  } catch (error) {
    console.error('걸음수 조회 오류:', error);
    res.status(500).json({ success: false, message: '걸음수 조회 중 오류가 발생했습니다.' });
  }
});

// 걸음수 업데이트 (GPS로 걸음수 증가)
app.post('/api/steps/update', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { steps } = req.body;
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    if (typeof steps !== 'number' || steps < 0) {
      return res.status(400).json({ success: false, message: '유효하지 않은 걸음수입니다.' });
    }

    // 오늘 날짜의 걸음수가 있으면 업데이트, 없으면 삽입
    await pool.query(`
      INSERT INTO daily_steps (user_id, date, steps)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE steps = ?
    `, [userId, today, steps, steps]);

    // 100보당 1포인트 계산
    const earnedPoints = Math.floor(steps / 100);

    res.json({
      success: true,
      steps: steps,
      earnedPoints: earnedPoints,
      message: '걸음수가 업데이트되었습니다.'
    });
  } catch (error) {
    console.error('걸음수 업데이트 오류:', error);
    res.status(500).json({ success: false, message: '걸음수 업데이트 중 오류가 발생했습니다.' });
  }
});

// ==================== 서버 시작 ====================

app.listen(port, () => {
  console.log(`🚀 서버가 포트 ${port}에서 실행 중입니다.`);
  console.log(`🌐 접속 주소: http://localhost:${port}`);
  console.log(`📁 정적 파일 디렉토리: ${path.join(__dirname, 'public')}`);
  console.log('\n⚠️  면책 조항: 본 앱은 의료기기가 아니며, 모든 정보는 참고용입니다.\n');
});

// 에러 핸들링
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
