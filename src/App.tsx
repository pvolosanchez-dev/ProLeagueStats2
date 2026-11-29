import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { ProtectedRoute } from '@/components';
import { LandingPage, LoginPage, RegisterPage, DashboardPage, LeaguesPage, CreateLeaguePage, LeagueDetailPage, TeamDetailPage, ProfilePage, UserProfilePage, AwardsPage, SchedulePage, ScheduleEditorPage, GroupStagePage, PublicLeaguesPage, PublicLeaguePage } from '@/pages';

export default function App() {
  return <BrowserRouter><Routes>
    <Route path="/" element={<LandingPage />} /><Route path="/explore" element={<PublicLeaguesPage />} /><Route path="/explore/:leagueId" element={<PublicLeaguePage />} /><Route path="/login" element={<LoginPage />} /><Route path="/register" element={<RegisterPage />} />
    <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout><DashboardPage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/leagues/create" element={<ProtectedRoute><DashboardLayout><CreateLeaguePage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/leagues" element={<ProtectedRoute><DashboardLayout><LeaguesPage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/leagues/:leagueId" element={<ProtectedRoute><DashboardLayout><LeagueDetailPage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/leagues/:leagueId/group-stage" element={<ProtectedRoute><DashboardLayout><GroupStagePage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/leagues/:leagueId/awards" element={<ProtectedRoute><DashboardLayout><AwardsPage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/leagues/:leagueId/schedule-generator" element={<ProtectedRoute><DashboardLayout><SchedulePage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/leagues/:leagueId/schedule-editor" element={<ProtectedRoute><DashboardLayout><ScheduleEditorPage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/teams/:teamId" element={<ProtectedRoute><DashboardLayout><TeamDetailPage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/profile" element={<ProtectedRoute><DashboardLayout><ProfilePage /></DashboardLayout></ProtectedRoute>} />
    <Route path="/dashboard/users/:userId" element={<ProtectedRoute><DashboardLayout><UserProfilePage /></DashboardLayout></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter>;
}
