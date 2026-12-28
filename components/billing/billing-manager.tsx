"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CalendarPlus,
  FileText,
  Pencil,
  Plus,
  Trash2,
  Wallet,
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
import { getUtilityIcon } from "@/lib/utils/utility-icon";
import {
  DHAKA_UTILITY_TYPES,
  type RentPaymentStatus,
  type UtilityBillRecord,
  type UtilityBillStatus,
} from "@/lib/types/billing";
import type { BillingPageData, UnifiedInvoiceRow } from "@/lib/billing/data";
import {
  deleteBillingUtilityAction,
  generateMonthlyInvoicesAction,
  receiveInvoicePaymentAction,
  upsertUtilityBillAction,
} from "@/app/dashboard/billing/actions";

interface BillingManagerProps {
  title: string;
  subtitle: string;
  data: BillingPageData;
}

function invoiceBadgeVariant(
  status: RentPaymentStatus,
): "default" | "secondary" | "destructive" {
  if (status === "paid") return "default";
  if (status === "partial") return "secondary";
  return "destructive";
}

export function BillingManager({
  title,
  subtitle,
  data,
}: BillingManagerProps) {
  const router = useRouter();
  const [selectedMonth, setSelectedMonth] = useState(data.defaultMonth);
  const [selectedPropertyId, setSelectedPropertyId] = useState("all");

  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Receive Payment modal
  const [activeInvoice, setActiveInvoice] = useState<UnifiedInvoiceRow | null>(
    null,
  );
  const [amountPaidInput, setAmountPaidInput] = useState("");
  const [paymentDateInput, setPaymentDateInput] = useState(
    () => new Date().toISOString().split("T")[0],
  );
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  // Add / Edit Variable Bill modal
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [editingBillId, setEditingBillId] = useState<string | undefined>(
    undefined,
  );
  const [billPropertyId, setBillPropertyId] = useState(
    data.properties[0]?.id ?? "",
  );
  const [billUnitId, setBillUnitId] = useState("");
  const [billType, setBillType] = useState<string>(DHAKA_UTILITY_TYPES[0]);
  const [billAmount, setBillAmount] = useState("");
  const [billStatus, setBillStatus] = useState<UtilityBillStatus>("unpaid");
  const [billError, setBillError] = useState<string | null>(null);
  const [isSavingBill, setIsSavingBill] = useState(false);

  const unitMap = useMemo(
    () => new Map(data.units.map((u) => [u.id, u])),
    [data.units],
  );
  const propertyTitleMap = useMemo(
    () => new Map(data.properties.map((p) => [p.id, p.title])),
    [data.properties],
  );

  // Build unified monthly invoice rows for selectedMonth & selectedPropertyId
  const invoiceRows = useMemo<UnifiedInvoiceRow[]>(() => {
    const rentByTenant = new Map<string, BillingPageData["rentRows"][number]>();
    for (const r of data.rentRows) {
      if (r.billing_month === selectedMonth) {
        rentByTenant.set(r.tenant_id, r);
      }
    }

    const billsByUnit = new Map<string, UtilityBillRecord[]>();
    for (const b of data.utilityBills) {
      if (b.billing_month === selectedMonth) {
        const list = billsByUnit.get(b.unit_id) ?? [];
        list.push(b);
        billsByUnit.set(b.unit_id, list);
      }
    }

    const rows: UnifiedInvoiceRow[] = [];

    for (const tenant of data.activeTenants) {
      const unit = unitMap.get(tenant.unit_id);
      if (!unit) continue;
      if (
        selectedPropertyId !== "all" &&
        unit.property_id !== selectedPropertyId
      ) {
        continue;
      }

      const rent = rentByTenant.get(tenant.id);
      const unitBills = billsByUnit.get(unit.id) ?? [];

      // Show row if an invoice exists for the month OR there are utility bills OR tenant is active
      if (!rent && unitBills.length === 0) continue;

      const baseRent = rent ? rent.amount_due : unit.base_rent;
      const utilityTotal = unitBills.reduce((s, b) => s + b.amount, 0);
      const totalBilled = baseRent + utilityTotal;
      const amountPaid = rent ? rent.amount_paid : 0;
      const balanceDue = Math.max(0, totalBilled - amountPaid);

      rows.push({
        payment_id: rent?.id ?? null,
        tenant_id: tenant.id,
        tenant_name: tenant.tenant_name,
        tenant_phone: tenant.tenant_phone,
        property_id: unit.property_id,
        property_title: propertyTitleMap.get(unit.property_id) ?? "Property",
        unit_id: unit.id,
        unit_name: unit.unit_name,
        billing_month: selectedMonth,
        base_rent: baseRent,
        utility_bills: unitBills,
        utility_total: utilityTotal,
        total_billed: totalBilled,
        amount_paid: amountPaid,
        balance_due: balanceDue,
        payment_date: rent?.payment_date ?? null,
        status: rent?.status ?? "unpaid",
      });
    }

    return rows.sort((a, b) =>
      a.property_title.localeCompare(b.property_title) ||
      a.unit_name.localeCompare(b.unit_name),
    );
  }, [data, selectedMonth, selectedPropertyId, unitMap, propertyTitleMap]);

  const totalBilled = invoiceRows.reduce((s, r) => s + r.total_billed, 0);
  const totalCollected = invoiceRows.reduce((s, r) => s + r.amount_paid, 0);
  const totalDue = invoiceRows.reduce((s, r) => s + r.balance_due, 0);

  const billUnitOptions = useMemo(
    () => data.units.filter((u) => u.property_id === billPropertyId),
    [data.units, billPropertyId],
  );

  const handleGenerateInvoices = async () => {
    setIsGenerating(true);
    setBannerMessage(null);
    setBannerError(null);
    try {
      const result = await generateMonthlyInvoicesAction(selectedMonth);
      if (!result.success) {
        setBannerError(result.error ?? "Failed to generate invoices.");
        return;
      }
      setBannerMessage(result.message ?? "Invoices generated.");
      router.refresh();
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to generate invoices.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const openReceivePayment = (row: UnifiedInvoiceRow) => {
    setActiveInvoice(row);
    setAmountPaidInput(
      String(row.amount_paid > 0 ? row.amount_paid : row.total_billed),
    );
    setPaymentDateInput(
      row.payment_date || new Date().toISOString().split("T")[0],
    );
    setPaymentError(null);
  };

  const handleSavePayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeInvoice?.payment_id) return;

    setIsSavingPayment(true);
    setPaymentError(null);
    try {
      const result = await receiveInvoicePaymentAction({
        payment_id: activeInvoice.payment_id,
        unit_id: activeInvoice.unit_id,
        billing_month: activeInvoice.billing_month,
        amount_paid: Number(amountPaidInput),
        payment_date: paymentDateInput,
      });

      if (!result.success) {
        setPaymentError(result.error ?? "Failed to receive payment.");
        return;
      }

      setActiveInvoice(null);
      setBannerError(null);
      setBannerMessage(result.message ?? "Payment recorded.");
      router.refresh();
    } catch (err) {
      setPaymentError(
        err instanceof Error ? err.message : "Failed to receive payment.",
      );
    } finally {
      setIsSavingPayment(false);
    }
  };

  const openAddBillModal = (presetPropertyId?: string, presetUnitId?: string) => {
    const initialPropId =
      presetPropertyId ??
      (selectedPropertyId !== "all"
        ? selectedPropertyId
        : (data.properties[0]?.id ?? ""));
    const firstUnit =
      presetUnitId ??
      data.units.find((u) => u.property_id === initialPropId)?.id ??
      "";
    setEditingBillId(undefined);
    setBillPropertyId(initialPropId);
    setBillUnitId(firstUnit);
    setBillType(DHAKA_UTILITY_TYPES[0]);
    setBillAmount("");
    setBillStatus("unpaid");
    setBillError(null);
    setIsBillModalOpen(true);
  };

  const openEditBillModal = (bill: UtilityBillRecord) => {
    setEditingBillId(bill.id);
    setBillPropertyId(bill.property_id);
    setBillUnitId(bill.unit_id);
    setBillType(bill.bill_type);
    setBillAmount(String(bill.amount));
    setBillStatus(bill.status);
    setBillError(null);
    setIsBillModalOpen(true);
  };

  const handleSaveBill = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSavingBill(true);
    setBillError(null);
    try {
      const result = await upsertUtilityBillAction({
        bill_id: editingBillId,
        unit_id: billUnitId,
        bill_type: billType,
        billing_month: selectedMonth,
        amount: Number(billAmount),
        status: billStatus,
      });

      if (!result.success) {
        setBillError(result.error ?? "Failed to save utility bill.");
        return;
      }

      setIsBillModalOpen(false);
      setBannerError(null);
      setBannerMessage(result.message ?? "Utility bill saved.");
      router.refresh();
    } catch (err) {
      setBillError(
        err instanceof Error ? err.message : "Failed to save utility bill.",
      );
    } finally {
      setIsSavingBill(false);
    }
  };

  const handleDeleteBill = async (bill: UtilityBillRecord) => {
    const confirmed = window.confirm(
      `Remove ${bill.bill_type} (${formatBDT(bill.amount)}) from ${bill.unit_name}?`,
    );
    if (!confirmed) return;

    const result = await deleteBillingUtilityAction(bill.id);
    if (!result.success) {
      setBannerError(result.error ?? "Failed to delete utility bill.");
      return;
    }
    setIsBillModalOpen(false);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => openAddBillModal()}
            disabled={data.properties.length === 0 || data.units.length === 0}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add / Variable Bill
          </Button>
          <Button
            type="button"
            onClick={handleGenerateInvoices}
            disabled={isGenerating || !selectedMonth}
          >
            <CalendarPlus className="mr-1.5 h-4 w-4" />
            {isGenerating
              ? "Generating..."
              : `Generate Monthly Invoices (${selectedMonth})`}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-end">
          <div className="grid gap-1.5 sm:w-48">
            <Label htmlFor="billing-month-filter">Billing Month</Label>
            <Input
              id="billing-month-filter"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>

          <div className="grid gap-1.5 sm:w-64">
            <Label htmlFor="billing-property-filter">Property</Label>
            <select
              id="billing-property-filter"
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
            >
              <option value="all">All Properties</option>
              {data.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Total Billed</CardDescription>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {formatBDT(totalBilled)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {invoiceRows.length} invoice{invoiceRows.length === 1 ? "" : "s"}{" "}
              for {selectedMonth}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Collected</CardDescription>
            <Banknote className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {formatBDT(totalCollected)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Received payments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Total Due</CardDescription>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {formatBDT(totalDue)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Outstanding balance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Feedback Banners */}
      {bannerMessage && (
        <div className="flex items-center justify-between rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="ml-4 opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {bannerError && (
        <div className="flex items-center justify-between rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="ml-4 opacity-70 hover:opacity-100"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Invoices Report Table */}
      {invoiceRows.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-4 text-lg font-semibold">
              No invoices for {selectedMonth}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Click &ldquo;Generate Monthly Invoices&rdquo; to automatically
              create base rent and default utility bills for every active
              tenant.
            </p>
            <Button
              type="button"
              onClick={handleGenerateInvoices}
              disabled={isGenerating || !selectedMonth}
              className="mt-5"
            >
              <CalendarPlus className="mr-1.5 h-4 w-4" />
              {isGenerating
                ? "Generating..."
                : `Generate Monthly Invoices (${selectedMonth})`}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Tenant &amp; Unit</th>
                  <th className="px-4 py-3">Base Rent</th>
                  <th className="px-4 py-3">Utility Bills</th>
                  <th className="px-4 py-3">Total Billed</th>
                  <th className="px-4 py-3">Paid / Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoiceRows.map((row) => (
                  <tr
                    key={`${row.tenant_id}-${row.billing_month}`}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium">{row.tenant_name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {row.property_title} &middot; {row.unit_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {formatBDT(row.base_rent)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.utility_bills.map((bill) => {
                          const Icon = getUtilityIcon(bill.bill_type);
                          return (
                            <button
                              key={bill.id}
                              type="button"
                              onClick={() => openEditBillModal(bill)}
                              title={`Edit ${bill.bill_type}`}
                              className="inline-flex items-center gap-1 rounded border border-border bg-muted/40 px-1.5 py-0.5 text-xs transition-colors hover:bg-accent"
                            >
                              <Icon className="h-3 w-3 text-muted-foreground" />
                              <span className="tabular-nums">
                                {formatBDT(bill.amount)}
                              </span>
                              <Pencil className="h-2.5 w-2.5 opacity-60" />
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() =>
                            openAddBillModal(row.property_id, row.unit_id)
                          }
                          className="inline-flex items-center gap-0.5 rounded border border-dashed border-border px-1.5 py-0.5 text-xs text-muted-foreground hover:border-foreground hover:text-foreground"
                        >
                          <Plus className="h-3 w-3" />
                          Bill
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums whitespace-nowrap">
                      {formatBDT(row.total_billed)}
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap text-xs">
                      <span className="block text-foreground font-medium">
                        Paid: {formatBDT(row.amount_paid)}
                      </span>
                      <span className="block text-muted-foreground">
                        Due: {formatBDT(row.balance_due)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={invoiceBadgeVariant(row.status)}
                        className="capitalize"
                      >
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {row.payment_id && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openReceivePayment(row)}
                          >
                            Receive Payment
                          </Button>
                        )}
                        <Button asChild size="sm" variant="outline">
                          <Link
                            href={`/dashboard/invoice/${row.tenant_id}/${row.billing_month}`}
                          >
                            <FileText className="mr-1 h-3.5 w-3.5" />
                            View Invoice
                          </Link>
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

      {/* Receive Payment Modal */}
      {activeInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receive-payment-title"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="receive-payment-title">
                  Receive Payment
                </CardTitle>
                <CardDescription className="mt-1">
                  {activeInvoice.tenant_name} &middot; {activeInvoice.unit_name}{" "}
                  ({activeInvoice.billing_month})
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setActiveInvoice(null)}
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>

            <form onSubmit={handleSavePayment}>
              <CardContent className="space-y-4">
                <div className="space-y-1 rounded-md bg-muted/50 px-3 py-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Base Rent</span>
                    <span className="tabular-nums">
                      {formatBDT(activeInvoice.base_rent)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Utility Bills</span>
                    <span className="tabular-nums">
                      {formatBDT(activeInvoice.utility_total)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-1 font-semibold">
                    <span>Total Invoice</span>
                    <span className="tabular-nums">
                      {formatBDT(activeInvoice.total_billed)}
                    </span>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="invoice-paid-amount">
                    Total Amount Paid (৳ BDT)
                  </Label>
                  <Input
                    id="invoice-paid-amount"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Paying the full total automatically marks utility bills for
                    this unit and month as <strong>paid</strong>.
                  </p>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="invoice-paid-date">Payment Date</Label>
                  <Input
                    id="invoice-paid-date"
                    type="date"
                    value={paymentDateInput}
                    onChange={(e) => setPaymentDateInput(e.target.value)}
                  />
                </div>

                {paymentError && (
                  <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {paymentError}
                  </p>
                )}
              </CardContent>

              <CardFooter className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveInvoice(null)}
                  disabled={isSavingPayment}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingPayment}>
                  {isSavingPayment ? "Saving..." : "Confirm Payment"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}

      {/* Add / Edit Utility Bill Modal */}
      {isBillModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="variable-bill-title"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="variable-bill-title">
                  {editingBillId ? "Edit Utility Bill" : "Add Variable Bill"}
                </CardTitle>
                <CardDescription className="mt-1">
                  Billing month: <strong>{selectedMonth}</strong>
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsBillModalOpen(false)}
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>

            <form onSubmit={handleSaveBill}>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="var-bill-property">Property</Label>
                  <select
                    id="var-bill-property"
                    disabled={Boolean(editingBillId)}
                    value={billPropertyId}
                    onChange={(e) => {
                      const nextProp = e.target.value;
                      setBillPropertyId(nextProp);
                      setBillUnitId(
                        data.units.find((u) => u.property_id === nextProp)
                          ?.id ?? "",
                      );
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 md:text-sm"
                  >
                    {data.properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="var-bill-unit">Unit</Label>
                  <select
                    id="var-bill-unit"
                    required
                    disabled={Boolean(editingBillId) || billUnitOptions.length === 0}
                    value={billUnitId}
                    onChange={(e) => setBillUnitId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 md:text-sm"
                  >
                    {billUnitOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unit_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="var-bill-type">Utility Type</Label>
                  <select
                    id="var-bill-type"
                    value={billType}
                    onChange={(e) => setBillType(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  >
                    {DHAKA_UTILITY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="var-bill-amount">Amount (৳ BDT)</Label>
                    <Input
                      id="var-bill-amount"
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={billAmount}
                      onChange={(e) => setBillAmount(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="var-bill-status">Status</Label>
                    <select
                      id="var-bill-status"
                      value={billStatus}
                      onChange={(e) =>
                        setBillStatus(e.target.value as UtilityBillStatus)
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="paid">Paid</option>
                    </select>
                  </div>
                </div>

                {billError && (
                  <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {billError}
                  </p>
                )}
              </CardContent>

              <CardFooter className="flex items-center justify-between gap-2 border-t border-border pt-4">
                <div>
                  {editingBillId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => {
                        const found = data.utilityBills.find(
                          (b) => b.id === editingBillId,
                        );
                        if (found) handleDeleteBill(found);
                      }}
                    >
                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                      Delete
                    </Button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsBillModalOpen(false)}
                    disabled={isSavingBill}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSavingBill}>
                    {isSavingBill
                      ? "Saving..."
                      : editingBillId
                        ? "Save Bill"
                        : "Add Bill"}
                  </Button>
                </div>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
