import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CheckCircle2, X } from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, Input, Modal, PageHeader, Spinner, errMsg } from "../../components/ui";

interface AdminPayment {
  _id: string;
  reference: string;
  businessId: string;
  businessName: string;
  method: string;
  paymentChannel?: string;
  payerPhone?: string;
  transactionRef?: string;
  note?: string;
  months?: number;
  amount: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "rejected";
  createdAt: string;
  paidAt?: string;
  rejectedReason?: string;
  requestedByUser?: { email: string; fullName: string } | null;
}

interface PaymentsResponse {
  total: number;
  page: number;
  pages: number;
  payments: AdminPayment[];
}

const money = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
const dt = (v?: string) => (v ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(v)) : "—");

export default function AdminPayments() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<string>("pending");
  const [page, setPage] = useState(1);
  const [rejectTarget, setRejectTarget] = useState<AdminPayment | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [feedback, setFeedback] = useState("");

  const query = useQuery({
    queryKey: ["admin", "payments", status, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: "25" });
      if (status) qs.set("status", status);
      return (await api<PaymentsResponse>("GET", `/admin/payments?${qs.toString()}`, undefined, { tenant: false })).data;
    },
  });

  const approve = useMutation({
    mutationFn: async (id: string) =>
      (await api("POST", `/admin/payments/${id}/approve`, {}, { tenant: false })).data,
    onSuccess: async () => {
      setFeedback("Paiement approuvé et abonnement prolongé avec succès.");
      await qc.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  const reject = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      (await api("POST", `/admin/payments/${id}/reject`, { reason }, { tenant: false })).data,
    onSuccess: async () => {
      setRejectTarget(null);
      setRejectReason("");
      setFeedback("Demande de paiement rejetée.");
      await qc.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Validation des paiements manuels"
        subtitle="Vérifiez les règlements reçus et activez les abonnements des commerçants"
      />

      <div className="flex flex-wrap gap-2">
        {[
          { key: "pending", label: "En attente" },
          { key: "paid", label: "Validés" },
          { key: "rejected", label: "Rejetés" },
          { key: "", label: "Tous" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setStatus(tab.key);
              setPage(1);
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              status === tab.key
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {(approve.error || reject.error) && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errMsg(approve.error ?? reject.error)}
        </div>
      )}

      <Card>
        {query.isLoading ? (
          <Spinner label="Chargement des demandes..." />
        ) : query.isError || !query.data ? (
          <p className="text-sm text-red-700">{errMsg(query.error)}</p>
        ) : query.data.payments.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Aucune demande de paiement dans cette catégorie.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {query.data.payments.map((p) => (
              <div key={p._id} className="flex flex-wrap items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/businesses/${p.businessId}`}
                      className="text-base font-bold text-slate-900 hover:text-emerald-700 hover:underline"
                    >
                      {p.businessName}
                    </Link>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        p.status === "paid"
                          ? "bg-emerald-100 text-emerald-800"
                          : p.status === "pending"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-red-100 text-red-800"
                      }`}
                    >
                      {p.status === "paid" ? "Validé" : p.status === "pending" ? "En attente" : "Rejeté"}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-emerald-700">
                    {money(p.amount)} · {p.months ?? 1} mois ({p.paymentChannel || "Mobile Money"})
                  </p>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <p>
                      Téléphone payeur : <strong className="font-mono">{p.payerPhone || "—"}</strong> · Réf. transaction :{" "}
                      <strong className="font-mono">{p.transactionRef || "Non fournie"}</strong>
                    </p>
                    <p>
                      Demandé par : {p.requestedByUser ? `${p.requestedByUser.fullName} (${p.requestedByUser.email})` : "—"} ·{" "}
                      {dt(p.createdAt)}
                    </p>
                    {p.note && <p className="italic text-slate-500">Note : « {p.note} »</p>}
                    {p.rejectedReason && <p className="text-red-600">Motif du rejet : {p.rejectedReason}</p>}
                  </div>
                </div>

                {p.status === "pending" && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      loading={approve.isPending && approve.variables === p._id}
                      onClick={() => approve.mutate(p._id)}
                    >
                      <CheckCircle2 className="size-4" /> Valider
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setRejectTarget(p);
                        setRejectReason("");
                      }}
                    >
                      <X className="size-4" /> Rejeter
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {query.data && query.data.pages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span>
              Page {query.data.page} sur {query.data.pages} ({query.data.total} résultats)
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Précédent
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= query.data.pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Suivant
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Rejeter la demande de paiement"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              loading={reject.isPending}
              onClick={() => rejectTarget && reject.mutate({ id: rejectTarget._id, reason: rejectReason })}
            >
              Confirmer le rejet
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            Boutique : <strong>{rejectTarget?.businessName}</strong> ({rejectTarget ? money(rejectTarget.amount) : ""})
          </p>
          <Input
            label="Motif du rejet (visible par le commerçant)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Ex: Référence introuvable ou montant incorrect"
          />
        </div>
      </Modal>
    </div>
  );
}
