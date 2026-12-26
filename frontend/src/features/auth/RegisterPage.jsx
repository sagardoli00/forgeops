import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { ApiError, getErrorMessage } from "../../api/httpClient";
import { AuthLayout } from "../../components/layout/AuthLayout";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import styles from "./authForm.module.css";

export function RegisterPage() {
  const { register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [createdUser, setCreatedUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setFormError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const nextErrors = {};

    if (!trimmedName || trimmedName.length < 3 || trimmedName.length > 50) {
      nextErrors.name = "Name must be between 3 and 50 characters.";
    }
    if (!trimmedEmail) {
      nextErrors.email = "Email is required.";
    }
    if (!password || password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });
      setCreatedUser(res.user);
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors || {});
      }
      setFormError(getErrorMessage(error, "Unable to create account."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your ForgeOps account"
      subtitle="Start managing engineering projects and organizations."
      footer={
        <div className={styles.links}>
          <span>Already have an account?</span>
          <Link to="/login">Sign in</Link>
        </div>
      }
    >
      {createdUser ? (
        <div className={styles.form}>
          <Alert
            variant="success"
            title="Account created"
            message={
              createdUser.isVerified
                ? `Welcome, ${createdUser.name}. Your account is verified and ready for sign in.`
                : `Account created for ${createdUser.email}. Check your inbox for the verification link before signing in.`
            }
          />
          <Link to="/login" style={{ textDecoration: "none" }}>
            <Button fullWidth>Continue to sign in</Button>
          </Link>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {formError && <Alert variant="error" message={formError} />}

          <Input
            label="Full name"
            name="name"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
            hint="Between 3 and 50 characters."
            placeholder="Alex Rivera"
          />

          <Input
            label="Work email"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            placeholder="alex@company.com"
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            hint="Minimum 8 characters."
            placeholder="Create a strong password"
          />

          <Button type="submit" fullWidth loading={submitting}>
            {submitting ? "Creating account..." : "Create account"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
