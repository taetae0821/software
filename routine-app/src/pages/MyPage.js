import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './MyPage.css';

/**
 * MyPage - 마이페이지 (질병 입력, 프로필 수정)
 */
function MyPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [diseases, setDiseases] = useState({
    hypertension: false,
    diabetes: false,
    hyperlipidemia: false,
    heartDisease: false,
    stroke: false,
    other: ''
  });
  const [difficulty, setDifficulty] = useState('medium');
  const [profileImage, setProfileImage] = useState(null);
  const [myBanners, setMyBanners] = useState([]);
  const [selectedBanner, setSelectedBanner] = useState(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (!token) {
      alert('로그인이 필요합니다.');
      navigate('/login');
      return;
    }

    if (userData) {
      setUser(JSON.parse(userData));
    }

    // 프로필 정보 및 배너 목록 로드
    loadProfileData();
    loadMyBanners();
    loadDiseases();
  }, [navigate]);

  const loadDiseases = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/diseases', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (data.success && data.diseases.length > 0) {
        // 질병 정보를 체크박스 상태로 변환
        const diseaseState = {
          hypertension: data.diseases.includes('고혈압'),
          diabetes: data.diseases.includes('당뇨병'),
          hyperlipidemia: data.diseases.includes('고지혈증'),
          heartDisease: data.diseases.includes('심장질환'),
          stroke: data.diseases.includes('뇌졸중'),
          other: data.diseases.find(d => !['고혈압', '당뇨병', '고지혈증', '심장질환', '뇌졸중'].includes(d)) || ''
        };
        setDiseases(diseaseState);
      }
    } catch (error) {
      console.error('질병 정보 로드 실패:', error);
    }
  };

  const loadProfileData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/profile', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setProfileImage(data.profile.profile_image);
        setSelectedBanner(data.profile.profile_banner);
      }
    } catch (error) {
      console.error('프로필 로드 실패:', error);
    }
  };

  const loadMyBanners = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/profile/my-banners', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setMyBanners(data.banners);
      }
    } catch (error) {
      console.error('배너 목록 로드 실패:', error);
    }
  };

  const handleSaveDiseases = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/diseases/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ diseases })
      });

      const data = await response.json();
      if (data.success) {
        alert(`✅ 질병 정보가 저장되었습니다!\n\n저장된 질병: ${data.diseases.join(', ') || '없음'}\n\n다음 루틴 생성 시 이 정보가 반영됩니다.`);
      } else {
        alert('❌ ' + data.message);
      }
    } catch (error) {
      console.error('질병 정보 저장 실패:', error);
      alert('❌ 질병 정보 저장 중 오류가 발생했습니다.');
    }
  };

  const handleProfileImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5242880) { // 5MB
      alert('이미지 크기는 5MB 이하여야 합니다.');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/profile/upload-image', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();
      if (data.success) {
        setProfileImage(data.imagePath);
        alert('✅ 프로필 이미지가 업로드되었습니다!');
      } else {
        alert('❌ ' + data.message);
      }
    } catch (error) {
      console.error('이미지 업로드 실패:', error);
      alert('❌ 이미지 업로드 중 오류가 발생했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const handleBannerSelect = async (bannerId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:3000/api/profile/set-banner', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ itemId: bannerId })
      });

      const data = await response.json();
      if (data.success) {
        setSelectedBanner(bannerId);
        alert('✅ ' + data.message);
      } else {
        alert('❌ ' + data.message);
      }
    } catch (error) {
      console.error('배너 설정 실패:', error);
      alert('❌ 배너 설정 중 오류가 발생했습니다.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('isLoggedIn');
    alert('로그아웃되었습니다.');
    navigate('/login');
  };

  if (!user) return <div>로딩 중...</div>;

  return (
    <div className="mypage-container">
      <button className="back-button" onClick={() => navigate('/main')}>
        ← 메인으로
      </button>

      <h1>마이페이지</h1>

      <div className="profile-section">
        <h2>프로필 정보</h2>
        <p><strong>이름:</strong> {user.name}</p>
        <p><strong>이메일:</strong> {user.email}</p>
        <p><strong>성별:</strong> {user.gender === 1 ? '남자' : '여자'}</p>
      </div>

      <div className="profile-image-section">
        <h2>프로필 사진</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{
            width: '100px',
            height: '100px',
            borderRadius: '50%',
            overflow: 'hidden',
            border: '3px solid #667eea',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f0f0f0'
          }}>
            {profileImage ? (
              <img 
                src={`http://localhost:3000/${profileImage}`} 
                alt="프로필"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <span style={{ fontSize: '40px' }}>👤</span>
            )}
          </div>
          <div>
            <input
              type="file"
              accept="image/*"
              onChange={handleProfileImageUpload}
              style={{ display: 'none' }}
              id="profile-image-input"
            />
            <label 
              htmlFor="profile-image-input"
              style={{
                padding: '10px 20px',
                background: '#667eea',
                color: 'white',
                borderRadius: '5px',
                cursor: uploading ? 'not-allowed' : 'pointer',
                display: 'inline-block',
                opacity: uploading ? 0.6 : 1
              }}
            >
              {uploading ? '업로드 중...' : '사진 변경'}
            </label>
          </div>
        </div>
      </div>

      <div className="profile-banner-section">
        <h2>프로필 배너 선택</h2>
        <p className="info-text">상점에서 구매한 배너를 프로필에 적용할 수 있습니다.</p>
        {myBanners.length === 0 ? (
          <p style={{ color: '#999' }}>구매한 배너가 없습니다. 상점에서 배너를 구매해보세요!</p>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: '15px',
            marginTop: '15px'
          }}>
            {myBanners.map(banner => (
              <div
                key={banner.id}
                onClick={() => handleBannerSelect(banner.id)}
                style={{
                  border: selectedBanner === banner.id ? '3px solid #4CAF50' : '2px solid #ddd',
                  borderRadius: '8px',
                  padding: '10px',
                  cursor: 'pointer',
                  textAlign: 'center',
                  background: selectedBanner === banner.id ? '#f0fff0' : 'white',
                  transition: 'all 0.3s'
                }}
              >
                <div style={{
                  width: '100%',
                  height: '80px',
                  background: banner.image_url,
                  borderRadius: '5px',
                  marginBottom: '8px'
                }}></div>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: 'bold' }}>{banner.name}</p>
                {selectedBanner === banner.id && (
                  <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#4CAF50' }}>✅ 적용 중</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="disease-section">
        <h2>질병 정보 입력</h2>
        <p className="info-text">현재 가지고 계신 질병을 선택해주세요. 루틴 난이도에 반영됩니다.</p>
        
        <div className="checkbox-group">
          <label>
            <input
              type="checkbox"
              checked={diseases.hypertension}
              onChange={(e) => setDiseases({...diseases, hypertension: e.target.checked})}
            />
            고혈압
          </label>

          <label>
            <input
              type="checkbox"
              checked={diseases.diabetes}
              onChange={(e) => setDiseases({...diseases, diabetes: e.target.checked})}
            />
            당뇨병
          </label>

          <label>
            <input
              type="checkbox"
              checked={diseases.hyperlipidemia}
              onChange={(e) => setDiseases({...diseases, hyperlipidemia: e.target.checked})}
            />
            고지혈증
          </label>

          <label>
            <input
              type="checkbox"
              checked={diseases.heartDisease}
              onChange={(e) => setDiseases({...diseases, heartDisease: e.target.checked})}
            />
            심장질환
          </label>

          <label>
            <input
              type="checkbox"
              checked={diseases.stroke}
              onChange={(e) => setDiseases({...diseases, stroke: e.target.checked})}
            />
            뇌졸중/뇌혈관질환
          </label>

          <label style={{display: 'block', marginTop: '10px'}}>
            기타 질병:
            <input
              type="text"
              value={diseases.other}
              onChange={(e) => setDiseases({...diseases, other: e.target.value})}
              placeholder="기타 질병명 입력"
              style={{marginLeft: '10px', padding: '5px'}}
            />
          </label>
        </div>

        <button className="save-button" onClick={handleSaveDiseases}>
          질병 정보 저장
        </button>
      </div>

      <div className="difficulty-section">
        <h2>현재 난이도</h2>
        <p className="current-difficulty">{difficulty === 'easy' ? '초급' : difficulty === 'medium' ? '중급' : difficulty === 'hard' ? '고급' : '전문가'}</p>
        <button className="survey-button" onClick={() => navigate('/survey')}>
          설문조사 다시하기 (난이도 재조정)
        </button>
      </div>

      <div className="action-section">
        <button className="logout-button" onClick={handleLogout}>
          로그아웃
        </button>
      </div>
    </div>
  );
}

export default MyPage;
