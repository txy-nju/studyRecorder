import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import CalendarPage from './pages/CalendarPage';
import RecordPage from './pages/RecordPage';
import PlansPage from './pages/PlansPage';
import StatsPage from './pages/StatsPage';
import SettingsPage from './pages/SettingsPage';
import OverlayPage from './pages/OverlayPage';

const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/calendar" replace />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="record" element={<RecordPage />} />
        <Route path="plans" element={<PlansPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      {/* Overlay route — standalone, no Layout wrapper */}
      <Route path="/overlay" element={<OverlayPage />} />
    </Routes>
  );
};

export default App;
