"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  DoorOpen,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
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
  formatBDT,
  PROPERTY_TYPE_LABELS,
  UNIT_STATUS_LABELS,
  type DefaultUtilityItem,
  type PropertyRecord,
  type UnitRecord,
  type UnitStatus,
} from "@/lib/types/property";
import { getUtilityIcon } from "@/lib/utils/utility-icon";

const PRESET_UTILITIES: DefaultUtilityItem[] = [
  { bill_type: "Titas Gas", amount: 1080, is_variable: false },
  { bill_type: "WASA Water", amount: 500, is_variable: false },
  { bill_type: "Service Charge", amount: 1000, is_variable: false },
  { bill_type: "DESCO/DPDC Electricity", amount: 0, is_variable: true },
];
import {
  createUnitAction,
  deleteUnitAction,
  updateUnitAction,
} from "@/app/dashboard/owner/properties/actions";

interface UnitsManagerProps {
  property: PropertyRecord;
  units: UnitRecord[];
}

function statusBadgeVariant(
  status: UnitStatus,
): "default" | "secondary" | "outline" | "destructive" {
  if (status === "occupied") return "default";
  if (status === "maintenance") return "destructive";
  return "secondary";
}

export function UnitsManager({ property, units }: UnitsManagerProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const [unitName, setUnitName] = useState("");
  const [baseRent, setBaseRent] = useState("0");
  const [status, setStatus] = useState<UnitStatus>("vacant");
  const [defaultUtilities, setDefaultUtilities] = useState<
    DefaultUtilityItem[]
  >([]);

  const occupiedCount = units.filter((u) => u.status === "occupied").length;
  const vacantCount = units.filter((u) => u.status === "vacant").length;
  const maintenanceCount = units.filter(
    (u) => u.status === "maintenance",
  ).length;

  const openCreateModal = () => {
    setEditingUnit(null);
    setUnitName("");
    setBaseRent("0");
    setStatus("vacant");
    setDefaultUtilities([]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (unit: UnitRecord) => {
    setEditingUnit(unit);
    setUnitName(unit.unit_name);
    setBaseRent(String(unit.base_rent ?? 0));
    setStatus(unit.status);
    setDefaultUtilities(unit.default_utilities ?? []);
    setFormError(null);
    setIsModalOpen(true);
  };

  const addUtilityRow = (preset?: DefaultUtilityItem) => {
    if (preset) {
      const exists = defaultUtilities.some(
        (u) => u.bill_type.toLowerCase() === preset.bill_type.toLowerCase(),
      );
      if (exists) return;
      setDefaultUtilities((prev) => [...prev, { ...preset }]);
    } else {
      setDefaultUtilities((prev) => [
        ...prev,
        { bill_type: "", amount: 0, is_variable: false },
      ]);
    }
  };

  const updateUtilityRow = (
    index: number,
    patch: Partial<DefaultUtilityItem>,
  ) => {
    setDefaultUtilities((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const removeUtilityRow = (index: number) => {
    setDefaultUtilities((prev) => prev.filter((_, i) => i !== index));
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUnit(null);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const parsedRent = Number(baseRent);
    if (!Number.isFinite(parsedRent) || parsedRent < 0) {
      setFormError("Base rent must be a valid non-negative number.");
      setIsSubmitting(false);
      return;
    }

    try {
      const result = editingUnit
        ? await updateUnitAction({
            id: editingUnit.id,
            property_id: property.id,
            unit_name: unitName,
            base_rent: parsedRent,
            status,
            default_utilities: defaultUtilities,
          })
        : await createUnitAction({
            property_id: property.id,
            unit_name: unitName,
            base_rent: parsedRent,
            status,
            default_utilities: defaultUtilities,
          });

      if (!result.success) {
        setFormError(result.error ?? "Something went wrong.");
        return;
      }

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

  const handleDelete = async (unit: UnitRecord) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete unit "${unit.unit_name}"?`,
    );
    if (!confirmed) return;

    setDeletingId(unit.id);
    setListError(null);
    try {
      const result = await deleteUnitAction(unit.id, property.id);
      if (!result.success) {
        setListError(result.error ?? "Failed to delete unit.");
        return;
      }
      router.refresh();
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to delete unit.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
          <Link href="/dashboard/owner/properties">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Properties
          </Link>
        </Button>

        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-2xl">{property.title}</CardTitle>
                  <Badge variant="secondary">
                    {PROPERTY_TYPE_LABELS[property.property_type] ??
                      property.property_type}
                  </Badge>
                </div>
                <CardDescription className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {property.address}
                </CardDescription>
              </div>
              <Button onClick={openCreateModal} className="w-full sm:w-auto">
                <Plus className="mr-2 h-4 w-4" />
                Add Unit
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {property.details && (
              <p className="text-muted-foreground">{property.details}</p>
            )}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span>
                <strong className="text-foreground">{units.length}</strong>{" "}
                total units
              </span>
              <span>
                <strong className="text-foreground">{occupiedCount}</strong>{" "}
                occupied
              </span>
              <span>
                <strong className="text-foreground">{vacantCount}</strong>{" "}
                vacant
              </span>
              <span>
                <strong className="text-foreground">{maintenanceCount}</strong>{" "}
                maintenance
              </span>
              {property.caretaker_id && (
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5" />
                  Caretaker:{" "}
                  <strong className="text-foreground">
                    {property.caretaker_name || "Assigned"}
                  </strong>
                  {property.caretaker_phone ? ` (${property.caretaker_phone})` : ""}
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {listError && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {listError}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Units</h2>

        {units.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <DoorOpen className="h-9 w-9 text-muted-foreground/60" />
              <h3 className="mt-3 text-base font-semibold">No units yet</h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Add rental units such as Flat 2A, Flat 2B, or Ground Floor Shop
                and set their base rent in BDT.
              </p>
              <Button onClick={openCreateModal} className="mt-4" size="sm">
                <Plus className="mr-1.5 h-4 w-4" />
                Add First Unit
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Unit Name</th>
                    <th className="px-4 py-3">Base Rent (BDT)</th>
                    <th className="px-4 py-3">Default Monthly Utilities</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {units.map((unit) => (
                    <tr
                      key={unit.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-4 py-3 font-medium">
                        {unit.unit_name}
                      </td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                        {formatBDT(unit.base_rent)}
                      </td>
                      <td className="px-4 py-3">
                        {unit.default_utilities.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            None configured
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {unit.default_utilities.map((util, idx) => {
                              const Icon = getUtilityIcon(util.bill_type);
                              return (
                                <span
                                  key={`${util.bill_type}-${idx}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs"
                                >
                                  <Icon className="h-3 w-3 text-muted-foreground" />
                                  <span>{util.bill_type}</span>
                                  <span className="font-medium tabular-nums">
                                    {util.is_variable
                                      ? "(Variable)"
                                      : formatBDT(util.amount)}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusBadgeVariant(unit.status)}>
                          {UNIT_STATUS_LABELS[unit.status] ?? unit.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(unit)}
                            aria-label={`Edit ${unit.unit_name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span className="ml-1 hidden sm:inline">Edit</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDelete(unit)}
                            disabled={deletingId === unit.id}
                            aria-label={`Delete ${unit.unit_name}`}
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
      </div>

      {/* Add / Edit Unit Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unit-modal-title"
        >
          <Card className="w-full max-w-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="unit-modal-title">
                  {editingUnit ? "Edit Unit" : "Add Unit"}
                </CardTitle>
                <CardDescription className="mt-1">
                  {editingUnit
                    ? `Update details for ${editingUnit.unit_name}.`
                    : `Add a new unit under ${property.title}.`}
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
                <div className="grid gap-2">
                  <Label htmlFor="unit-name">Unit Name</Label>
                  <Input
                    id="unit-name"
                    placeholder="e.g., Flat 2A, Flat 2B"
                    required
                    value={unitName}
                    onChange={(e) => setUnitName(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="unit-base-rent">Base Rent (৳ BDT)</Label>
                  <Input
                    id="unit-base-rent"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={baseRent}
                    onChange={(e) => setBaseRent(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="unit-status">Status</Label>
                  <select
                    id="unit-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as UnitStatus)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  >
                    <option value="vacant">Vacant</option>
                    <option value="occupied">Occupied</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>

                {/* Default Monthly Utilities */}
                <div className="space-y-3 rounded-md border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <Label className="text-sm font-medium">
                        Default Monthly Utilities
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Auto-added when generating monthly invoices.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addUtilityRow()}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Custom
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_UTILITIES.map((preset) => {
                      const Icon = getUtilityIcon(preset.bill_type);
                      return (
                        <button
                          key={preset.bill_type}
                          type="button"
                          onClick={() => addUtilityRow(preset)}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                        >
                          <Icon className="h-3 w-3" />+ {preset.bill_type}
                        </button>
                      );
                    })}
                  </div>

                  {defaultUtilities.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {defaultUtilities.map((item, idx) => {
                        const Icon = getUtilityIcon(item.bill_type);
                        return (
                          <div
                            key={idx}
                            className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
                          >
                            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <Input
                              placeholder="Utility name"
                              value={item.bill_type}
                              onChange={(e) =>
                                updateUtilityRow(idx, {
                                  bill_type: e.target.value,
                                })
                              }
                              className="min-w-[140px] flex-1"
                            />
                            <Input
                              type="number"
                              min="0"
                              step="1"
                              placeholder="৳"
                              disabled={item.is_variable}
                              value={item.is_variable ? "0" : String(item.amount)}
                              onChange={(e) =>
                                updateUtilityRow(idx, {
                                  amount: Number(e.target.value || 0),
                                })
                              }
                              className="w-24 tabular-nums"
                            />
                            <label className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                              <input
                                type="checkbox"
                                checked={Boolean(item.is_variable)}
                                onChange={(e) =>
                                  updateUtilityRow(idx, {
                                    is_variable: e.target.checked,
                                    amount: e.target.checked ? 0 : item.amount,
                                  })
                                }
                                className="h-3.5 w-3.5"
                              />
                              Var.
                            </label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeUtilityRow(idx)}
                              aria-label="Remove utility"
                              className="h-8 w-8 shrink-0 text-destructive hover:bg-destructive/10"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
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
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting
                    ? editingUnit
                      ? "Saving..."
                      : "Adding..."
                    : editingUnit
                      ? "Save Changes"
                      : "Add Unit"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
