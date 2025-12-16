import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './MainPage.css';

/**
 * MainPage - main.html과 동일한 메인 페이지
 */
function MainPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [steps, setSteps] = useState(0);
  const [points, setPoints] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [routines, setRoutines] = useState([]);
  const [gpsEnabled, setGpsEnabled] = useState(() => {
    return localStorage.getItem('gpsEnabled') === 'true';
  });
  const [lastPosition, setLastPosition] = useState(null);
  const [showGpsPopup, setShowGpsPopup] = useState(false);
  const [attendanceChecked, setAttendanceChecked] = useState(false);
  const [showAttendancePopup, setShowAttendancePopup] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [profileBanner, setProfileBanner] = useState(null);
  const [lastUpdateDate, setLastUpdateDate] = useState(new Date().toDateString());

  // 로그인 확인 및 오늘의 걸음수 불러오기
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (token && userData) {
      setUser(JSON.parse(userData));
      loadTodaySteps();
      
      // GPS 권한 체크 및 팝업 표시
      const gpsEnabled = localStorage.getItem('gpsEnabled');
      
      // GPS가 활성화되어 있으면 바로 활성화
      if (gpsEnabled === 'true') {
        setGpsEnabled(true);
      } else {
        // GPS가 비활성화 상태면 항상 팝업 표시
        setTimeout(() => setShowGpsPopup(true), 1000);
      }
    } else {
      navigate('/signup');
    }
  }, [navigate]);

  // 오늘의 걸음수 불러오기
  const loadTodaySteps = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/steps/today', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setSteps(data.steps);
        setPoints(Math.floor(data.steps / 100));
      }
    } catch (error) {
      console.error('걸음수 불러오기 실패:', error);
    }
  };

  // 실시간 시간 업데이트 및 자정 체크
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      
      // 날짜가 바뀌었는지 체크 (자정)
      const currentDate = now.toDateString();
      if (currentDate !== lastUpdateDate) {
        console.log('날짜가 바뀌었습니다. 걸음수를 초기화합니다.');
        setSteps(0);
        setPoints(0);
        setLastUpdateDate(currentDate);
        loadTodaySteps(); // 새로운 날짜의 걸음수 불러오기
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lastUpdateDate]);

  // GPS 위치 추적으로 걸음 수 계산
  useEffect(() => {
    if (!gpsEnabled) return;

    let watchId;
    
    if ('geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          const currentPos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };

          if (lastPosition) {
            // 두 지점 간 거리 계산 (Haversine formula)
            const R = 6371e3; // 지구 반지름 (미터)
            const φ1 = lastPosition.lat * Math.PI / 180;
            const φ2 = currentPos.lat * Math.PI / 180;
            const Δφ = (currentPos.lat - lastPosition.lat) * Math.PI / 180;
            const Δλ = (currentPos.lng - lastPosition.lng) * Math.PI / 180;

            const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
                      Math.cos(φ1) * Math.cos(φ2) *
                      Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
            const distance = R * c; // 미터

            // 거리를 걸음 수로 변환 (평균 보폭 약 0.7m)
            const newSteps = Math.floor(distance / 0.7);
            
            if (newSteps > 0 && newSteps < 100) { // 비정상적인 큰 값 필터링
              setSteps(prev => {
                const total = prev + newSteps;
                setPoints(Math.floor(total / 100)); // 100보당 1포인트
                
                // DB에 걸음수 업데이트
                updateStepsToServer(total);
                
                return total;
              });
            }
          }

          setLastPosition(currentPos);
        },
        (error) => {
          console.error('GPS 오류:', error);
          let errorMsg = 'GPS 추적 중 오류가 발생했습니다.';
          if (error.code === 1) {
            errorMsg = 'GPS 권한이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용해주세요.';
          } else if (error.code === 2) {
            errorMsg = 'GPS 신호를 찾을 수 없습니다. 위치 서비스가 켜져있는지 확인해주세요.';
          } else if (error.code === 3) {
            errorMsg = 'GPS 응답 시간이 초과되었습니다. 다시 시도해주세요.';
          }
          // 한 번만 알림 표시
          if (!sessionStorage.getItem('gpsErrorShown')) {
            alert(errorMsg);
            sessionStorage.setItem('gpsErrorShown', 'true');
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 5000
        }
      );
    }

    return () => {
      if (watchId) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [gpsEnabled, lastPosition]);

  // 서버에 걸음수 업데이트
  const updateStepsToServer = async (newSteps) => {
    try {
      const token = localStorage.getItem('token');
      await fetch('http://localhost:3000/api/steps/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ steps: newSteps })
      });
    } catch (error) {
      console.error('걸음수 업데이트 실패:', error);
    }
  };

  // GPS 허용 요청
  const handleAllowGPS = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => {
          setGpsEnabled(true);
          setShowGpsPopup(false);
          localStorage.setItem('gpsEnabled', 'true');
          alert('📍 GPS가 활성화되었습니다! 이동하면 걸음 수가 자동으로 측정됩니다.');
        },
        (error) => {
          console.error('GPS 오류:', error);
          let errorMsg = '❌ GPS 권한이 거부되었습니다.';
          if (error.code === 1) {
            errorMsg = '❌ GPS 권한이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용해주세요.';
          } else if (error.code === 2) {
            errorMsg = '❌ GPS 신호를 찾을 수 없습니다. 실외에서 다시 시도해주세요.';
          } else if (error.code === 3) {
            errorMsg = '❌ GPS 응답 시간이 초과되었습니다. 다시 시도해주세요.';
          }
          alert(errorMsg);
          setShowGpsPopup(false);
          localStorage.setItem('gpsEnabled', 'false');
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    } else {
      alert('❌ 이 브라우저는 GPS를 지원하지 않습니다.');
      setShowGpsPopup(false);
      localStorage.setItem('gpsEnabled', 'false');
    }
  };

  const handleDenyGPS = () => {
    setShowGpsPopup(false);
    sessionStorage.setItem('gpsAskedThisSession', 'true');
    localStorage.setItem('gpsEnabled', 'false');
    alert('⚠️ GPS를 허용하지 않으면 걸음 수가 촡정되지 않습니다.');
  };

  // 페이지 로드 시 저장된 GPS 설정 불러오기
  useEffect(() => {
    const savedGpsEnabled = localStorage.getItem('gpsEnabled');
    if (savedGpsEnabled === 'true') {
      setGpsEnabled(true);
    }
  }, []);

  // 오늘의 생활습관병 예방 루틴 (실제 시간 기반)
  useEffect(() => {
    const hour = new Date().getHours();
    const todayRoutines = [
      { id: 1, name: '혈압/혈당 체크', completed: hour > 8, time: '08:00' },
      { id: 2, name: '규칙적인 식사', completed: hour > 12, time: '12:30' },
      { id: 3, name: '유산소 운동 30분', completed: hour > 18, time: '18:00' },
    ];
    setRoutines(todayRoutines);
  }, [currentTime]);

  const handleStartRoutine = () => {
    navigate('/routine');
  };

  const handleUploadMeal = () => {
    navigate('/meal');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('isLoggedIn');
    navigate('/signup');
  };

  // 프로필 정보 로드
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;

        const response = await fetch('http://localhost:3000/api/profile', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        const data = await response.json();
        if (data.success) {
          setProfileImage(data.profile.profile_image);
          setProfileBanner(data.profile.profile_banner);
        }
      } catch (error) {
        console.error('프로필 로드 실패:', error);
      }
    };

    loadProfile();
  }, []);

  // 출석 체크 상태 확인
  useEffect(() => {
    const checkAttendance = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;

        const response = await fetch('http://localhost:3000/api/attendance/status', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();
        
        if (data.success) {
          setAttendanceChecked(data.data.checkedToday);
          // 처음 들어왔을 때 출석 안했으면 팝업 표시
          if (!data.data.checkedToday && !sessionStorage.getItem('attendancePopupShown')) {
            setShowAttendancePopup(true);
            sessionStorage.setItem('attendancePopupShown', 'true');
          }
        }
      } catch (error) {
        console.error('출석 상태 확인 오류:', error);
      }
    };

    checkAttendance();
  }, []);

  const handleAttendanceCheck = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/attendance/check', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();
      
      if (data.success) {
        alert(data.message);
        setAttendanceChecked(true);
        setShowAttendancePopup(false);
        // 포인트 업데이트
        const pointsRes = await fetch('http://localhost:3000/api/points', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const pointsData = await pointsRes.json();
        setPoints(pointsData.data?.total_points || 0);
      } else {
        alert(data.message);
      }
    } catch (error) {
      console.error('출석 체크 오류:', error);
      alert('출석 체크 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="main-container">
      {/* 출석 체크 팝업 */}
      {showAttendancePopup && !attendanceChecked && (
        <div className="gps-popup-overlay">
          <div className="gps-popup">
            <h2>📅 출석 체크</h2>
            <p>오늘 첫 방문을 환영합니다!</p>
            <p>출석 체크하고 <strong style={{color: '#4CAF50'}}>랜덤 1~10 포인트</strong>를 받으세요!</p>
            <div className="gps-buttons">
              <button className="gps-allow-btn" onClick={handleAttendanceCheck}>
                ✅ 출석 체크
              </button>
              <button className="gps-deny-btn" onClick={() => setShowAttendancePopup(false)}>
                나중에
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GPS 권한 요청 팝업 */}
      {showGpsPopup && (
        <div className="gps-popup-overlay">
          <div className="gps-popup">
            <h2>📍 GPS 위치 권한 요청</h2>
            <p>걸음 수를 측정하기 위해 GPS 위치 정보가 필요합니다.</p>
            <p>이동하면서 걸음 수가 자동으로 측정됩니다.</p>
            <div className="gps-buttons">
              <button className="gps-allow-btn" onClick={handleAllowGPS}>
                ✅ 허용
              </button>
              <button className="gps-deny-btn" onClick={handleDenyGPS}>
                ❌ 거부
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 프로필 컴포넌트 (왼쪽 상단) */}
      <div style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        zIndex: 100,
        cursor: 'pointer'
      }} onClick={() => navigate('/mypage')}>
        <div style={{
          width: '120px',
          height: '150px',
          borderRadius: '15px',
          overflow: 'hidden',
          boxShadow: '0 4px 8px rgba(0,0,0,0.2)',
          position: 'relative',
          background: profileBanner ? `url(http://localhost:3000/api/shop/banner/${profileBanner})` : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}>
          {/* 배너 배경 */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '80px',
            background: 'rgba(0,0,0,0.3)'
          }}></div>
          
          {/* 프로필 사진 */}
          <div style={{
            position: 'absolute',
            top: '40px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '70px',
            height: '70px',
            borderRadius: '50%',
            overflow: 'hidden',
            border: '4px solid white',
            background: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            {profileImage ? (
              <img 
                src={`http://localhost:3000/${profileImage}`} 
                alt="프로필"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <span style={{ fontSize: '30px' }}>👤</span>
            )}
          </div>

          {/* 사용자 이름 */}
          <div style={{
            position: 'absolute',
            bottom: '10px',
            left: 0,
            right: 0,
            textAlign: 'center',
            color: 'white',
            fontWeight: 'bold',
            fontSize: '14px',
            textShadow: '0 2px 4px rgba(0,0,0,0.5)'
          }}>
            {user?.name || '사용자'}
          </div>
        </div>
      </div>

      {/* 헤더 */}
      <header className="main-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1>🏥 생활습관병 예방 코치</h1>
          <div style={{display: 'flex', gap: '10px'}}>
            {user && (
              <>
                {!attendanceChecked && (
                  <button 
                    onClick={handleAttendanceCheck}
                    style={{
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      color: 'white',
                      border: 'none',
                      padding: '8px 15px',
                      borderRadius: '5px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      animation: 'pulse 2s infinite'
                    }}
                  >
                    📅 출석체크
                  </button>
                )}
                <button 
                  onClick={() => navigate('/shop')}
                  style={{
                    background: '#FF9800',
                    color: 'white',
                    border: 'none',
                    padding: '8px 15px',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: 'bold'
                  }}
                >
                  🛒 상점
                </button>
                <button 
                  onClick={() => navigate('/mypage')}
                  style={{
                    background: '#2196F3',
                    color: 'white',
                    border: 'none',
                    padding: '8px 15px',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  마이페이지
                </button>
                <button 
                  onClick={handleLogout}
                  style={{
                    background: '#f44336',
                    color: 'white',
                    border: 'none',
                padding: '8px 15px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '600'
              }}
            >
              로그아웃
            </button>
              </>
            )}
          </div>
        </div>
        {user && <p style={{ margin: '5px 0 0 0', fontSize: '14px', opacity: 0.9 }}>{user.name}님 환영합니다!</p>}
      </header>

      {/* 현재 시간 */}
      <div className="time-display panel">
        <div className="current-time">{currentTime.toLocaleTimeString('ko-KR')}</div>
        <div className="current-date">{currentTime.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}</div>
      </div>

      {/* 걸음 수 패널 */}
      <div className="step-panel panel">
        <div className="panel-title">오늘의 걸음 수 {gpsEnabled ? '📍' : '🔒'}</div>
        <div className="step-count">{steps.toLocaleString()}</div>
        <div className="step-label">걸음</div>
        {!gpsEnabled && (
          <div className="gps-warning">
            ⚠️ GPS가 비활성화되어 있습니다. 걸음 수가 측정되지 않습니다.
          </div>
        )}
        <div className="step-goal">
          <div className="step-progress">
            <div 
              className="step-progress-bar" 
              style={{ width: `${Math.min((steps / 10000) * 100, 100)}%` }}
            />
          </div>
          <div className="step-goal-text">목표: 10,000걸음</div>
        </div>
        <div className="point-display">
          🎯 획득 포인트: {points}P
        </div>
      </div>

      {/* 생활습관병 예방 루틴 패널 */}
      <div className="routine-panel panel">
        <div className="panel-title">생활습관병 예방 루틴</div>
        <div className="routine-list">
          {routines.map(routine => (
            <div key={routine.id} className={`routine-item ${routine.completed ? 'completed' : ''}`}>
              <div className="routine-checkbox">
                {routine.completed ? '✅' : '⭕'}
              </div>
              <div className="routine-info">
                <div className="routine-name">{routine.name}</div>
                <div className="routine-time">{routine.time}</div>
              </div>
            </div>
          ))}
        </div>
        <button className="action-button start-routine" onClick={handleStartRoutine}>
          🏥 루틴 시작하기
        </button>
      </div>

      {/* 식단 관리 패널 */}
      <div className="meal-panel panel">
        <div className="panel-title">식단 관리</div>
        <div className="meal-summary">
          <div className="meal-stat">
            <div className="meal-stat-label">오늘 섭취</div>
            <div className="meal-stat-value">0</div>
            <div className="meal-stat-unit">kcal</div>
          </div>
          <div className="meal-stat">
            <div className="meal-stat-label">목표</div>
            <div className="meal-stat-value">2,000</div>
            <div className="meal-stat-unit">kcal</div>
          </div>
          <div className="meal-stat">
            <div className="meal-stat-label">남은 칼로리</div>
            <div className="meal-stat-value">2,000</div>
            <div className="meal-stat-unit">kcal</div>
          </div>
        </div>
        <button className="action-button upload-meal" onClick={handleUploadMeal}>
          📸 식사 사진 업로드
        </button>
      </div>

      {/* AI 코치 조언 패널 */}
      <div className="ai-advice-panel panel">
        <div className="ai-avatar">🤖</div>
        <div className="ai-message">
          <p><strong>AI 코치의 조언</strong></p>
          <p>오늘 {steps}걸음을 걸으셨네요! 목표까지 {10000 - steps > 0 ? (10000 - steps).toLocaleString() : 0}걸음 남았습니다. 
          점심 산책을 통해 목표를 달성해보세요! 💪</p>
        </div>
      </div>
    </div>
  );
}

export default MainPage;
