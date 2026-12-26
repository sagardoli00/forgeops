import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { projectApi } from "../../api/projectApi";
import { getErrorMessage, isAbortError } from "../../api/httpClient";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Badge } from "../../components/ui/Badge";
import { Alert } from "../../components/ui/Alert";
import { Spinner } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { Pagination } from "../../components/ui/Pagination";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/layout/ToastContext";
import { ProjectFormModal } from "./ProjectFormModal";
import {
  PRIORITY_BADGE_VARIANT,
  PROJECT_PRIORITIES,
  PROJECT_SORT_OPTIONS,
  PROJECT_STATUSES,
  STATUS_BADGE_VARIANT,
} from "./projectConstants";
import { formatDate } from "../../utils/formatters";
import pageStyles from "../../styles/page.module.css";

const DEFAULT_LIMIT = 10;

export function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const status = searchParams.get("status") || "";
  const priority = searchParams.get("priority") || "";
  const sort = searchParams.get("sort") || "newest";
  const urlSearch = searchParams.get("search") || "";

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: DEFAULT_LIMIT,
    totalProjects: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  const updateParams = useCallback(
    (updates) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(updates).forEach(([key, value]) => {
        if (value === "" || value === null || value === undefined) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      });
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadProjects() {
      setLoading(true);
      setError("");

      try {
        const res = await projectApi.list(
          {
            page,
            limit: DEFAULT_LIMIT,
            search: urlSearch || undefined,
            status: status || undefined,
            priority: priority || undefined,
            sort,
          },
          { signal: controller.signal }
        );

        setProjects(Array.isArray(res.projects) ? res.projects : []);
        setMeta({
          page: res.page || page,
          limit: res.limit || DEFAULT_LIMIT,
          totalProjects: res.totalProjects ?? 0,
          totalPages: res.totalPages ?? 0,
        });
      } catch (err) {
        if (!isAbortError(err)) {
          setError(getErrorMessage(err, "Failed to load projects."));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProjects();
    return () => controller.abort();
  }, [page, urlSearch, status, priority, sort, reloadTick]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    updateParams({ search: searchInput.trim(), page: 1 });
  }

  function handleResetFilters() {
    setSearchInput("");
    setSearchParams({});
  }

  function handleSaved(_savedProject, isEditing) {
    setFormModalOpen(false);
    setEditingProject(null);
    toast.success(
      isEditing
        ? "Project updated successfully."
        : "Project created successfully."
    );
    setReloadTick((t) => t + 1);
  }

  async function handleConfirmDelete() {
    if (!deletingProject || deleting) return;
    setDeleting(true);

    try {
      await projectApi.remove(deletingProject._id);
      toast.success(`Deleted "${deletingProject.title}".`);
      setDeletingProject(null);

      if (projects.length === 1 && page > 1) {
        updateParams({ page: page - 1 });
      } else {
        setReloadTick((t) => t + 1);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to delete project."));
    } finally {
      setDeleting(false);
    }
  }

  const hasActiveFilters = Boolean(urlSearch || status || priority || sort !== "newest");

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <h1 className={pageStyles.pageTitle}>Projects</h1>
          <p className={pageStyles.pageSubtitle}>
            Manage your projects, priorities, due dates, tags, and attached documents.
          </p>
        </div>

        <div className={pageStyles.headerActions}>
          <Button
            onClick={() => {
              setEditingProject(null);
              setFormModalOpen(true);
            }}
          >
            <Plus size={16} />
            New project
          </Button>
        </div>
      </div>

      <Card>
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--color-border)",
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "flex-end",
          }}
        >
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: "flex",
              gap: "8px",
              flex: "1 1 240px",
              minWidth: "220px",
            }}
          >
            <div style={{ flex: 1 }}>
              <Input
                aria-label="Search projects by title"
                placeholder="Search projects by title..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary">
              <Search size={15} />
              Search
            </Button>
          </form>

          <div style={{ minWidth: "150px" }}>
            <Select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => updateParams({ status: e.target.value, page: 1 })}
            >
              <option value="">All statuses</option>
              {PROJECT_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </div>

          <div style={{ minWidth: "145px" }}>
            <Select
              aria-label="Filter by priority"
              value={priority}
              onChange={(e) =>
                updateParams({ priority: e.target.value, page: 1 })
              }
            >
              <option value="">All priorities</option>
              {PROJECT_PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </div>

          <div style={{ minWidth: "150px" }}>
            <Select
              aria-label="Sort projects"
              value={sort}
              onChange={(e) => updateParams({ sort: e.target.value, page: 1 })}
            >
              {PROJECT_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" onClick={handleResetFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {error && (
          <div style={{ padding: "16px 20px" }}>
            <Alert variant="error" message={error}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReloadTick((t) => t + 1)}
              >
                Retry
              </Button>
            </Alert>
          </div>
        )}

        {loading ? (
          <div className={pageStyles.loadingBox}>
            <Spinner />
            <span>Loading projects...</span>
          </div>
        ) : projects.length === 0 ? (
          <div style={{ padding: "20px" }}>
            <EmptyState
              icon={FolderKanban}
              title={
                hasActiveFilters
                  ? "No projects match your filters"
                  : "No projects yet"
              }
              description={
                hasActiveFilters
                  ? "Adjust your search or filter criteria to see matching projects."
                  : "Create your first ForgeOps project to track status, priority, due dates, and documents."
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" onClick={handleResetFilters}>
                    Reset filters
                  </Button>
                ) : (
                  <Button
                    onClick={() => {
                      setEditingProject(null);
                      setFormModalOpen(true);
                    }}
                  >
                    <Plus size={16} />
                    Create project
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className={pageStyles.tableWrap}>
              <table className={pageStyles.table}>
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Due Date</th>
                    <th>Tags</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project._id}>
                      <td>
                        <Link
                          to={`/projects/${project._id}`}
                          style={{
                            fontWeight: 600,
                            color: "var(--color-text-primary)",
                          }}
                        >
                          {project.title}
                        </Link>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "var(--color-text-secondary)",
                            maxWidth: "360px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            marginTop: "2px",
                          }}
                        >
                          {project.description}
                        </div>
                      </td>
                      <td>
                        <Badge
                          variant={STATUS_BADGE_VARIANT[project.status] || "neutral"}
                        >
                          {project.status}
                        </Badge>
                      </td>
                      <td>
                        <Badge
                          variant={
                            PRIORITY_BADGE_VARIANT[project.priority] || "neutral"
                          }
                        >
                          {project.priority}
                        </Badge>
                      </td>
                      <td style={{ color: "var(--color-text-secondary)" }}>
                        {formatDate(project.dueDate)}
                      </td>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "4px",
                          }}
                        >
                          {Array.isArray(project.tags) && project.tags.length > 0 ? (
                            project.tags.slice(0, 3).map((tag, idx) => (
                              <Badge key={`${tag}-${idx}`} variant="neutral">
                                {tag}
                              </Badge>
                            ))
                          ) : (
                            <span style={{ color: "var(--color-text-muted)" }}>
                              —
                            </span>
                          )}
                          {Array.isArray(project.tags) && project.tags.length > 3 && (
                            <Badge variant="neutral">
                              +{project.tags.length - 3}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: "6px",
                          }}
                        >
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${project.title}`}
                            onClick={() => {
                              setEditingProject(project);
                              setFormModalOpen(true);
                            }}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${project.title}`}
                            onClick={() => setDeletingProject(project)}
                          >
                            <Trash2 size={14} color="var(--color-danger)" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ padding: "0 20px 18px" }}>
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                totalItems={meta.totalProjects}
                limit={meta.limit}
                disabled={loading}
                onPageChange={(nextPage) => updateParams({ page: nextPage })}
              />
            </div>
          </>
        )}
      </Card>

      <ProjectFormModal
        open={formModalOpen}
        project={editingProject}
        onClose={() => {
          setFormModalOpen(false);
          setEditingProject(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deletingProject)}
        title="Delete project"
        description={
          deletingProject
            ? `Are you sure you want to permanently delete "${deletingProject.title}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingProject(null)}
      />
    </div>
  );
}
