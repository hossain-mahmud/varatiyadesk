"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Building2,
  CheckCircle2,
  PauseCircle,
  Pencil,
  Plus,
  UserCog,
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
import {
  ACCOUNT_STATUS_LABELS,
  type AccountStatus,
} from "@/lib/auth/roles";
import type { CaretakerRecord } from "@/lib/types/caretaker";
import type { PropertyOption } from "@/lib/types/tenant";
import {
  createAndAssignCaretakerAction,
  setCaretakerStatusAction,
  updateCaretakerAction,
} from "@/app/dashboard/owner/caretakers/actions";

interface CaretakersManagerProps {
  caretakers: CaretakerRecord[];
  properties: PropertyOption[];
  migrationNeeded?: boolean;
}

function statusBadgeVariant(
  status: AccountStatus,
): "default" | "secondary" | "destructive" {
  if (status === "active") return "default";
  if (status === "on_hold") return "secondary";
  return "destructive";
}

export function CaretakersManager({
  caretakers,
  properties,
  migrationNeeded,
}: CaretakersManagerProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCaretaker, setEditingCaretaker] =
    useState<CaretakerRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [listMessage, setListMessage] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<number[]>([]);

  const activeCount = caretakers.filter((c) => c.status === "active").length;
  const onHoldCount = caretakers.filter((c) => c.status === "on_hold").length;

  const toggleProperty = (propertyId: number) => {
    setSelectedPropertyIds((prev) =>
      prev.includes(propertyId)
        ? prev.filter((id) => id !== propertyId)
        : [...prev, propertyId],
    );
  };

  const openCreateModal = () => {
    setEditingCaretaker(null);
    setName("");
    setPhone("");
    setEmail("");
    setPassword("");
    setSelectedPropertyIds(
      properties[0] ? [Number(properties[0].id)].filter(Number.isFinite) : [],
    );
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (caretaker: CaretakerRecord) => {
    setEditingCaretaker(caretaker);
    setName(caretaker.name ?? "");
    setPhone(caretaker.phone ?? "");
    setEmail(caretaker.email ?? "");
    setPassword("");
    setSelectedPropertyIds(
      caretaker.assigned_properties
        .map((p) => Number(p.id))
        .filter(Number.isFinite),
    );
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCaretaker(null);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      const result = editingCaretaker
        ? await updateCaretakerAction({
            caretaker_id: editingCaretaker.id,
            name,
            phone,
            email: email || undefined,
            new_password: password || undefined,
            property_ids: selectedPropertyIds,
          })
        : await createAndAssignCaretakerAction({
            name,
            phone,
            email,
            password,
            property_ids: selectedPropertyIds,
          });

      if (!result.success) {
        setFormError(result.error ?? "Failed to save caretaker.");
        return;
      }

      setListError(null);
      setListMessage(result.message ?? "Caretaker saved successfully.");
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

  const handleStatusChange = async (
    caretaker: CaretakerRecord,
    nextStatus: AccountStatus,
  ) => {
    if (nextStatus === "on_hold") {
      const ok = window.confirm(
        `Put ${caretaker.name || caretaker.email || "this caretaker"} on hold? They will be signed out and blocked from logging in until reactivated.`,
      );
      if (!ok) return;
    } else if (nextStatus === "removed") {
      const ok = window.confirm(
        `Revoke access for ${caretaker.name || caretaker.email || "this caretaker"} and unassign them from your properties?`,
      );
      if (!ok) return;
    }

    setBusyId(caretaker.id);
    setListError(null);
    try {
      const result = await setCaretakerStatusAction({
        caretaker_id: caretaker.id,
        status: nextStatus,
      });
      if (!result.success) {
        setListError(result.error ?? "Failed to update caretaker status.");
        return;
      }
      setListMessage(result.message ?? "Caretaker status updated.");
      router.refresh();
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : "Failed to update caretaker status.",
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
            Caretakers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create caretaker accounts, assign properties, and control account
            access.
          </p>
        </div>
        <Button onClick={openCreateModal} className="w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          Assign Caretaker
        </Button>
      </div>

      {migrationNeeded && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          Multi-property caretaker assignments require running the latest SQL
          migration (
          <code>
            supabase/migrations/20261229000001_caretaker_provisioning_and_status.sql
          </code>
          ) in Supabase.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Caretakers</CardDescription>
            <CardTitle className="text-2xl">{caretakers.length}</CardTitle>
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
            <CardDescription>On Hold</CardDescription>
            <CardTitle className="text-2xl">{onHoldCount}</CardTitle>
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

      {caretakers.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <UserCog className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-4 text-lg font-semibold">No caretakers yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Provision a caretaker login with email and password and assign
              them to one or more of your properties.
            </p>
            <Button
              onClick={openCreateModal}
              disabled={properties.length === 0}
              className="mt-5"
            >
              <Plus className="mr-2 h-4 w-4" />
              Assign First Caretaker
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Caretaker</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Assigned Properties</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {caretakers.map((caretaker) => (
                  <tr
                    key={caretaker.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-4 py-3 font-medium">
                      {caretaker.name || "Caretaker"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <span className="block text-foreground">
                        {caretaker.email || "—"}
                      </span>
                      <span className="text-xs">{caretaker.phone || "—"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {caretaker.assigned_properties.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            Unassigned
                          </span>
                        ) : (
                          caretaker.assigned_properties.map((p) => (
                            <Badge
                              key={p.id}
                              variant="outline"
                              className="inline-flex items-center gap-1 font-normal"
                            >
                              <Building2 className="h-3 w-3" />
                              {p.title}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(caretaker.status)}>
                        {ACCOUNT_STATUS_LABELS[caretaker.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === caretaker.id}
                          onClick={() => openEditModal(caretaker)}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" />
                          Edit
                        </Button>

                        {caretaker.status === "active" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === caretaker.id}
                            onClick={() =>
                              handleStatusChange(caretaker, "on_hold")
                            }
                          >
                            <PauseCircle className="mr-1 h-3.5 w-3.5" />
                            Hold
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === caretaker.id}
                            onClick={() =>
                              handleStatusChange(caretaker, "active")
                            }
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                            Activate
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={busyId === caretaker.id}
                          onClick={() =>
                            handleStatusChange(caretaker, "removed")
                          }
                        >
                          <Ban className="mr-1 h-3.5 w-3.5" />
                          Remove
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

      {/* Create / Edit Caretaker Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="caretaker-modal-title"
        >
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="caretaker-modal-title">
                  {editingCaretaker
                    ? "Edit Caretaker & Assignments"
                    : "Assign New Caretaker"}
                </CardTitle>
                <CardDescription className="mt-1">
                  {editingCaretaker
                    ? "Update contact details, login credentials, or assigned properties."
                    : "Create a caretaker login account with email and initial password, and assign them to your properties."}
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

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="caretaker-name">Full Name</Label>
                    <Input
                      id="caretaker-name"
                      required
                      placeholder="e.g., Rafiqul Islam"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="caretaker-phone">Phone Number</Label>
                    <Input
                      id="caretaker-phone"
                      type="tel"
                      required
                      placeholder="01XXXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="caretaker-email">Login Email</Label>
                    <Input
                      id="caretaker-email"
                      type="email"
                      required
                      placeholder="caretaker@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="caretaker-password">
                      {editingCaretaker
                        ? "New Password (optional)"
                        : "Initial Password"}
                    </Label>
                    <Input
                      id="caretaker-password"
                      type="password"
                      placeholder="Min. 6 characters"
                      minLength={6}
                      required={!editingCaretaker}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label>Assigned Properties</Label>
                  {properties.length === 0 ? (
                    <p className="rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                      Please add a property first before assigning a caretaker.
                    </p>
                  ) : (
                    <div className="max-h-44 space-y-2 overflow-y-auto rounded-md border border-input bg-background p-3">
                      {properties.map((property) => (
                        <label
                          key={property.id}
                          className="flex cursor-pointer items-center gap-2.5 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={selectedPropertyIds.includes(
                              Number(property.id),
                            )}
                            onChange={() => toggleProperty(Number(property.id))}
                            className="h-4 w-4 rounded border border-input"
                          />
                          <span>{property.title}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Caretakers will only see data, invoices, and requests for
                    checked properties.
                  </p>
                </div>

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
                  disabled={isSubmitting || properties.length === 0}
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingCaretaker
                      ? "Save Changes"
                      : "Create & Assign"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
