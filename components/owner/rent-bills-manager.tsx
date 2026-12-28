"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  X,
  Zap,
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
import { cn } from "@/lib/utils";
import { formatBDT } from "@/lib/types/property";
import type { PropertyOption } from "@/lib/types/tenant";
import {
  DHAKA_UTILITY_TYPES,
  type RentPaymentRecord,
  type RentPaymentStatus,
  type UnitOption,
  type UtilityBillRecord,
  type UtilityBillStatus,
} from "@/lib/types/billing";
import {
  createUtilityBillAction,
  deleteUtilityBillAction,
  generateMonthlyRentAction,
  recordRentPaymentAction,
  toggleUtilityBillStatusAction,
} from "@/app/dashboard/owner/rent-bills/actions";

interface RentBillsManagerProps {
  defaultMonth: string;
  properties: PropertyOption[];
  units: UnitOption[];
  rentPayments: RentPaymentRecord[];
  utilityBills: UtilityBillRecord[];
}

function rentBadgeVariant(
  status: RentPaymentStatus,
): "default" | "secondary" | "destructive" {
  if (status === "paid") return "default";
  if (status === "partial") return "secondary";
  return "destructive";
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

export function RentBillsManager({
  defaultMonth,
  properties,
  units,
  rentPayments,
  utilityBills,
}: RentBillsManagerProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"rent" | "utilities">("rent");
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedPropertyId, setSelectedPropertyId] = useState("all");

  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Record Payment modal state
  const [recordingPayment, setRecordingPayment] =
    useState<RentPaymentRecord | null>(null);
  const [amountPaidInput, setAmountPaidInput] = useState("");
  const [paymentDateInput, setPaymentDateInput] = useState(
    () => new Date().toISOString().split("T")[0],
  );
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  // Add Utility Bill modal state
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [billPropertyId, setBillPropertyId] = useState(properties[0]?.id ?? "");
  const [billUnitId, setBillUnitId] = useState("");
  const [billType, setBillType] = useState<string>(DHAKA_UTILITY_TYPES[0]);
  const [billMonth, setBillMonth] = useState(defaultMonth);
  const [billAmount, setBillAmount] = useState("");
  const [billStatus, setBillStatus] = useState<UtilityBillStatus>("unpaid");
  const [billError, setBillError] = useState<string | null>(null);
  const [isSavingBill, setIsSavingBill] = useState(false);

  const filteredRent = useMemo(() => {
    return rentPayments.filter((r) => {
      const matchMonth = !selectedMonth || r.billing_month === selectedMonth;
      const matchProperty =
        selectedPropertyId === "all" || r.property_id === selectedPropertyId;
      return matchMonth && matchProperty;
    });
  }, [rentPayments, selectedMonth, selectedPropertyId]);

  const filteredBills = useMemo(() => {
    return utilityBills.filter((b) => {
      const matchMonth = !selectedMonth || b.billing_month === selectedMonth;
      const matchProperty =
        selectedPropertyId === "all" || b.property_id === selectedPropertyId;
      return matchMonth && matchProperty;
    });
  }, [utilityBills, selectedMonth, selectedPropertyId]);

  const billUnitOptions = useMemo(
    () => units.filter((u) => u.property_id === billPropertyId),
    [units, billPropertyId],
  );

  // Summary metrics for current filters
  const totalDue = filteredRent.reduce((sum, r) => sum + r.amount_due, 0);
  const totalCollected = filteredRent.reduce(
    (sum, r) => sum + r.amount_paid,
    0,
  );
  const totalPending = Math.max(0, totalDue - totalCollected);
  const totalUtilityAmount = filteredBills.reduce(
    (sum, b) => sum + b.amount,
    0,
  );

  const handleGenerateRent = async () => {
    setIsGenerating(true);
    setBannerError(null);
    setBannerMessage(null);
    try {
      const result = await generateMonthlyRentAction(selectedMonth);
      if (!result.success) {
        setBannerError(result.error ?? "Failed to generate rent records.");
        return;
      }
      setBannerMessage(result.message ?? "Monthly rent generated.");
      router.refresh();
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to generate rent.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const openRecordPayment = (payment: RentPaymentRecord) => {
    setRecordingPayment(payment);
    setAmountPaidInput(
      String(payment.amount_paid > 0 ? payment.amount_paid : payment.amount_due),
    );
    setPaymentDateInput(
      payment.payment_date || new Date().toISOString().split("T")[0],
    );
    setPaymentError(null);
  };

  const handleSavePayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!recordingPayment) return;

    setIsSavingPayment(true);
    setPaymentError(null);
    try {
      const result = await recordRentPaymentAction({
        payment_id: recordingPayment.id,
        amount_paid: Number(amountPaidInput),
        payment_date: paymentDateInput,
      });

      if (!result.success) {
        setPaymentError(result.error ?? "Failed to record payment.");
        return;
      }

      setRecordingPayment(null);
      setBannerError(null);
      setBannerMessage(result.message ?? "Payment recorded.");
      router.refresh();
    } catch (err) {
      setPaymentError(
        err instanceof Error ? err.message : "Failed to record payment.",
      );
    } finally {
      setIsSavingPayment(false);
    }
  };

  const openAddBillModal = () => {
    const initialPropId =
      selectedPropertyId !== "all"
        ? selectedPropertyId
        : (properties[0]?.id ?? "");
    const firstUnit = units.find((u) => u.property_id === initialPropId);
    setBillPropertyId(initialPropId);
    setBillUnitId(firstUnit?.id ?? "");
    setBillType(DHAKA_UTILITY_TYPES[0]);
    setBillMonth(selectedMonth);
    setBillAmount("");
    setBillStatus("unpaid");
    setBillError(null);
    setIsBillModalOpen(true);
  };

  const handleBillPropertyChange = (propertyId: string) => {
    setBillPropertyId(propertyId);
    const firstUnit = units.find((u) => u.property_id === propertyId);
    setBillUnitId(firstUnit?.id ?? "");
  };

  const handleSaveBill = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSavingBill(true);
    setBillError(null);
    try {
      const result = await createUtilityBillAction({
        unit_id: billUnitId,
        bill_type: billType,
        billing_month: billMonth,
        amount: Number(billAmount),
        status: billStatus,
      });

      if (!result.success) {
        setBillError(result.error ?? "Failed to add utility bill.");
        return;
      }

      setIsBillModalOpen(false);
      setBannerError(null);
      setBannerMessage(result.message ?? "Utility bill added.");
      router.refresh();
    } catch (err) {
      setBillError(
        err instanceof Error ? err.message : "Failed to add utility bill.",
      );
    } finally {
      setIsSavingBill(false);
    }
  };

  const handleToggleBillStatus = async (bill: UtilityBillRecord) => {
    setBusyId(bill.id);
    setBannerError(null);
    try {
      const result = await toggleUtilityBillStatusAction({
        bill_id: bill.id,
        current_status: bill.status,
      });
      if (!result.success) {
        setBannerError(result.error ?? "Failed to update bill status.");
        return;
      }
      router.refresh();
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to update bill status.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteBill = async (bill: UtilityBillRecord) => {
    const confirmed = window.confirm(
      `Delete ${bill.bill_type} bill (${formatBDT(bill.amount)}) for ${bill.unit_name}?`,
    );
    if (!confirmed) return;

    setBusyId(bill.id);
    setBannerError(null);
    try {
      const result = await deleteUtilityBillAction(bill.id);
      if (!result.success) {
        setBannerError(result.error ?? "Failed to delete utility bill.");
        return;
      }
      router.refresh();
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Failed to delete utility bill.",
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
            Rent &amp; Utility Bills
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate monthly rent, record payments, and track utility bills in
            BDT (৳).
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-end">
          <div className="grid gap-1.5 sm:w-48">
            <Label htmlFor="filter-month">Billing Month</Label>
            <Input
              id="filter-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>

          <div className="grid gap-1.5 sm:w-64">
            <Label htmlFor="filter-property">Property</Label>
            <select
              id="filter-property"
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
            >
              <option value="all">All Properties</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Rent Due</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatBDT(totalDue)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Collected</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatBDT(totalCollected)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Balance</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatBDT(totalPending)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Utility Bills</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatBDT(totalUtilityAmount)}
            </CardTitle>
          </CardHeader>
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

      {/* Tabs + Primary Action */}
      <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-md border border-border bg-muted p-1">
          <button
            type="button"
            onClick={() => setActiveTab("rent")}
            className={cn(
              "inline-flex items-center gap-2 rounded px-3 py-1.5 text-sm font-medium transition-colors",
              activeTab === "rent"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Banknote className="h-4 w-4" />
            Monthly Rent ({filteredRent.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("utilities")}
            className={cn(
              "inline-flex items-center gap-2 rounded px-3 py-1.5 text-sm font-medium transition-colors",
              activeTab === "utilities"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Zap className="h-4 w-4" />
            Utility Bills ({filteredBills.length})
          </button>
        </div>

        {activeTab === "rent" ? (
          <Button
            type="button"
            onClick={handleGenerateRent}
            disabled={isGenerating || !selectedMonth}
          >
            <CalendarPlus className="mr-2 h-4 w-4" />
            {isGenerating
              ? "Generating..."
              : `Generate Rent for ${selectedMonth || "Selected Month"}`}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={openAddBillModal}
            disabled={properties.length === 0 || units.length === 0}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Utility Bill
          </Button>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === "rent" ? (
        filteredRent.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Banknote className="h-10 w-10 text-muted-foreground/60" />
              <h2 className="mt-4 text-lg font-semibold">
                No rent records for {selectedMonth}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Click &ldquo;Generate Rent for {selectedMonth}&rdquo; to create
                monthly rent entries for all active tenants.
              </p>
              <Button
                type="button"
                onClick={handleGenerateRent}
                disabled={isGenerating || !selectedMonth}
                className="mt-5"
              >
                <CalendarPlus className="mr-2 h-4 w-4" />
                {isGenerating
                  ? "Generating..."
                  : `Generate Rent for ${selectedMonth}`}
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
                    <th className="px-4 py-3">Property &amp; Unit</th>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3">Amount Due</th>
                    <th className="px-4 py-3">Amount Paid</th>
                    <th className="px-4 py-3">Payment Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredRent.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-4 py-3 font-medium">
                        {row.tenant_name}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium">
                          {row.property_title}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {row.unit_name}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                        {row.billing_month}
                      </td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                        {formatBDT(row.amount_due)}
                      </td>
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                        {formatBDT(row.amount_paid)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatDate(row.payment_date)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={rentBadgeVariant(row.status)}
                          className="capitalize"
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openRecordPayment(row)}
                        >
                          Record Payment
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredBills.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Zap className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-4 text-lg font-semibold">
              No utility bills for {selectedMonth}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Track electricity (DESCO/DPDC), Titas Gas, WASA water, service
              charges, and internet bills per unit.
            </p>
            <Button
              type="button"
              onClick={openAddBillModal}
              disabled={properties.length === 0 || units.length === 0}
              className="mt-5"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Utility Bill
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Property &amp; Unit</th>
                  <th className="px-4 py-3">Bill Type</th>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredBills.map((bill) => (
                  <tr
                    key={bill.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium">{bill.property_title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {bill.unit_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">{bill.bill_type}</td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {bill.billing_month}
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {formatBDT(bill.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          bill.status === "paid" ? "default" : "destructive"
                        }
                        className="capitalize"
                      >
                        {bill.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === bill.id}
                          onClick={() => handleToggleBillStatus(bill)}
                        >
                          {bill.status === "paid" ? (
                            <>
                              <Clock className="mr-1 h-3.5 w-3.5" />
                              Mark Unpaid
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                              Mark Paid
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={busyId === bill.id}
                          onClick={() => handleDeleteBill(bill)}
                          aria-label={`Delete ${bill.bill_type} bill`}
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

      {/* Record Payment Modal */}
      {recordingPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-payment-title"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="record-payment-title">Record Payment</CardTitle>
                <CardDescription className="mt-1">
                  {recordingPayment.tenant_name} &middot;{" "}
                  {recordingPayment.unit_name} ({recordingPayment.billing_month}
                  )
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setRecordingPayment(null)}
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>

            <form onSubmit={handleSavePayment}>
              <CardContent className="space-y-4">
                <div className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                  Amount Due:{" "}
                  <strong className="tabular-nums">
                    {formatBDT(recordingPayment.amount_due)}
                  </strong>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="payment-amount">Amount Paid (৳ BDT)</Label>
                  <Input
                    id="payment-amount"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Status updates automatically: Paid (full), Partial (some),
                    or Unpaid (0).
                  </p>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="payment-date">Payment Date</Label>
                  <Input
                    id="payment-date"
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
                  onClick={() => setRecordingPayment(null)}
                  disabled={isSavingPayment}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingPayment}>
                  {isSavingPayment ? "Saving..." : "Save Payment"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}

      {/* Add Utility Bill Modal */}
      {isBillModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-bill-title"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
              <div>
                <CardTitle id="add-bill-title">Add Utility Bill</CardTitle>
                <CardDescription className="mt-1">
                  Record a monthly utility or service charge for a unit.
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
                  <Label htmlFor="bill-property">Property</Label>
                  <select
                    id="bill-property"
                    required
                    value={billPropertyId}
                    onChange={(e) => handleBillPropertyChange(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="bill-unit">Unit</Label>
                  <select
                    id="bill-unit"
                    required
                    disabled={billUnitOptions.length === 0}
                    value={billUnitId}
                    onChange={(e) => setBillUnitId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 md:text-sm"
                  >
                    {billUnitOptions.length === 0 ? (
                      <option value="">No units in this property</option>
                    ) : (
                      billUnitOptions.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unit_name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="bill-type">Bill Type</Label>
                  <select
                    id="bill-type"
                    required
                    value={billType}
                    onChange={(e) => setBillType(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  >
                    {DHAKA_UTILITY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="bill-month">Billing Month</Label>
                    <Input
                      id="bill-month"
                      type="month"
                      required
                      value={billMonth}
                      onChange={(e) => setBillMonth(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="bill-amount">Amount (৳ BDT)</Label>
                    <Input
                      id="bill-amount"
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      required
                      value={billAmount}
                      onChange={(e) => setBillAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="bill-status">Status</Label>
                  <select
                    id="bill-status"
                    value={billStatus}
                    onChange={(e) =>
                      setBillStatus(e.target.value as UtilityBillStatus)
                    }
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-base text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
                  >
                    <option value="unpaid">Unpaid</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>

                {billError && (
                  <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {billError}
                  </p>
                )}
              </CardContent>

              <CardFooter className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsBillModalOpen(false)}
                  disabled={isSavingBill}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingBill || billUnitOptions.length === 0}
                >
                  {isSavingBill ? "Adding..." : "Add Bill"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
