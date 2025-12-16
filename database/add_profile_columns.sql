-- users 테이블에 프로필 관련 컬럼 추가

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS profile_image VARCHAR(255) DEFAULT NULL COMMENT '프로필 이미지 경로',
ADD COLUMN IF NOT EXISTS profile_banner INT DEFAULT NULL COMMENT '프로필 배너 아이템 ID';

-- 인덱스 추가 (선택적)
CREATE INDEX IF NOT EXISTS idx_profile_banner ON users(profile_banner);

SELECT 'Users 테이블에 프로필 컬럼이 추가되었습니다.' AS message;
