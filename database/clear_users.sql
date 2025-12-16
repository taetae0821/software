-- 모든 사용자 데이터 삭제
USE software;

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE user_points;
TRUNCATE TABLE points_history;
TRUNCATE TABLE routine_completions;
TRUNCATE TABLE user_routines;
TRUNCATE TABLE meal_logs;
TRUNCATE TABLE activity_logs;
TRUNCATE TABLE user_risk_assessments;
TRUNCATE TABLE user_survey_responses;
TRUNCATE TABLE health_profiles;
TRUNCATE TABLE users;

SET FOREIGN_KEY_CHECKS = 1;

SELECT '✅ 모든 사용자 데이터가 삭제되었습니다.' as Result;
