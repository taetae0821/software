USE software;
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO survey_templates (category, question, question_type, options, weight, order_num) VALUES
('생활패턴', '하루 평균 수면 시간은?', 'single_choice', '[{"value": "less_5", "label": "5시간 미만", "score": 3}, {"value": "5_7", "label": "5~7시간", "score": 1}, {"value": "7_9", "label": "7~9시간", "score": 0}, {"value": "more_9", "label": "9시간 이상", "score": 1}]', 2, 1),
('생활패턴', '흡연 여부', 'single_choice', '[{"value": "never", "label": "비흡연", "score": 0}, {"value": "past", "label": "과거 흡연", "score": 1}, {"value": "current", "label": "현재 흡연", "score": 3}]', 3, 2),
('식습관', '야식 섭취 빈도 (주 단위)', 'scale', '{"min": 0, "max": 7, "scoreCalculation": "value >= 3 ? 2 : 0"}', 1, 3),
('식습관', '가공식품 섭취 빈도', 'single_choice', '[{"value": "rarely", "label": "거의 안 먹음", "score": 0}, {"value": "sometimes", "label": "가끔", "score": 1}, {"value": "often", "label": "자주", "score": 2}, {"value": "daily", "label": "매일", "score": 3}]', 2, 4),
('활동량', '주당 운동 빈도', 'single_choice', '[{"value": "none", "label": "거의 안 함", "score": 3}, {"value": "1_2", "label": "주 1~2회", "score": 2}, {"value": "3_4", "label": "주 3~4회", "score": 1}, {"value": "5_plus", "label": "주 5회 이상", "score": 0}]', 3, 5),
('스트레스', '스트레스 수준', 'scale', '{"min": 1, "max": 10, "scoreCalculation": "value >= 7 ? 3 : (value >= 4 ? 1 : 0)"}', 2, 6);
