import { auth } from "./firebase";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthUser, useUserProfile } from "./hooks/useAuth";
import { LoginPage } from "./pages/LoginPage";
import { Layout } from "./components/Layout";
import { EmployeeTasksPage } from "./pages/EmployeeTasksPage";
import { EmployeePayrollPage } from "./pages/EmployeePayrollPage";
import { BPMHomePage } from "./pages/bpm/BPMHomePage";
import { BPMNewRecordSelectorPage } from "./pages/bpm/BPMNewRecordSelectorPage";
import { BPMRecordFormPage } from "./pages/bpm/BPMRecordFormPage";
import { BPMHistoryPage } from "./pages/bpm/BPMHistoryPage";
import { BPMRecordDetailPage } from "./pages/bpm/BPMRecordDetailPage";
import { BPMReportsPage } from "./pages/bpm/BPMReportsPage";
import { TaskDetailPage } from "./pages/TaskDetailPage";
import { AdminTasksPage } from "./pages/AdminTasksPage";
import { AdminReviewPage } from "./pages/AdminReviewPage";
import { AdminReviewDetailPage } from "./pages/AdminReviewDetailPage";
import { AdminTemplatesPage } from "./pages/AdminTemplatesPage";
import { AdminEmployeesPage } from "./pages/AdminEmployeesPage";
import { AdminAnalyticsPage } from "./pages/AdminAnalyticsPage";
import { FinanceDashboardPage } from "./pages/finance/FinanceDashboardPage";
import { CashClosuresPage } from "./pages/finance/CashClosuresPage";
import { ExpensesPage } from "./pages/finance/ExpensesPage";
import { AccountsPayablePage } from "./pages/finance/AccountsPayablePage";
import { FinanceCategoriesPage } from "./pages/finance/FinanceCategoriesPage";
import { AccountsSummaryPage } from "./pages/finance/AccountsSummaryPage";
import { ProfilePage } from "./pages/ProfilePage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { PayrollDashboardPage } from "./pages/admin/payroll/PayrollDashboardPage";
import { PayrollPeriodsPage } from "./pages/admin/payroll/PayrollPeriodsPage";
import { PayrollPeriodDetailPage } from "./pages/admin/payroll/PayrollPeriodDetailPage";
import { EmployeeDebtsPage } from "./pages/admin/payroll/EmployeeDebtsPage";

