import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './SurveyPage.css';

/**
 * SurveyPage - 신규 회원 건강 설문조사
 * 사용자의 건강 상태를 평가하여 맞춤형 루틴 난이도를 결정
 */
function SurveyPage() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [diseases, setDiseases] = useState({
    hypertension: false,
    diabetes: false,
    hyperlipidemia: false,
    heartDisease: false,
    stroke: false,
    other: ''
  });

  const questions = [
    {
      id: 1,
      question: '현재 건강 상태를 어떻게 평가하시나요?',
      options: [
        { value: 5, label: '매우 나쁨 - 만성질환이 여러 개 있음' },
        { value: 4, label: '나쁨 - 만성질환이 하나 있음' },
        { value: 3, label: '보통 - 가끔 불편함' },
        { value: 2, label: '좋음 - 대체로 건강함' },
        { value: 1, label: '매우 좋음 - 아주 건강함' }
      ]
    },
    {
      id: 2,
      question: '고혈압, 당뇨, 고지혈증 진단을 받으셨나요?',
      options: [
        { value: 5, label: '3가지 모두 있음' },
        { value: 4, label: '2가지 있음' },
        { value: 3, label: '1가지 있음' },
        { value: 2, label: '의심 증상 있음' },
        { value: 1, label: '없음' }
      ]
    },
    {
      id: 3,
      question: '하루 평균 운동 시간은?',
      options: [
        { value: 5, label: '거의 안 함 (0분)' },
        { value: 4, label: '10분 미만' },
        { value: 3, label: '10-30분' },
        { value: 2, label: '30분-1시간' },
        { value: 1, label: '1시간 이상' }
      ]
    },
    {
      id: 4,
      question: '식사는 규칙적으로 하시나요?',
      options: [
        { value: 5, label: '매우 불규칙 - 하루 1끼 이하' },
        { value: 4, label: '불규칙 - 거르는 경우 많음' },
        { value: 3, label: '보통 - 가끔 거름' },
        { value: 2, label: '규칙적 - 거의 3끼' },
        { value: 1, label: '매우 규칙적 - 정해진 시간에 3끼' }
      ]
    },
    {
      id: 5,
      question: '하루 평균 수면 시간은?',
      options: [
        { value: 5, label: '4시간 이하' },
        { value: 4, label: '4-5시간' },
        { value: 3, label: '5-6시간' },
        { value: 2, label: '6-7시간' },
        { value: 1, label: '7-8시간 이상' }
      ]
    },
    {
      id: 6,
      question: '스트레스 수준은 어느 정도인가요?',
      options: [
        { value: 5, label: '매우 높음 - 일상생활 힘듦' },
        { value: 4, label: '높음 - 자주 스트레스 받음' },
        { value: 3, label: '보통 - 가끔 스트레스' },
        { value: 2, label: '낮음 - 잘 관리됨' },
        { value: 1, label: '매우 낮음 - 거의 없음' }
      ]
    }
  ];

  const handleAnswer = (value) => {
    setAnswers({
      ...answers,
      [questions[currentStep].id]: value
    });
  };

  const handleNext = () => {
    // 질문 단계에서는 답변 체크
    if (currentStep < questions.length && !answers[questions[currentStep].id]) {
      alert('답변을 선택해주세요.');
      return;
    }

    if (currentStep < questions.length) {
      // 마지막 질문 다음에 질병 선택 화면으로
      setCurrentStep(currentStep + 1);
    } else {
      // 질병 선택 화면에서 제출
      submitSurvey();
    }
  };

  const handleDiseaseChange = (disease) => {
    setDiseases({
      ...diseases,
      [disease]: !diseases[disease]
    });
  };

  const handleOtherDiseaseChange = (e) => {
    setDiseases({
      ...diseases,
      other: e.target.value
    });
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const submitSurvey = async () => {
    // 위험 점수 계산 (질문당 1-5점, 총 6-30점)
    const riskScore = Object.values(answers).reduce((sum, val) => sum + val, 0);
    
    // 건강 점수로 변환 (0-100점, 높을수록 위험, 낮을수록 건강)
    const healthScore = Math.round(((riskScore - 6) / 24) * 100);
    
    // 난이도 결정 (건강 점수가 높을수록 건강이 나쁨 -> 쉬운 난이도)
    let difficulty;
    if (healthScore >= 60) {
      difficulty = 'easy'; // 건강 점수 높음(위험) = 가벼운 운동 필요
      alert('🏥 건강 상태 평가 완료!\n\n💯 위험 점수: ' + healthScore + '/100\n📊 난이도: 초급 (가벼운 루틴)\n\n천천히 건강을 개선해나가세요! 무리하지 마세요.');
    } else if (healthScore >= 40) {
      difficulty = 'medium'; // 건강 점수 보통
      alert('🏥 건강 상태 평가 완료!\n\n💯 위험 점수: ' + healthScore + '/100\n📊 난이도: 중급 (균형잡힌 루틴)\n\n꾸준히 실천하면 더 건강해질 거예요!');
    } else if (healthScore >= 20) {
      difficulty = 'hard'; // 건강 점수 좋음
      alert('🏥 건강 상태 평가 완료!\n\n💯 위험 점수: ' + healthScore + '/100\n📊 난이도: 고급 (적극적인 루틴)\n\n더 적극적인 운동으로 건강을 유지하세요!');
    } else {
      difficulty = 'expert'; // 건강 점수 우수(위험 낮음)
      alert('🏥 건강 상태 평가 완료!\n\n💯 위험 점수: ' + healthScore + '/100\n📊 난이도: 전문가 (도전적인 루틴)\n\n훌륭합니다! 현재 상태를 유지하세요!');
    }

    // 서버에 설문 결과 및 질병 정보 전송
    try {
      const token = localStorage.getItem('token');
      
      // 질병 정보도 함께 전송
      const response = await fetch('/api/survey/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          responses: Object.keys(answers).map((key) => ({
            questionId: parseInt(key),
            answer: answers[key]
          })),
          totalScore: riskScore,
          difficulty,
          diseases: diseases
        })
      });

      if (response.ok) {
        localStorage.setItem('surveyCompleted', 'true');
        localStorage.setItem('routineDifficulty', difficulty);
        navigate('/main');
      } else {
        alert('설문 제출에 실패했습니다.');
      }
    } catch (error) {
      console.error('설문 제출 오류:', error);
      // 에러가 나도 일단 진행
      localStorage.setItem('surveyCompleted', 'true');
      localStorage.setItem('routineDifficulty', difficulty);
      navigate('/main');
    }
  };

  const totalSteps = questions.length + 1; // 질문 + 질병 선택
  const progress = ((currentStep + 1) / totalSteps) * 100;

  return (
    <div className="survey-container">
      <div className="survey-box">
        <div className="survey-header">
          <h1>🏥 건강 상태 평가</h1>
          <p>맞춤형 루틴을 위한 간단한 설문입니다</p>
        </div>

        {/* 진행률 바 */}
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }}></div>
        </div>
        <div className="progress-text">
          {currentStep < questions.length 
            ? `질문 ${currentStep + 1} / ${questions.length}` 
            : '질병 정보 입력'}
        </div>

        {/* 질문 또는 질병 선택 화면 */}
        {currentStep < questions.length ? (
          <div className="question-section">
            <h2 className="question-title">{questions[currentStep].question}</h2>
            
            <div className="options-list">
              {questions[currentStep].options.map((option) => (
                <button
                  key={option.value}
                  className={`option-btn ${answers[questions[currentStep].id] === option.value ? 'selected' : ''}`}
                  onClick={() => handleAnswer(option.value)}
                >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        ) : (
          /* 질병 선택 화면 */
          <div className="disease-section">
            <h2 className="question-title">🏥 진단받은 질환이 있으신가요?</h2>
            <p className="disease-description">해당하는 질환을 모두 선택해주세요 (선택사항)</p>
            
            <div className="disease-checkboxes">
              <label className="disease-checkbox">
                <input
                  type="checkbox"
                  checked={diseases.hypertension}
                  onChange={() => handleDiseaseChange('hypertension')}
                />
                <span>고혈압</span>
              </label>
              
              <label className="disease-checkbox">
                <input
                  type="checkbox"
                  checked={diseases.diabetes}
                  onChange={() => handleDiseaseChange('diabetes')}
                />
                <span>당뇨병</span>
              </label>
              
              <label className="disease-checkbox">
                <input
                  type="checkbox"
                  checked={diseases.hyperlipidemia}
                  onChange={() => handleDiseaseChange('hyperlipidemia')}
                />
                <span>고지혈증</span>
              </label>
              
              <label className="disease-checkbox">
                <input
                  type="checkbox"
                  checked={diseases.heartDisease}
                  onChange={() => handleDiseaseChange('heartDisease')}
                />
                <span>심장질환</span>
              </label>
              
              <label className="disease-checkbox">
                <input
                  type="checkbox"
                  checked={diseases.stroke}
                  onChange={() => handleDiseaseChange('stroke')}
                />
                <span>뇌졸중 이력</span>
              </label>
              
              <div className="other-disease">
                <label>기타 질환:</label>
                <input
                  type="text"
                  placeholder="예: 천식, 관절염 등"
                  value={diseases.other}
                  onChange={handleOtherDiseaseChange}
                />
              </div>
            </div>
            
            <p className="disease-note">💡 질병 정보는 맞춤 루틴 생성에만 사용됩니다</p>
          </div>
        )}

        {/* 네비게이션 버튼 */}
        <div className="survey-navigation">
          {currentStep > 0 && (
            <button className="nav-btn prev-btn" onClick={handlePrev}>
              ← 이전
            </button>
          )}
          <button 
            className="nav-btn next-btn" 
            onClick={handleNext}
            disabled={currentStep < questions.length && !answers[questions[currentStep].id]}
          >
            {currentStep === questions.length ? '제출 완료' : '다음 →'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SurveyPage;
