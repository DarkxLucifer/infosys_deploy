import { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Users, Cpu, Activity, Plus, Clock, Download,
  ChevronDown, CheckCircle2, HeartPulse, ShieldCheck,
  RefreshCw, Search, UserCheck, UserX, RotateCcw
} from "lucide-react";
import { toast } from "sonner";
import { api, type AdminDashboardPayload, type AuditLogItem, type PendingUser } from "@/lib/api";
import { formatISTTimeOnly } from "@/lib/date-utils";
import { type RoleType } from "@/lib/rules";

type AdminTab = "overview" | "users" | "models" | "audit" | "health";

const DATE_RANGES = [
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "12m", label: "Last 12 months" },
];

const ADMIN_TABS: { id: AdminTab; label: string; path: string }[] = [
  { id: "overview", label: "Overview", path: "/app/admin" },
  { id: "users", label: "Users", path: "/app/admin/users" },
  { id: "models", label: "Models", path: "/app/admin/models" },
  { id: "audit", label: "Audit log", path: "/app/admin/audit" },
  { id: "health", label: "Platform health", path: "/app/admin/health" },
];

function tabFromPath(pathname: string): AdminTab {
  if (pathname.endsWith("/admin/users")) return "users";
  if (pathname.endsWith("/admin/models")) return "models";
  if (pathname.endsWith("/admin/audit")) return "audit";
  if (pathname.endsWith("/admin/health")) return "health";
  return "overview";
}

