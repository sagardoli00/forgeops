import { Component } from "react";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.error("Unhandled UI error:", error);
    }
  }

  render() {
    if (this.state.hasError) {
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
              title="Application error"
              message="An unexpected error occurred while rendering this page."
            />
            <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
              <Button onClick={() => window.location.reload()}>Reload page</Button>
              <Button
                variant="secondary"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.assign("/");
                }}
              >
                Return to dashboard
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
