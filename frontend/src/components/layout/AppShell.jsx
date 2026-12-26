import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  Settings,
  X,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth";
import { healthApi } from "../../api/healthApi";
import { Avatar } from "../ui/Avatar";
import { useToast } from "./ToastContext";
import styles from "./AppShell.module.css";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/accept-invitation", label: "Invitations", icon: MailCheck },
  { to: "/settings/account", label: "Account Settings", icon: Settings },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [apiHealth, setApiHealth] = useState("checking"); // "healthy" | "unhealthy" | "checking"

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const res = await healthApi.check({ signal: controller.signal });
        setApiHealth(res?.status === "healthy" ? "healthy" : "unhealthy");
      } catch (err) {
        if (err?.kind !== "aborted") {
          setApiHealth("unhealthy");
        }
      }
    }

    checkHealth();
    return () => controller.abort();
  }, []);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      toast.info("Signed out of ForgeOps.");
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className={styles.shell}>
      {mobileMenuOpen && (
        <div
          className={styles.mobileBackdrop}
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${styles.sidebar} ${
          mobileMenuOpen ? styles.sidebarOpen : ""
        }`}
        aria-label="Primary navigation"
      >
        <div className={styles.brandRow}>
          <NavLink to="/" className={styles.brandLink}>
            <img src="/favicon.svg" alt="" width={24} height={24} />
            <span>ForgeOps</span>
          </NavLink>
          <button
            type="button"
            className={styles.closeMobileBtn}
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.nav}>
          <div className={styles.navLabel}>Workspace</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`
                }
              >
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userCard}>
            <Avatar
              src={user?.profileImage?.url}
              name={user?.name}
              email={user?.email}
              size="md"
            />
            <div className={styles.userMeta}>
              <div className={styles.userName}>{user?.name || "User"}</div>
              <div className={styles.userEmail}>{user?.email || ""}</div>
            </div>
          </div>

          <button
            type="button"
            className={styles.logoutBtn}
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut size={14} aria-hidden="true" />
            <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </aside>

      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.menuBtn}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <span
              style={{
                fontSize: "13px",
                color: "var(--color-text-secondary)",
                fontWeight: 500,
              }}
            >
              ForgeOps Operations Platform
            </span>
          </div>

          <div
            className={styles.healthPill}
            title="Live status from GET /health"
          >
            <span
              className={`${styles.dot} ${
                apiHealth === "healthy"
                  ? styles.dotHealthy
                  : apiHealth === "unhealthy"
                  ? styles.dotUnhealthy
                  : ""
              }`}
              aria-hidden="true"
            />
            <span>
              {apiHealth === "healthy"
                ? "API Healthy"
                : apiHealth === "unhealthy"
                ? "API Degraded"
                : "Checking API..."}
            </span>
          </div>
        </header>

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