export function AdministratorDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = tabFromPath(location.pathname);

  const [data, setData] = useState<AdminDashboardPayload | null>(null);
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [liveUsers, setLiveUsers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [liveModels, setLiveModels] = useState<any[]>([]);
  const [liveAuditLogs, setLiveAuditLogs] = useState<AuditLogItem[]>([]);
  const [liveHealth, setLiveHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRange, setSelectedRange] = useState("30d");

  // User directory filters
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [userStatusFilter, setUserStatusFilter] = useState("all");

  // Modals & Confirmation States
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    description: string;
    actionType: "deploy" | "rollback" | "deactivate" | "reactivate" | "revoke_invite";
    targetId: string;
  } | null>(null);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<RoleType>("engineer");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);

  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<RoleType>("inspector");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [createUserSubmitting, setCreateUserSubmitting] = useState(false);

  // Audit filter state
  const [auditFilterActor, setAuditFilterActor] = useState("");
  const [auditFilterAction, setAuditFilterAction] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [res, pending, usersRes, invitesRes, modelsRes, audits, health] = await Promise.all([
        api.getAdminDashboard(),
        api.getPendingUsers(),
        api.getAdminUsers(),
        api.getInvitations(),
        api.getAdminModels(),
        api.getAuditLogs(undefined, undefined, 100),
        api.getPlatformHealth(),
      ]);
      setData(res);
      setPendingUsers(pending);
      setLiveUsers(usersRes.length > 0 ? usersRes : res.users || []);
      setInvitations(invitesRes);
      setLiveModels(modelsRes.length > 0 ? modelsRes : res.models || []);
      setLiveAuditLogs(audits.length > 0 ? audits : res.auditLogs || []);
      if (health) setLiveHealth(health);
    } catch {
      // best-effort
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [selectedRange, loadData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    toast.success("Admin telemetry refreshed");
  };

  const handleTabChange = (tab: AdminTab) => {
    const target = ADMIN_TABS.find((t) => t.id === tab);
    if (target && location.pathname !== target.path) {
      navigate(target.path);
    }
  };

  const handleApproveUser = async (userId: string, role?: string) => {
    try {
      const res = await api.approveUser(userId, role);
      toast.success(res.message || "User approved");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to approve user");
    }
  };

  const handleRejectUser = async (userId: string) => {
    try {
      const res = await api.rejectUser(userId);
      toast.success(res.message || "User request rejected");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to reject user");
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      const res = await api.updateUserRole(userId, newRole);
      toast.success(res.message || "Role updated");
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update role");
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmDialog) return;
    try {
      if (confirmDialog.actionType === "deploy") {
        const ok = await api.deployModel(confirmDialog.targetId);
        if (ok) toast.success("Model deployed to active inference");
        else toast.error("Failed to deploy model");
      } else if (confirmDialog.actionType === "rollback") {
        const ok = await api.rollbackModel(confirmDialog.targetId);
        if (ok) toast.success("Model rolled back");
        else toast.error("Failed to rollback model");
      } else if (confirmDialog.actionType === "deactivate") {
        const res = await api.deactivateUser(confirmDialog.targetId);
        toast.success(res.message || "User deactivated");
      } else if (confirmDialog.actionType === "reactivate") {
        const res = await api.reactivateUser(confirmDialog.targetId);
        toast.success(res.message || "User reactivated");
      } else if (confirmDialog.actionType === "revoke_invite") {
        const res = await api.revokeInvitation(confirmDialog.targetId);
        toast.success(res.message || "Invitation revoked");
      }
    } catch (err: any) {
      toast.error(err?.message || "Action failed");
    } finally {
      setConfirmDialog(null);
      await loadData();
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteSubmitting(true);
    try {
      const res = await api.inviteUser(inviteEmail.trim(), inviteRole);
      toast.success(res.message || `Invitation sent to ${inviteEmail}`);
      setInviteEmail("");
      setInviteModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to send invitation");
    } finally {
      setInviteSubmitting(false);
    }
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail.trim() || !newUserPassword) return;
    setCreateUserSubmitting(true);
    try {
      const res = await api.createUser({
        name: newUserName.trim() || newUserEmail.split("@")[0],
        email: newUserEmail.trim(),
        role: newUserRole,
        password: newUserPassword,
      });
      toast.success(res.message || "User account created");
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      setCreateUserModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create user");
    } finally {
      setCreateUserSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    const csvContent = await api.exportDashboardCsv("admin", selectedRange);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `infrascan-admin-audit-${selectedRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  const kpis = data.kpis || { activeUsers: 0, usersInvitedPending: 0, deployedModelsCount: 0, failedJobs24h: 0 };
  const usersList = liveUsers.length > 0 ? liveUsers : (Array.isArray(data.users) ? data.users : []);
  const models = liveModels.length > 0 ? liveModels : (Array.isArray(data.models) ? data.models : []);
  const platformHealth = {
    ...(data.platformHealth || {}),
    ...(liveHealth || {}),
  };

  const filteredUsers = usersList.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    const matchesSearch = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    const matchesRole = userRoleFilter === "all" || (u.role || "").toLowerCase() === userRoleFilter;
    const matchesStatus = userStatusFilter === "all" || (u.status || "").toLowerCase() === userStatusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const filteredLogs = liveAuditLogs.filter((log) => {
    const actorMatch = auditFilterActor === "" || (log.actor && log.actor.toLowerCase().includes(auditFilterActor.toLowerCase()));
    const actionMatch = auditFilterAction === "" || (log.action && log.action.toLowerCase().includes(auditFilterAction.toLowerCase()));
    return actorMatch && actionMatch;
  });

  const renderPendingApprovals = () => (
    <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-foreground">Pending user access approvals</h2>
          <p className="text-xs text-muted-foreground">Self-registered inspectors & engineers awaiting confirmation</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateUserModalOpen(true)}
            className="h-8 px-3 rounded-lg border border-input bg-card hover:bg-muted text-foreground text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Plus className="size-3.5" />
            <span>Create User</span>
          </button>
          <button
            type="button"
            onClick={() => setInviteModalOpen(true)}
            className="h-8 px-3 rounded-lg bg-primary hover:opacity-90 text-primary-foreground text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Plus className="size-3.5" />
            <span>Invite User</span>
          </button>
        </div>
      </div>

      {pendingUsers.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
          No registration requests currently awaiting approval.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted text-foreground border-b border-border">
              <tr>
                <th className="py-2.5 px-4 font-semibold">User</th>
                <th className="py-2.5 px-4 font-semibold">Organization</th>
                <th className="py-2.5 px-4 font-semibold">Requested Role</th>
                <th className="py-2.5 px-4 font-semibold">Email Verified</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pendingUsers.map((u) => (
                <tr key={u.id} className="hover:bg-muted/40 transition-colors">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-foreground">{u.name}</div>
                    <div className="text-[11px] text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="py-2.5 px-4 text-muted-foreground">{u.organizationName || "Primary Infrastructure Authority"}</td>
                  <td className="py-2.5 px-4">
                    <span className="font-medium text-primary capitalize">{u.requestedRole || "engineer"}</span>
                  </td>
                  <td className="py-2.5 px-4">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${u.emailVerified ? "text-success" : "text-amber-500"}`}>
                      <CheckCircle2 className="size-3" /> {u.emailVerified ? "Yes" : "Pending"}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => handleApproveUser(u.id, u.requestedRole)}
                      className="px-2.5 py-1 rounded bg-success-soft hover:bg-success/20 text-success text-[11px] font-semibold transition-colors"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectUser(u.id)}
                      className="px-2.5 py-1 rounded bg-destructive/10 hover:bg-destructive/20 text-destructive text-[11px] font-semibold transition-colors"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderUsersDirectory = () => (
    <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-foreground">Organization users directory</h2>
          <p className="text-xs text-muted-foreground">Manage roles, account activation, and access permissions ({filteredUsers.length} of {usersList.length})</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name or email..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="h-8 pl-8 pr-2.5 rounded-lg border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <select
            value={userRoleFilter}
            onChange={(e) => setUserRoleFilter(e.target.value)}
            className="h-8 px-2.5 rounded-lg border border-input bg-card text-foreground text-xs"
          >
            <option value="all">All roles</option>
            <option value="admin">Admin</option>
            <option value="civil-engineer">Civil Engineer</option>
            <option value="inspector">Inspector</option>
            <option value="maintenance">Maintenance</option>
            <option value="manager">Manager</option>
          </select>
          <select
            value={userStatusFilter}
            onChange={(e) => setUserStatusFilter(e.target.value)}
            className="h-8 px-2.5 rounded-lg border border-input bg-card text-foreground text-xs"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted text-foreground border-b border-border">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Name &amp; Email</th>
              <th className="py-2.5 px-4 font-semibold">Role</th>
              <th className="py-2.5 px-4 font-semibold">Status</th>
              <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredUsers.map((u) => (
              <tr key={u.id} className="hover:bg-muted/40 transition-colors">
                <td className="py-2.5 px-4">
                  <div className="font-semibold text-foreground">{u.name}</div>
                  <div className="text-[11px] text-muted-foreground">{u.email}</div>
                </td>
                <td className="py-2.5 px-4">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    className="h-7 px-2 rounded border border-input bg-card text-foreground text-[11px] capitalize"
                  >
                    <option value="admin">admin</option>
                    <option value="civil-engineer">civil-engineer</option>
                    <option value="inspector">inspector</option>
                    <option value="maintenance">maintenance</option>
                    <option value="manager">manager</option>
                  </select>
                </td>
                <td className="py-2.5 px-4">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                      u.status === "active"
                        ? "bg-success-soft text-success"
                        : u.status === "pending_approval"
                        ? "bg-warning-soft text-warning"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {u.status.replace("_", " ")}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-right">
                  {u.status === "active" ? (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDialog({
                          open: true,
                          title: `Deactivate ${u.name}?`,
                          description: `Revoke active sessions and block sign-in for ${u.email}.`,
                          actionType: "deactivate",
                          targetId: u.id,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-destructive/30 text-destructive hover:bg-destructive/10 text-[11px] font-semibold"
                    >
                      <UserX className="size-3" />
                      Deactivate
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDialog({
                          open: true,
                          title: `Reactivate ${u.name}?`,
                          description: `Restore active platform access for ${u.email}.`,
                          actionType: "reactivate",
                          targetId: u.id,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-success-soft text-success hover:bg-success/20 text-[11px] font-semibold"
                    >
                      <UserCheck className="size-3" />
                      Reactivate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderModelsRegistry = () => (
    <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
      <div>
        <h2 className="text-sm font-bold text-foreground">Model performance &amp; version registry</h2>
        <p className="text-xs text-muted-foreground">
          Active InfraScan inference models with benchmark Dice, IoU, mAP50, recall, and macro F1 metrics
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted text-foreground border-b border-border">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Model Name &amp; Version</th>
              <th className="py-2.5 px-4 font-semibold">Task</th>
              <th className="py-2.5 px-4 font-semibold">Status</th>
              <th className="py-2.5 px-4 font-semibold font-mono">Dice</th>
              <th className="py-2.5 px-4 font-semibold font-mono">IoU</th>
              <th className="py-2.5 px-4 font-semibold font-mono">mAP50</th>
              <th className="py-2.5 px-4 font-semibold font-mono">Recall</th>
              <th className="py-2.5 px-4 font-semibold font-mono">Macro F1</th>
              <th className="py-2.5 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {models.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-xs text-muted-foreground">
                  No registered model entries returned.
                </td>
              </tr>
            ) : (
              models.map((m) => (
                <tr key={m.id} className="hover:bg-muted/40 transition-colors">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{m.name}</span>
                      <span className="text-[11px] font-mono text-muted-foreground">{m.version}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {[m.dataset, m.engine, m.device, m.fileSizeMb ? `${m.fileSizeMb} MB` : null, typeof m.inferenceCount === "number" ? `${m.inferenceCount} inferences` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-muted-foreground">{m.task}</td>
                  <td className="py-2.5 px-4">
                    <div className="flex flex-col gap-1 items-start">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          m.deployed
                            ? "bg-success-soft text-success"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {m.deployed ? "Deployed" : "Staged"}
                      </span>
                      {typeof m.isLoaded === "boolean" && (
                        <span className={`text-[10px] font-mono ${m.isLoaded ? "text-success" : "text-amber-600"}`}>
                          {m.isLoaded ? "Loaded in RAM" : "Lazy / On-demand"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-mono font-medium">{m.metrics.dice}</td>
                  <td className="py-2.5 px-4 font-mono font-medium">{m.metrics.iou}</td>
                  <td className="py-2.5 px-4 font-mono font-medium">{m.metrics.map50}</td>
                  <td className="py-2.5 px-4 font-mono font-medium">{m.metrics.recall}</td>
                  <td className="py-2.5 px-4 font-mono font-medium">{m.metrics.macro_f1}</td>
                  <td className="py-2.5 px-4 text-right">
                    {m.deployed ? (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            open: true,
                            title: `Rollback ${m.name}?`,
                            description: `Deactivate ${m.version} and mark as staged? This writes an immutable audit log entry.`,
                            actionType: "rollback",
                            targetId: m.id,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-input text-xs hover:bg-muted text-muted-foreground"
                      >
                        <RotateCcw className="size-3" />
                        Rollback
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            open: true,
                            title: `Deploy ${m.name} ${m.version}?`,
                            description: `Promote this model to active production inference?`,
                            actionType: "deploy",
                            targetId: m.id,
                          })
                        }
                        className="px-2.5 py-1 rounded bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90"
                      >
                        Deploy
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderAuditLog = (tall = false) => (
    <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-foreground">Audit log ({filteredLogs.length} events)</h2>
          <p className="text-xs text-muted-foreground">Append-only compliance log; secrets never stored</p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          className="h-8 px-2.5 rounded-lg border border-input bg-card text-xs font-medium flex items-center gap-1.5 hover:bg-muted"
        >
          <RefreshCw className={`size-3 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          placeholder="Filter actor..."
          value={auditFilterActor}
          onChange={(e) => setAuditFilterActor(e.target.value)}
          className="h-8 px-2.5 rounded border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-ring w-full"
        />
        <input
          type="text"
          placeholder="Filter action (e.g. LOGIN, MODEL_DEPLOY)..."
          value={auditFilterAction}
          onChange={(e) => setAuditFilterAction(e.target.value)}
          className="h-8 px-2.5 rounded border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-ring w-full"
        />
      </div>

      <div className={`${tall ? "max-h-[540px]" : "max-h-72"} overflow-y-auto divide-y divide-border text-xs`}>
        {filteredLogs.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">No matching audit log records found.</div>
        ) : (
          filteredLogs.map((log) => (
            <div key={log.id} className="py-2.5 space-y-1">
              <div className="flex items-center justify-between font-semibold">
                <span className="text-primary font-mono text-[11px]">{log.action}</span>
                <span className="text-muted-foreground font-mono text-[10px]">
                  {formatISTTimeOnly(log.timestamp)}
                </span>
              </div>
              {log.details && <p className="text-foreground text-[11px] break-all">{log.details}</p>}
              <div className="text-[10px] text-muted-foreground">
                Actor: {log.actor} · Entity: {log.entity || "system"} · IP: {log.ip}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderPlatformHealth = () => (
    <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <HeartPulse className="size-4 text-primary" />
            Platform health measurements
          </h2>
          <p className="text-xs text-muted-foreground">Live server telemetry vs design targets (§9, §10)</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-soft text-success text-[11px] font-semibold">
          <ShieldCheck className="size-3.5" />
          Status: {platformHealth.status || "healthy"}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-muted/60 border border-border">
          <span className="text-muted-foreground text-[11px] block">API Latency (p50 / p95)</span>
          <div className="text-lg font-bold font-mono text-foreground mt-0.5">
            {platformHealth.apiLatencyP50Ms ?? 0} ms / {platformHealth.apiLatencyP95Ms ?? 0} ms
          </div>
          <span className="text-[10px] text-success font-medium">
            {platformHealth.measuredRequestCount ?? 0} sampled requests (Target &lt;500 ms)
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-muted/60 border border-border">
          <span className="text-muted-foreground text-[11px] block">Compute Hardware &amp; Memory</span>
          <div className="text-lg font-bold font-mono text-foreground mt-0.5">
            {platformHealth.hardware || "CPU"}
          </div>
          <span className="text-[10px] text-muted-foreground">
            {platformHealth.memoryRssMb ? `Process RSS: ${platformHealth.memoryRssMb} MB` : "Active runtime container"}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-muted/60 border border-border">
          <span className="text-muted-foreground text-[11px] block">Active Users &amp; DB Status</span>
          <div className="text-lg font-bold font-mono text-foreground mt-0.5">
            {platformHealth.activeUsers ?? kpis.activeUsers} active · {platformHealth.databaseStatus || "healthy"}
          </div>
          <span className="text-[10px] text-success font-medium">SQLite WAL + Memory-Mapped I/O</span>
        </div>

        <div className="p-3.5 rounded-xl bg-muted/60 border border-border">
          <span className="text-muted-foreground text-[11px] block">Infrastructure Assets &amp; Inspections</span>
          <div className="text-lg font-bold font-mono text-foreground mt-0.5">
            {platformHealth.totalAssets ?? (data as any).totalAssets ?? 0} assets · {platformHealth.totalInspections ?? 0} inspections
          </div>
          <span className="text-[10px] text-muted-foreground">
            {platformHealth.totalImages ?? 0} inspection frames stored
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-muted/60 border border-border">
          <span className="text-muted-foreground text-[11px] block">Deployed Models &amp; Jobs (24h)</span>
          <div className="text-lg font-bold font-mono text-foreground mt-0.5">
            {platformHealth.deployedModelsCount ?? kpis.deployedModelsCount} deployed · {platformHealth.failedJobs24h ?? kpis.failedJobs24h} failed
          </div>
          <span className="text-[10px] text-success font-medium">ResNet-18, RF-DETR, YOLOv8, U-Net</span>
        </div>

        <div className="p-3.5 rounded-xl bg-muted/60 border border-border">
          <span className="text-muted-foreground text-[11px] block">Target AI Inference Time</span>
          <div className="text-lg font-bold font-mono text-foreground mt-0.5">
            ~{platformHealth.inferenceTimePerImageSec ?? 1.2}s / image
          </div>
          <span className="text-[10px] text-muted-foreground">{platformHealth.modelInferenceTarget || "Design target: <3.0 s"}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Platform administration</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            User access approvals, model lifecycle deployment, audit logs &amp; system health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <select
              value={selectedRange}
              onChange={(e) => setSelectedRange(e.target.value)}
              className="h-10 px-3.5 pr-8 rounded-lg border border-input bg-card text-foreground text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-ring appearance-none cursor-pointer"
            >
              {DATE_RANGES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="h-10 px-3.5 rounded-lg border border-input bg-card hover:bg-muted text-foreground text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-4 rounded-lg bg-primary hover:opacity-90 active:scale-[0.99] text-primary-foreground text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
          >
            <Download className="size-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Synchronized Admin Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {ADMIN_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {tab.label}
              {tab.id === "users" && pendingUsers.length > 0 && (
                <span className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] ${active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-warning-soft text-warning"}`}>
                  {pendingUsers.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* KPI Cards (Clickable to jump to dedicated tab) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => handleTabChange("users")}
          className="text-left p-5 rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
            <span className="font-semibold">Active users</span>
            <div className="size-7 rounded-lg bg-secondary text-primary flex items-center justify-center">
              <Users className="size-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">{kpis.activeUsers}</div>
          <p className="text-[11px] text-muted-foreground mt-1">Verified engineering accounts</p>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("users")}
          className="text-left p-5 rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
            <span className="font-semibold">Pending approvals</span>
            <div className="size-7 rounded-lg bg-warning-soft text-warning flex items-center justify-center">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-warning">{pendingUsers.length}</div>
          <p className="text-[11px] text-warning font-medium mt-1">Awaiting admin review</p>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("models")}
          className="text-left p-5 rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
            <span className="font-semibold">Deployed models</span>
            <div className="size-7 rounded-lg bg-secondary text-primary flex items-center justify-center">
              <Cpu className="size-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">{kpis.deployedModelsCount}</div>
          <p className="text-[11px] text-muted-foreground mt-1">Active inference services</p>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("health")}
          className="text-left p-5 rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
            <span className="font-semibold">Failed jobs (24h)</span>
            <div className="size-7 rounded-lg bg-success-soft text-success flex items-center justify-center">
              <Activity className="size-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-success">{kpis.failedJobs24h}</div>
          <p className="text-[11px] text-success font-medium mt-1">Operational stability</p>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <>
          {renderPendingApprovals()}
          {renderModelsRegistry()}
          <div className="grid lg:grid-cols-2 gap-6">
            {renderAuditLog(false)}
            {renderPlatformHealth()}
          </div>
        </>
      )}

      {activeTab === "users" && (
        <>
          {renderPendingApprovals()}
          {renderUsersDirectory()}
          {invitations.length > 0 && (
            <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
              <div>
                <h2 className="text-sm font-bold text-foreground">Sent invitations ({invitations.length})</h2>
                <p className="text-xs text-muted-foreground">Active and accepted registration invitations stored in database</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted text-foreground border-b border-border">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Email</th>
                      <th className="py-2.5 px-4 font-semibold">Role</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invitations.map((inv) => (
                      <tr key={inv.id} className="hover:bg-muted/40 transition-colors">
                        <td className="py-2.5 px-4 font-medium text-foreground">{inv.email}</td>
                        <td className="py-2.5 px-4 capitalize text-muted-foreground">{inv.role}</td>
                        <td className="py-2.5 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${inv.accepted ? "bg-success-soft text-success" : inv.expired ? "bg-muted text-muted-foreground" : "bg-warning-soft text-warning"}`}>
                            {inv.accepted ? "Accepted" : inv.expired ? "Expired" : "Pending"}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {!inv.accepted && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDialog({
                                  open: true,
                                  title: `Revoke invitation for ${inv.email}?`,
                                  description: "The invitation link will be permanently deleted.",
                                  actionType: "revoke_invite",
                                  targetId: inv.id,
                                })
                              }
                              className="px-2.5 py-1 rounded border border-destructive/30 text-destructive hover:bg-destructive/10 text-[11px] font-semibold"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === "models" && renderModelsRegistry()}

      {activeTab === "audit" && renderAuditLog(true)}

      {activeTab === "health" && renderPlatformHealth()}

      {/* Confirmation Dialog Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-foreground">{confirmDialog.title}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">{confirmDialog.description}</p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className="px-4 py-1.5 rounded-lg bg-primary hover:opacity-90 text-primary-foreground text-xs font-semibold"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {createUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <form onSubmit={handleCreateUserSubmit} className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-foreground">Create Active User Account</h3>
            <p className="text-xs text-muted-foreground">
              Provision an active engineering account immediately in the database.
            </p>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Full Name</label>
              <input
                type="text"
                required
                placeholder="Jane Engineer"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Work E-mail</label>
              <input
                type="email"
                required
                placeholder="jane@agency.gov"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Role</label>
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as RoleType)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="inspector">Infrastructure Inspector</option>
                <option value="civil-engineer">Civil Engineer</option>
                <option value="maintenance">Maintenance Engineer</option>
                <option value="manager">Infrastructure Manager</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Initial Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="••••••••••••"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createUserSubmitting}
                className="px-4 py-1.5 rounded-lg bg-primary hover:opacity-90 disabled:opacity-50 text-primary-foreground text-xs font-semibold"
              >
                {createUserSubmitting ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Invite User Modal */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
          <form onSubmit={handleInviteSubmit} className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-foreground">Invite New User</h3>
            <p className="text-xs text-muted-foreground">
              Send an authorized registration invitation link to an inspector or engineer.
            </p>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Work E-mail</label>
              <input
                type="email"
                required
                autoFocus
                placeholder="colleague@agency.gov"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Assigned Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as RoleType)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="inspector">Infrastructure Inspector</option>
                <option value="engineer">Civil Engineer</option>
                <option value="maintenance">Maintenance Engineer</option>
                <option value="manager">Infrastructure Manager</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={inviteSubmitting}
                className="px-4 py-1.5 rounded-lg bg-primary hover:opacity-90 disabled:opacity-50 text-primary-foreground text-xs font-semibold"
              >
                {inviteSubmitting ? "Sending..." : "Send Invitation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
