import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authApi } from "../../api/authApi";
import { ApiError, getErrorMessage } from "../../api/httpClient";
import { AuthLayout } from "../../components/layout/AuthLayout";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import styles from "./authForm.module.css";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get("token") || "";

  const [token, setToken] = useState(urlToken);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setErrorMsg("");

    const nextErrors = {};
    if (!token.trim()) nextErrors.token = "Reset token is required.";
    if (!password || password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({
        token: token.trim(),
        password,
      });
      setResetMessage(res?.message || "Password reset successfully.");
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors || {});
      }
      setErrorMsg(getErrorMessage(error, "Unable to reset password."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a new password of at least 8 characters for your account."
      footer={<Link to="/login">Return to sign in</Link>}
    >
      {resetMessage ? (
        <div className={styles.form}>
          <Alert
            variant="success"
            title="Password updated"
            message={resetMessage}
          />
          <Link to="/login" style={{ textDecoration: "none" }}>
            <Button fullWidth>Sign in with new password</Button>
          </Link>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {errorMsg && <Alert variant="error" message={errorMsg} />}

          {!urlToken && (
            <Input
              label="Reset token"
              name="token"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              error={fieldErrors.token}
              placeholder="Paste reset token from your email"
            />
          )}

          <Input
            label="New password"
            type="password"
            name="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            hint="Minimum 8 characters."
            placeholder="Enter new password"
          />

          <Input
            label="Confirm new password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
            placeholder="Re-enter new password"
          />

          <Button type="submit" fullWidth loading={submitting}>
            {submitting ? "Resetting password..." : "Reset password"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
