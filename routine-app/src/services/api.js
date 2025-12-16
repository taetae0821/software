import axios from 'axios';

const API_BASE_URL = 'http://localhost:3000/api';

// Axios 인스턴스 생성
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 요청 인터셉터: 토큰 자동 추가
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 응답 인터셉터: 에러 처리
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // 토큰 만료 시 로그인 페이지로 이동
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('isLoggedIn');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ==================== 인증 API ====================

export const authAPI = {
  // 회원가입
  signup: async (userData) => {
    const response = await api.post('/signup', userData);
    return response.data;
  },

  // 로그인
  login: async (credentials) => {
    const response = await api.post('/login', credentials);
    if (response.data.success && response.data.token) {
      localStorage.setItem('authToken', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  // 로그아웃
  logout: () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
  },

  // 현재 사용자 정보
  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  // 로그인 상태 확인
  isAuthenticated: () => {
    return !!localStorage.getItem('authToken');
  }
};

// ==================== 설문 API ====================

export const surveyAPI = {
  // 설문 템플릿 조회
  getTemplates: async () => {
    const response = await api.get('/survey/templates');
    return response.data;
  },

  // 설문 제출
  submitSurvey: async (responses) => {
    const response = await api.post('/survey/submit', { responses });
    return response.data;
  }
};

// ==================== 식단 API ====================

export const mealAPI = {
  // 식사 사진 분석
  analyzeMeal: async (imageFile, mealType = 'snack') => {
    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('mealType', mealType);

    const response = await api.post('/analyze-meal', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // 식단 기록 조회
  getMealHistory: async (startDate, endDate) => {
    const response = await api.get('/meal-history', {
      params: { startDate, endDate }
    });
    return response.data;
  }
};

// ==================== 루틴 API ====================

export const routineAPI = {
  // 맞춤 루틴 생성
  generateRoutine: async () => {
    const response = await api.post('/routine/generate');
    return response.data;
  },

  // 커스텀 루틴 검증
  validateCustomRoutine: async (customRoutine) => {
    const response = await api.post('/routine/validate-custom', { customRoutine });
    return response.data;
  },

  // 루틴 완료 기록
  completeRoutine: async (routineId, durationSeconds, feedback) => {
    const response = await api.post('/routine/complete', {
      routineId,
      durationSeconds,
      feedback
    });
    return response.data;
  },

  // 사용자 루틴 조회
  getUserRoutines: async () => {
    const response = await api.get('/routine/list');
    return response.data;
  }
};

// ==================== 활동 API ====================

export const activityAPI = {
  // 걸음 수 동기화
  syncActivity: async (activityData) => {
    const response = await api.post('/activity/sync', activityData);
    return response.data;
  },

  // 활동 기록 조회
  getActivityHistory: async (startDate, endDate) => {
    const response = await api.get('/activity/history', {
      params: { startDate, endDate }
    });
    return response.data;
  }
};

// ==================== 포인트 API ====================

export const pointsAPI = {
  // 포인트 조회
  getPoints: async () => {
    const response = await api.get('/points');
    return response.data;
  },

  // 포인트 히스토리
  getPointsHistory: async (limit = 20) => {
    const response = await api.get('/points/history', {
      params: { limit }
    });
    return response.data;
  }
};

export default api;
