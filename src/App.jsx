import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import PublicLayout from "./components/layout/PublicLayout.jsx";
import DashboardLayout from "./components/layout/DashboardLayout.jsx";
import ProtectedRoute from "./routes/ProtectedRoute.jsx";
import { PageLoader } from "./components/common/Loading.jsx";
import ScrollToTop from "./routes/ScrollToTop.jsx";

// Public pages load with the first bundle; each dashboard is its own chunk so
// visitors never download admin or member code.
import HomePage from "./features/visitor/pages/HomePage.jsx";
import ClassesPage from "./features/visitor/pages/ClassesPage.jsx";
import TrainersPage from "./features/visitor/pages/TrainersPage.jsx";
import PlansPage from "./features/visitor/pages/PlansPage.jsx";
import LoginPage from "./features/visitor/pages/LoginPage.jsx";
import NotFoundPage from "./features/visitor/pages/NotFoundPage.jsx";

const AdminDashboard = lazy(() => import("./features/admin/pages/AdminDashboard.jsx"));
const MembersPage = lazy(() => import("./features/admin/pages/MembersPage.jsx"));
const AdminSubscriptionsPage = lazy(() => import("./features/admin/pages/SubscriptionsPage.jsx"));
const PaymentsPage = lazy(() => import("./features/admin/pages/PaymentsPage.jsx"));
const AdminClassesPage = lazy(() => import("./features/admin/pages/ClassesAdminPage.jsx"));
const AdminBookingsPage = lazy(() => import("./features/admin/pages/BookingsAdminPage.jsx"));
const AdminTrainersPage = lazy(() => import("./features/admin/pages/TrainersAdminPage.jsx"));
const AdminPlansPage = lazy(() => import("./features/admin/pages/PlansAdminPage.jsx"));
const AdminAccountPage = lazy(() => import("./features/admin/pages/AccountPage.jsx"));

const MemberDashboard = lazy(() => import("./features/member/pages/MemberDashboard.jsx"));
const MemberClassesPage = lazy(() => import("./features/member/pages/MemberClassesPage.jsx"));
const MyBookingsPage = lazy(() => import("./features/member/pages/MyBookingsPage.jsx"));
const MySubscriptionPage = lazy(() => import("./features/member/pages/MySubscriptionPage.jsx"));
const ProfilePage = lazy(() => import("./features/member/pages/ProfilePage.jsx"));

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/classes" element={<ClassesPage />} />
            <Route path="/trainers" element={<TrainersPage />} />
            <Route path="/plans" element={<PlansPage />} />
            <Route path="/login" element={<LoginPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
            <Route path="/admin" element={<DashboardLayout role="ADMIN" />}>
              <Route index element={<AdminDashboard />} />
              <Route path="members" element={<MembersPage />} />
              <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="classes" element={<AdminClassesPage />} />
              <Route path="bookings" element={<AdminBookingsPage />} />
              <Route path="trainers" element={<AdminTrainersPage />} />
              <Route path="plans" element={<AdminPlansPage />} />
              <Route path="account" element={<AdminAccountPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowedRoles={["MEMBER"]} />}>
            <Route path="/member" element={<DashboardLayout role="MEMBER" />}>
              <Route index element={<MemberDashboard />} />
              <Route path="classes" element={<MemberClassesPage />} />
              <Route path="bookings" element={<MyBookingsPage />} />
              <Route path="subscription" element={<MySubscriptionPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route path="/dashboard" element={<Navigate to="/login" replace />} />
          <Route element={<PublicLayout />}>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
