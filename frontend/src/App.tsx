import { Link, BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { AdminDashboard } from "./pages/AdminDashboard";
import { EventDetail } from "./pages/EventDetail";
import { MemberDashboard } from "./pages/MemberDashboard";
import { MemberEvent } from "./pages/MemberEvent";
import { GalleryAccess } from "./pages/GalleryAccess";

export default function App() {
  return (
    <BrowserRouter><div className="rv-bar"><span>Ruthvik Reddy</span><a href="https://ruthvik-portfolio-gules.vercel.app/#projects" target="_blank" rel="noopener noreferrer">Portfolio <span aria-hidden="true">↗</span></a></div>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/gallery/:slug" element={<GalleryAccess />} />

          <Route
            path="/admin"
            element={
              <ProtectedRoute role="ADMIN">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events/:eventId"
            element={
              <ProtectedRoute role="ADMIN">
                <EventDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/member"
            element={
              <ProtectedRoute role="MEMBER">
                <MemberDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/member/events/:eventId"
            element={
              <ProtectedRoute role="MEMBER">
                <MemberEvent />
              </ProtectedRoute>
            }
          />
        <Route path="*" element={<main className="shell"><h1>Page unavailable</h1><Link to="/">Return to Contact Sheet →</Link></main>} /></Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
