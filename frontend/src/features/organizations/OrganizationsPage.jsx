import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Building2, MailCheck, Plus } from "lucide-react";
import { organizationApi } from "../../api/organizationApi";
import { ApiError, getErrorMessage, isAbortError } from "../../api/httpClient";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Alert } from "../../components/ui/Alert";
import { Spinner } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { useToast } from "../../components/layout/ToastContext";
import { ROLE_BADGE_VARIANT } from "./organizationConstants";
import { formatDate } from "../../utils/formatters";
import pageStyles from "../../styles/page.module.css";

export function OrganizationsPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadOrganizations = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const res = await organizationApi.list({ signal });
      setOrganizations(Array.isArray(res.organizations) ? res.organizations : []);
    } catch (err) {
      if (!isAbortError(err)) {
        setError(getErrorMessage(err, "Unable to load organizations."));
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadOrganizations(controller.signal);
    return () => controller.abort();
  }, [loadOrganizations]);

  function openCreateModal() {
    setName("");
    setDescription("");
    setFieldErrors({});
    setFormError("");
    setCreateOpen(true);
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setFormError("");

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const nextErrors = {};

    if (!trimmedName || trimmedName.length < 3 || trimmedName.length > 100) {
      nextErrors.name = "Organization name must be between 3 and 100 characters.";
    }
    if (trimmedDescription.length > 500) {
      nextErrors.description = "Description cannot exceed 500 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await organizationApi.create({
        name: trimmedName,
        description: trimmedDescription,
      });
      setCreateOpen(false);
      toast.success(`Created organization "${res.organization.name}".`);
      navigate(`/organizations/${res.organization._id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors || {});
        if (err.status === 409) {
          setFieldErrors((prev) => ({ ...prev, name: err.message }));
        }
      }
      setFormError(getErrorMessage(err, "Unable to create organization."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <h1 className={pageStyles.pageTitle}>Organizations</h1>
          <p className={pageStyles.pageSubtitle}>
            Manage organizations, team memberships, role permissions, and invitations.
          </p>
        </div>

        <div className={pageStyles.headerActions}>
          <Link to="/accept-invitation" style={{ textDecoration: "none" }}>
            <Button variant="secondary">
              <MailCheck size={16} />
              Respond to invitation
            </Button>
          </Link>
          <Button onClick={openCreateModal}>
            <Plus size={16} />
            New organization
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="error" message={error}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadOrganizations()}
          >
            Retry
          </Button>
        </Alert>
      )}

      {loading ? (
        <Card>
          <div className={pageStyles.loadingBox}>
            <Spinner />
            <span>Loading organizations...</span>
          </div>
        </Card>
      ) : organizations.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No organizations yet"
          description="Create an organization to collaborate with team members or accept an invitation token."
          action={
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <Button onClick={openCreateModal}>
                <Plus size={16} />
                Create organization
              </Button>
              <Link to="/accept-invitation" style={{ textDecoration: "none" }}>
                <Button variant="secondary">Accept invitation</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className={pageStyles.grid2}>
          {organizations.map((org) => (
            <Card key={org._id}>
              <div
                style={{
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  height: "100%",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <h2
                        style={{
                          fontSize: "17px",
                          fontWeight: 600,
                          color: "var(--color-text-primary)",
                        }}
                      >
                        {org.name}
                      </h2>
                      <div
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "12px",
                          color: "var(--color-text-muted)",
                          marginTop: "2px",
                        }}
                      >
                        /{org.slug}
                      </div>
                    </div>
                    <Badge variant={ROLE_BADGE_VARIANT[org.role] || "neutral"}>
                      {org.role}
                    </Badge>
                  </div>

                  <p
                    style={{
                      marginTop: "10px",
                      fontSize: "13px",
                      color: "var(--color-text-secondary)",
                      lineHeight: 1.5,
                    }}
                  >
                    {org.description || "No description provided."}
                  </p>
                </div>

                <div
                  style={{
                    paddingTop: "12px",
                    borderTop: "1px solid var(--color-border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "12px",
                    color: "var(--color-text-muted)",
                  }}
                >
                  <span>Created {formatDate(org.createdAt)}</span>
                  <Link
                    to={`/organizations/${org._id}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      fontWeight: 600,
                      fontSize: "13px",
                    }}
                  >
                    Open workspace
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create organization"
        disableClose={submitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" form="create-org-form" loading={submitting}>
              {submitting ? "Creating..." : "Create organization"}
            </Button>
          </>
        }
      >
        <form
          id="create-org-form"
          onSubmit={handleCreateSubmit}
          noValidate
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          {formError && <Alert variant="error" message={formError} />}

          <Input
            label="Organization name"
            name="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
            hint="3 to 100 characters. Generates a unique organization slug."
            placeholder="e.g. Acme Platform Engineering"
          />

          <Textarea
            label="Description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={fieldErrors.description}
            hint="Optional summary up to 500 characters."
            placeholder="Describe your organization or engineering group..."
          />
        </form>
      </Modal>
    </div>
  );
}
