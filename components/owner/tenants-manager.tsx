"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBDT } from "@/lib/types/property";
import {
  LEASE_STATUS_LABELS,
  type LeaseStatus,
  type PropertyOption,
  type TenantRecord,
  type VacantUnitOption,
} from "@/lib/types/tenant";
import {
  assignTenantAction,
  deleteTenantAction,
  updateLeaseStatusAction,
  updateTenantAction,
} from "@/app/dashboard/owner/tenants/actions";

interface TenantsManagerProps {
  tenants: TenantRecord[];
  properties: PropertyOption[];
  vacantUnits: VacantUnitOption[];
}

function leaseBadgeVariant(
  status: LeaseStatus,
): "default" | "secondary" | "destructive" {
  if (status === "active") return "default";
  if (status === "terminated") return "destructive";
  return "secondary";
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function TenantsManager({
  tenants,
  properties,
  vacantUnits,
}: TenantsManagerProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<TenantRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [listMessage, setListMessage] = useState<string | null>(null);

  const [selectedPropertyId, setSelectedPropertyId] = useState(
    properties[0]?.id ?? "",
  );
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");
  const [tenantEmail, setTenantEmail] = useState("");
  const [initialPassword, setInitialPassword] = useState("");
  const [moveInDate, setMoveInDate] = useState(
    () => new Date().toISOString().split("T")[0],
  );
  const [editLeaseStatus, setEditLeaseStatus] = useState<LeaseStatus>("active");

  const filteredVacantUnits = useMemo(
    () => vacantUnits.filter((u) => u.property_id === selectedPropertyId),
    [vacantUnits, selectedPropertyId],
  );

  const editUnitOptions = useMemo(() => {
    const list = [...vacantUnits.filter((u) => u.property_id === selectedPropertyId)];
    if (
      editingTenant &&
      editingTenant.property_id === selectedPropertyId &&
      !list.some((u) => u.id === editingTenant.unit_id)
    ) {
      list.unshift({
        id: editingTenant.unit_id,
        property_id: editingTenant.property_id,
        unit_name: editingTenant.unit_name,
        base_rent: editingTenant.base_rent,
      });
    }
    return list;
  }, [vacantUnits, selectedPropertyId, editingTenant]);

  const activeCount = tenants.filter((t) => t.lease_status === "active").length;
  const pendingCount = tenants.filter(
    (t) => t.lease_status === "pending",
  ).length;
  const terminatedCount = tenants.filter(
    (t) => t.lease_status === "terminated",
  ).length;

  const openAssignModal = () => {
    setEditingTenant(null);
    const initialPropId =
      properties.find((p) =>
        vacantUnits.some((u) => u.property_id === p.id),
      )?.id ??
      properties[0]?.id ??
      "";
    const firstVacant = vacantUnits.find(
      (u) => u.property_id === initialPropId,
    );

    setSelectedPropertyId(initialPropId);
    setSelectedUnitId(firstVacant?.id ?? "");
    setTenantName("");
    setTenantPhone("");
    setTenantEmail("");
    setInitialPassword("");
    setMoveInDate(new Date().toISOString().split("T")[0]);
    setEditLeaseStatus("active");
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (tenant: TenantRecord) => {
    setEditingTenant(tenant);
    setSelectedPropertyId(tenant.property_id);
    setSelectedUnitId(tenant.unit_id);
    setTenantName(tenant.tenant_name ?? "");
    setTenantPhone(tenant.tenant_phone ?? "");
    setTenantEmail(tenant.tenant_email ?? "");
    setInitialPassword("");
    setMoveInDate(
      tenant.move_in_date
        ? tenant.move_in_date.slice(0, 10)
        : new Date().toISOString().split("T")[0],
    );
    setEditLeaseStatus(tenant.lease_status);
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTenant(null);
    setFormError(null);
  };

  const handlePropertyChange = (propertyId: string) => {
    setSelectedPropertyId(propertyId);
    if (editingTenant && editingTenant.property_id === propertyId) {
      setSelectedUnitId(editingTenant.unit_id);
      return;
    }
    const firstVacant = vacantUnits.find((u) => u.property_id === propertyId);
    setSelectedUnitId(firstVacant?.id ?? "");
  };

  const handleAssignSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      const result = editingTenant
        ? await updateTenantAction({
            tenant_id: editingTenant.id,
            name: tenantName,
            phone: tenantPhone,
            email: tenantEmail,
            new_password: initialPassword || undefined,
            unit_id: selectedUnitId,
            move_in_date: moveInDate,
            lease_status: editLeaseStatus,
          })
        : await assignTenantAction({
            unit_id: selectedUnitId,
            name: tenantName,
            phone: tenantPhone,
            tenant_email: tenantEmail,
            password: initialPassword,
            move_in_date: moveInDate,
          });

      if (!result.success) {
        setFormError(
          result.error ??
            (editingTenant
              ? "Failed to update tenant."
              : "Failed to assign tenant."),
        );
        return;
      }

      if (result.message) {
        setListMessage(result.message);
      }
      setListError(null);
      closeModal();
      router.refresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "An unexpected error occurred.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLeaseStatusChange = async (
    tenant: TenantRecord,
    nextStatus: LeaseStatus,
  ) => {
    if (nextStatus === "terminated") {
      const confirmed = window.confirm(
        `Terminate lease for ${tenant.tenant_name || "this tenant"}? Unit "${tenant.unit_name}" will be set back to vacant.`,
      );
      if (!confirmed) return;
    }

    setBusyId(tenant.id);
    setListError(null);
    try {
      const result = await updateLeaseStatusAction({
        tenant_id: tenant.id,
        lease_status: nextStatus,
      });
      if (!result.success) {
        setListError(result.error ?? "Failed to update lease status.");
        return;
      }
      router.refresh();
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to update lease status.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (tenant: TenantRecord) => {
    const confirmed = window.confirm(
      `Delete tenant record for ${tenant.tenant_name || "this tenant"} (${tenant.unit_name})?${tenant.lease_status === "active" ? " The unit will be set back to vacant." : ""}`,
    );
    if (!confirmed) return;

    setBusyId(tenant.id);
    setListError(null);
    try {
      const result = await deleteTenantAction(tenant.id);
      if (!result.success) {
        setListError(result.error ?? "Failed to delete tenant record.");
        return;
      }
      router.refresh();
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to delete tenant record.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Tenants
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Assign tenants to vacant units and manage leases across your
            properties.
          </p>
        </div>
        <Button onClick={openAssignModal} className="w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          Assign Tenant
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Leases</CardDescription>
            <CardTitle className="text-2xl">{tenants.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active</CardDescription>
            <CardTitle className="text-2xl">{activeCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending</CardDescription>
            <CardTitle className="text-2xl">{pendingCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Terminated</CardDescription>
            <CardTitle className="text-2xl">{terminatedCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {listMessage && (
        <div className="flex items-center justify-between rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <span>{listMessage}</span>
          <button
            type="button"
            onClick={() => setListMessage(null)}
            className="ml-4 opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {listError && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {listError}
        </div>
      )}

      {tenants.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Users className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-4 text-lg font-semibold">No tenants yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Assign a registered tenant to one of your vacant units to begin
              tracking leases and rent payments.
            </p>
            <Button onClick={openAssignModal} className="mt-5">
              <Plus className="mr-2 h-4 w-4" />
              Assign Your First Tenant
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Property &amp; Unit</th>
                  <th className="px-4 py-3">Base Rent</th>
                  <th className="px-4 py-3">Move-in Date</th>
                  <th className="px-4 py-3">Lease Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tenants.map((tenant) => (
                  <tr
                    key={tenant.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-4 py-3">
                      <span className="block font-medium">
                        {tenant.tenant_name || "Unlinked Tenant"}
                      </span>
                      {tenant.tenant_email && (
                        <span className="block text-xs text-muted-foreground">
                          {tenant.tenant_email}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {tenant.tenant_phone || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/owner/properties/${tenant.property_id}`}
                        className="font-medium hover:underline"
                      >
                        {tenant.property_title}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {tenant.unit_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {formatBDT(tenant.base_rent)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {formatDate(tenant.move_in_date)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={leaseBadgeVariant(tenant.lease_status)}>
                        {LEASE_STATUS_LABELS[tenant.lease_status] ??
                          tenant.lease_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === tenant.id}
                          onClick={() => openEditModal(tenant)}
                          aria-label={`Edit tenant ${tenant.tenant_name || tenant.id}`}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        {tenant.lease_status === "pending" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === tenant.id}
                            onClick={() =>
                              handleLeaseStatusChange(tenant, "active")
                            }
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                            Activate
                          </Button>
                        )}
                        {tenant.lease_status !== "terminated" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === tenant.id}
                            onClick={() =>
                              handleLeaseStatusChange(tenant, "terminated")
                            }
                          >
                            <Ban className="mr-1 h-3.5 w-3.5" />
                            Terminate
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={busyId === tenant.id}
                          onClick={() => handleDelete(tenant)}
                          aria-label={`Delete tenant ${tenant.tenant_name || tenant.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assign Tenant Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-tenant-modal-title"
        >
          <Card className="w-full max-w-lg shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="assign-tenant-modal-title">
                  {editingTenant ? "Edit Tenant & Credentials" : "Assign Tenant"}
                </CardTitle>
                <CardDescription className="mt-1">
                  {editingTenant
                    ? "Update contact info, login email, optional new password, unit assignment, and lease details."
                    : "Create a new tenant login account (or reuse an existing tenant account) and assign them to a vacant unit with an active lease."}
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>

            <form onSubmit={handleAssignSubmit}>
              <CardContent className="space-y-4">
                {properties.length === 0 ? (
                  <p className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                    You need to create a property and add at least one vacant
                    unit before assigning a tenant.
                  </p>
                ) : (
                  <>
                    <div className="grid gap-2">
                      <Label htmlFor="assign-property">Property</Label>
                      <select
                        id="assign-property"
                        required
                        value={selectedPropertyId}
                        onChange={(e) => handlePropertyChange(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                      >
                        {properties.map((property) => (
                          <option key={property.id} value={property.id}>
                            {property.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="assign-unit">
                        {editingTenant ? "Assigned Unit" : "Vacant Unit"}
                      </Label>
                      <select
                        id="assign-unit"
                        required
                        disabled={
                          (editingTenant ? editUnitOptions : filteredVacantUnits)
                            .length === 0
                        }
                        value={selectedUnitId}
                        onChange={(e) => setSelectedUnitId(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 md:text-sm"
                      >
                        {(editingTenant
                          ? editUnitOptions
                          : filteredVacantUnits
                        ).length === 0 ? (
                          <option value="">
                            No vacant units in this property
                          </option>
                        ) : (
                          (editingTenant
                            ? editUnitOptions
                            : filteredVacantUnits
                          ).map((unit) => (
                            <option key={unit.id} value={unit.id}>
                              {unit.unit_name} ({formatBDT(unit.base_rent)})
                              {editingTenant && unit.id === editingTenant.unit_id
                                ? " — current"
                                : ""}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="tenant-name">Tenant Full Name</Label>
                        <Input
                          id="tenant-name"
                          type="text"
                          placeholder="e.g., Karim Rahman"
                          required
                          value={tenantName}
                          onChange={(e) => setTenantName(e.target.value)}
                        />
                      </div>

                      <div className="grid gap-2">
                        <Label htmlFor="tenant-phone">Phone Number</Label>
                        <Input
                          id="tenant-phone"
                          type="tel"
                          placeholder="01XXXXXXXXX"
                          required
                          value={tenantPhone}
                          onChange={(e) => setTenantPhone(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid gap-2">
                      <Label htmlFor="tenant-email">Tenant Email</Label>
                      <Input
                        id="tenant-email"
                        type="email"
                        placeholder="tenant@example.com"
                        required
                        value={tenantEmail}
                        onChange={(e) => setTenantEmail(e.target.value)}
                      />
                      {!editingTenant && (
                        <p className="text-xs text-muted-foreground">
                          If this email already belongs to a tenant account, it
                          will be reused automatically.
                        </p>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="tenant-password">
                          {editingTenant
                            ? "New Password (optional)"
                            : "Initial Password"}
                        </Label>
                        <Input
                          id="tenant-password"
                          type="password"
                          placeholder={
                            editingTenant
                              ? "Leave blank to keep current"
                              : "Min. 6 characters"
                          }
                          minLength={6}
                          required={!editingTenant}
                          value={initialPassword}
                          onChange={(e) => setInitialPassword(e.target.value)}
                        />
                      </div>

                      <div className="grid gap-2">
                        <Label htmlFor="move-in-date">Move-in Date</Label>
                        <Input
                          id="move-in-date"
                          type="date"
                          required
                          value={moveInDate}
                          onChange={(e) => setMoveInDate(e.target.value)}
                        />
                      </div>
                    </div>

                    {editingTenant && (
                      <div className="grid gap-2">
                        <Label htmlFor="lease-status">Lease Status</Label>
                        <select
                          id="lease-status"
                          value={editLeaseStatus}
                          onChange={(e) =>
                            setEditLeaseStatus(e.target.value as LeaseStatus)
                          }
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                        >
                          <option value="active">Active</option>
                          <option value="pending">Pending</option>
                          <option value="terminated">Terminated</option>
                        </select>
                      </div>
                    )}
                  </>
                )}

                {formError && (
                  <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {formError}
                  </p>
                )}
              </CardContent>

              <CardFooter className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeModal}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    properties.length === 0 ||
                    (editingTenant ? editUnitOptions : filteredVacantUnits)
                      .length === 0
                  }
                >
                  {isSubmitting
                    ? editingTenant
                      ? "Saving..."
                      : "Assigning..."
                    : editingTenant
                      ? "Save Changes"
                      : "Assign Tenant"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
