import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Building2,
  FolderKanban,
  Plus,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth";
import { projectApi } from "../../api/projectApi";
import { organizationApi } from "../../api/organizationApi";
import { healthApi } from "../../api/healthApi";
import { getErrorMessage, isAbortError } from "../../api/httpClient";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import { Spinner } from "../../components/ui/Spinner";
import {
  PRIORITY_BADGE_VARIANT,
  STATUS_BADGE_VARIANT,
} from "../projects/projectConstants";
import { ROLE_BADGE_VARIANT } from "../organizations/organizationConstants";
import { formatDate } from "../../utils/formatters";
import pageStyles from "../../styles/page.module.css";

export function DashboardPage() {
  const { user } = useAuth();

  const [projects, setProjects] = useState([]);
  const [totalProjects, setTotalProjects] = useState(0);
  const [organizations, setOrganizations] = useState([]);
  const [healthStatus, setHealthStatus] = useState("checking");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    const [projectsResult, orgsResult, healthResult] = await Promise.allSettled([
      projectApi.list({ page: 1, limit: 5, sort: "newest" }, { signal }),
      organizationApi.list({ signal }),
      healthApi.check({ signal }),
    ]);

    if (signal?.aborted) return;

    const errors = [];

    if (projectsResult.status === "fulfilled") {
      setProjects(
        Array.isArray(projectsResult.value.projects)
          ? projectsResult.value.projects
          : []
      );
      setTotalProjects(projectsResult.value.totalProjects ?? 0);
    } else if (!isAbortError(projectsResult.reason)) {
      errors.push(
        getErrorMessage(projectsResult.reason, "Could not load projects.")
      );
    }

    if (orgsResult.status === "fulfilled") {
      setOrganizations(
        Array.isArray(orgsResult.value.organizations)
          ? orgsResult.value.organizations
          : []
      );
    } else if (!isAbortError(orgsResult.reason)) {
      errors.push(
        getErrorMessage(orgsResult.reason, "Could not load organizations.")
      );
    }

    if (healthResult.status === "fulfilled") {
      setHealthStatus(
        healthResult.value?.status === "healthy" ? "healthy" : "unhealthy"
      );
    } else if (!isAbortError(healthResult.reason)) {
      setHealthStatus("unhealthy");
    }

    if (errors.length > 0) {
      setError(errors.join(" "));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <h1 className={pageStyles.pageTitle}>
            Welcome back{user?.name ? `, ${user.name}` : ""}
          </h1>
          <p className={pageStyles.pageSubtitle}>
            Operational overview of your ForgeOps projects, organizations, and API status.
          </p>
        </div>

        <div className={pageStyles.headerActions}>
          <Link to="/projects" style={{ textDecoration: "none" }}>
            <Button variant="secondary">
              <Plus size={15} />
              Manage projects
            </Button>
          </Link>
          <Link to="/organizations" style={{ textDecoration: "none" }}>
            <Button>
              <Building2 size={15} />
              Organizations
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <Alert variant="error" message={error}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadDashboard()}
          >
            Retry
          </Button>
        </Alert>
      )}

      <div className={pageStyles.grid3}>
        <Card>
          <CardBody>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "13px", color: "var(--color-text-secondary)", fontWeight: 500 }}>
                Total Projects
              </span>
              <FolderKanban size={18} color="var(--color-primary)" />
            </div>
            <div style={{ fontSize: "28px", fontWeight: 700, marginTop: "8px" }}>
              {loading ? "—" : totalProjects}
            </div>
            <div style={{ fontSize: "12px", color: "var(--color-text-muted)", marginTop: "4px" }}>
              Owned by your account
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "13px", color: "var(--color-text-secondary)", fontWeight: 500 }}>
                Organizations
              </span>
              <Building2 size={18} color="var(--color-primary)" />
            </div>
            <div style={{ fontSize: "28px", fontWeight: 700, marginTop: "8px" }}>
              {loading ? "—" : organizations.length}
            </div>
            <div style={{ fontSize: "12px", color: "var(--color-text-muted)", marginTop: "4px" }}>
              Active memberships
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "13px", color: "var(--color-text-secondary)", fontWeight: 500 }}>
                Backend Service
              </span>
              <Activity size={18} color="var(--color-primary)" />
            </div>
            <div style={{ marginTop: "12px" }}>
              <Badge
                variant={
                  healthStatus === "healthy"
                    ? "success"
                    : healthStatus === "unhealthy"
                    ? "danger"
                    : "neutral"
                }
              >
                {healthStatus === "healthy"
                  ? "Healthy"
                  : healthStatus === "unhealthy"
                  ? "Unhealthy"
                  : "Checking..."}
              </Badge>
            </div>
            <div style={{ fontSize: "12px", color: "var(--color-text-muted)", marginTop: "8px" }}>
              Reported by GET /health
            </div>
          </CardBody>
        </Card>
      </div>

      {loading ? (
        <Card>
          <div className={pageStyles.loadingBox}>
            <Spinner />
            <span>Loading workspace overview...</span>
          </div>
        </Card>
      ) : (
        <div className={pageStyles.grid2}>
          <Card>
            <CardHeader
              title="Recent projects"
              description="Most recently created projects."
              actions={
                <Link
                  to="/projects"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "13px",
                    fontWeight: 500,
                  }}
                >
                  View all
                  <ArrowRight size={14} />
                </Link>
              }
            />
            <CardBody>
              {projects.length === 0 ? (
                <p style={{ color: "var(--color-text-secondary)", fontSize: "13px" }}>
                  No projects created yet.{" "}
                  <Link to="/projects">Create your first project</Link>.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {projects.map((project) => (
                    <div
                      key={project._id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        paddingBottom: "12px",
                        borderBottom: "1px solid var(--color-border)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <Link
                          to={`/projects/${project._id}`}
                          style={{
                            fontWeight: 600,
                            color: "var(--color-text-primary)",
                            display: "block",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {project.title}
                        </Link>
                        <div style={{ fontSize: "12px", color: "var(--color-text-muted)" }}>
                          Due {formatDate(project.dueDate)}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                        <Badge
                          variant={
                            STATUS_BADGE_VARIANT[project.status] || "neutral"
                          }
                        >
                          {project.status}
                        </Badge>
                        <Badge
                          variant={
                            PRIORITY_BADGE_VARIANT[project.priority] || "neutral"
                          }
                        >
                          {project.priority}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Your organizations"
              description="Organizations where you hold an active membership."
              actions={
                <Link
                  to="/organizations"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "13px",
                    fontWeight: 500,
                  }}
                >
                  View all
                  <ArrowRight size={14} />
                </Link>
              }
            />
            <CardBody>
              {organizations.length === 0 ? (
                <p style={{ color: "var(--color-text-secondary)", fontSize: "13px" }}>
                  You do not belong to any organizations yet.{" "}
                  <Link to="/organizations">Create or join one</Link>.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {organizations.slice(0, 5).map((org) => (
                    <div
                      key={org._id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        paddingBottom: "12px",
                        borderBottom: "1px solid var(--color-border)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <Link
                          to={`/organizations/${org._id}`}
                          style={{
                            fontWeight: 600,
                            color: "var(--color-text-primary)",
                            display: "block",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {org.name}
                        </Link>
                        <div
                          style={{
                            fontSize: "12px",
                            fontFamily: "var(--font-mono)",
                            color: "var(--color-text-muted)",
                          }}
                        >
                          /{org.slug}
                        </div>
                      </div>
                      <Badge
                        variant={ROLE_BADGE_VARIANT[org.role] || "neutral"}
                      >
                        {org.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
