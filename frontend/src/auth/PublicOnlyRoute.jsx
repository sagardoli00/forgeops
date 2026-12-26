import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";
import { Spinner } from "../components/ui/Spinner";

export function PublicOnlyRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "bootstrapping") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Spinner size="lg" />
      </div>
    );
  }

  if (status === "authenticated") {
    const target = location.state?.from || "/";
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
