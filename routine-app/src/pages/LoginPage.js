import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './LoginPage.css';

/**
 * LoginPage - 회원가입 화면 (signup.html과 동일)
 */
function LoginPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('1');
  const [agreedTerms, setAgreedTerms] = useState(false);

  const handleSignup = async (e) => {
    e.preventDefault();
    
    if (!agreedTerms) {
      alert('회원가입 약관에 동의하셔야 가입할 수 있습니다.');
      return;
    }

    if (!name || !email || !password) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    try {
      const response = await fetch('http://localhost:3000/api/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name,
          email,
          password,
          gender
        })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('isLoggedIn', 'true');
        
        alert('회원가입이 완료되었습니다! 건강 설문조사를 진행합니다.');
        navigate('/survey');
      } else {
        alert('회원가입 실패: ' + (data.message || '알 수 없는 오류'));
      }
    } catch (error) {
      console.error('회원가입 오류:', error);
      alert('회원가입 중 오류가 발생했습니다: ' + error.message);
    }
  };

  return (
    <div className="signup-container">
      <h1>루틴코치 <br/>회원가입 페이지</h1>
      <form onSubmit={handleSignup}>
        <label htmlFor="username">이름:</label>
        <input
          type="text"
          id="username"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label htmlFor="email">이메일:</label>
        <input
          type="email"
          id="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="password">비밀번호:</label>
        <input
          type="password"
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <input
          type="checkbox"
          id="agree_terms"
          checked={agreedTerms}
          onChange={(e) => setAgreedTerms(e.target.checked)}
        />
        <label htmlFor="agree_terms" style={{ display: 'inline' }}>필수 약관 동의</label>

        <select name="sex" value={gender} onChange={(e) => setGender(e.target.value)}>
          <option value="1">여자</option>
          <option value="2">남자</option>
        </select>

        <button type="submit">가입하기</button>

        <p>
          이미 계정이 있나요? <Link to="/login" className="login-link">로그인</Link>
        </p>
      </form>
    </div>
  );
}

export default LoginPage;
