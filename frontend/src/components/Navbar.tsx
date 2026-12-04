import { Brand } from "./Brand";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header style={{ borderBottom: "1px solid var(--border)" }}>
      <div
        className="shell"
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 68 }}
      >
        <Brand/>
        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <span className="mono" style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
              {user.name} · {user.role === "ADMIN" ? "Lead" : "Team"}
            </span>
            <button
              className="btn"
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
