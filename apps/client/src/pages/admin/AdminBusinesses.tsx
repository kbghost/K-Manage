import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Search } from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, PageHeader, Spinner, errMsg } from "../../components/ui";

interface AdminBusinessItem {
  id: string;
  name: string;
  currency: string;
  createdAt: string;
  ownerEmail?: string;
  ownerName?: string;
  subscriptionStatus: "trial" | "active" | "expired" | "suspended" | "none";
  trialEndsAt: string | null;
  currentPeriodEndsAt: string | null;
}

interface BusinessesResponse {
  total: number;
  page: number;
  pages: number;
  businesses: AdminBusinessItem[];
}

const date = (v: string | null) => (v ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(v)) : "—");

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  active: { label: "Actif", cls: "bg-emerald-100 text-emerald-800" },
  trial: { label: "Essai", cls: "bg-amber-100 text-amber-900" },
  expired: { label: "Expiré", cls: "bg-red-100 text-red-800" },
  suspended: { label: "Suspendu", cls: "bg-slate-200 text-slate-800" },
  none: { label: "Aucun", cls: "bg-slate-100 text-slate-600" },
};

export default function AdminBusinesses() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["admin", "businesses", q, status, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: "25" });
      if (q.trim()) qs.set("q", q.trim());
      if (status) qs.set("status", status);
      return (await api<BusinessesResponse>("GET", `/admin/businesses?${qs.toString()}`, undefined, { tenant: false })).data;
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Toutes les boutiques"
        subtitle="Consultez les commerces inscrits et gérez leurs abonnements"
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher par nom de boutique..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
        >
          <option value="">Tous les statuts</option>
          <option value="active">Actifs</option>
          <option value="trial">En essai</option>
          <option value="expired">Expirés</option>
          <option value="suspended">Suspendus</option>
        </select>
      </div>

      <Card>
        {query.isLoading ? (
          <Spinner label="Chargement des boutiques..." />
        ) : query.isError || !query.data ? (
          <p className="text-sm text-red-700">{errMsg(query.error)}</p>
        ) : query.data.businesses.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Aucune boutique trouvée.</p>
        ) : (
          <>
          <div className="space-y-2.5 xl:hidden">
            {query.data.businesses.map((b) => {
              const badge = STATUS_BADGE[b.subscriptionStatus] ?? { label: "Aucun", cls: "bg-slate-100 text-slate-600" };
              const expiry = b.subscriptionStatus === "active"
                ? b.currentPeriodEndsAt
                : b.subscriptionStatus === "trial"
                  ? b.trialEndsAt
                  : null;
              return (
                <article key={b.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-slate-900">{b.name}</h3>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{b.ownerName || "Propriétaire non renseigné"}</p>
                      <p className="truncate text-xs text-slate-500">{b.ownerEmail || "E-mail non renseigné"}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-sm">
                    <div>
                      <dt className="text-[11px] font-medium text-slate-500">Échéance</dt>
                      <dd className="mt-0.5 text-slate-700">{date(expiry)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-500">Créée le</dt>
                      <dd className="mt-0.5 text-slate-700">{date(b.createdAt)}</dd>
                    </div>
                  </dl>
                  <Link
                    to={`/admin/businesses/${b.id}`}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Gérer <ArrowRight className="size-3.5" />
                  </Link>
                </article>
              );
            })}
          </div>
          <div className="hidden overflow-x-auto xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-3 pr-4">Boutique</th>
                  <th className="pb-3 pr-4">Propriétaire</th>
                  <th className="pb-3 pr-4">Statut</th>
                  <th className="pb-3 pr-4">Échéance</th>
                  <th className="pb-3 pr-4">Créée le</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.businesses.map((b) => {
                  const badge = STATUS_BADGE[b.subscriptionStatus] ?? { label: "Aucun", cls: "bg-slate-100 text-slate-600" };
                  const expiry = b.subscriptionStatus === "active"
                    ? b.currentPeriodEndsAt
                    : b.subscriptionStatus === "trial"
                      ? b.trialEndsAt
                      : null;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-bold text-slate-900">{b.name}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        <p className="font-medium text-slate-800">{b.ownerName || "—"}</p>
                        <p>{b.ownerEmail || "—"}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        {date(expiry)}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">{date(b.createdAt)}</td>
                      <td className="py-3 text-right">
                        <Link to={`/admin/businesses/${b.id}`}>
                          <Button size="sm" variant="secondary">
                            Gérer <ArrowRight className="size-3.5" />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}

        {query.data && query.data.pages > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span>
              Page {query.data.page} sur {query.data.pages} ({query.data.total} boutiques)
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
    </div>
  );
}