export default function App() {
  const { user, loading: authLoading } = useAuthUser();
  const { profile, loading: profileLoading } = useUserProfile(user?.uid);

  if (authLoading || (user && profileLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F27D26]"></div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={!user ? <LoginPage /> : <Navigate to={profile?.role === "ADMIN" ? "/admin" : "/tasks"} />} />
        
        {/* Protected Routes */}
        {user && profile ? (
          <>
            {/* Admin Routes */}
            {profile.role === "ADMIN" && (
              <>
                <Route path="/admin" element={<Layout role="ADMIN"><AdminTasksPage /></Layout>} />
                <Route path="/admin/review" element={<Layout role="ADMIN"><AdminReviewPage /></Layout>} />
                <Route path="/admin/review/:id" element={<Layout role="ADMIN"><AdminReviewDetailPage /></Layout>} />
                <Route path="/admin/templates" element={<Layout role="ADMIN"><AdminTemplatesPage /></Layout>} />
                <Route path="/admin/employees" element={<Layout role="ADMIN"><AdminEmployeesPage /></Layout>} />
                <Route path="/admin/analytics" element={<Layout role="ADMIN"><AdminAnalyticsPage /></Layout>} />
                
                {/* Finance Routes */}
                <Route path="/admin/finance" element={<Layout role="ADMIN"><FinanceDashboardPage /></Layout>} />
                <Route path="/admin/finance/cash-closures" element={<Layout role="ADMIN"><CashClosuresPage /></Layout>} />
                <Route path="/admin/finance/expenses" element={<Layout role="ADMIN"><ExpensesPage /></Layout>} />
                <Route path="/admin/finance/accounts-payable" element={<Layout role="ADMIN"><AccountsPayablePage /></Layout>} />
                <Route path="/admin/finance/categories" element={<Layout role="ADMIN"><FinanceCategoriesPage /></Layout>} />
                <Route path="/admin/finance/accounts" element={<Layout role="ADMIN"><AccountsSummaryPage /></Layout>} />
                
                {/* Payroll Routes */}
                <Route path="/admin/payroll" element={<Layout role="ADMIN"><PayrollDashboardPage /></Layout>} />
                <Route path="/admin/payroll/periods" element={<Layout role="ADMIN"><PayrollPeriodsPage /></Layout>} />
                <Route path="/admin/payroll/periods/:periodId" element={<Layout role="ADMIN"><PayrollPeriodDetailPage /></Layout>} />
                <Route path="/admin/payroll/debts" element={<Layout role="ADMIN"><EmployeeDebtsPage /></Layout>} />

                {/* BPM Admin Routes */}
                <Route path="/bpm" element={<Layout role="ADMIN"><BPMHomePage /></Layout>} />
                <Route path="/bpm/new" element={<Layout role="ADMIN"><BPMNewRecordSelectorPage /></Layout>} />
                <Route path="/bpm/new/:type" element={<Layout role="ADMIN"><BPMRecordFormPage /></Layout>} />
                <Route path="/bpm/history" element={<Layout role="ADMIN"><BPMHistoryPage /></Layout>} />
                <Route path="/bpm/record/:id" element={<Layout role="ADMIN"><BPMRecordDetailPage /></Layout>} />
                <Route path="/bpm/reports" element={<Layout role="ADMIN"><BPMReportsPage /></Layout>} />
              </>
            )}

            {/* Employee Routes */}
            {profile.role === "EMPLOYEE" && (
              <>
                <Route path="/tasks" element={<Layout role="EMPLOYEE"><EmployeeTasksPage /></Layout>} />
                <Route path="/tasks/:id" element={<Layout role="EMPLOYEE"><TaskDetailPage /></Layout>} />
                <Route path="/payroll" element={<Layout role="EMPLOYEE"><EmployeePayrollPage /></Layout>} />
                
                {/* BPM Employee Routes */}
                <Route path="/bpm" element={<Layout role="EMPLOYEE"><BPMHomePage /></Layout>} />
                <Route path="/bpm/new" element={<Layout role="EMPLOYEE"><BPMNewRecordSelectorPage /></Layout>} />
                <Route path="/bpm/new/:type" element={<Layout role="EMPLOYEE"><BPMRecordFormPage /></Layout>} />
                <Route path="/bpm/history" element={<Layout role="EMPLOYEE"><BPMHistoryPage /></Layout>} />
                <Route path="/bpm/record/:id" element={<Layout role="EMPLOYEE"><BPMRecordDetailPage /></Layout>} />
              </>
            )}

            {/* Shared Routes */}
            <Route path="/notifications" element={<Layout role={profile.role}><NotificationsPage /></Layout>} />
            <Route path="/profile" element={<Layout role={profile.role}><ProfilePage /></Layout>} />
            
            {/* Fallback */}
            <Route path="*" element={<Navigate to={profile.role === "ADMIN" ? "/admin" : "/tasks"} />} />
          </>
        ) : user && !profileLoading ? (
          /* User logged in but no profile found in Firestore */
          <Route path="*" element={
            <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F5F0] p-6 text-center">
              <div className="text-4xl mb-4">⚠️</div>
              <h1 className="text-2xl font-bold text-[#141414]">Perfil no encontrado</h1>
              <p className="text-gray-500 mt-2 max-w-xs">Tu cuenta no tiene un perfil configurado en el sistema. Contacta al administrador.</p>
              <button 
                onClick={() => auth.signOut()}
                className="mt-6 text-[#F27D26] font-bold hover:underline"
              >
                Cerrar Sesión
              </button>
            </div>
          } />
        ) : null}

        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}
