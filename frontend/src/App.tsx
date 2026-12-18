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
    <BrowserRouter><style>{`a.rr-orbit {
  position:fixed; right:max(16px,env(safe-area-inset-right)); bottom:calc(20px + env(safe-area-inset-bottom)); z-index:99;
  display:grid; place-items:center; width:46px; height:46px; box-sizing:border-box; padding:0; margin:0;
  background:linear-gradient(145deg,#27334a,#09101c); color:white; border:1px solid #ffffffb0; border-radius:50%;
  box-shadow:0 4px 16px #07132638,inset 0 1px 1px #ffffff30; text-decoration:none;
  font:800 16px/1 system-ui,sans-serif; letter-spacing:-1px; pointer-events:auto;
}
a.rr-orbit::before { content:"Portfolio"; position:absolute; right:calc(100% + 9px); top:50%; transform:translate(5px,-50%); opacity:0; pointer-events:none; background:#101929; color:#fff; padding:9px 13px; border-radius:10px; font:600 13px/1.2 system-ui,sans-serif; letter-spacing:normal; box-shadow:0 4px 16px #07132624 }
a.rr-orbit:is(:hover,:focus-visible) { color:white; text-decoration:none; outline:2px solid #63dccc; outline-offset:2px }
a.rr-orbit:is(:hover,:focus-visible)::before { opacity:1; transform:translate(0,-50%) }
@media(prefers-reduced-motion:no-preference){a.rr-orbit::before{transition:opacity .18s,transform .18s}}
`}</style>
<a className="rr-orbit" aria-label="RR — Portfolio" href="https://ruthvik-portfolio-gules.vercel.app/#projects" target="_blank" rel="noopener noreferrer">RR</a>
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
