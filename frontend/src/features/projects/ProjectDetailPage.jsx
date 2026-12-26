import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import { projectApi } from "../../api/projectApi";
import { getErrorMessage, isAbortError } from "../../api/httpClient";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Alert } from "../../components/ui/Alert";
import { Spinner } from "../../components/ui/Spinner";
import { Select } from "../../components/ui/Select";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/layout/ToastContext";
import { ProjectFormModal } from "./ProjectFormModal";
import {
  PRIORITY_BADGE_VARIANT,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  STATUS_BADGE_VARIANT,
} from "./projectConstants";
import { formatDate } from "../../utils/formatters";
import pageStyles from "../../styles/page.module.css";

const ALLOWED_DOCUMENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const loadProject = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");
      try {
        const res = await projectApi.getById(id, { signal });
        setProject(res.project);
      } catch (err) {
        if (!isAbortError(err)) {
          setError(getErrorMessage(err, "Unable to load project details."));
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadProject(controller.signal);
    return () => controller.abort();
  }, [loadProject]);

  async function handleQuickFieldChange(field, value) {
    if (!project || updatingMeta) return;
    setUpdatingMeta(true);
    try {
      const res = await projectApi.update(project._id, { [field]: value });
      setProject(res.project);
      toast.success(`Updated project ${field}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to update ${field}.`));
    } finally {
      setUpdatingMeta(false);
    }
  }

  async function handleDocumentUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || uploading) return;

    setUploadError("");

    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      setUploadError("Only JPG, PNG, WEBP, and PDF files are allowed.");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError("Document size cannot exceed 5 MB.");
      return;
    }

    setUploading(true);
    try {
      const res = await projectApi.uploadDocument(project._id, file);
      setProject((prev) =>
        prev
          ? {
              ...prev,
              documents: [...(prev.documents || []), res.document],
            }
          : prev
      );
      toast.success(`Uploaded "${file.name}".`);
    } catch (err) {
      setUploadError(getErrorMessage(err, "Document upload failed."));
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete() {
    if (!project || deleting) return;
    setDeleting(true);
    try {
      await projectApi.remove(project._id);
      toast.success(`Deleted "${project.title}".`);
      navigate("/projects", { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to delete project."));
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className={pageStyles.loadingBox}>
        <Spinner />
        <span>Loading project...</span>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className={pageStyles.page}>
        <div>
          <Link to="/projects" className={pageStyles.breadcrumb}>
            <ArrowLeft size={14} />
            Back to projects
          </Link>
        </div>
        <Alert
          variant="error"
          title="Unable to open project"
          message={error || "Project not found."}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadProject()}
          >
            Retry
          </Button>
        </Alert>
      </div>
    );
  }

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <Link to="/projects" className={pageStyles.breadcrumb}>
            <ArrowLeft size={14} />
            Projects
          </Link>
          <h1 className={pageStyles.pageTitle}>{project.title}</h1>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
              marginTop: "8px",
            }}
          >
            <Badge variant={STATUS_BADGE_VARIANT[project.status] || "neutral"}>
              {project.status}
            </Badge>
            <Badge
              variant={PRIORITY_BADGE_VARIANT[project.priority] || "neutral"}
            >
              {project.priority} priority
            </Badge>
            <span
              style={{ fontSize: "13px", color: "var(--color-text-secondary)" }}
            >
              Due {formatDate(project.dueDate)}
            </span>
          </div>
        </div>

        <div className={pageStyles.headerActions}>
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil size={15} />
            Edit project
          </Button>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} />
            Delete
          </Button>
        </div>
      </div>

      <div className={pageStyles.grid2}>
        <Card>
          <CardHeader title="Overview" />
          <CardBody>
            <p
              style={{
                color: "var(--color-text-primary)",
                whiteSpace: "pre-wrap",
                lineHeight: 1.6,
              }}
            >
              {project.description}
            </p>

            <div
              style={{
                marginTop: "20px",
                paddingTop: "16px",
                borderTop: "1px solid var(--color-border)",
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "12px",
                fontSize: "13px",
              }}
            >
              <div>
                <div style={{ color: "var(--color-text-muted)" }}>Created</div>
                <div style={{ fontWeight: 500, marginTop: "2px" }}>
                  {formatDate(project.createdAt)}
                </div>
              </div>
              <div>
                <div style={{ color: "var(--color-text-muted)" }}>
                  Last updated
                </div>
                <div style={{ fontWeight: 500, marginTop: "2px" }}>
                  {formatDate(project.updatedAt)}
                </div>
              </div>
            </div>

            <div style={{ marginTop: "16px" }}>
              <div
                style={{
                  fontSize: "13px",
                  color: "var(--color-text-muted)",
                  marginBottom: "6px",
                }}
              >
                Tags
              </div>
              {Array.isArray(project.tags) && project.tags.length > 0 ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {project.tags.map((tag, idx) => (
                    <Badge key={`${tag}-${idx}`} variant="neutral">
                      {tag}
                    </Badge>
                  ))}
                </div>
              ) : (
                <span style={{ fontSize: "13px", color: "var(--color-text-muted)" }}>
                  No tags assigned.
                </span>
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Workflow controls"
            description="Update operational status and priority directly."
          />
          <CardBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <Select
                label="Status"
                value={project.status}
                disabled={updatingMeta}
                onChange={(e) =>
                  handleQuickFieldChange("status", e.target.value)
                }
              >
                {PROJECT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>

              <Select
                label="Priority"
                value={project.priority}
                disabled={updatingMeta}
                onChange={(e) =>
                  handleQuickFieldChange("priority", e.target.value)
                }
              >
                {PROJECT_PRIORITIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </div>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Documents"
          description="Attach JPG, PNG, WEBP, or PDF files up to 5 MB."
          actions={
            <label style={{ display: "inline-block" }}>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleDocumentUpload}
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
                  height: "36px",
                  padding: "0 14px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--color-border-strong)",
                  backgroundColor: "var(--color-surface)",
                  color: "var(--color-text-primary)",
                  fontSize: "13px",
                  fontWeight: 500,
                  cursor: uploading ? "not-allowed" : "pointer",
                  opacity: uploading ? 0.6 : 1,
                }}
              >
                <Upload size={14} />
                {uploading ? "Uploading..." : "Upload document"}
              </span>
            </label>
          }
        />
        <CardBody>
          {uploadError && (
            <div style={{ marginBottom: "14px" }}>
              <Alert variant="error" message={uploadError} />
            </div>
          )}

          {Array.isArray(project.documents) && project.documents.length > 0 ? (
            <div className={pageStyles.tableWrap}>
              <table className={pageStyles.table}>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Uploaded</th>
                    <th style={{ textAlign: "right" }}>File</th>
                  </tr>
                </thead>
                <tbody>
                  {project.documents.map((doc) => (
                    <tr key={doc._id || doc.publicId}>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            fontWeight: 500,
                          }}
                        >
                          <FileText
                            size={15}
                            color="var(--color-text-secondary)"
                          />
                          <span>{doc.originalName}</span>
                        </div>
                      </td>
                      <td style={{ color: "var(--color-text-secondary)" }}>
                        {formatDate(doc.uploadedAt)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontWeight: 500,
                          }}
                        >
                          Open
                          <ExternalLink size={13} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ color: "var(--color-text-secondary)", fontSize: "13px" }}>
              No documents attached to this project yet.
            </p>
          )}
        </CardBody>
      </Card>

      <ProjectFormModal
        open={editOpen}
        project={project}
        onClose={() => setEditOpen(false)}
        onSaved={(updatedProject) => {
          setProject(updatedProject);
          setEditOpen(false);
          toast.success("Project updated successfully.");
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete project"
        description={`Are you sure you want to permanently delete "${project.title}"?`}
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
