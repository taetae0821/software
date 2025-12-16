/**
 * 클라이언트 측 인증 상태 관리 파일
 * 모든 페이지에 <script src="auth.js"></script>로 포함되어야 합니다.
 */

// 서버 주소 (PORT 3000 사용)
const API_BASE_URL = 'http://localhost:3000';

/**
 * 💡 로그인 상태 확인 함수
 * @returns {object | null} 로그인된 사용자 정보 (ID, username) 또는 null
 */
function getLoggedInUser() {
    const user = localStorage.getItem('loggedInUser');
    try {
        return user ? JSON.parse(user) : null;
    } catch (e) {
        console.error("로컬 스토리지 데이터 파싱 오류:", e);
        return null;
    }
}

/**
 * 💡 로그아웃 처리 함수
 */
function logout() {
    localStorage.removeItem('loggedInUser');
    alert("로그아웃 되었습니다.");
    // 메인 페이지로 리디렉션
    window.location.href = 'main.html'; 
}

/**
 * 💡 로그인 필요 시 리디렉션 함수 (로그인 강제)
 * 로그인되어 있지 않으면 'main.html'로 강제 이동시킵니다.
 */
function enforceLogin() {
    if (!getLoggedInUser()) {
        alert("🔒 이 페이지에 접근하려면 로그인이 필요합니다.");
        // 로그인 페이지로 리디렉션
        window.location.href = 'main.html'; 
        return false;
    }
    return true;
}

// ----------------------------------------------------
// 💡 페이지 로드 후, 로그인 상태에 따라 UI 업데이트 (선택 사항)
document.addEventListener('DOMContentLoaded', () => {
    const user = getLoggedInUser();
    const loginStatusElement = document.getElementById('login-status');
    const logoutButton = document.getElementById('logout-button');

    if (loginStatusElement) {
        if (user) {
            loginStatusElement.innerHTML = `환영합니다, <strong>${user.username}</strong>님!`;
            if (logoutButton) logoutButton.style.display = 'inline';
        } else {
               loginStatusElement.innerHTML = `로그인 필요`;
            if (logoutButton) logoutButton.style.display = 'none';
        }
    }

    if (logoutButton) {
        logoutButton.addEventListener('click', logout);
    }
});