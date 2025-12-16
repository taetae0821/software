const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise'); 
const path = require('path');
const { OpenAI } = require('openai');
// .env 파일을 로드하여 환경 변수를 사용합니다.
require('dotenv').config(); 

const app = express();
const port = process.env.PORT || 3000;

// 💡 OpenAI 클라이언트 초기화 (API 키는 .env에서 가져옴)
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

// --- Middleware 설정 ---
app.use(cors()); 
// 이미지 Base64 데이터를 받기 위해 limit을 '5mb'로 증가시킵니다.
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// 💡 정적 파일 서빙: public 폴더 내의 HTML, CSS, JS 등을 제공
app.use(express.static(path.join(__dirname, 'public')));


// --- MySQL Connection Pool 설정 ---
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// DB 연결 테스트
pool.getConnection()
    .then(connection => {
        console.log("✅ MySQL DB에 성공적으로 연결되었습니다!");
        connection.release();
    })
    .catch(err => {
        console.error("❌ MySQL DB 연결 오류: 환경 변수와 DB 상태를 확인하세요.", err.message);
    });

// --- 파일 서빙 및 기본 라우트 ---

// 메인 페이지 (로그인 폼 포함)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'main.html'));
});

// 회원가입 페이지 GET
app.get('/signup.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'signup.html'));
});

// --- 🔐 사용자 인증 라우트 ---

// 1. 회원가입 처리 (POST /signup 경로로 수정 완료)
app.post('/signup', async (req, res) => {
    const { username: user, email, password } = req.body; 
    const query = 'INSERT INTO users (user, email, password) VALUES (?, ?, ?)';

    try {
        await pool.query(query, [user, email, password]);
        
        // 성공 시 클라이언트에게 메시지를 표시하고 메인 페이지로 리다이렉션
        const successHtml = `
            <script>
                alert("🎉 회원가입이 완료되었습니다! 로그인 페이지로 이동합니다."); 
                window.location.href = "/"; 
            </script>
        `;
        res.status(201).send(successHtml);
        
    } catch (err) {
        // 중복 오류 처리
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).send('<script>alert("이미 존재하는 사용자 이름 또는 이메일입니다."); window.history.back();</script>');
        }
        console.error('회원가입 중 서버 오류:', err);
        return res.status(500).send('<script>alert("회원가입 중 서버 오류가 발생했습니다."); window.history.back();</script>');
    }
});

// 2. 로그인 처리
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    const query = 'SELECT id, user, email FROM users WHERE email = ? AND password = ?';

    try {
        const [rows] = await pool.query(query, [email, password]);
        
        if (rows.length === 0) {
            return res.status(401).json({ success: false, message: '이메일 또는 비밀번호가 일치하지 않습니다.' });
        }
        
        const user = rows[0];
        res.json({ 
            success: true, 
            message: '로그인 성공', 
            user: { 
                id: user.id, // DB의 user ID (기록 저장에 사용)
                username: user.user, 
                email: user.email 
            }
        });

    } catch (err) {
        console.error('로그인 중 서버 오류:', err);
        res.status(500).json({ success: false, message: '로그인 중 서버 오류가 발생했습니다.' });
    }
});

// --- ✍️ 기록 관리 라우트 ---

// 3. 루틴 기록 저장
app.post('/api/log-routine', async (req, res) => {
    const { user_id, activity_name, duration_minutes, log_date } = req.body;
    
    if (!user_id || !activity_name || !duration_minutes) {
        return res.status(400).json({ success: false, message: '필수 루틴 정보가 누락되었습니다.' });
    }

    const dateToLog = log_date || new Date().toISOString().slice(0, 19).replace('T', ' ');
    const query = 'INSERT INTO routines_log (user_id, activity_name, duration_minutes, log_date) VALUES (?, ?, ?, ?)';

    try {
        await pool.query(query, [user_id, activity_name, duration_minutes, dateToLog]);
        res.status(201).json({ success: true, message: '루틴 기록이 성공적으로 저장되었습니다.' });
    } catch (err) {
        console.error('루틴 기록 중 서버 오류:', err);
        if (err.code === 'ER_NO_SUCH_TABLE') {
             return res.status(500).json({ success: false, message: 'DB 테이블(routines_log)이 존재하지 않습니다.' });
        }
        res.status(500).json({ success: false, message: '루틴 기록 중 서버 오류가 발생했습니다.' });
    }
});

// 4. 식단 분석 결과 저장
app.post('/api/log-meal', async (req, res) => {
    const { user_id, meal_type, analysis_result_text, log_date } = req.body; 

    if (!user_id || !meal_type || !analysis_result_text) {
        return res.status(400).json({ success: false, message: '필수 식단 정보가 누락되었습니다.' });
    }
    
    const dateToLog = log_date || new Date().toISOString().slice(0, 19).replace('T', ' ');
    const query = 'INSERT INTO meals_log (user_id, meal_type, analysis_result_text, log_date) VALUES (?, ?, ?, ?)';

    try {
        await pool.query(query, [user_id, meal_type, analysis_result_text, dateToLog]);
        res.status(201).json({ success: true, message: '식단 분석 결과가 성공적으로 저장되었습니다.' });
    } catch (err) {
        console.error('식단 기록 중 서버 오류:', err);
        if (err.code === 'ER_NO_SUCH_TABLE') {
             return res.status(500).json({ success: false, message: 'DB 테이블(meals_log)이 존재하지 않습니다.' });
        }
        res.status(500).json({ success: false, message: '식단 기록 중 서버 오류가 발생했습니다.' });
    }
});


// --- 🍽️ AI 식단 분석 프록시 API ---
app.post('/api/analyze-meal', async (req, res) => {
    const { image, prompt } = req.body;
    
    if (!image || !prompt) {
        return res.status(400).json({ error: '이미지 데이터 또는 프롬프트가 누락되었습니다.' });
    }

    try {
        // Base64 이미지를 GPT-4 Vision 형식에 맞게 변환
        const base64Image = `data:image/jpeg;base64,${image}`; 

        const response = await openai.chat.completions.create({
            model: "gpt-4-vision-preview",
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: prompt },
                        {
                            type: "image_url",
                            image_url: {
                                url: base64Image,
                            },
                        },
                    ],
                },
            ],
            max_tokens: 500,
        });
        
        const analysisText = response.choices[0].message.content;
        res.json({ analysisText });

    } catch (error) {
        console.error('OpenAI API 호출 중 오류 발생:', error);
        res.status(500).json({ 
            error: 'AI 분석 서버 오류가 발생했습니다. 키 및 API 상태를 확인하세요.',
            detail: error.message 
        });
    }
});


// --- 서버 시작 ---
app.listen(port, () => {
    console.log(`🚀 서버가 포트 ${port}에서 실행 중입니다.`);
    console.log(`🌐 프런트엔드 접속 주소: http://localhost:${port}`);
    console.log("📁 정적 파일은 'public' 폴더에서 서빙됩니다.");
});