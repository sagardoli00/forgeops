import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, ShieldAlert, Upload } from "lucide-react";
import { useAuth } from "../../auth/useAuth";
import { authApi } from "../../api/authApi";
import { getErrorMessage } from "../../api/httpClient";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/layout/ToastContext";
import pageStyles from "../../styles/page.module.css";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export function AccountSettingsPage() {
  const { user, logout, logoutAll, updateUserProfileImage } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [logoutAllLoading, setLogoutAllLoading] = useState(false);
  const [sessionError, setSessionError] = useState("");

  async function handleImageSelected(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || uploading) return;

    setUploadError("");

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError("Please select a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setUploadError("Profile image must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const res = await authApi.uploadProfileImage(file);
      updateUserProfileImage(res.profileImage);
      toast.success("Profile image updated.");
    } catch (err) {
      setUploadError(getErrorMessage(err, "Failed to upload profile image."));
    } finally {
      setUploading(false);
    }
  }

  async function handleLogoutCurrent() {
    if (logoutLoading) return;
    setLogoutLoading(true);
    try {
      await logout();
      toast.info("Signed out.");
      navigate("/login", { replace: true });
    } finally {
      setLogoutLoading(false);
    }
  }

  async function handleLogoutAll() {
    if (logoutAllLoading) return;
    setLogoutAllLoading(true);
    setSessionError("");

    try {
      await logoutAll();
      setLogoutAllOpen(false);
      toast.success("Signed out from all devices.");
      navigate("/login", { replace: true });
    } catch (err) {
      setLogoutAllOpen(false);
      setSessionError(
        getErrorMessage(err, "Unable to revoke all active sessions.")
      );
    } finally {
      setLogoutAllLoading(false);
    }
  }

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <h1 className={pageStyles.pageTitle}>Account Settings</h1>
          <p className={pageStyles.pageSubtitle}>
            Manage your ForgeOps profile avatar and active authentication sessions.
          </p>
        </div>
      </div>

      <div className={pageStyles.grid2}>
        <Card>
          <CardHeader
            title="Profile"
            description="Your account details returned by GET /profile."
          />
          <CardBody>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "16px",
                flexWrap: "wrap",
              }}
            >
              <Avatar
                src={user?.profileImage?.url}
                name={user?.name}
                email={user?.email}
                size="lg"
              />
              <div>
                <div style={{ fontSize: "16px", fontWeight: 600 }}>
                  {user?.name || "—"}
                </div>
                <div
                  style={{
                    fontSize: "13px",
                    color: "var(--color-text-secondary)",
                    marginTop: "2px",
                  }}
                >
                  {user?.email || "—"}
                </div>
                <div style={{ marginTop: "8px" }}>
                  <Badge variant={user?.isVerified ? "success" : "warning"}>
                    {user?.isVerified ? "Verified account" : "Pending verification"}
                  </Badge>
                </div>
              </div>
            </div>

            <div
              style={{
                marginTop: "20px",
                paddingTop: "16px",
                borderTop: "1px solid var(--color-border)",
              }}
            >
              {uploadError && (
                <div style={{ marginBottom: "12px" }}>
                  <Alert variant="error" message={uploadError} />
                </div>
              )}

              <label style={{ display: "inline-block" }}>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageSelected}
                  disabled={uploading}
                  className="sr-only"
                />
                <span
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.currentTarget.previousElementSibling?.click();
                    }
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    height: "38px",
                    padding: "0 16px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--color-border-strong)",
                    backgroundColor: "var(--color-surface)",
                    color: "var(--color-text-primary)",
                    fontSize: "14px",
                    fontWeight: 500,
                    cursor: uploading ? "not-allowed" : "pointer",
                    opacity: uploading ? 0.6 : 1,
                  }}
                >
                  <Upload size={15} />
                  {uploading ? "Uploading avatar..." : "Upload profile image"}
                </span>
              </label>

              <p
                style={{
                  marginTop: "8px",
                  fontSize: "12px",
                  color: "var(--color-text-muted)",
                }}
              >
                Accepts JPG, PNG, or WEBP up to 5 MB.
              </p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Sessions & security"
            description="Access tokens are held in memory; refresh sessions use HttpOnly cookies."
          />
          <CardBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {sessionError && <Alert variant="error" message={sessionError} />}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  paddingBottom: "14px",
                  borderBottom: "1px solid var(--color-border)",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>Current session</div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "var(--color-text-secondary)",
                    }}
                  >
                    Revoke the refresh token for this browser session.
                  </div>
                </div>
                <Button
                  variant="secondary"
                  loading={logoutLoading}
                  onClick={handleLogoutCurrent}
                >
                  <LogOut size={15} />
                  Sign out
                </Button>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>All active devices</div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "var(--color-text-secondary)",
                    }}
                  >
                    Invalidate all stored refresh tokens across every device.
                  </div>
                </div>
                <Button variant="danger" onClick={() => setLogoutAllOpen(true)}>
                  <ShieldAlert size={15} />
                  Sign out all
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      <ConfirmDialog
        open={logoutAllOpen}
        title="Sign out from all devices"
        description="This will revoke every active refresh token for your account, including this session. You will need to sign in again."
        confirmLabel="Sign out everywhere"
        loading={logoutAllLoading}
        onConfirm={handleLogoutAll}
        onCancel={() => setLogoutAllOpen(false)}
      />
    </div>
  );
}
