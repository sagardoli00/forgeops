import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, X } from "lucide-react";
import { organizationApi } from "../../api/organizationApi";
import { ApiError, getErrorMessage } from "../../api/httpClient";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Alert } from "../../components/ui/Alert";
import { useToast } from "../../components/layout/ToastContext";
import pageStyles from "../../styles/page.module.css";

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [token, setToken] = useState(searchParams.get("token") || "");
  const [fieldError, setFieldError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [rejectedMsg, setRejectedMsg] = useState("");
  const [submittingAction, setSubmittingAction] = useState(null); // "accept" | "reject" | null

  async function handleAction(action) {
    if (submittingAction) return;

    const trimmed = token.trim();
    setFieldError("");
    setErrorMsg("");
    setRejectedMsg("");

    if (!trimmed) {
      setFieldError("Invitation token is required.");
      return;
    }

    setSubmittingAction(action);
    try {
      if (action === "accept") {
        const res = await organizationApi.acceptInvitation(trimmed);
        toast.success("Invitation accepted. Welcome to the organization.");
        const orgId = res?.membership?.organization;
        navigate(orgId ? `/organizations/${orgId}` : "/organizations", {
          replace: true,
        });
      } else {
        const res = await organizationApi.rejectInvitation(trimmed);
        setRejectedMsg(
          res?.message || "Invitation rejected successfully."
        );
        toast.info("Invitation rejected.");
      }
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors?.token) {
        setFieldError(err.fieldErrors.token);
      }
      setErrorMsg(
        getErrorMessage(err, `Unable to ${action} this invitation.`)
      );
    } finally {
      setSubmittingAction(null);
    }
  }

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <h1 className={pageStyles.pageTitle}>Organization Invitation</h1>
          <p className={pageStyles.pageSubtitle}>
            Accept or decline an organization invitation using the token from your invitation email.
          </p>
        </div>
      </div>

      <div style={{ maxWidth: "560px" }}>
        <Card>
          <CardHeader
            title="Respond to invitation"
            description="If you followed an invitation link, your token is pre-filled below."
          />
          <CardBody>
            {rejectedMsg ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <Alert variant="info" message={rejectedMsg} />
                <Link to="/organizations" style={{ textDecoration: "none" }}>
                  <Button variant="secondary">Back to organizations</Button>
                </Link>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {errorMsg && <Alert variant="error" message={errorMsg} />}

                <Input
                  label="Invitation token"
                  name="token"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  error={fieldError}
                  placeholder="Paste invitation token"
                />

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <Button
                    onClick={() => handleAction("accept")}
                    loading={submittingAction === "accept"}
                    disabled={Boolean(submittingAction)}
                  >
                    <Check size={16} />
                    Accept invitation
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleAction("reject")}
                    loading={submittingAction === "reject"}
                    disabled={Boolean(submittingAction)}
                  >
                    <X size={16} />
                    Reject invitation
                  </Button>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
