import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";
import { Spinner } from "../components/ui/Spinner";
import { Button } from "../components/ui/Button";
import { Alert } from "../components/ui/Alert";

export function ProtectedRoute() {
  const { status, bootstrapError, retryBootstrap } = useAuth();
  const location = useLocation();

  if (status === "bootstrapping") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
          color: "var(--color-text-secondary)",
        }}
      >
        <Spinner size="lg" />
        <span>Restoring your ForgeOps session...</span>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: "460px", width: "100%" }}>
          <Alert
            variant="error"
            title="Unable to verify session"
            message={
              bootstrapError ||
              "Cannot connect to the ForgeOps API server right now."
            }
          />
          <div style={{ marginTop: "16px", display: "flex", gap: "12px" }}>
            <Button onClick={retryBootstrap}>Retry connection</Button>
          </div>
        </div>
      </div>
    );
  }

  if (status === "unauthenticated") {
    const redirectTo = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from: redirectTo }} />;
  }

  return <Outlet />;
}
