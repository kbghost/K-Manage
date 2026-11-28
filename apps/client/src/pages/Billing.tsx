import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Printer,
  Receipt,
  ShieldCheck,
} from "../components/icons";
import { api, ApiError, newKey } from "../lib/api";
import { useAuth } from "../lib/auth";
import { errMsg, Button, Card, Input, Modal, PageHeader, Select, Spinner, Textarea } from "../components/ui";

interface BillingPaymentItem {
  id?: string;
  reference: string;
  method?: "manual" | "fedapay";
  paymentChannel?: string;
  payerPhone?: string;
  transactionRef?: string;
  months?: number;
  amount: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "rejected";
  paidAt: string | null;
  createdAt?: string;
  rejectedReason?: string;
}

interface ManualPaymentConfig {
  enabled: boolean;
  instructions: string;
  mtnMomoNumber: string;
  moovMoneyNumber: string;
  celtiisNumber: string;
  supportPhone: string;
  supportEmail: string;
}

interface BillingInfo {
  status: "trial" | "active" | "expired";
  access: boolean;
  suspendedByAdmin?: boolean;
  trialStartedAt: string;
  trialEndsAt: string;
  trialDays?: number;
  currentPeriodEndsAt: string | null;
  accessUntil: string | null;
  daysRemaining?: number;
  coveredMonths?: number;
  remainingMonths?: number;
  monthlyPrice: number;
  currency: "XOF";
  businessName: string;
  isOwner: boolean;
  paymentConfigured: boolean;
  remindersConfigured?: boolean;
  manualPayment?: ManualPaymentConfig;
  payments: BillingPaymentItem[];
}

const money = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
const date = (value: string | null) =>
  value ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(value)) : "—";
const dateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "—";

const COUNTRIES = [
  { flag: "🇧🇯", name: "Bénin", code: "+229", hint: "Ex: 97 00 00 00" },
  { flag: "🇨🇮", name: "Côte d'Ivoire", code: "+225", hint: "Ex: 07 00 00 00 00" },
  { flag: "🇹🇬", name: "Togo", code: "+228", hint: "Ex: 90 00 00 00" },
  { flag: "🇸🇳", name: "Sénégal", code: "+221", hint: "Ex: 77 00 00 000" },
  { flag: "🇧🇫", name: "Burkina", code: "+226", hint: "Ex: 70 00 00 00" },
];

