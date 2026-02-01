"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { CreditCard, MoreHorizontal, Wallet } from "lucide-react";

import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/patterns/page-header";
import { PageSection } from "@/components/patterns/page-section";
import { Admonition } from "@/components/patterns/admonition";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CardInput, CardDisplay, validateCardInput } from "@/components/ui/card-input";
import { BillingAddressForm, validateBillingAddress } from "@/components/ui/billing-address-form";
import { ContactInfoForm, validateContactInfo } from "@/components/ui/contact-info-form";
import { encryptCardForPayfill, detectCardBrand, getCardLast4 } from "@/lib/payfill-crypto";

import type { Id } from "@/convex/_generated/dataModel";
import type { CardInputData } from "@/components/ui/card-input";
import type { BillingAddressData } from "@/components/ui/billing-address-form";
import type { EncryptedPaymentMethod } from "@/lib/payfill-crypto";

type BudgetSummary = {
  _id: string;
  name: string;
  limitAmountCents: number;
  limitPeriod: "daily" | "weekly" | "monthly" | "total";
  currency: string;
  spentAmountCents: number;
  holdAmountCents: number;
  // Card info for display (encrypted data not exposed)
  cardLast4?: string;
  cardBrand?: string;
  encryptedPaymentMethod?: EncryptedPaymentMethod;
};

// Default empty card data
const emptyCardData: CardInputData = {
  cardNumber: "",
  expiryMonth: "",
  expiryYear: "",
  cvv: "",
  cardholderName: "",
};

// Default empty billing address
const emptyBillingAddress: BillingAddressData = {
  street: "",
  city: "",
  state: "",
  zip: "",
  country: "US",
};

// Default empty contact info
const emptyContactInfo = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  zipCode: "",
};

const periodLabel: Record<BudgetSummary["limitPeriod"], string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  total: "Total",
};

