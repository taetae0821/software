import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import MainPage from './pages/MainPage';
import RoutinePage from './pages/RoutinePage';
import MealPage from './pages/MealPage';
import LoginPage from './pages/LoginPage';
import LoginFormPage from './pages/LoginFormPage';
import SurveyPage from './pages/SurveyPage';
import MyPage from './pages/MyPage';
import ShopPage from './pages/ShopPage';
import './App.css';

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/signup" element={<LoginPage />} />
          <Route path="/login" element={<LoginFormPage />} />
          <Route path="/survey" element={<SurveyPage />} />
          <Route path="/main" element={<MainPage />} />
          <Route path="/routine" element={<RoutinePage />} />
          <Route path="/meal" element={<MealPage />} />
          <Route path="/mypage" element={<MyPage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
