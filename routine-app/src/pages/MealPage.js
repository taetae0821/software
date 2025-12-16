import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { mealAPI } from '../services/api';
import './MealPage.css';

/**
 * MealPage - 식단 분석 및 AI 코치 피드백 화면
 * 식사 사진 업로드 및 칼로리 분석 기능 (실제 OpenAI API 연동)
 */
function MealPage() {
  const navigate = useNavigate();
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [mealType, setMealType] = useState('lunch');

  // 로그인 확인
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('로그인이 필요합니다.');
      navigate('/signup');
    }
  }, [navigate]);

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert('이미지 크기는 10MB 이하여야 합니다.');
        return;
      }

      setSelectedFile(file);
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      alert('식사 사진을 먼저 업로드해주세요!');
      return;
    }

    setIsAnalyzing(true);

    try {
      // 실제 API 호출
      const response = await mealAPI.analyzeMeal(selectedFile, mealType);
      
      if (response.success) {
        // API 응답 형식에 맞게 변환
        const apiData = response.data;
        const transformedAnalysis = {
          calories: apiData.estimatedCalories?.average || 0,
          caloriesMin: apiData.estimatedCalories?.min || 0,
          caloriesMax: apiData.estimatedCalories?.max || 0,
          protein: apiData.nutrients?.protein || 0,
          carbs: apiData.nutrients?.carbs || 0,
          fat: apiData.nutrients?.fat || 0,
          foods: apiData.foods || [],
          confidence: apiData.confidence || '중간',
          portionSize: apiData.portionSize || '추정 불가',
          warnings: apiData.warnings || [],
          disclaimer: apiData.disclaimer || '',
          aiAdvice: apiData.warnings?.join(' ') || '식단 분석이 완료되었습니다.'
        };
        setAnalysis(transformedAnalysis);
      } else {
        throw new Error('분석 실패');
      }

    } catch (error) {
      console.error('❌ 식단 분석 오류:', error);
      console.error('오류 상세:', error.response?.data);
      
      // 구체적인 오류 메시지 표시
      let errorMessage = 'AI 분석 중 오류가 발생했습니다.';
      
      if (error.response) {
        // 서버 응답이 있는 경우
        errorMessage = error.response.data?.message || errorMessage;
        console.error('서버 응답 상태:', error.response.status);
        console.error('서버 응답 데이터:', error.response.data);
        
        if (error.response.status === 401) {
          errorMessage = '로그인이 만료되었습니다. 다시 로그인해주세요.';
          setTimeout(() => navigate('/signup'), 2000);
        } else if (error.response.status === 400) {
          errorMessage = '이미지 형식이 올바르지 않습니다.';
        }
      } else if (error.request) {
        // 요청은 보냈지만 응답이 없는 경우
        console.error('서버 응답 없음:', error.request);
        errorMessage = '서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요.';
      } else {
        // 요청 설정 중 오류
        console.error('요청 설정 오류:', error.message);
        errorMessage = error.message;
      }
      
      alert(`❌ 오류 발생\n\n${errorMessage}\n\n콘솔(F12)에서 상세 정보를 확인하세요.`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setSelectedImage(null);
    setPreviewUrl(null);
    setAnalysis(null);
  };

  return (
    <div className="meal-container">
      {/* 뒤로가기 버튼 */}
      <button className="back-button" onClick={() => navigate('/main')}>
        ← 메인으로 돌아가기
      </button>

      {/* 헤더 */}
      <header className="meal-header">
        <h1>🍽️ 식단 분석 및 AI 코치</h1>
      </header>

      {/* 사진 업로드 패널 */}
      <div className="upload-panel panel">
        <div className="panel-title">사진 업로드</div>

        {/* 식사 타입 선택 */}
        <div className="meal-type-selector">
          <label>식사 시간:</label>
          <select value={mealType} onChange={(e) => setMealType(e.target.value)}>
            <option value="breakfast">아침</option>
            <option value="lunch">점심</option>
            <option value="dinner">저녁</option>
            <option value="snack">간식</option>
          </select>
        </div>
        
        {!previewUrl ? (
          <div className="upload-area">
            <input
              type="file"
              id="meal-photo"
              accept="image/*"
              onChange={handleImageSelect}
              style={{ display: 'none' }}
            />
            <label htmlFor="meal-photo" className="upload-label">
              <div className="upload-icon">📷</div>
              <p>여기를 클릭하여 식사 사진을 업로드하세요</p>
              <p className="upload-hint">JPG, PNG 파일만 가능 (최대 10MB)</p>
            </label>
          </div>
        ) : (
          <div className="preview-area">
            <img src={previewUrl} alt="식사 미리보기" className="preview-image" />
            <button className="reset-image-btn" onClick={handleReset}>
              🗑️ 다시 선택
            </button>
          </div>
        )}

        <button
          className="analyze-btn"
          onClick={handleAnalyze}
          disabled={!selectedFile || isAnalyzing}
        >
          {isAnalyzing ? '분석 중...' : '🔍 음식 분석하기'}
        </button>
      </div>

      {/* 분석 결과 패널 */}
      {analysis && (
        <>
          {/* 면책 조항 */}
          {analysis.disclaimer && (
            <div className="disclaimer-box">
              ⚠️ {analysis.disclaimer}
            </div>
          )}

          <div className="analysis-panel panel">
            <div className="panel-title">AI 분석 결과</div>
            
            {/* 칼로리 정보 */}
            <div className="calorie-info">
              <div className="calorie-main">
                <div className="calorie-value">{analysis.calories}</div>
                <div className="calorie-unit">kcal</div>
              </div>
              <div className="calorie-range">
                ({analysis.caloriesMin} ~ {analysis.caloriesMax} kcal 범위)
              </div>
              <div className="confidence-badge">
                신뢰도: {analysis.confidence}
              </div>
            </div>

            {/* 영양 성분 */}
            <div className="nutrition-grid">
              <div className="nutrition-item">
                <div className="nutrition-label">단백질</div>
                <div className="nutrition-value">{analysis.protein}g</div>
              </div>
              <div className="nutrition-item">
                <div className="nutrition-label">탄수화물</div>
                <div className="nutrition-value">{analysis.carbs}g</div>
              </div>
              <div className="nutrition-item">
                <div className="nutrition-label">지방</div>
                <div className="nutrition-value">{analysis.fat}g</div>
              </div>
            </div>

            {/* 인식된 음식 */}
            <div className="detected-foods">
              <h3>인식된 음식</h3>
              <ul>
                {analysis.foods.map((food, index) => (
                  <li key={index}>✓ {food}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* AI 코치 피드백 */}
          <div className="ai-feedback-panel panel">
            <div className="ai-avatar">🤖</div>
            <div className="ai-feedback">
              <h3>AI 코치 피드백</h3>
              <p>{analysis.aiAdvice}</p>
            </div>
          </div>

          {/* 저장 버튼 */}
          <button className="save-btn" onClick={() => {
            alert('식단 기록이 저장되었습니다! 🎯 포인트 +5 획득!');
            navigate('/main');
          }}>
            💾 식단 기록 저장
          </button>
        </>
      )}

      {/* 오늘의 식단 기록 */}
      <div className="meal-history panel">
        <div className="panel-title">오늘의 식단 기록</div>
        <div className="meal-record">
          <div className="meal-time">
            <div className="meal-icon">🌅</div>
            <div className="meal-info">
              <div className="meal-name">아침</div>
              <div className="meal-cal">450 kcal</div>
            </div>
          </div>
          <div className="meal-time">
            <div className="meal-icon">☀️</div>
            <div className="meal-info">
              <div className="meal-name">점심</div>
              <div className="meal-cal">750 kcal</div>
            </div>
          </div>
          <div className="meal-time empty">
            <div className="meal-icon">🌙</div>
            <div className="meal-info">
              <div className="meal-name">저녁</div>
              <div className="meal-cal">- kcal</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MealPage;
