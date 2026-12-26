import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authApi } from "../../api/authApi";
import { ApiError, getErrorMessage } from "../../api/httpClient";
import { AuthLayout } from "../../components/layout/AuthLayout";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import styles from "./authForm.module.css";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") || "";

  const [token, setToken] = useState(initialToken);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState("");
  const [verifiedMessage, setVerifiedMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);

  const submitToken = useCallback(async (rawToken) => {
    const trimmed = rawToken.trim();
    if (!trimmed) {
      setFieldErrors({ token: "Verification token is required." });
      return;
    }

    setFieldErrors({});
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await authApi.verifyEmail({ token: trimmed });
      setVerifiedMessage(res?.message || "Email verified successfully.");
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors || {});
      }
      setErrorMsg(getErrorMessage(error, "Unable to verify email."));
    } finally {
      setSubmitting(false);
    }
  }, []);

  useEffect(() => {
    if (initialToken && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      submitToken(initialToken);
    }
  }, [initialToken, submitToken]);

  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    submitToken(token);
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Confirm your email address using the verification token sent to you."
      footer={<Link to="/login">Back to sign in</Link>}
    >
      {verifiedMessage ? (
        <div className={styles.form}>
          <Alert variant="success" title="Verified" message={verifiedMessage} />
          <Link to="/login" style={{ textDecoration: "none" }}>
            <Button fullWidth>Sign in to your account</Button>
          </Link>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {errorMsg && <Alert variant="error" message={errorMsg} />}

          <Input
            label="Verification token"
            name="token"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            error={fieldErrors.token}
            placeholder="Paste verification token"
          />

          <Button type="submit" fullWidth loading={submitting}>
            {submitting ? "Verifying..." : "Verify email"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
