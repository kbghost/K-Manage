import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search } from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, PageHeader, Spinner, errMsg } from "../../components/ui";

interface AdminCustomer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  status: "active" | "archived";
  businessId: string;
  businessName: string;
  createdAt: string;
  summary: { completedSales: number; totalSpent: number; balance: number };
}

interface CustomersResponse {
  total: number;
  page: number;
  pages: number;
  customers: AdminCustomer[];
}

const money = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;
const date = (value: string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(value));

export default function AdminCustomers() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["admin", "customers", q, status, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: "25", status });
      if (q.trim()) params.set("q", q.trim());
      return (await api<CustomersResponse>("GET", `/admin/customers?${params.toString()}`, undefined, { tenant: false })).data;
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients des boutiques"
        subtitle="Consultez les coordonnées, achats et soldes des clients enregistrés dans chaque boutique."
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
            placeholder="Nom, téléphone ou e-mail..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
        >
          <option value="all">Tous les statuts</option>
          <option value="active">Actifs</option>
          <option value="archived">Archivés</option>
        </select>
      </div>

      <Card>
        {query.isLoading ? (
          <Spinner label="Chargement des clients..." />
        ) : query.isError || !query.data ? (
          <p className="text-sm text-red-700">{errMsg(query.error)}</p>
        ) : query.data.customers.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Aucun client trouvé.</p>
        ) : (
          <>
          <div className="space-y-2.5 xl:hidden">
            {query.data.customers.map((customer) => (
              <article key={customer.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-slate-900">{customer.name}</h3>
                  <p className="truncate text-xs text-slate-500">{customer.phone || customer.email || "Coordonnées non renseignées"}</p>
                  <p className="mt-1 truncate text-xs font-medium text-brand-700">{customer.businessName}</p>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-sm">
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500">Achats</dt>
                    <dd className="mt-0.5 tabular-nums text-slate-800">{customer.summary.completedSales}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500">Total dépensé</dt>
                    <dd className="mt-0.5 tabular-nums text-slate-800">{money(customer.summary.totalSpent)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500">Solde dû</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-slate-800">{money(customer.summary.balance)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500">Inscrit le</dt>
                    <dd className="mt-0.5 text-slate-700">{date(customer.createdAt)}</dd>
                  </div>
                </dl>
                <Link
                  to={`/admin/customers/${customer.id}`}
                  className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Consulter
                </Link>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-3 pr-4">Client</th>
                  <th className="pb-3 pr-4">Boutique</th>
                  <th className="pb-3 pr-4">Achats</th>
                  <th className="pb-3 pr-4">Total dépensé</th>
                  <th className="pb-3 pr-4">Solde dû</th>
                  <th className="pb-3 pr-4">Inscrit le</th>
                  <th className="pb-3 text-right">Détail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <p className="font-bold text-slate-900">{customer.name}</p>
                      <p className="text-xs text-slate-500">{customer.phone || customer.email || "Coordonnées non renseignées"}</p>
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{customer.businessName}</td>
                    <td className="py-3 pr-4 tabular-nums">{customer.summary.completedSales}</td>
                    <td className="py-3 pr-4 tabular-nums">{money(customer.summary.totalSpent)}</td>
                    <td className="py-3 pr-4 font-semibold tabular-nums">{money(customer.summary.balance)}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{date(customer.createdAt)}</td>
                    <td className="py-3 text-right">
                      <Link to={`/admin/customers/${customer.id}`}>
                        <Button size="sm" variant="secondary">Consulter</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {query.data && query.data.pages > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span>Page {query.data.page} sur {query.data.pages} ({query.data.total} clients)</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                Précédent
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= query.data.pages} onClick={() => setPage((value) => value + 1)}>
                Suivant
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
