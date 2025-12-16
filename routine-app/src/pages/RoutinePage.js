import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './RoutinePage.css';

/**
 * RoutinePage - 하루 생활습관병 예방 루틴 체크리스트
 * 시간대별 루틴을 자동으로 체크
 */
function RoutinePage() {
  const navigate = useNavigate();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [routineSteps, setRoutineSteps] = useState([]);
  const [completedSteps, setCompletedSteps] = useState({});
  const [loading, setLoading] = useState(true);
  const [showHealthModal, setShowHealthModal] = useState(false);
  const [currentHealthRoutine, setCurrentHealthRoutine] = useState(null);
  const [healthData, setHealthData] = useState({
    systolic: '',
    diastolic: '',
    bloodSugar: ''
  });

  // 로그인 확인
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('로그인이 필요합니다.');
      navigate('/main');
    }
  }, [navigate]);

  // 실시간 시계 업데이트
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // 1분마다 업데이트
    return () => clearInterval(timer);
  }, []);

  // AI가 생성한 맞춤 루틴 불러오기
  useEffect(() => {
    const fetchRoutines = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('/api/routines/my', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          if (data.success && data.routines && data.routines.length > 0) {
            // AI 생성 루틴 사용
            setRoutineSteps(data.routines);
            setLoading(false);
            return;
          }
        }
      } catch (error) {
        console.error('루틴 불러오기 실패:', error);
      }

      // AI 루틴이 없으면 기본 루틴 사용
      const steps = [
      {
        id: 1,
        name: '아침 혈압/혈당 체크',
        timeStart: '07:00',
        timeEnd: '09:00',
        description: '기상 후 혈압과 혈당을 측정하고 기록합니다',
        emoji: '🩺',
        category: 'morning'
      },
      {
        id: 2,
        name: '아침 식사',
        timeStart: '07:30',
        timeEnd: '09:30',
        description: '영양가 있는 아침 식사를 챙겨 먹습니다',
        emoji: '🍳',
        category: 'morning'
      },
      {
        id: 3,
        name: '오전 물 섭취',
        timeStart: '10:00',
        timeEnd: '12:00',
        description: '물 2잔 이상 마시기',
        emoji: '💧',
        category: 'morning'
      },
      {
        id: 4,
        name: '점심 식사',
        timeStart: '12:00',
        timeEnd: '14:00',
        description: '균형잡힌 점심 식사 (채소 포함)',
        emoji: '🍽️',
        category: 'afternoon'
      },
      {
        id: 5,
        name: '점심 후 산책',
        timeStart: '13:00',
        timeEnd: '15:00',
        description: '10-15분 가볍게 걷기',
        emoji: '🚶',
        category: 'afternoon'
      },
      {
        id: 6,
        name: '오후 혈압 체크',
        timeStart: '15:00',
        timeEnd: '17:00',
        description: '오후 혈압 측정 및 기록',
        emoji: '🩺',
        category: 'afternoon'
      },
      {
        id: 7,
        name: '저녁 운동',
        timeStart: '17:00',
        timeEnd: '19:00',
        description: '30분 이상 유산소 운동 (걷기, 자전거 등)',
        emoji: '🏃',
        category: 'evening'
      },
      {
        id: 8,
        name: '저녁 식사',
        timeStart: '18:00',
        timeEnd: '20:00',
        description: '가벼운 저녁 식사 (과식 주의)',
        emoji: '🥗',
        category: 'evening'
      },
      {
        id: 9,
        name: '취침 전 루틴',
        timeStart: '21:00',
        timeEnd: '23:00',
        description: '스트레칭, 명상 또는 가벼운 독서',
        emoji: '🧘',
        category: 'evening'
      },
      {
        id: 10,
        name: '숙면',
        timeStart: '22:00',
        timeEnd: '07:00',
        description: '7-8시간 충분한 수면',
        emoji: '😴',
        category: 'night'
      }
    ];
    setRoutineSteps(steps);
    setLoading(false);

    // 로컬 스토리지에서 완료 상태 불러오기
    const saved = localStorage.getItem('routineCompleted_' + new Date().toDateString());
    if (saved) {
      setCompletedSteps(JSON.parse(saved));
    }
  };

  fetchRoutines();
}, []);

  // 수동 루틴 완료 처리
  const handleRoutineComplete = (stepId) => {
    const newCompleted = { ...completedSteps, [stepId]: !completedSteps[stepId] };
    setCompletedSteps(newCompleted);
    localStorage.setItem('routineCompleted_' + new Date().toDateString(), JSON.stringify(newCompleted));
  };

  // 현재 진행 중인 루틴 찾기
  const getCurrentRoutine = () => {
    const hour = currentTime.getHours();
    const minute = currentTime.getMinutes();
    const currentTimeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

    return routineSteps.find(step => 
      currentTimeStr >= step.timeStart && currentTimeStr < step.timeEnd
    );
  };

  // 완료율 계산
  const completionRate = routineSteps.length > 0 
    ? Math.floor((Object.keys(completedSteps).length / routineSteps.length) * 100)
    : 0;

  // 카테고리별 분류
  const morningRoutines = routineSteps.filter(s => s.category === 'morning');
  const afternoonRoutines = routineSteps.filter(s => s.category === 'afternoon');
  const eveningRoutines = routineSteps.filter(s => s.category === 'evening');
  const nightRoutines = routineSteps.filter(s => s.category === 'night');

  const currentRoutine = getCurrentRoutine();

  // 혈압/혈당 체크 루틴 클릭 핸들러
  const handleHealthCheckClick = (step) => {
    if (step.name.includes('혈압') || step.name.includes('혈당')) {
      setCurrentHealthRoutine(step);
      setShowHealthModal(true);
    }
  };

  // 혈압/혈당 데이터 저장
  const saveHealthData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/health/record', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          routineId: currentHealthRoutine.id,
          routineName: currentHealthRoutine.name,
          systolic: healthData.systolic ? parseInt(healthData.systolic) : null,
          diastolic: healthData.diastolic ? parseInt(healthData.diastolic) : null,
          bloodSugar: healthData.bloodSugar ? parseInt(healthData.bloodSugar) : null,
          recordedAt: new Date().toISOString()
        })
      });

      if (response.ok) {
        const result = await response.json();
        
        // 루틴 완료 처리
        const newCompleted = { ...completedSteps, [currentHealthRoutine.id]: true };
        setCompletedSteps(newCompleted);
        localStorage.setItem('routineCompleted_' + new Date().toDateString(), JSON.stringify(newCompleted));
        
        // 서버에서 받은 분석 메시지 표시
        alert(result.message || '기록이 저장되었습니다!');
        setShowHealthModal(false);
        setHealthData({ systolic: '', diastolic: '', bloodSugar: '' });
      } else {
        const errorData = await response.json();
        alert('기록 저장 실패: ' + (errorData.message || '알 수 없는 오류'));
      }
    } catch (error) {
      console.error('기록 저장 오류:', error);
      alert('기록 저장 중 오류가 발생했습니다.');
    }
  };

  const renderRoutineCategory = (title, routines, emoji) => (
    <div className="routine-category panel">
      <div className="category-title">
        {emoji} {title}
      </div>
      {routines.map(step => (
        <div 
          key={step.id} 
          className={`routine-item ${completedSteps[step.id] ? 'completed' : ''} ${currentRoutine?.id === step.id ? 'current' : ''}`}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <div className="routine-checkbox">
              {completedSteps[step.id] ? '✅' : '⭕'}
            </div>
            <div className="routine-content">
              <div className="routine-name">
                {step.emoji} {step.name}
                {(step.name.includes('혈압') || step.name.includes('혈당')) && !completedSteps[step.id] && ' 📝'}
              </div>
              <div className="routine-time">
                {step.timeStart} - {step.timeEnd}
              </div>
              <div className="routine-description">
                {step.description}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '5px', marginLeft: '10px' }}>
            {(step.name.includes('혈압') || step.name.includes('혈당')) && !completedSteps[step.id] ? (
              <button 
                onClick={() => handleHealthCheckClick(step)}
                style={{
                  background: '#4CAF50',
                  color: 'white',
                  border: 'none',
                  padding: '8px 12px',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  whiteSpace: 'nowrap'
                }}
              >
                수치입력
              </button>
            ) : (
              <button 
                onClick={() => handleRoutineComplete(step.id)}
                style={{
                  background: completedSteps[step.id] ? '#f44336' : '#2196F3',
                  color: 'white',
                  border: 'none',
                  padding: '8px 12px',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  whiteSpace: 'nowrap'
                }}
              >
                {completedSteps[step.id] ? '취소' : '완료'}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="routine-container">
      {/* 뒤로가기 버튼 */}
      <button className="back-button" onClick={() => navigate('/main')}>
        ← 메인으로 돌아가기
      </button>

      {/* 헤더 */}
      <header className="routine-header">
        <h1>🏥 오늘의 건강 루틴</h1>
        <p>{currentTime.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}</p>
      </header>

      {/* 진행 상황 */}
      <div className="progress-panel panel">
        <div className="progress-title">오늘의 달성률</div>
        <div className="progress-bar-large">
          <div className="progress-fill-large" style={{ width: `${completionRate}%` }}></div>
        </div>
        <div className="progress-stats">
          <span className="progress-percent">{completionRate}%</span>
          <span className="progress-count">
            {Object.keys(completedSteps).length} / {routineSteps.length} 완료
          </span>
        </div>
      </div>

      {/* 현재 진행 중인 루틴 */}
      {currentRoutine && (
        <div className="current-routine-alert panel">
          <div className="alert-icon">⏰</div>
          <div className="alert-content">
            <div className="alert-title">지금 할 시간이에요!</div>
            <div className="alert-routine">
              {currentRoutine.emoji} {currentRoutine.name}
            </div>
            <div className="alert-description">{currentRoutine.description}</div>
          </div>
        </div>
      )}

      {/* 시간대별 루틴 */}
      {renderRoutineCategory('아침 루틴', morningRoutines, '🌅')}
      {renderRoutineCategory('오후 루틴', afternoonRoutines, '☀️')}
      {renderRoutineCategory('저녁 루틴', eveningRoutines, '🌆')}
      {renderRoutineCategory('취침 루틴', nightRoutines, '🌙')}

      {/* 안내 메시지 */}
      <div className="info-panel panel">
        <div className="info-icon">💡</div>
        <div className="info-content">
          <h3>자동 체크 시스템</h3>
          <p>각 루틴은 지정된 시간이 지나면 자동으로 완료 처리됩니다.</p>
          <p>시간을 지켜 실천하는 것이 생활습관병 예방의 핵심입니다!</p>
        </div>
      </div>

      {/* 혈압/혈당 입력 모달 */}
      {showHealthModal && (
        <div className="modal-overlay" onClick={() => setShowHealthModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>🩺 {currentHealthRoutine?.name}</h2>
            <p className="modal-description">측정한 수치를 입력해주세요</p>

            {currentHealthRoutine?.name.includes('혈압') && (
              <div className="health-input-group">
                <label>혈압 (mmHg)</label>
                <div className="blood-pressure-inputs">
                  <input
                    type="number"
                    placeholder="수축기 (예: 120)"
                    value={healthData.systolic}
                    onChange={(e) => setHealthData({...healthData, systolic: e.target.value})}
                    className="health-input"
                  />
                  <span className="input-separator">/</span>
                  <input
                    type="number"
                    placeholder="이완기 (예: 80)"
                    value={healthData.diastolic}
                    onChange={(e) => setHealthData({...healthData, diastolic: e.target.value})}
                    className="health-input"
                  />
                </div>
              </div>
            )}

            {currentHealthRoutine?.name.includes('혈당') && (
              <div className="health-input-group">
                <label>혈당 (mg/dL)</label>
                <input
                  type="number"
                  placeholder="예: 100"
                  value={healthData.bloodSugar}
                  onChange={(e) => setHealthData({...healthData, bloodSugar: e.target.value})}
                  className="health-input"
                />
              </div>
            )}

            <div className="modal-buttons">
              <button 
                className="btn-cancel" 
                onClick={() => {
                  setShowHealthModal(false);
                  setHealthData({ systolic: '', diastolic: '', bloodSugar: '' });
                }}
              >
                취소
              </button>
              <button 
                className="btn-save" 
                onClick={saveHealthData}
                disabled={
                  (currentHealthRoutine?.name.includes('혈압') && (!healthData.systolic || !healthData.diastolic)) ||
                  (currentHealthRoutine?.name.includes('혈당') && !healthData.bloodSugar)
                }
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RoutinePage;
