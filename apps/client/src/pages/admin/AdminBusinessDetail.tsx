import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Ban, CalendarCheck, CheckCircle2, ChevronLeft } from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, Input, PageHeader, Spinner, errMsg } from "../../components/ui";

interface BusinessDetail {
  id: string;
  name: string;
  currency: string;
  address?: string;
  phone?: string;
  email?: string;
  createdAt: string;
  memberCount: number;
  owner?: { email: string; fullName: string; phone?: string } | null;
  subscription?: {
    status: "trial" | "active" | "expired";
    trialStartedAt: string;
    trialEndsAt: string;
    currentPeriodEndsAt?: string | null;
    coveredMonths?: number;
    remainingMonths?: number;
    manualSuspended?: boolean;
    adminNote?: string;
  } | null;
  payments: {
    id: string;
    reference: string;
    method?: string;
    paymentChannel?: string;
    payerPhone?: string;
    transactionRef?: string;
    months?: number;
    amount: number;
    status: string;
    createdAt: string;
    paidAt?: string;
  }[];
}

const money = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
const date = (v?: string | null) =>
  v ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(v)) : "—";

export default function AdminBusinessDetail() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [months, setMonths] = useState("1");
  const [days, setDays] = useState("7");
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");

  const detailQ = useQuery({
    queryKey: ["admin", "business", id],
    enabled: !!id,
    queryFn: async () =>
      (await api<BusinessDetail>("GET", `/admin/businesses/${id}`, undefined, { tenant: false })).data,
  });

  const actionMut = useMutation({
    mutationFn: async (body: { action: string; months?: number; days?: number; note?: string }) =>
      (await api("POST", `/admin/businesses/${id}/subscription`, body, { tenant: false })).data,
    onSuccess: async (_res, vars) => {
      setNotice(`Action « ${vars.action} » appliquée avec succès.`);
      await qc.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  if (detailQ.isLoading) return <Spinner label="Chargement de la boutique..." />;
  if (detailQ.isError || !detailQ.data) {
    return (
      <Card title="Boutique introuvable">
        <p className="text-sm text-red-700">{errMsg(detailQ.error)}</p>
        <Link to="/admin/businesses" className="mt-4 inline-block text-sm font-semibold text-emerald-700">
          ← Retour à la liste
        </Link>
      </Card>
    );
  }

  const b = detailQ.data;
  const sub = b.subscription;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/businesses"
          className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ChevronLeft className="size-4" /> Retour aux boutiques
        </Link>
        <PageHeader
          title={b.name}
          subtitle={`Créée le ${date(b.createdAt)} · ${b.memberCount} membre(s) · Devise : ${b.currency}`}
        />
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {actionMut.error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errMsg(actionMut.error)}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Propriétaire & Coordonnées">
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Propriétaire</dt>
              <dd className="font-semibold text-slate-900">{b.owner?.fullName || "—"}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">E-mail</dt>
              <dd className="font-mono text-xs text-slate-800">{b.owner?.email || "—"}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Téléphone propriétaire</dt>
              <dd className="text-slate-800">{b.owner?.phone || "—"}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Téléphone boutique</dt>
              <dd className="text-slate-800">{b.phone || "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Adresse</dt>
              <dd className="text-slate-800">{b.address || "—"}</dd>
            </div>
          </dl>
        </Card>

        <Card title="État de l'abonnement">
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Statut actuel</dt>
              <dd className="font-bold">
                {sub?.manualSuspended
                  ? "Suspendu manuellement"
                  : sub?.status === "active"
                    ? "Actif"
                    : sub?.status === "trial"
                      ? "Essai gratuit"
                      : "Expiré"}
              </dd>
            </div>
            {sub?.status === "trial" && (
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Fin de l'essai en cours</dt>
                <dd>{date(sub.trialEndsAt)}</dd>
              </div>
            )}
            {sub?.status === "active" && (
              <>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Mois couverts</dt>
                  <dd>{sub.coveredMonths ?? 1}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Mois restants (estimation)</dt>
                  <dd>{sub.remainingMonths ?? 1}</dd>
                </div>
              </>
            )}
            {sub?.status === "expired" && (
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Fin de l'accès</dt>
                <dd>{sub.currentPeriodEndsAt ? date(sub.currentPeriodEndsAt) : "Accès expiré"}</dd>
              </div>
            )}
            {sub?.status === "active" && (
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Fin de période</dt>
                <dd>{date(sub.currentPeriodEndsAt)}</dd>
              </div>
            )}
            {sub?.adminNote && (
              <div className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                Note admin : {sub.adminNote}
              </div>
            )}
          </dl>
        </Card>
      </div>

      <Card title="Actions administrateur sur l'abonnement">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-bold text-slate-900">Activer / prolonger manuellement</p>
            <div className="flex items-end gap-2">
              <Input
                label="Nombre de mois"
                type="number"
                min={1}
                max={36}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className="w-32"
              />
              <Button
                loading={actionMut.isPending}
                onClick={() =>
                  actionMut.mutate({ action: "activate", months: Math.max(1, Number(months) || 1), note: note || undefined })
                }
              >
                <CheckCircle2 className="size-4" /> Activer
              </Button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-bold text-slate-900">Prolonger la période d'essai</p>
            <div className="flex items-end gap-2">
              <Input
                label="Jours supplémentaires"
                type="number"
                min={1}
                max={90}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-32"
              />
              <Button
                variant="secondary"
                loading={actionMut.isPending}
                onClick={() =>
                  actionMut.mutate({ action: "extend_trial", days: Math.max(1, Number(days) || 7), note: note || undefined })
                }
              >
                <CalendarCheck className="size-4" /> Prolonger essai
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
          <Input
            label="Note interne admin (optionnelle)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex: Paiement reçu en espèces ou virement..."
            className="flex-1 min-w-[240px]"
          />
          <div className="flex flex-wrap gap-2">
            {sub?.manualSuspended ? (
              <Button
                variant="secondary"
                loading={actionMut.isPending}
                onClick={() => actionMut.mutate({ action: "unsuspend", note: note || undefined })}
              >
                Lever la suspension
              </Button>
            ) : (
              <Button
                variant="danger"
                loading={actionMut.isPending}
                onClick={() => actionMut.mutate({ action: "suspend", note: note || undefined })}
              >
                <Ban className="size-4" /> Suspendre
              </Button>
            )}
            <Button
              variant="secondary"
              loading={actionMut.isPending}
              onClick={() => actionMut.mutate({ action: "expire", note: note || undefined })}
            >
              Forcer expiration
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Historique des paiements de cette boutique">
        {b.payments.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">Aucun paiement enregistré.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-sm">
            {b.payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {money(p.amount)} · {p.months ?? 1} mois ({p.method === "fedapay" ? "FedaPay" : p.paymentChannel || "Manuel"})
                  </p>
                  <p className="text-xs font-mono text-slate-500">
                    {p.reference} {p.transactionRef ? `· Réf: ${p.transactionRef}` : ""} · {date(p.createdAt)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    p.status === "paid"
                      ? "bg-emerald-100 text-emerald-800"
                      : p.status === "pending"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-red-100 text-red-800"
                  }`}
                >
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
