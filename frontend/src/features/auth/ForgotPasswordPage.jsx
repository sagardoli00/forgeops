import { useState } from "react";
import { Link } from "react-router-dom";
import { authApi } from "../../api/authApi";
import { ApiError, getErrorMessage } from "../../api/httpClient";
import { AuthLayout } from "../../components/layout/AuthLayout";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import styles from "./authForm.module.css";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setErrorMsg("");

    if (!email.trim()) {
      setFieldErrors({ email: "Email is required." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword({ email: email.trim() });
      setSentMessage(
        res?.message || "Password reset instructions have been sent."
      );
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors || {});
      }
      setErrorMsg(getErrorMessage(error, "Unable to send reset email."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email address and we will send you a password reset link."
      footer={<Link to="/login">Return to sign in</Link>}
    >
      {sentMessage ? (
        <div className={styles.form}>
          <Alert variant="success" title="Email sent" message={sentMessage} />
          <Link to="/reset-password" style={{ textDecoration: "none" }}>
            <Button variant="secondary" fullWidth>
              Have a reset token? Enter it here
            </Button>
          </Link>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {errorMsg && <Alert variant="error" message={errorMsg} />}

          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            placeholder="you@company.com"
          />

          <Button type="submit" fullWidth loading={submitting}>
            {submitting ? "Sending reset link..." : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
