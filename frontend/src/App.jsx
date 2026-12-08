import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { ProtectedRoute } from './auth/ProtectedRoute'
import AppLayout from './components/AppLayout'
import AnalyzeJobPage from './pages/AnalyzeJobPage'
import ApplicationsPage from './pages/ApplicationsPage'
import { AddApplicationPage, EditApplicationPage } from './pages/ApplicationFormPages'
import GapPage from './pages/GapPage'
import HomePage from './pages/HomePage'
import InterviewPage from './pages/InterviewPage'
import LoginPage from './pages/LoginPage'
import MatchPage from './pages/MatchPage'
import ProfilePage from './pages/ProfilePage'
import RegisterPage from './pages/RegisterPage'
import ResumesPage from './pages/ResumesPage'
import RoadmapPage from './pages/RoadmapPage'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/applications/new" element={<AddApplicationPage />} />
          <Route path="/applications/:id/edit" element={<EditApplicationPage />} />
          <Route path="/resumes" element={<ResumesPage />} />
          <Route path="/analyze" element={<AnalyzeJobPage />} />
          <Route path="/match" element={<MatchPage />} />
          <Route path="/gap/:matchId" element={<GapPage />} />
          <Route path="/roadmap/:matchId" element={<RoadmapPage />} />
          <Route path="/interview" element={<InterviewPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App