export function BudgetsView() {
  const org = useQuery(api.organizations.getMyOrganization, {});
  const budgets = useQuery(api.budgets.listBudgets, {}) as
    | BudgetSummary[]
    | undefined;
  const createBudget = useMutation(api.budgets.createBudget);
  const updateBudget = useMutation(api.budgets.updateBudget);
  const deleteBudget = useMutation(api.budgets.deleteBudget);
  const setDefaultBudget = useMutation(api.organizations.setDefaultBudget);
  const updatePolicySettings = useMutation(api.organizations.updatePolicySettings);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPolicyOpen, setIsPolicyOpen] = useState(false);
  const [selectedBudget, setSelectedBudget] = useState<BudgetSummary | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState<BudgetSummary["limitPeriod"]>("monthly");
  const [currency, setCurrency] = useState("USD");
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editPeriod, setEditPeriod] = useState<BudgetSummary["limitPeriod"]>("monthly");
  const [editCurrency, setEditCurrency] = useState("USD");
  const [defaultCurrency, setDefaultCurrency] = useState("USD");
  const [maxAmount, setMaxAmount] = useState("");
  const [autoApproveThreshold, setAutoApproveThreshold] = useState("");
  const [allowedDomains, setAllowedDomains] = useState("");
  const [blockedDomains, setBlockedDomains] = useState("");

  // Card input state for create dialog
  const [showCardInput, setShowCardInput] = useState(false);
  const [cardData, setCardData] = useState<CardInputData>(emptyCardData);
  const [billingAddress, setBillingAddress] = useState<BillingAddressData>(emptyBillingAddress);
  const [contactInfo, setContactInfo] = useState(emptyContactInfo);
  const [cardErrors, setCardErrors] = useState<Partial<Record<keyof CardInputData, string>>>({});
  const [addressErrors, setAddressErrors] = useState<Partial<Record<keyof BillingAddressData, string>>>({});

  // Card input state for edit dialog
  const [editShowCardInput, setEditShowCardInput] = useState(false);
  const [editCardData, setEditCardData] = useState<CardInputData>(emptyCardData);
  const [editBillingAddress, setEditBillingAddress] = useState<BillingAddressData>(emptyBillingAddress);
  const [editContactInfo, setEditContactInfo] = useState(emptyContactInfo);
  const [editCardErrors, setEditCardErrors] = useState<Partial<Record<keyof CardInputData, string>>>({});
  const [editAddressErrors, setEditAddressErrors] = useState<Partial<Record<keyof BillingAddressData, string>>>({});
  const [removeCard, setRemoveCard] = useState(false);

  useEffect(() => {
    if (!org) return;
    setDefaultCurrency(org.defaultCurrency ?? "USD");
    setMaxAmount(org.maxAmountCents ? String(org.maxAmountCents / 100) : "");
    setAutoApproveThreshold(
      org.autoApproveThresholdCents ? String(org.autoApproveThresholdCents / 100) : ""
    );
    setAllowedDomains(org.allowedMerchantDomains?.join(", ") ?? "");
    setBlockedDomains(org.blockedMerchantDomains?.join(", ") ?? "");
  }, [org]);

  if (org === undefined) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CreditCard className="h-6 w-6 animate-pulse text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Loading...</EmptyTitle>
          <EmptyDescription>Loading your budgets.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (org === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CreditCard className="h-6 w-6 text-muted-foreground" />
          </EmptyMedia>
          <EmptyTitle>Setting up workspace...</EmptyTitle>
          <EmptyDescription>Creating your organization record.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const handleCreate = async () => {
    if (!name.trim() || !amount.trim()) return;

    const parsed = Number.parseFloat(amount);
    if (Number.isNaN(parsed)) return;

    // Validate card data if provided
    let encryptedPaymentMethod: EncryptedPaymentMethod | undefined;
    let cardLast4: string | undefined;
    let cardBrand: string | undefined;

    if (showCardInput) {
      const cardValidation = validateCardInput(cardData);
      const addressValidation = validateBillingAddress(billingAddress);
      const contactValidation = validateContactInfo(contactInfo);

      if (Object.keys(cardValidation).length > 0 || Object.keys(addressValidation).length > 0 || Object.keys(contactValidation).length > 0) {
        setCardErrors(cardValidation);
        setAddressErrors(addressValidation);
        return;
      }

      // Encrypt card data client-side
      try {
        encryptedPaymentMethod = encryptCardForPayfill({
          cardNumber: cardData.cardNumber,
          cvv: cardData.cvv,
          expiryMonth: cardData.expiryMonth,
          expiryYear: cardData.expiryYear,
          cardholderName: cardData.cardholderName,
          billingAddress,
          email: contactInfo.email,
          phone: contactInfo.phone,
          contactInfo: {
            firstName: contactInfo.firstName,
            lastName: contactInfo.lastName,
            address: contactInfo.address,
            city: contactInfo.city,
            zipCode: contactInfo.zipCode,
          },
        });
        cardLast4 = getCardLast4(cardData.cardNumber);
        cardBrand = detectCardBrand(cardData.cardNumber);
      } catch (error) {
        toast.error("Failed to encrypt card data");
        return;
      }
    }

    const limitAmountCents = Math.round(parsed * 100);
    await createBudget({
      name: name.trim(),
      limitAmountCents,
      limitPeriod: period,
      currency,
      encryptedPaymentMethod,
      cardLast4,
      cardBrand,
    });

    // Reset form
    setName("");
    setAmount("");
    setShowCardInput(false);
    setCardData(emptyCardData);
    setBillingAddress(emptyBillingAddress);
    setContactInfo(emptyContactInfo);
    setCardErrors({});
    setAddressErrors({});
    setIsCreateOpen(false);
    toast.success("Budget created successfully");
  };

  const handleEdit = (budget: BudgetSummary) => {
    setSelectedBudget(budget);
    setEditName(budget.name);
    setEditAmount(String(budget.limitAmountCents / 100));
    setEditPeriod(budget.limitPeriod);
    setEditCurrency(budget.currency);
    // Reset card state - don't show existing card data (it's encrypted)
    setEditShowCardInput(false);
    setEditCardData(emptyCardData);
    setEditBillingAddress(emptyBillingAddress);
    setEditCardErrors({});
    setEditAddressErrors({});
    setRemoveCard(false);
    setIsEditOpen(true);
  };

  const handleUpdate = async () => {
    if (!selectedBudget || !editName.trim() || !editAmount.trim()) return;

    const parsed = Number.parseFloat(editAmount);
    if (Number.isNaN(parsed)) return;

    const shouldEncryptCard = editShowCardInput;
    const shouldRemoveCard = removeCard && !editShowCardInput;

    // Validate card data if adding new card
    let encryptedPaymentMethod: EncryptedPaymentMethod | undefined;
    let cardLast4: string | undefined;
    let cardBrand: string | undefined;

    if (shouldEncryptCard) {
      const cardValidation = validateCardInput(editCardData);
      const addressValidation = validateBillingAddress(editBillingAddress);
      const contactValidation = validateContactInfo(editContactInfo);

      if (Object.keys(cardValidation).length > 0 || Object.keys(addressValidation).length > 0 || Object.keys(contactValidation).length > 0) {
        setEditCardErrors(cardValidation);
        setEditAddressErrors(addressValidation);
        return;
      }

      // Encrypt card data client-side
      try {
        encryptedPaymentMethod = encryptCardForPayfill({
          cardNumber: editCardData.cardNumber,
          cvv: editCardData.cvv,
          expiryMonth: editCardData.expiryMonth,
          expiryYear: editCardData.expiryYear,
          cardholderName: editCardData.cardholderName,
          billingAddress: editBillingAddress,
          email: editContactInfo.email,
          phone: editContactInfo.phone,
          contactInfo: {
            firstName: editContactInfo.firstName,
            lastName: editContactInfo.lastName,
            address: editContactInfo.address,
            city: editContactInfo.city,
            zipCode: editContactInfo.zipCode,
          },
        });
        cardLast4 = getCardLast4(editCardData.cardNumber);
        cardBrand = detectCardBrand(editCardData.cardNumber);
      } catch (error) {
        toast.error("Failed to encrypt card data");
        return;
      }
    }

    const limitAmountCents = Math.round(parsed * 100);
    await updateBudget({
      budgetId: selectedBudget._id as Id<"budgets">,
      name: editName.trim(),
      limitAmountCents,
      limitPeriod: editPeriod,
      currency: editCurrency,
      ...(shouldRemoveCard ? { removePaymentMethod: true } : {}),
      ...(encryptedPaymentMethod ? { encryptedPaymentMethod, cardLast4, cardBrand } : {}),
    });

    setIsEditOpen(false);
    setSelectedBudget(null);
    setEditName("");
    setEditAmount("");
    setEditShowCardInput(false);
    setEditCardData(emptyCardData);
    setEditBillingAddress(emptyBillingAddress);
    setEditContactInfo(emptyContactInfo);
    setEditCardErrors({});
    setEditAddressErrors({});
    setRemoveCard(false);
    toast.success("Budget updated");
  };

  const handleDeleteClick = (budget: BudgetSummary) => {
    setSelectedBudget(budget);
    setIsDeleteOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedBudget) return;

    try {
      await deleteBudget({
        budgetId: selectedBudget._id as Id<"budgets">,
      });
      setIsDeleteOpen(false);
      setSelectedBudget(null);
      toast.success("Budget deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete budget");
    }
  };

  const handlePolicySave = async () => {
    const parsedMaxAmount = Number.parseFloat(maxAmount);
    const parsedThreshold = Number.parseFloat(autoApproveThreshold);
    const maxAmountCents = Number.isNaN(parsedMaxAmount)
      ? undefined
      : Math.round(parsedMaxAmount * 100);
    const autoApproveThresholdCents = Number.isNaN(parsedThreshold)
      ? undefined
      : Math.round(parsedThreshold * 100);
    const parseDomains = (value: string) =>
      value.split(",").map((d) => d.trim()).filter(Boolean);

    await updatePolicySettings({
      defaultCurrency: defaultCurrency.trim() || undefined,
      maxAmountCents,
      autoApproveThresholdCents,
      allowedMerchantDomains: parseDomains(allowedDomains),
      blockedMerchantDomains: parseDomains(blockedDomains),
    });

    setIsPolicyOpen(false);
    toast.success("Policy settings saved");
  };


  return (
    <div className="space-y-8">
      {/* Header with PageHeader pattern */}
      <PageHeader>
        <PageHeader.Breadcrumb 
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Budgets" }
          ]} 
        />
        <PageHeader.Title>Manage spend limits</PageHeader.Title>
        <PageHeader.Description>
          Set budgets and policies to control agent spending.
        </PageHeader.Description>
        <PageHeader.Aside>
          <div className="flex gap-2">
            <Dialog open={isPolicyOpen} onOpenChange={setIsPolicyOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="small">Policies</Button>
              </DialogTrigger>
            </Dialog>

            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button size="small">New Budget</Button>
              </DialogTrigger>
            </Dialog>
          </div>
        </PageHeader.Aside>
      </PageHeader>

      {/* Policy Settings Dialog */}
      <Dialog open={isPolicyOpen} onOpenChange={setIsPolicyOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader className="space-y-1.5">
            <DialogTitle className="font-serif text-xl">Policy Settings</DialogTitle>
            <DialogDescription>
              Configure currency, spending limits, and domain controls for your organization.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-2">
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Spending limits</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="policy-currency">Default currency</Label>
                  <Input
                    id="policy-currency"
                    value={defaultCurrency}
                    onChange={(e) => setDefaultCurrency(e.target.value.toUpperCase())}
                    maxLength={3}
                    placeholder="USD"
                  />
                  <p className="text-xs text-muted-foreground">3-letter code</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="policy-max-amount">Max amount (USD)</Label>
                  <Input
                    id="policy-max-amount"
                    type="number"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    placeholder="1000"
                  />
                  <p className="text-xs text-muted-foreground">Single transaction cap</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="policy-auto-approve">Auto-approve under</Label>
                  <Input
                    id="policy-auto-approve"
                    type="number"
                    value={autoApproveThreshold}
                    onChange={(e) => setAutoApproveThreshold(e.target.value)}
                    placeholder="200"
                  />
                  <p className="text-xs text-muted-foreground">USD, no approval needed</p>
                </div>
              </div>
            </section>
            <Separator />
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Domain controls</h3>
              <p className="text-xs text-muted-foreground">
                Comma-separated domains. Allowed = whitelist; blocked = always denied.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="policy-allowed-domains">Allowed domains</Label>
                  <textarea
                    id="policy-allowed-domains"
                    value={allowedDomains}
                    onChange={(e) => setAllowedDomains(e.target.value)}
                    placeholder="stripe.com, notion.so"
                    rows={3}
                    className={cn(
                      "flex w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-control)] px-3 py-2 text-sm text-[var(--foreground)] shadow-sm transition-colors",
                      "placeholder:text-[var(--foreground-muted)]",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]",
                      "resize-y min-h-[80px]"
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="policy-blocked-domains">Blocked domains</Label>
                  <textarea
                    id="policy-blocked-domains"
                    value={blockedDomains}
                    onChange={(e) => setBlockedDomains(e.target.value)}
                    placeholder="example.com, scam.site"
                    rows={3}
                    className={cn(
                      "flex w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-control)] px-3 py-2 text-sm text-[var(--foreground)] shadow-sm transition-colors",
                      "placeholder:text-[var(--foreground-muted)]",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]",
                      "resize-y min-h-[80px]"
                    )}
                  />
                </div>
              </div>
            </section>
          </div>
          <DialogFooter className="gap-3">
            <Button variant="outline" onClick={() => setIsPolicyOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePolicySave}>Save policies</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Budget Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Budget</DialogTitle>
            <DialogDescription>Set a spending limit for your agents.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Budget name</label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Tools & subscriptions"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Amount (USD)</label>
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Period</label>
                <Select value={period} onValueChange={(v) => setPeriod(v as BudgetSummary["limitPeriod"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="total">Total</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Currency</label>
                <Input
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  placeholder="USD"
                  maxLength={3}
                />
              </div>
            </div>

            <Separator className="my-2" />

            {/* Payment Card Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="add-card" className="text-sm font-medium">
                    Add Payment Card
                  </Label>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    Optional. Card will be used for agent payments from this budget.
                  </p>
                </div>
                <Switch
                  id="add-card"
                  checked={showCardInput}
                  onCheckedChange={setShowCardInput}
                />
              </div>

              {showCardInput && (
                <div className="space-y-6 pt-2">
                  <CardInput
                    value={cardData}
                    onChange={setCardData}
                    errors={cardErrors}
                  />
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Contact Information</Label>
                    <ContactInfoForm
                      value={contactInfo}
                      onChange={setContactInfo}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Billing Address</Label>
                    <BillingAddressForm
                      value={billingAddress}
                      onChange={setBillingAddress}
                      errors={addressErrors}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!name.trim() || !amount.trim()}>
              Create budget
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Budgets Grid */}
      <PageSection>
        <PageSection.Header className="flex flex-row items-center justify-between">
          <PageSection.Title>Your Budgets</PageSection.Title>
          <span className="text-sm text-[var(--foreground-muted)]">{budgets ? `${budgets.length} total` : "Loading..."}</span>
        </PageSection.Header>
        <PageSection.Content className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(budgets ?? []).map((budget) => {
              const spent = budget.spentAmountCents;
              const limit = budget.limitAmountCents;
              const remaining = limit - spent;
              const spentPct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
              return (
                <Card
                  key={budget._id}
                  className="relative overflow-hidden border-border/80 bg-card transition-shadow hover:shadow-sm"
                >
                  <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <Wallet className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="truncate font-serif text-lg">
                            {budget.name}
                          </CardTitle>
                          <CardDescription className="mt-0.5">
                            {periodLabel[budget.limitPeriod]} · {budget.currency}
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {org.defaultBudgetId === budget._id && (
                        <Badge variant="secondary" className="text-xs">
                          Default
                        </Badge>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="tiny" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
                            <span className="sr-only">Actions</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(budget)}>
                            Edit budget
                          </DropdownMenuItem>
                          {org.defaultBudgetId !== budget._id && (
                            <DropdownMenuItem
                              onClick={() => setDefaultBudget({ budgetId: budget._id as Id<"budgets"> })}
                            >
                              Set as default
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDeleteClick(budget)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-0">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Spent</span>
                        <span className="font-medium tabular-nums">
                          ${(spent / 100).toLocaleString()} / ${(limit / 100).toLocaleString()}
                        </span>
                      </div>
                      <Progress value={spentPct} className="h-2" />
                    </div>
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
                      <div>
                        <p className="text-xs text-muted-foreground">Remaining</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          ${(remaining / 100).toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">On hold</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          ${(budget.holdAmountCents / 100).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {budget.cardLast4 && budget.cardBrand ? (
                      <div className="flex items-center gap-2 pt-1">
                        <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                        <CardDisplay last4={budget.cardLast4} brand={budget.cardBrand} />
                      </div>
                    ) : (
                      <p className="flex items-center gap-2 text-xs text-muted-foreground">
                        <CreditCard className="h-3.5 w-3.5" />
                        No payment card
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}

            {budgets && budgets.length === 0 && (
              <Card className="col-span-full flex flex-col items-center justify-center py-16">
                <PageHeader.Icon className="mb-4">
                  <span className="text-2xl">💰</span>
                </PageHeader.Icon>
                <h3 className="font-serif text-lg font-semibold">No budgets yet</h3>
                <p className="mt-2 max-w-sm text-center text-sm text-[var(--foreground-muted)]">Create your first budget to start tracking agent spending.</p>
                <Button className="mt-4" onClick={() => setIsCreateOpen(true)}>Create budget</Button>
              </Card>
            )}
          </div>
        </PageSection.Content>
      </PageSection>

      {/* Edit Budget Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Budget</DialogTitle>
            <DialogDescription>Update budget settings.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Budget name</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g., Tools & subscriptions"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Amount (USD)</label>
                <Input
                  type="number"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Period</label>
                <Select value={editPeriod} onValueChange={(v) => setEditPeriod(v as BudgetSummary["limitPeriod"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="total">Total</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Currency</label>
                <Input
                  value={editCurrency}
                  onChange={(e) => setEditCurrency(e.target.value.toUpperCase())}
                  placeholder="USD"
                  maxLength={3}
                />
              </div>
            </div>

            <Separator className="my-2" />

            {/* Payment Card Section */}
            <div className="space-y-4">
              {/* Show existing card if present */}
              {selectedBudget?.cardLast4 && selectedBudget?.cardBrand && !removeCard && (
                <div className="flex items-center justify-between rounded-md border border-[var(--border-overlay)] p-3">
                  <CardDisplay last4={selectedBudget.cardLast4} brand={selectedBudget.cardBrand} />
                  <Button
                    variant="outline"
                    size="small"
                    onClick={() => setRemoveCard(true)}
                  >
                    Remove card
                  </Button>
                </div>
              )}

              {/* Show add new card toggle */}
              {(!selectedBudget?.cardLast4 || removeCard) && (
                <>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="edit-add-card" className="text-sm font-medium">
                        {removeCard ? "Replace with New Card" : "Add Payment Card"}
                      </Label>
                      <p className="text-xs text-[var(--foreground-muted)]">
                        Card will be used for agent payments from this budget.
                      </p>
                    </div>
                    <Switch
                      id="edit-add-card"
                      checked={editShowCardInput}
                      onCheckedChange={setEditShowCardInput}
                    />
                  </div>

                  {editShowCardInput && (
                    <div className="space-y-6 pt-2">
                      <CardInput
                        value={editCardData}
                        onChange={setEditCardData}
                        errors={editCardErrors}
                      />
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Contact Information</Label>
                        <ContactInfoForm
                          value={editContactInfo}
                          onChange={setEditContactInfo}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Billing Address</Label>
                        <BillingAddressForm
                          value={editBillingAddress}
                          onChange={setEditBillingAddress}
                          errors={editAddressErrors}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={!editName.trim() || !editAmount.trim()}>
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Budget Alert Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete budget</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedBudget?.name}</strong>?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} variant="danger">
              Delete budget
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BudgetsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
            <CardContent><Skeleton className="h-8 w-20" /></CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
