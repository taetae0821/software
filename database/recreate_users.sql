-- software 데이터베이스 선택
USE software;

-- users 테이블 재생성
DROP TABLE IF EXISTS user_points;
DROP TABLE IF EXISTS points_history;
DROP TABLE IF EXISTS routine_completions;
DROP TABLE IF EXISTS user_routines;
DROP TABLE IF EXISTS meal_logs;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS user_risk_assessments;
DROP TABLE IF EXISTS user_survey_responses;
DROP TABLE IF EXISTS health_profiles;
DROP TABLE IF EXISTS users;

-- 사용자 테이블
CREATE TABLE users (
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
CREATE TABLE health_profiles (
  user_id INT PRIMARY KEY,
  height DECIMAL(5,2),
  weight DECIMAL(5,2),
  chronic_conditions JSON,
  medications JSON,
  allergies JSON,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 사용자 설문 응답
CREATE TABLE user_survey_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  question_id INT,
  answer JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 위험도 평가
CREATE TABLE user_risk_assessments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  assessment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  risk_score INT,
  risk_level VARCHAR(20),
  recommendations JSON,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 활동 로그
CREATE TABLE activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  date DATE NOT NULL,
  steps INT DEFAULT 0,
  distance_km DECIMAL(5,2) DEFAULT 0,
  calories_burned INT DEFAULT 0,
  active_minutes INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY user_date (user_id, date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 식사 로그
CREATE TABLE meal_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  meal_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  meal_type VARCHAR(20),
  image_path VARCHAR(500),
  description TEXT,
  calories INT,
  nutrition JSON,
  ai_analysis JSON,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 사용자 루틴
CREATE TABLE user_routines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  routine_name VARCHAR(100) NOT NULL,
  routine_type VARCHAR(50),
  scheduled_time TIME,
  duration_minutes INT,
  difficulty_level VARCHAR(20),
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 루틴 완료 기록
CREATE TABLE routine_completions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  routine_id INT,
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  duration_minutes INT,
  notes TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (routine_id) REFERENCES user_routines(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 포인트 이력
CREATE TABLE points_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  points INT NOT NULL,
  reason VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 사용자 포인트
CREATE TABLE user_points (
  user_id INT PRIMARY KEY,
  total_points INT DEFAULT 0,
  level INT DEFAULT 1,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