export default function Billing() {
  const { activeId } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [phone, setPhone] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState<BillingPaymentItem | null>(null);
  const checkoutIdempotencyKey = useRef(newKey());
  const manualIdempotencyKey = useRef(newKey());

  // Formulaire de demande de paiement manuel
  const [channel, setChannel] = useState("MTN MoMo");
  const [payerPhone, setPayerPhone] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [months, setMonths] = useState("1");
  const [note, setNote] = useState("");
  const [manualSuccess, setManualSuccess] = useState("");

  const billing = useQuery({
    queryKey: ["billing", activeId],
    enabled: !!activeId,
    queryFn: async () => (await api<BillingInfo>("GET", "/billing/current")).data,
  });

  const refresh = useMutation({
    mutationFn: async () =>
      (
        await api<BillingInfo & { paymentStatus: "paid" | "pending" | "failed" | "unknown" }>(
          "POST",
          "/billing/refresh",
          { reference: params.get("payment") ?? undefined },
        )
      ).data,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["billing", activeId] });
      setNotice(
        result.paymentStatus === "paid"
          ? "Paiement confirmé avec succès ! Votre abonnement est actif."
          : result.paymentStatus === "failed"
            ? "Le paiement a été refusé ou annulé. Relancez un paiement pour activer l’abonnement."
            : result.paymentStatus === "pending"
              ? "Le paiement n’est pas encore confirmé par FedaPay. Patientez quelques instants puis cliquez sur 'Vérifier le paiement'."
              : result.access
                ? "Votre abonnement est actif."
                : "Aucun paiement confirmé pour le moment.",
      );
      if (result.paymentStatus !== "pending") {
        setParams(
          (current) => {
            current.delete("payment");
            return current;
          },
          { replace: true },
        );
      }
    },
  });

  useEffect(() => {
    if (params.has("payment") && activeId && !refresh.isPending) {
      refresh.mutate();
    }
  }, [params, activeId]);

  const manualRequest = useMutation({
    mutationFn: async () =>
      (
        await api(
          "POST",
          "/billing/request-manual",
          {
            months: Math.max(1, Number(months) || 1),
            paymentChannel: channel,
            payerPhone,
            transactionRef: transactionRef.trim() || undefined,
            note: note.trim() || undefined,
          },
          { idempotencyKey: manualIdempotencyKey.current },
        )
      ).data,
    onSuccess: async () => {
      manualIdempotencyKey.current = newKey();
      setTransactionRef("");
      setNote("");
      setManualSuccess("Votre demande de paiement a été envoyée ! L'administrateur va la vérifier et activer votre boutique.");
      await queryClient.invalidateQueries({ queryKey: ["billing", activeId] });
    },
  });

  const checkout = useMutation({
    mutationFn: async () =>
      (
        await api<{ paymentUrl: string }>(
          "POST",
          "/billing/checkout",
          { phone },
          { idempotencyKey: checkoutIdempotencyKey.current },
        )
      ).data,
    onSuccess: ({ paymentUrl }) => {
      window.location.assign(paymentUrl);
    },
    onError: (error) => {
      if (
        error instanceof ApiError &&
        ["PAYMENT_CHECKOUT_FAILED", "PAYMENT_PROVIDER_ERROR", "PAYMENT_PROVIDER_UNAVAILABLE", "PAYMENT_NOT_CONFIGURED"].includes(error.code)
      ) {
        checkoutIdempotencyKey.current = newKey();
      }
    },
  });

  if (billing.isLoading) return <Spinner label="Chargement de votre abonnement..." />;
  if (billing.isError || !billing.data) {
    return (
      <Card title="Abonnement">
        <p role="alert" className="text-sm text-red-700">
          {errMsg(billing.error)}
        </p>
        <Button className="mt-4" variant="secondary" onClick={() => void billing.refetch()}>
          Réessayer
        </Button>
      </Card>
    );
  }

  const info = billing.data;
  const trialDays = info.trialDays ?? 21;
  const error = checkout.error ?? refresh.error;

  const now = new Date();
  const targetDate = info.status === "active"
    ? info.currentPeriodEndsAt
    : info.status === "trial"
      ? info.trialEndsAt
      : info.currentPeriodEndsAt;
  const daysLeft = targetDate
    ? Math.max(0, Math.ceil((new Date(targetDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  const handleCountryPick = (code: string) => {
    const raw = phone.replace(/^\+\d{3}\s*/, "").trim();
    setPhone(`${code} ${raw}`);
  };

  const manualCfg = info.manualPayment;

  return (
    <>
      <PageHeader
        title="Abonnement"
        subtitle={`${info.businessName} · Gestion de la formule et validation des paiements`}
      />

      <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
        <div className="space-y-6">
          {/* Carte principale de formule */}
          <Card
            title="Votre formule"
            actions={
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                  info.status === "active"
                    ? "bg-emerald-100 text-emerald-800"
                    : info.status === "trial"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-red-100 text-red-800"
                }`}
              >
                {info.suspendedByAdmin
                  ? "Compte suspendu"
                  : info.status === "active"
                    ? `Abonnement actif · ${info.coveredMonths ?? 1} mois`
                    : info.status === "trial"
                      ? "Essai gratuit"
                      : "Accès suspendu"}
              </span>
            }
          >
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {money(info.monthlyPrice)}
                  <span className="ml-1 text-sm font-semibold text-slate-500">/ mois</span>
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  {info.status === "trial"
                    ? `${trialDays} jours d’essai gratuit offert, puis renouvellement de ${money(info.monthlyPrice)}/mois validé par l’administrateur.`
                    : info.status === "active"
                      ? `${info.coveredMonths ?? 1} mois couvert(s) · ${info.remainingMonths ?? 1} mois restant(s). Renouvellement manuel à ${money(info.monthlyPrice)}/mois.`
                      : `Formule mensuelle à ${money(info.monthlyPrice)}. Votre accès sera réactivé après validation du paiement.`}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
                <p className="text-xs font-medium text-slate-500">
                  {info.status === "trial"
                    ? "Fin de l’essai"
                    : info.status === "active"
                      ? "Accès jusqu’au"
                      : "Accès expiré"}
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-800">
                  {targetDate ? date(targetDate) : "Réactivation requise"}
                </p>
                {info.status !== "expired" && (
                  <span className="mt-1 inline-block text-[11px] font-semibold text-emerald-700">
                    {daysLeft > 0 ? `${daysLeft} jour(s) restant(s)` : "Échéance aujourd'hui"}
                  </span>
                )}
              </div>
            </div>

            {info.status === "trial" && !info.suspendedByAdmin && (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <CalendarCheck className="size-5 text-amber-700 shrink-0" />
                  <span>Période d’essai gratuit de {trialDays} jours en cours ({daysLeft} jours restants)</span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed pl-7">
                  Vous profitez de 100% des fonctions de K-Manage. Aucun paiement ne sera prélevé automatiquement.
                  À la fin des {trialDays} jours, l’accès est bloqué jusqu’à validation de votre abonnement par l’administrateur.
                </p>
              </div>
            )}

            {!info.access && (
              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-1">
                <p className="font-bold text-red-900">
                  {info.suspendedByAdmin
                    ? "Votre boutique a été suspendue par l'administrateur."
                    : "L’accès à votre boutique a expiré."}
                </p>
                <p className="text-xs text-red-700 leading-relaxed">
                  Vos données, stocks et clients sont conservés en toute sécurité. Effectuez votre paiement de{" "}
                  {money(info.monthlyPrice)} et soumettez votre demande ci-contre pour réactiver l’accès dès validation.
                </p>
              </div>
            )}

            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Fonctionnalités incluses dans votre formule :
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> Ventes & Caisse illimitées
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> Gestion complète des stocks
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> Carnet de dettes & clients
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> Calcul automatique du bénéfice
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> Reçus thermiques 58mm / 80mm
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> Sauvegarde automatique cloud
                </span>
              </div>
            </div>
          </Card>

          {/* Historique des paiements */}
          <Card title="Historique des paiements et demandes">
            {info.payments.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">
                <Receipt className="mx-auto size-8 text-slate-300 mb-2" />
                <p>Aucun paiement enregistré pour cette boutique pour le moment.</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Vos demandes de validation manuelle et règlements apparaîtront ici.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {info.payments.map((payment) => (
                  <li
                    key={payment.reference}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <span className="block text-sm font-bold text-slate-900">
                        {money(payment.amount)} {payment.months && payment.months > 1 ? `(${payment.months} mois)` : ""}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">
                        {payment.reference} · {payment.paymentChannel || (payment.method === "fedapay" ? "FedaPay" : "Manuel")} ·{" "}
                        {dateTime(payment.paidAt ?? payment.createdAt ?? null)}
                      </span>
                      {payment.status === "rejected" && payment.rejectedReason && (
                        <p className="text-xs text-red-600 mt-0.5">Motif : {payment.rejectedReason}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {payment.status === "paid" ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="size-3.5" /> Validé
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelectedReceipt(payment)}
                            title="Voir et imprimer la quittance"
                          >
                            <Printer className="size-3.5" /> Quittance
                          </Button>
                        </>
                      ) : payment.status === "pending" ? (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                          En attente de validation
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">
                          {payment.status === "rejected" ? "Rejeté" : "Échoué"}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* Colonne de droite : Paiement manuel (+ FedaPay optionnel) */}
        <div className="space-y-6">
          <Card title={info.status === "active" ? "Prolonger mon abonnement" : "Activer mon abonnement (Validation manuelle)"}>
            {!info.isOwner ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 space-y-1">
                <p className="font-bold text-slate-800">Autorisation réservée au propriétaire</p>
                <p className="text-xs">
                  Seul le propriétaire de la boutique a l’autorisation de soumettre une demande de paiement.
                </p>
              </div>
            ) : (
              <>
                {manualCfg?.enabled !== false && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 space-y-2">
                      <p className="font-semibold leading-relaxed">{manualCfg?.instructions}</p>
                      {(manualCfg?.mtnMomoNumber || manualCfg?.moovMoneyNumber || manualCfg?.celtiisNumber) && (
                        <div className="space-y-1 border-t border-emerald-200/70 pt-2 font-mono">
                          {manualCfg.mtnMomoNumber && <p>MTN MoMo : <strong>{manualCfg.mtnMomoNumber}</strong></p>}
                          {manualCfg.moovMoneyNumber && <p>Moov Money : <strong>{manualCfg.moovMoneyNumber}</strong></p>}
                          {manualCfg.celtiisNumber && <p>Celtiis Cash : <strong>{manualCfg.celtiisNumber}</strong></p>}
                        </div>
                      )}
                      {(manualCfg?.supportPhone || manualCfg?.supportEmail) && (
                        <p className="text-[11px] text-emerald-800 pt-1">
                          Support : {manualCfg.supportPhone} {manualCfg.supportEmail ? `· ${manualCfg.supportEmail}` : ""}
                        </p>
                      )}
                    </div>

                    <form
                      className="space-y-3.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        setManualSuccess("");
                        manualRequest.mutate();
                      }}
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <Select
                          label="Moyen de paiement"
                          value={channel}
                          onChange={(e) => setChannel(e.target.value)}
                        >
                          <option value="MTN MoMo">MTN MoMo</option>
                          <option value="Moov Money">Moov Money</option>
                          <option value="Celtiis Cash">Celtiis Cash</option>
                          <option value="Wave">Wave</option>
                          <option value="Virement / Espèces">Virement / Espèces</option>
                        </Select>
                        <Select
                          label="Durée"
                          value={months}
                          onChange={(e) => setMonths(e.target.value)}
                        >
                          <option value="1">1 mois ({money(info.monthlyPrice)})</option>
                          <option value="2">2 mois ({money(info.monthlyPrice * 2)})</option>
                          <option value="3">3 mois ({money(info.monthlyPrice * 3)})</option>
                          <option value="6">6 mois ({money(info.monthlyPrice * 6)})</option>
                          <option value="12">12 mois ({money(info.monthlyPrice * 12)})</option>
                        </Select>
                      </div>

                      <Input
                        label="Numéro utilisé pour le paiement"
                        type="tel"
                        required
                        value={payerPhone}
                        onChange={(e) => setPayerPhone(e.target.value)}
                        placeholder="+229 97 00 00 00"
                      />

                      <Input
                        label="Référence / ID de transaction (optionnel)"
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder="Ex: ID SMS Mobile Money"
                      />

                      <Textarea
                        label="Note pour l'administrateur (optionnel)"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Nom de l'expéditeur ou précision utile..."
                      />

                      {manualRequest.error && (
                        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                          {errMsg(manualRequest.error)}
                        </p>
                      )}
                      {manualSuccess && (
                        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                          {manualSuccess}
                        </p>
                      )}

                      <Button
                        type="submit"
                        className="w-full"
                        size="lg"
                        loading={manualRequest.isPending}
                        disabled={!payerPhone.trim()}
                      >
                        Envoyer la demande de validation ({money(info.monthlyPrice * (Number(months) || 1))})
                      </Button>
                    </form>
                  </div>
                )}

                {info.paymentConfigured && (
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Ou paiement instantané en ligne (FedaPay)
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {COUNTRIES.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => handleCountryPick(c.code)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-500 hover:bg-emerald-50"
                        >
                          {c.flag} {c.code}
                        </button>
                      ))}
                    </div>
                    <form
                      className="space-y-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        checkout.mutate();
                      }}
                    >
                      <Input
                        label="Téléphone pour le paiement"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="+229 97 00 00 00"
                      />
                      {error && (
                        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                          {errMsg(error)}
                        </p>
                      )}
                      {notice && (
                        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                          {notice}
                        </p>
                      )}
                      <Button
                        type="submit"
                        variant="secondary"
                        className="w-full"
                        loading={checkout.isPending}
                        disabled={!phone.trim()}
                      >
                        <CreditCard className="size-4" /> Payer {money(info.monthlyPrice)} via FedaPay
                      </Button>
                    </form>
                  </div>
                )}

                <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500 border border-slate-100">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                  <span>
                    Aucun débit automatique. Votre abonnement est activé dès validation du règlement.
                  </span>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      {/* ─── Modale Quittance / Reçu de paiement ─── */}
      <Modal
        open={!!selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
        title="Quittance de paiement"
        size="md"
        footer={
          <div className="flex justify-between items-center w-full">
            <Button variant="secondary" onClick={() => setSelectedReceipt(null)}>
              Fermer
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="size-4" /> Imprimer la quittance
            </Button>
          </div>
        }
      >
        {selectedReceipt && (
          <div className="space-y-4 text-slate-800">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-emerald-600 text-white mx-auto mb-3 shadow-sm">
                <CheckCircle2 className="size-7" />
              </span>
              <h3 className="text-xl font-extrabold text-slate-900">Paiement validé avec succès</h3>
              <p className="text-xs text-slate-500 mt-1">Plateforme K-Manage · Reçu officiel</p>
            </div>

            <div className="rounded-xl border border-slate-100 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Boutique cliente :</span>
                <span className="font-bold text-slate-900">{info.businessName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Référence :</span>
                <span className="font-mono font-bold text-slate-900">{selectedReceipt.reference}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Date et heure :</span>
                <span className="font-semibold">{dateTime(selectedReceipt.paidAt)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Mode de règlement :</span>
                <span className="font-semibold text-emerald-800">
                  {selectedReceipt.paymentChannel || (selectedReceipt.method === "fedapay" ? "FedaPay" : "Validation manuelle")}
                </span>
              </div>
              <div className="flex justify-between py-1 pt-2 text-sm font-extrabold text-slate-900">
                <span>Montant réglé :</span>
                <span className="text-emerald-700">{money(selectedReceipt.amount)}</span>
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-400">
              Ce document atteste du règlement de {selectedReceipt.months ?? 1} mois d’abonnement K-Manage.
            </p>
          </div>
        )}
      </Modal>
    </>
  );
}
