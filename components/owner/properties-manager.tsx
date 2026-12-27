"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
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
  PROPERTY_TYPE_LABELS,
  type PropertyRecord,
  type PropertyType,
} from "@/lib/types/property";
import {
  createPropertyAction,
  deletePropertyAction,
  updatePropertyAction,
} from "@/app/dashboard/owner/properties/actions";

interface PropertiesManagerProps {
  properties: PropertyRecord[];
}

export function PropertiesManager({ properties }: PropertiesManagerProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<PropertyRecord | null>(
    null,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [propertyType, setPropertyType] = useState<PropertyType>("flat");
  const [address, setAddress] = useState("");
  const [details, setDetails] = useState("");
  const [caretakerEmail, setCaretakerEmail] = useState("");
  const [clearCaretaker, setClearCaretaker] = useState(false);

  const openCreateModal = () => {
    setEditingProperty(null);
    setTitle("");
    setPropertyType("flat");
    setAddress("");
    setDetails("");
    setCaretakerEmail("");
    setClearCaretaker(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (property: PropertyRecord) => {
    setEditingProperty(property);
    setTitle(property.title);
    setPropertyType(property.property_type);
    setAddress(property.address);
    setDetails(property.details ?? "");
    setCaretakerEmail(property.caretaker_email ?? "");
    setClearCaretaker(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProperty(null);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      const result = editingProperty
        ? await updatePropertyAction({
            id: editingProperty.id,
            title,
            property_type: propertyType,
            address,
            details,
            caretaker_email: caretakerEmail,
            clear_caretaker: clearCaretaker,
          })
        : await createPropertyAction({
            title,
            property_type: propertyType,
            address,
            details,
            caretaker_email: caretakerEmail,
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

  const handleDelete = async (property: PropertyRecord) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${property.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(property.id);
    setListError(null);
    try {
      const result = await deletePropertyAction(property.id);
      if (!result.success) {
        setListError(result.error ?? "Failed to delete property.");
        return;
      }
      router.refresh();
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to delete property.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Properties
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your buildings, flats, and plots in Dhaka.
          </p>
        </div>
        <Button onClick={openCreateModal} className="w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          Add Property
        </Button>
      </div>

      {listError && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {listError}
        </div>
      )}

      {properties.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Building2 className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-4 text-lg font-semibold">No properties yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Add your first flat building or plot to start managing units,
              tenants, and rent collection.
            </p>
            <Button onClick={openCreateModal} className="mt-5">
              <Plus className="mr-2 h-4 w-4" />
              Add Your First Property
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {properties.map((property) => (
            <Card key={property.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-lg">
                      <Link
                        href={`/dashboard/owner/properties/${property.id}`}
                        className="hover:underline"
                      >
                        {property.title}
                      </Link>
                    </CardTitle>
                    <CardDescription className="mt-1 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{property.address}</span>
                    </CardDescription>
                  </div>
                  <Badge variant="secondary" className="shrink-0 capitalize">
                    {PROPERTY_TYPE_LABELS[property.property_type] ??
                      property.property_type}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-2 text-sm text-muted-foreground">
                {property.details && (
                  <p className="line-clamp-2">{property.details}</p>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs">
                  <span className="font-medium text-foreground">
                    {property.unit_count ?? 0}{" "}
                    {(property.unit_count ?? 0) === 1 ? "unit" : "units"}
                  </span>
                  {property.caretaker_id ? (
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5" />
                      {property.caretaker_name ||
                        property.caretaker_email ||
                        "Caretaker assigned"}
                    </span>
                  ) : (
                    <span>No caretaker assigned</span>
                  )}
                </div>
              </CardContent>

              <CardFooter className="flex items-center justify-between gap-2 border-t border-border pt-4">
                <Button asChild size="sm" variant="default">
                  <Link href={`/dashboard/owner/properties/${property.id}`}>
                    Manage Units
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEditModal(property)}
                    aria-label={`Edit ${property.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span className="ml-1 hidden sm:inline">Edit</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => handleDelete(property)}
                    disabled={deletingId === property.id}
                    aria-label={`Delete ${property.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Property Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="property-modal-title"
        >
          <Card className="w-full max-w-lg shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="property-modal-title">
                  {editingProperty ? "Edit Property" : "Add New Property"}
                </CardTitle>
                <CardDescription className="mt-1">
                  {editingProperty
                    ? "Update property details and caretaker assignment."
                    : "For plots, a default \"Main Plot\" unit will be created automatically."}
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
                  <Label htmlFor="property-title">Property Title</Label>
                  <Input
                    id="property-title"
                    placeholder="e.g., Shantinagar Residency"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="property-type">Property Type</Label>
                  <select
                    id="property-type"
                    value={propertyType}
                    onChange={(e) =>
                      setPropertyType(e.target.value as PropertyType)
                    }
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  >
                    <option value="flat">Flat / Building</option>
                    <option value="plot">Plot / Land</option>
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="property-address">Address</Label>
                  <Input
                    id="property-address"
                    placeholder="e.g., House 12, Road 4, Dhanmondi, Dhaka"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="property-details">Details (optional)</Label>
                  <textarea
                    id="property-details"
                    rows={3}
                    placeholder="Number of floors, parking, generator, or other notes..."
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="caretaker-email">
                    Caretaker Email (optional)
                  </Label>
                  <Input
                    id="caretaker-email"
                    type="email"
                    placeholder="caretaker@example.com"
                    disabled={clearCaretaker}
                    value={caretakerEmail}
                    onChange={(e) => setCaretakerEmail(e.target.value)}
                  />
                  {editingProperty?.caretaker_id ? (
                    <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                      <p>
                        Currently assigned:{" "}
                        <span className="font-medium text-foreground">
                          {editingProperty.caretaker_name || "Caretaker"}
                        </span>
                        . Leave email blank to keep them assigned.
                      </p>
                      <label className="inline-flex items-center gap-2 text-foreground">
                        <input
                          type="checkbox"
                          checked={clearCaretaker}
                          onChange={(e) => setClearCaretaker(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border border-input"
                        />
                        Remove current caretaker from this property
                      </label>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Leave blank if no caretaker is assigned. Must match a
                      registered Caretaker account.
                    </p>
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
                    ? editingProperty
                      ? "Saving..."
                      : "Creating..."
                    : editingProperty
                      ? "Save Changes"
                      : "Create Property"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
