import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft } from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, PageHeader, Spinner, errMsg } from "../../components/ui";

interface CustomerDetail {
  customer: {
    id: string;
    name: string;
    phone?: string;
    email?: string;
    address?: string;
    notes?: string;
    status: "active" | "archived";
    createdAt: string;
    updatedAt: string;
  };
  business: { id: string; name: string } | null;
  summary: { completedSales: number; totalSpent: number; balance: number };
  salesMeta: { total: number; page: number; pages: number };
  sales: {
    id: string;
    number: string;
    lines: { name: string; sku: string; quantityMilli: number; unitPrice: number; total: number; refundedQtyMilli: number; refundedValue: number }[];
    subtotal: number;
    discount: number;
    total: number;
    paidAmount: number;
    refundedTotal: number;
    status: "completed" | "cancelled";
    createdAt: string;
    refunds: { date?: string; reason?: string; value: number; cashRefund: number }[];
  }[];
  paymentsMeta: { total: number; page: number; pages: number };
  payments: {
    id: string;
    kind: string;
    direction: "in" | "out";
    method: string;
    amount: number;
    saleId?: string;
    note?: string;
    createdAt: string;
  }[];
}

const money = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
const dateTime = (value?: string) =>
  value ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const quantity = (milli: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(milli / 1000);

export default function AdminCustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const [salesPage, setSalesPage] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin", "customer", id, salesPage, paymentsPage],
    enabled: !!id,
    queryFn: async () => {
      const params = new URLSearchParams({ salesPage: String(salesPage), paymentsPage: String(paymentsPage) });
      return (await api<CustomerDetail>("GET", `/admin/customers/${id}?${params.toString()}`, undefined, { tenant: false })).data;
    },
  });

  if (query.isLoading) return <Spinner label="Chargement du dossier client..." />;
  if (query.isError || !query.data) {
    return (
      <Card title="Client introuvable">
        <p className="text-sm text-red-700">{errMsg(query.error)}</p>
        <Link to="/admin/customers" className="mt-4 inline-block text-sm font-semibold text-emerald-700">
          ← Retour aux clients
        </Link>
      </Card>
    );
  }

  const { customer, business, summary, sales, salesMeta, payments, paymentsMeta } = query.data;
  return (
    <div className="space-y-6">
      <div>
        <Link to="/admin/customers" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900">
          <ChevronLeft className="size-4" /> Retour aux clients
        </Link>
        <PageHeader title={customer.name} subtitle={`Client de ${business?.name ?? "boutique inconnue"} · Compte en consultation seule`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Achats terminés</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">{summary.completedSales}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total dépensé</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">{money(summary.totalSpent)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Solde dû</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">{money(summary.balance)}</p>
        </Card>
      </div>

      <Card title="Coordonnées et fiche client">
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Téléphone</dt><dd className="font-medium">{customer.phone || "Non renseigné"}</dd></div>
          <div><dt className="text-slate-500">E-mail</dt><dd className="font-medium">{customer.email || "Non renseigné"}</dd></div>
          <div><dt className="text-slate-500">Adresse</dt><dd className="font-medium">{customer.address || "Non renseignée"}</dd></div>
          <div><dt className="text-slate-500">Statut</dt><dd className="font-medium">{customer.status === "active" ? "Actif" : "Archivé"}</dd></div>
          <div><dt className="text-slate-500">Créé le</dt><dd className="font-medium">{dateTime(customer.createdAt)}</dd></div>
          <div><dt className="text-slate-500">Mis à jour le</dt><dd className="font-medium">{dateTime(customer.updatedAt)}</dd></div>
          {customer.notes && <div className="sm:col-span-2"><dt className="text-slate-500">Notes enregistrées</dt><dd className="whitespace-pre-wrap font-medium">{customer.notes}</dd></div>}
        </dl>
      </Card>

      <Card title="Historique des achats">
        {sales.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">Aucun achat enregistré.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {sales.map((sale) => (
              <div key={sale.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{sale.number} · {dateTime(sale.createdAt)}</p>
                    <p className="text-xs text-slate-500">{sale.status === "completed" ? "Terminée" : "Annulée"}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold">{money(sale.total)}</p>
                    <p className="text-xs text-slate-500">Payé {money(sale.paidAmount)} · Reste {money(Math.max(0, sale.total - sale.refundedTotal - sale.paidAmount))}</p>
                  </div>
                </div>
                <ul className="space-y-1 text-xs text-slate-600">
                  {sale.lines.map((line, index) => (
                    <li key={`${line.sku}-${index}`} className="flex flex-wrap justify-between gap-x-4">
                      <span>{line.name} ({line.sku}) · {quantity(line.quantityMilli)} × {money(line.unitPrice)}</span>
                      <span>{money(line.total)}{line.refundedValue > 0 ? ` · remboursé ${money(line.refundedValue)}` : ""}</span>
                    </li>
                  ))}
                </ul>
                {sale.refunds.length > 0 && (
                  <div className="text-xs text-slate-500">
                    {sale.refunds.map((refund, index) => (
                      <p key={`${refund.date}-${index}`}>Remboursement {money(refund.value)} · {dateTime(refund.date)}{refund.reason ? ` · ${refund.reason}` : ""}</p>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {salesMeta.pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
                <span>Page {salesMeta.page} sur {salesMeta.pages} ({salesMeta.total} achats)</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" disabled={salesPage <= 1} onClick={() => setSalesPage((page) => page - 1)}>Précédent</Button>
                  <Button size="sm" variant="secondary" disabled={salesPage >= salesMeta.pages} onClick={() => setSalesPage((page) => page + 1)}>Suivant</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card title="Historique des paiements">
        {payments.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">Aucun paiement enregistré.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {payments.map((payment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="font-semibold">{payment.direction === "in" ? "Encaissement" : "Remboursement"} · {payment.method}</p>
                  <p className="text-xs text-slate-500">{dateTime(payment.createdAt)}{payment.note ? ` · ${payment.note}` : ""}</p>
                </div>
                <p className="font-bold tabular-nums">{money(payment.amount)}</p>
              </div>
            ))}
            {paymentsMeta.pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
                <span>Page {paymentsMeta.page} sur {paymentsMeta.pages} ({paymentsMeta.total} paiements)</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" disabled={paymentsPage <= 1} onClick={() => setPaymentsPage((page) => page - 1)}>Précédent</Button>
                  <Button size="sm" variant="secondary" disabled={paymentsPage >= paymentsMeta.pages} onClick={() => setPaymentsPage((page) => page + 1)}>Suivant</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
