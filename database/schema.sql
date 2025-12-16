-- 생활습관병 예방 헬스케어 앱 데이터베이스 스키마
-- MySQL 전용

-- 사용자 테이블
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL,
  age INT,
  gender VARCHAR(10),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 건강 프로필
CREATE TABLE IF NOT EXISTS health_profiles (
  user_id INT PRIMARY KEY,
  height DECIMAL(5,2),
  weight DECIMAL(5,2),
  chronic_conditions JSON,
  medications JSON,
  allergies JSON,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 설문 템플릿
CREATE TABLE IF NOT EXISTS survey_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(50) NOT NULL,
  question TEXT NOT NULL,
  question_type VARCHAR(20) NOT NULL,
  options JSON,
  weight INT DEFAULT 1,
  order_num INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 사용자 설문 응답
CREATE TABLE IF NOT EXISTS user_survey_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  question_id INT,
  answer JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES survey_templates(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 위험도 평가 결과
CREATE TABLE IF NOT EXISTS user_risk_assessments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  risk_level VARCHAR(20) NOT NULL,
  risk_score INT NOT NULL,
  categories JSON,
  ai_recommendations TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 활동 로그
CREATE TABLE IF NOT EXISTS activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  date DATE NOT NULL,
  steps INT DEFAULT 0,
  distance DECIMAL(10,2),
  calories_burned INT,
  active_minutes INT,
  gps_route JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user_date (user_id, date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 식단 로그
CREATE TABLE IF NOT EXISTS meal_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  image_url VARCHAR(500),
  ai_analysis JSON,
  meal_type VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 사용자 루틴
CREATE TABLE IF NOT EXISTS user_routines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  routine_data JSON NOT NULL,
  is_active BOOLEAN DEFAULT true,
  is_custom BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 루틴 완료 기록
CREATE TABLE IF NOT EXISTS routine_completions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  routine_id INT,
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  duration_seconds INT,
  feedback TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (routine_id) REFERENCES user_routines(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 포인트 히스토리
CREATE TABLE IF NOT EXISTS points_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  points INT NOT NULL,
  action_type VARCHAR(50) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 사용자 포인트 및 레벨
CREATE TABLE IF NOT EXISTS user_points (
  user_id INT PRIMARY KEY,
  total_points INT DEFAULT 0,
  level INT DEFAULT 1,
  badges JSON,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 인덱스 생성
CREATE INDEX idx_activity_logs_user_date ON activity_logs(user_id, date);
CREATE INDEX idx_meal_logs_user_date ON meal_logs(user_id, created_at);
CREATE INDEX idx_routine_completions_user ON routine_completions(user_id, completed_at);
CREATE INDEX idx_points_history_user ON points_history(user_id, created_at);

-- 설문 템플릿 샘플 데이터 삽입
INSERT INTO survey_templates (category, question, question_type, options, weight, order_num) VALUES
('생활패턴', '하루 평균 수면 시간은?', 'single_choice', '[
  {"value": "less_5", "label": "5시간 미만", "score": 3},
  {"value": "5_7", "label": "5~7시간", "score": 1},
  {"value": "7_9", "label": "7~9시간", "score": 0},
  {"value": "more_9", "label": "9시간 이상", "score": 1}
]', 2, 1),

('생활패턴', '흡연 여부', 'single_choice', '[
  {"value": "never", "label": "비흡연", "score": 0},
  {"value": "past", "label": "과거 흡연", "score": 1},
  {"value": "current", "label": "현재 흡연", "score": 3}
]', 3, 2),

('식습관', '야식 섭취 빈도 (주 단위)', 'scale', '{"min": 0, "max": 7, "scoreCalculation": "value >= 3 ? 2 : 0"}', 1, 3),

('식습관', '가공식품 섭취 빈도', 'single_choice', '[
  {"value": "rarely", "label": "거의 안 먹음", "score": 0},
  {"value": "sometimes", "label": "가끔", "score": 1},
  {"value": "often", "label": "자주", "score": 2},
  {"value": "daily", "label": "매일", "score": 3}
]', 2, 4),

('활동량', '주당 운동 빈도', 'single_choice', '[
  {"value": "none", "label": "거의 안 함", "score": 3},
  {"value": "1_2", "label": "주 1~2회", "score": 2},
  {"value": "3_4", "label": "주 3~4회", "score": 1},
  {"value": "5_plus", "label": "주 5회 이상", "score": 0}
]', 3, 5),

('스트레스', '스트레스 수준', 'scale', '{"min": 1, "max": 10, "scoreCalculation": "value >= 7 ? 3 : (value >= 4 ? 1 : 0)"}', 2, 6);
