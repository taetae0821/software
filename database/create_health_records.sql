-- 건강 기록 테이블 생성 (혈압, 혈당)
CREATE TABLE IF NOT EXISTS health_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  routine_id INT,
  routine_name VARCHAR(100),
  systolic INT COMMENT '수축기 혈압',
  diastolic INT COMMENT '이완기 혈압',
  blood_sugar INT COMMENT '혈당',
  recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_date (user_id, recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
