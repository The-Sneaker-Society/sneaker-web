import React from "react";
import { Route, Routes } from "react-router-dom";
import "./App.css";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { useMode, ColorModeContext, getDarkTheme } from "./theme/theme";
import HomePage from "./pages/HomePage/HomePage";
import ErrorPage from "./pages/ErrorPage";
import StripeSignupPage from "./pages/StripeSignUpPage/StripeSignupPage";
import LoginPage from "./pages/Login/LoginPage";
import { LogoutPage } from "./pages/Logout/LogoutPage";
import SignupMember from "./pages/SignUpMemberPage/SignUpMemberPage";
import { ProtectedRoute } from "./components/ProtectedRoute";
import PaymentStatus from "./pages/PaymentStatus/PaymentStatus";
import SignUpUser from "./pages/Signup User/SignupUser";
import UserSignupCallback from "./pages/UserSignupCallback/UserSignupCallback";
import SignUpCallback from "./pages/SignUpCallback/SignUpCallback";
import LoginSSOCallback from "./pages/LoginSSOCallback/LoginSSOCallback";
import DashboardRouter from "./routes/DashboardRouter";
import MemberRoutes from "./routes/MemberRoutes";
import UserRoutes from "./routes/UserRoutes";
import AdminRoutes from "./routes/AdminRoutes";
import MySociety from "./pages/Dashboard/Discover";
import RoleAuthShell from "./components/RoleAuthShell";
import SuspendedAccountPage from "./pages/Suspended/SuspendedAccountPage";
import UserDisputeViewPage from "./pages/Suspended/UserDisputeViewPage";
import WindDownOrderPage from "./pages/Suspended/WindDownOrderPage";

const darkTheme = getDarkTheme();

function App() {
  const [theme, colorMode] = useMode();

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <div className="App">
          <div className="content-container">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={
                <ThemeProvider theme={darkTheme}>
                  <CssBaseline />
                  <HomePage />
                </ThemeProvider>
              } />
              <Route
                element={
                  <ThemeProvider theme={darkTheme}>
                    <CssBaseline />
                    <RoleAuthShell />
                  </ThemeProvider>
                }
              >
                <Route path="/login" element={<LoginPage />} />
                <Route path="member/signup" element={<SignupMember />} />
                <Route path="user/signup" element={<SignUpUser />} />
              </Route>
              <Route path="/login/sso-callback" element={<LoginSSOCallback />} />
              <Route path="/logout" element={<LogoutPage />} />
              <Route path="stripeOnboarding" element={<StripeSignupPage />} />
              <Route
                path="/paymentSuccess/:contractId"
                element={<PaymentStatus success={true} />}
              />
              <Route
                path="/paymentFail/:contractId"
                element={<PaymentStatus success={false} />}
              />
              <Route path="user/signup/callback" element={<UserSignupCallback />} />
              <Route path="/mysociety" element={<MySociety />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute requireRole={["member", "client", "admin"]}>
                    <DashboardRouter />
                  </ProtectedRoute>
                }
              />

              {/* Protected Routes - Member */}
              <Route
                path="/member/*"
                element={
                  <ProtectedRoute requireRole="member">
                    <MemberRoutes />
                  </ProtectedRoute>
                }
              />

              {/* Protected Routes - User */}
              <Route
                path="/user/*"
                element={
                  <ProtectedRoute requireRole="client">
                    <UserRoutes />
                  </ProtectedRoute>
                }
              />

              {/* Protected Routes - Admin */}
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute requireRole="admin">
                    <AdminRoutes />
                  </ProtectedRoute>
                }
              />

              {/* Protected Routes - Suspended Account & Read-Only Dispute View */}
              <Route
                path="/suspended"
                element={
                  <ProtectedRoute allowBanned>
                    <SuspendedAccountPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dispute-view/:orderRef"
                element={
                  <ProtectedRoute allowBanned>
                    <UserDisputeViewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/wind-down/:orderRef"
                element={
                  <ProtectedRoute allowBanned>
                    <WindDownOrderPage />
                  </ProtectedRoute>
                }
              />

              {/* Error Page Route */}
              <Route path="*" element={<ErrorPage />} />
            </Routes>
          </div>
        </div>
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export default App;
