import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

// Route-level code splitting so /login & public views download only essential code
const LandingPage = lazy(() => import('./pages/public/LandingPage'));
const AboutPage = lazy(() => import('./pages/public/AboutPage'));
const FeaturesPage = lazy(() => import('./pages/public/FeaturesPage'));
const HowItWorksPage = lazy(() => import('./pages/public/HowItWorksPage'));
const ContactPage = lazy(() => import('./pages/public/ContactPage'));
const AuthPage = lazy(() => import('./pages/public/AuthPage'));
const ForgotPasswordPage = lazy(() => import('./pages/public/ForgotPasswordPage'));

// Candidate Portal Pages (lazy-loaded)
const CandidateDashboard = lazy(() => import('./pages/candidate/CandidateDashboard'));
const CandidateProfile = lazy(() => import('./pages/candidate/CandidateProfile'));
const CandidateResume = lazy(() => import('./pages/candidate/CandidateResume'));
const CandidateJobs = lazy(() => import('./pages/candidate/CandidateJobs'));
const CandidateJobDetail = lazy(() => import('./pages/candidate/CandidateJobDetail'));
const CandidateRecommendations = lazy(() => import('./pages/candidate/CandidateRecommendations'));
const CandidateMatchingResults = lazy(() => import('./pages/candidate/CandidateMatchingResults'));
const CandidateSkillGap = lazy(() => import('./pages/candidate/CandidateSkillGap'));
const CandidateApplications = lazy(() => import('./pages/candidate/CandidateApplications'));
const CandidateNotifications = lazy(() => import('./pages/candidate/CandidateNotifications'));
const CandidateSettings = lazy(() => import('./pages/candidate/CandidateSettings'));

// Recruiter Portal Pages (lazy-loaded)
const RecruiterDashboard = lazy(() => import('./pages/recruiter/RecruiterDashboard'));
const RecruiterProfile = lazy(() => import('./pages/recruiter/RecruiterProfile'));
const RecruiterCreateJob = lazy(() => import('./pages/recruiter/RecruiterCreateJob'));
const RecruiterManageJobs = lazy(() => import('./pages/recruiter/RecruiterManageJobs'));
const RecruiterApplications = lazy(() => import('./pages/recruiter/RecruiterApplications'));
const RecruiterRankedCandidates = lazy(() => import('./pages/recruiter/RecruiterRankedCandidates'));
const RecruiterCandidateSearch = lazy(() => import('./pages/recruiter/RecruiterCandidateSearch'));
const RecruiterCandidateDetail = lazy(() => import('./pages/recruiter/RecruiterCandidateDetail'));
const RecruiterInterviews = lazy(() => import('./pages/recruiter/RecruiterInterviews'));
const RecruiterAnalytics = lazy(() => import('./pages/recruiter/RecruiterAnalytics'));
const RecruiterNotifications = lazy(() => import('./pages/recruiter/RecruiterNotifications'));

// Shared Interview Room (lazy-loaded)
const VideoInterviewRoom = lazy(() => import('./pages/shared/VideoInterviewRoom'));

// Admin Portal Pages (lazy-loaded)
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminCandidates = lazy(() => import('./pages/admin/AdminCandidates'));
const AdminRecruiters = lazy(() => import('./pages/admin/AdminRecruiters'));
const AdminJobs = lazy(() => import('./pages/admin/AdminJobs'));
const AdminApplications = lazy(() => import('./pages/admin/AdminApplications'));
const AdminAnalytics = lazy(() => import('./pages/admin/AdminAnalytics'));
const AdminActivity = lazy(() => import('./pages/admin/AdminActivity'));

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="w-9 h-9 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-slate-500">Loading TalentMatch AI...</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/login" element={<AuthPage key="login" mode="login" />} />
            <Route path="/register" element={<AuthPage key="register" mode="register" />} />
            <Route path="/signin" element={<Navigate to="/login" replace />} />
            <Route path="/signup" element={<Navigate to="/register" replace />} />
            <Route path="/auth" element={<Navigate to="/login" replace />} />
            <Route path="/candidate/login" element={<Navigate to="/login" replace />} />
            <Route path="/recruiter/login" element={<Navigate to="/login" replace />} />
            <Route path="/admin/login" element={<Navigate to="/login" replace />} />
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
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
