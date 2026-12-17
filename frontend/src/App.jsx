import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import AboutPage from './pages/public/AboutPage';
import FeaturesPage from './pages/public/FeaturesPage';
import HowItWorksPage from './pages/public/HowItWorksPage';
import ContactPage from './pages/public/ContactPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';

// Candidate Portal Pages
import CandidateDashboard from './pages/candidate/CandidateDashboard';
import CandidateProfile from './pages/candidate/CandidateProfile';
import CandidateResume from './pages/candidate/CandidateResume';
import CandidateJobs from './pages/candidate/CandidateJobs';
import CandidateJobDetail from './pages/candidate/CandidateJobDetail';
import CandidateRecommendations from './pages/candidate/CandidateRecommendations';
import CandidateMatchingResults from './pages/candidate/CandidateMatchingResults';
import CandidateSkillGap from './pages/candidate/CandidateSkillGap';
import CandidateApplications from './pages/candidate/CandidateApplications';
import CandidateNotifications from './pages/candidate/CandidateNotifications';
import CandidateSettings from './pages/candidate/CandidateSettings';

// Recruiter Portal Pages
import RecruiterDashboard from './pages/recruiter/RecruiterDashboard';
import RecruiterProfile from './pages/recruiter/RecruiterProfile';
import RecruiterCreateJob from './pages/recruiter/RecruiterCreateJob';
import RecruiterManageJobs from './pages/recruiter/RecruiterManageJobs';
import RecruiterApplications from './pages/recruiter/RecruiterApplications';
import RecruiterRankedCandidates from './pages/recruiter/RecruiterRankedCandidates';
import RecruiterCandidateSearch from './pages/recruiter/RecruiterCandidateSearch';
import RecruiterCandidateDetail from './pages/recruiter/RecruiterCandidateDetail';
import RecruiterInterviews from './pages/recruiter/RecruiterInterviews';
import RecruiterAnalytics from './pages/recruiter/RecruiterAnalytics';
import RecruiterNotifications from './pages/recruiter/RecruiterNotifications';

// Shared Interview Room
import VideoInterviewRoom from './pages/shared/VideoInterviewRoom';

// Admin Portal Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminCandidates from './pages/admin/AdminCandidates';
import AdminRecruiters from './pages/admin/AdminRecruiters';
import AdminJobs from './pages/admin/AdminJobs';
import AdminApplications from './pages/admin/AdminApplications';
import AdminAnalytics from './pages/admin/AdminAnalytics';
import AdminActivity from './pages/admin/AdminActivity';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Candidate Portal Routes */}
          <Route path="/candidate/dashboard" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateDashboard /></ProtectedRoute>} />
          <Route path="/candidate/profile" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateProfile /></ProtectedRoute>} />
          <Route path="/candidate/resume" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateResume initialTab="upload" /></ProtectedRoute>} />
          <Route path="/candidate/resume/preview" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateResume initialTab="preview" /></ProtectedRoute>} />
          <Route path="/candidate/resume/extracted" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateResume initialTab="extracted" /></ProtectedRoute>} />
          <Route path="/candidate/jobs" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateJobs /></ProtectedRoute>} />
          <Route path="/candidate/jobs/:id" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateJobDetail /></ProtectedRoute>} />
          <Route path="/candidate/recommendations" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateRecommendations /></ProtectedRoute>} />
          <Route path="/candidate/matching-results" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateMatchingResults /></ProtectedRoute>} />
          <Route path="/candidate/skill-gap" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateSkillGap /></ProtectedRoute>} />
          <Route path="/candidate/applications" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateApplications trackMode={false} /></ProtectedRoute>} />
          <Route path="/candidate/applications/:id/track" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateApplications trackMode={true} /></ProtectedRoute>} />
          <Route path="/candidate/notifications" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateNotifications /></ProtectedRoute>} />
          <Route path="/candidate/settings" element={<ProtectedRoute allowedRoles={['candidate']}><CandidateSettings /></ProtectedRoute>} />

          {/* Recruiter Portal Routes */}
          <Route path="/recruiter/dashboard" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterDashboard /></ProtectedRoute>} />
          <Route path="/recruiter/profile" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterProfile /></ProtectedRoute>} />
          <Route path="/recruiter/jobs/new" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterCreateJob /></ProtectedRoute>} />
          <Route path="/recruiter/jobs" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterManageJobs /></ProtectedRoute>} />
          <Route path="/recruiter/applications" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterApplications /></ProtectedRoute>} />
          <Route path="/recruiter/ranked-candidates" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterRankedCandidates /></ProtectedRoute>} />
          <Route path="/recruiter/candidates/search" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterCandidateSearch /></ProtectedRoute>} />
          <Route path="/recruiter/candidates/:id" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterCandidateDetail resumeMode={false} /></ProtectedRoute>} />
          <Route path="/recruiter/candidates/:id/resume" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterCandidateDetail resumeMode={true} /></ProtectedRoute>} />
          <Route path="/recruiter/interviews" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterInterviews /></ProtectedRoute>} />
          <Route path="/recruiter/analytics" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterAnalytics /></ProtectedRoute>} />
          <Route path="/recruiter/notifications" element={<ProtectedRoute allowedRoles={['recruiter']}><RecruiterNotifications /></ProtectedRoute>} />

          {/* Protected Video Interview Room (Assigned Candidate & Job-Owning Recruiter) */}
          <Route path="/interview/:interviewId" element={<ProtectedRoute allowedRoles={['candidate', 'recruiter']}><VideoInterviewRoom /></ProtectedRoute>} />

          {/* Admin Portal Routes */}
          <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute allowedRoles={['admin']}><AdminUsers /></ProtectedRoute>} />
          <Route path="/admin/candidates" element={<ProtectedRoute allowedRoles={['admin']}><AdminCandidates /></ProtectedRoute>} />
          <Route path="/admin/recruiters" element={<ProtectedRoute allowedRoles={['admin']}><AdminRecruiters /></ProtectedRoute>} />
          <Route path="/admin/jobs" element={<ProtectedRoute allowedRoles={['admin']}><AdminJobs /></ProtectedRoute>} />
          <Route path="/admin/applications" element={<ProtectedRoute allowedRoles={['admin']}><AdminApplications /></ProtectedRoute>} />
          <Route path="/admin/analytics" element={<ProtectedRoute allowedRoles={['admin']}><AdminAnalytics /></ProtectedRoute>} />
          <Route path="/admin/activity" element={<ProtectedRoute allowedRoles={['admin']}><AdminActivity /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
