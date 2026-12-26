import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";

export function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "24px",
        gap: "10px",
      }}
    >
      <div
        style={{
          fontSize: "12px",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "var(--color-text-muted)",
        }}
      >
        404
      </div>
      <h1 style={{ fontSize: "24px", fontWeight: 700 }}>Page not found</h1>
      <p style={{ color: "var(--color-text-secondary)", maxWidth: "400px" }}>
        The page you requested does not exist or has been moved.
      </p>
      <div style={{ marginTop: "8px" }}>
        <Link to="/" style={{ textDecoration: "none" }}>
          <Button>Return to dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
