import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2, UserPlus } from "lucide-react";
import { organizationApi } from "../../api/organizationApi";
import { ApiError, getErrorMessage, isAbortError } from "../../api/httpClient";
import { useAuth } from "../../auth/useAuth";
import { Button } from "../../components/ui/Button";
import { Card, CardBody, CardHeader } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Alert } from "../../components/ui/Alert";
import { Spinner } from "../../components/ui/Spinner";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { Select } from "../../components/ui/Select";
import { Avatar } from "../../components/ui/Avatar";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/layout/ToastContext";
import {
  ORGANIZATION_ROLES,
  ROLE_BADGE_VARIANT,
} from "./organizationConstants";
import { formatDate } from "../../utils/formatters";
import pageStyles from "../../styles/page.module.css";

export function OrganizationDetailPage() {
  const { organizationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [organization, setOrganization] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Settings form state
  const [orgName, setOrgName] = useState("");
  const [orgDescription, setOrgDescription] = useState("");
  const [settingsErrors, setSettingsErrors] = useState({});
  const [settingsErrorMsg, setSettingsErrorMsg] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Member");
  const [inviteErrors, setInviteErrors] = useState({});
  const [inviteErrorMsg, setInviteErrorMsg] = useState("");
  const [inviting, setInviting] = useState(false);

  // Member mutations & delete org state
  const [busyMemberId, setBusyMemberId] = useState(null);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [removingMember, setRemovingMember] = useState(false);
  const [deleteOrgOpen, setDeleteOrgOpen] = useState(false);
  const [deletingOrg, setDeletingOrg] = useState(false);

  const loadWorkspace = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");

      try {
        const [orgRes, membersRes] = await Promise.all([
          organizationApi.getById(organizationId, { signal }),
          organizationApi.getMembers(organizationId, { signal }),
        ]);

        const org = orgRes.organization;
        setOrganization(org);
        setOrgName(org?.name || "");
        setOrgDescription(org?.description || "");
        setMembers(Array.isArray(membersRes.members) ? membersRes.members : []);
      } catch (err) {
        if (!isAbortError(err)) {
          setError(getErrorMessage(err, "Unable to load organization."));
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [organizationId]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadWorkspace(controller.signal);
    return () => controller.abort();
  }, [loadWorkspace]);

  const role = organization?.role;
  const isOwner = role === "Owner";
  const canManageOrgOrInvite = role === "Owner" || role === "Admin";

  async function handleSaveSettings(event) {
    event.preventDefault();
    if (savingSettings) return;

    setSettingsErrors({});
    setSettingsErrorMsg("");

    const trimmedName = orgName.trim();
    const trimmedDesc = orgDescription.trim();
    const nextErrors = {};

    if (!trimmedName || trimmedName.length < 3 || trimmedName.length > 100) {
      nextErrors.name = "Organization name must be between 3 and 100 characters.";
    }
    if (trimmedDesc.length > 500) {
      nextErrors.description = "Description cannot exceed 500 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setSettingsErrors(nextErrors);
      return;
    }

    setSavingSettings(true);
    try {
      const res = await organizationApi.update(organizationId, {
        name: trimmedName,
        description: trimmedDesc,
      });
      setOrganization(res.organization);
      toast.success("Organization settings updated.");
    } catch (err) {
      if (err instanceof ApiError) {
        setSettingsErrors(err.fieldErrors || {});
        if (err.status === 409) {
          setSettingsErrors((prev) => ({ ...prev, name: err.message }));
        }
      }
      setSettingsErrorMsg(
        getErrorMessage(err, "Unable to update organization.")
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleInviteSubmit(event) {
    event.preventDefault();
    if (inviting) return;

    setInviteErrors({});
    setInviteErrorMsg("");

    if (!inviteEmail.trim()) {
      setInviteErrors({ email: "Email is required." });
      return;
    }

    setInviting(true);
    try {
      await organizationApi.inviteMember(organizationId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      toast.success(`Invitation sent to ${inviteEmail.trim()} as ${inviteRole}.`);
      setInviteEmail("");
      setInviteRole("Member");
    } catch (err) {
      if (err instanceof ApiError) {
        setInviteErrors(err.fieldErrors || {});
      }
      setInviteErrorMsg(getErrorMessage(err, "Unable to send invitation."));
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberId, nextRole) {
    if (busyMemberId) return;
    setBusyMemberId(memberId);

    try {
      await organizationApi.changeMemberRole(organizationId, memberId, nextRole);
      setMembers((prev) =>
        prev.map((m) => (m._id === memberId ? { ...m, role: nextRole } : m))
      );
      toast.success("Member role updated.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to update member role."));
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleConfirmRemoveMember() {
    if (!memberToRemove || removingMember) return;
    setRemovingMember(true);

    try {
      await organizationApi.removeMember(organizationId, memberToRemove._id);
      setMembers((prev) => prev.filter((m) => m._id !== memberToRemove._id));
      toast.success("Member removed from organization.");
      setMemberToRemove(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to remove member."));
    } finally {
      setRemovingMember(false);
    }
  }

  async function handleConfirmDeleteOrganization() {
    if (deletingOrg) return;
    setDeletingOrg(true);

    try {
      await organizationApi.remove(organizationId);
      toast.success(`Deleted "${organization.name}".`);
      navigate("/organizations", { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to delete organization."));
      setDeletingOrg(false);
    }
  }

  if (loading) {
    return (
      <div className={pageStyles.loadingBox}>
        <Spinner />
        <span>Loading organization workspace...</span>
      </div>
    );
  }

  if (error || !organization) {
    return (
      <div className={pageStyles.page}>
        <div>
          <Link to="/organizations" className={pageStyles.breadcrumb}>
            <ArrowLeft size={14} />
            Back to organizations
          </Link>
        </div>
        <Alert
          variant="error"
          title="Unable to open organization"
          message={error || "Organization not found."}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadWorkspace()}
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
          <Link to="/organizations" className={pageStyles.breadcrumb}>
            <ArrowLeft size={14} />
            Organizations
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h1 className={pageStyles.pageTitle}>{organization.name}</h1>
            <Badge variant={ROLE_BADGE_VARIANT[role] || "neutral"}>
              Your role: {role}
            </Badge>
          </div>
          <p className={pageStyles.pageSubtitle}>
            Slug:{" "}
            <code style={{ fontFamily: "var(--font-mono)" }}>
              /{organization.slug}
            </code>{" "}
            · Created {formatDate(organization.createdAt)}
          </p>
        </div>

        {isOwner && (
          <div className={pageStyles.headerActions}>
            <Button variant="danger" onClick={() => setDeleteOrgOpen(true)}>
              <Trash2 size={15} />
              Delete organization
            </Button>
          </div>
        )}
      </div>

      <div className={pageStyles.grid2}>
        <Card>
          <CardHeader
            title="Organization details"
            description={
              canManageOrgOrInvite
                ? "Update your organization name and description."
                : "Only owners and admins can modify organization details."
            }
          />
          <CardBody>
            {canManageOrgOrInvite ? (
              <form
                onSubmit={handleSaveSettings}
                noValidate
                style={{ display: "flex", flexDirection: "column", gap: "14px" }}
              >
                {settingsErrorMsg && (
                  <Alert variant="error" message={settingsErrorMsg} />
                )}

                <Input
                  label="Organization name"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  error={settingsErrors.name}
                  required
                />

                <Textarea
                  label="Description"
                  value={orgDescription}
                  onChange={(e) => setOrgDescription(e.target.value)}
                  error={settingsErrors.description}
                />

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button type="submit" loading={savingSettings}>
                    {savingSettings ? "Saving..." : "Save details"}
                  </Button>
                </div>
              </form>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div>
                  <div style={{ fontSize: "12px", color: "var(--color-text-muted)" }}>
                    Description
                  </div>
                  <p style={{ marginTop: "4px", color: "var(--color-text-primary)" }}>
                    {organization.description || "No description provided."}
                  </p>
                </div>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Invite member"
            description={
              canManageOrgOrInvite
                ? "Send an email invitation to join this organization."
                : "Only owners and admins can invite new members."
            }
          />
          <CardBody>
            {canManageOrgOrInvite ? (
              <form
                onSubmit={handleInviteSubmit}
                noValidate
                style={{ display: "flex", flexDirection: "column", gap: "14px" }}
              >
                {inviteErrorMsg && (
                  <Alert variant="error" message={inviteErrorMsg} />
                )}

                <Input
                  label="Member email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  error={inviteErrors.email}
                  placeholder="teammate@company.com"
                />

                <Select
                  label="Role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  error={inviteErrors.role}
                >
                  {ORGANIZATION_ROLES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button type="submit" loading={inviting}>
                    <UserPlus size={15} />
                    {inviting ? "Sending invite..." : "Send invitation"}
                  </Button>
                </div>
              </form>
            ) : (
              <Alert
                variant="info"
                message="You have Member access. Contact an Owner or Admin to invite additional teammates."
              />
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={`Members (${members.length})`}
          description={
            isOwner
              ? "Owners can update member roles and remove members."
              : "View active members and their roles in this organization."
          }
        />
        <div className={pageStyles.tableWrap}>
          <table className={pageStyles.table}>
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                {isOwner && <th style={{ textAlign: "right" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {members.map((member) => {
                const memberUser = member.user || {};
                const isSelf = memberUser._id === user?.id;
                const isBusy = busyMemberId === member._id;

                return (
                  <tr key={member._id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <Avatar
                          src={memberUser.profileImage?.url}
                          name={memberUser.name}
                          email={memberUser.email}
                          size="md"
                        />
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {memberUser.name || "Unknown user"}{" "}
                            {isSelf && (
                              <span
                                style={{
                                  fontSize: "12px",
                                  color: "var(--color-text-muted)",
                                  fontWeight: 400,
                                }}
                              >
                                (You)
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: "12px",
                              color: "var(--color-text-secondary)",
                            }}
                          >
                            {memberUser.email || "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {isOwner ? (
                        <div style={{ maxWidth: "140px" }}>
                          <Select
                            aria-label={`Role for ${memberUser.name || memberUser.email}`}
                            value={member.role}
                            disabled={isBusy}
                            onChange={(e) =>
                              handleRoleChange(member._id, e.target.value)
                            }
                          >
                            {ORGANIZATION_ROLES.map((item) => (
                              <option key={item} value={item}>
                                {item}
                              </option>
                            ))}
                          </Select>
                        </div>
                      ) : (
                        <Badge
                          variant={ROLE_BADGE_VARIANT[member.role] || "neutral"}
                        >
                          {member.role}
                        </Badge>
                      )}
                    </td>
                    <td>
                      <Badge
                        variant={
                          member.status === "Active" ? "success" : "warning"
                        }
                      >
                        {member.status}
                      </Badge>
                    </td>
                    <td style={{ color: "var(--color-text-secondary)" }}>
                      {formatDate(member.joinedAt || member.createdAt)}
                    </td>
                    {isOwner && (
                      <td style={{ textAlign: "right" }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isSelf || isBusy}
                          title={
                            isSelf
                              ? "Owners cannot remove themselves"
                              : "Remove member"
                          }
                          aria-label={`Remove ${memberUser.name || memberUser.email}`}
                          onClick={() => setMemberToRemove(member)}
                        >
                          <Trash2
                            size={14}
                            color={
                              isSelf
                                ? "var(--color-text-muted)"
                                : "var(--color-danger)"
                            }
                          />
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove member"
        description={
          memberToRemove
            ? `Remove ${
                memberToRemove.user?.name || memberToRemove.user?.email || "this member"
              } from ${organization.name}?`
            : ""
        }
        confirmLabel="Remove member"
        loading={removingMember}
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
      />

      <ConfirmDialog
        open={deleteOrgOpen}
        title="Delete organization"
        description={`Are you sure you want to permanently delete "${organization.name}" and all of its memberships and pending invitations? This action cannot be undone.`}
        confirmLabel="Delete organization"
        loading={deletingOrg}
        onConfirm={handleConfirmDeleteOrganization}
        onCancel={() => setDeleteOrgOpen(false)}
      />
    </div>
  );
}
