import { useEffect, useState } from "react";
import { projectApi } from "../../api/projectApi";
import { ApiError, getErrorMessage } from "../../api/httpClient";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Textarea } from "../../components/ui/Textarea";
import { Alert } from "../../components/ui/Alert";
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from "./projectConstants";
import { formatDateInputValue } from "../../utils/formatters";

export function ProjectFormModal({
  open,
  project = null,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(project);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Todo");
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setFormError("");
    if (project) {
      setTitle(project.title || "");
      setDescription(project.description || "");
      setStatus(project.status || "Todo");
      setPriority(project.priority || "Medium");
      setDueDate(formatDateInputValue(project.dueDate));
      setTagsText(Array.isArray(project.tags) ? project.tags.join(", ") : "");
    } else {
      setTitle("");
      setDescription("");
      setStatus("Todo");
      setPriority("Medium");
      setDueDate("");
      setTagsText("");
    }
  }, [open, project]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setFormError("");

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const nextErrors = {};

    if (!trimmedTitle || trimmedTitle.length < 3 || trimmedTitle.length > 100) {
      nextErrors.title = "Title must be between 3 and 100 characters.";
    }
    if (!trimmedDesc || trimmedDesc.length < 10 || trimmedDesc.length > 500) {
      nextErrors.description = "Description must be between 10 and 500 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const tags = Array.from(
      new Set(
        tagsText
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean)
      )
    );

    const payload = {
      title: trimmedTitle,
      description: trimmedDesc,
      status,
      priority,
      tags,
    };

    if (dueDate) {
      payload.dueDate = dueDate;
    }

    setSubmitting(true);
    try {
      const res = isEditing
        ? await projectApi.update(project._id, payload)
        : await projectApi.create(payload);

      onSaved(res.project, isEditing);
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fieldErrors || {});
        if (error.status === 409) {
          setFieldErrors((prev) => ({
            ...prev,
            title: error.message,
          }));
        }
      }
      setFormError(getErrorMessage(error, "Unable to save project."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit project" : "Create project"}
      disableClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" loading={submitting}>
            {submitting
              ? isEditing
                ? "Saving..."
                : "Creating..."
              : isEditing
              ? "Save changes"
              : "Create project"}
          </Button>
        </>
      }
    >
      <form
        id="project-form"
        onSubmit={handleSubmit}
        noValidate
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
      >
        {formError && <Alert variant="error" message={formError} />}

        <Input
          label="Title"
          name="title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={fieldErrors.title}
          hint="3 to 100 characters. Must be unique across your projects."
          placeholder="e.g. Kubernetes Cluster Migration"
        />

        <Textarea
          label="Description"
          name="description"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={fieldErrors.description}
          hint="10 to 500 characters."
          placeholder="Summarize scope, deliverables, and operational goals..."
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "12px",
          }}
        >
          <Select
            label="Status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            error={fieldErrors.status}
          >
            {PROJECT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>

          <Select
            label="Priority"
            name="priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            error={fieldErrors.priority}
          >
            {PROJECT_PRIORITIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>

        <Input
          label="Due date"
          type="date"
          name="dueDate"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          error={fieldErrors.dueDate}
          hint={
            isEditing && project?.dueDate
              ? "Select a new date to update the due date."
              : "Optional target completion date."
          }
        />

        <Input
          label="Tags"
          name="tags"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          error={fieldErrors.tags}
          hint="Comma-separated labels (e.g. infrastructure, q3, security)."
          placeholder="infrastructure, backend, release"
        />
      </form>
    </Modal>
  );
}
