import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search } from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, PageHeader, Spinner, errMsg } from "../../components/ui";

interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  isActive: boolean;
  isPlatformAdmin: boolean;
  createdAt: string;
  lastLoginAt?: string;
  businessCount: number;
}

interface UsersResponse {
  total: number;
  page: number;
  pages: number;
  users: AdminUserItem[];
}

const dt = (v?: string) => (v ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(v)) : "—");

export default function AdminUsers() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["admin", "users", q, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: "25" });
      if (q.trim()) qs.set("q", q.trim());
      return (await api<UsersResponse>("GET", `/admin/users?${qs.toString()}`, undefined, { tenant: false })).data;
    },
  });

  const patchUser = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: { isActive?: boolean; isPlatformAdmin?: boolean } }) =>
      (await api("PATCH", `/admin/users/${id}`, body, { tenant: false })).data,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Utilisateurs inscrits"
        subtitle="Vue globale des comptes et gestion des accès plateforme"
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Rechercher par nom ou e-mail..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
        />
      </div>

      {patchUser.error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errMsg(patchUser.error)}
        </div>
      )}

      <Card>
        {query.isLoading ? (
          <Spinner label="Chargement des utilisateurs..." />
        ) : query.isError || !query.data ? (
          <p className="text-sm text-red-700">{errMsg(query.error)}</p>
        ) : query.data.users.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Aucun utilisateur trouvé.</p>
        ) : (
          <>
          <div className="space-y-2.5 xl:hidden">
            {query.data.users.map((u) => (
              <article key={u.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-slate-900">
                      {u.fullName}
                      {u.isPlatformAdmin && <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">Super Admin</span>}
                    </h3>
                    <p className="break-all text-xs font-mono text-slate-500">{u.email}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${u.isActive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                    {u.isActive ? "Actif" : "Bloqué"}
                  </span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-sm">
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500">Téléphone</dt>
                    <dd className="mt-0.5 text-slate-700">{u.phone || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500">Boutiques</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800">{u.businessCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500">Inscrit le</dt>
                    <dd className="mt-0.5 text-slate-700">{dt(u.createdAt)}</dd>
                  </div>
                </dl>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link to={`/admin/users/${u.id}`} className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    Détails
                  </Link>
                  <Button
                    className="w-full"
                    size="sm"
                    variant={u.isActive ? "danger" : "secondary"}
                    loading={patchUser.isPending}
                    onClick={() => patchUser.mutate({ id: u.id, body: { isActive: !u.isActive } })}
                  >
                    {u.isActive ? "Bloquer" : "Activer"}
                  </Button>
                  <Button
                    className="col-span-2 w-full"
                    size="sm"
                    variant="secondary"
                    loading={patchUser.isPending}
                    onClick={() => patchUser.mutate({ id: u.id, body: { isPlatformAdmin: !u.isPlatformAdmin } })}
                  >
                    {u.isPlatformAdmin ? "Retirer Admin" : "Nommer Admin"}
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-3 pr-4">Nom / E-mail</th>
                  <th className="pb-3 pr-4">Téléphone</th>
                  <th className="pb-3 pr-4">Boutiques</th>
                  <th className="pb-3 pr-4">Inscrit le</th>
                  <th className="pb-3 pr-4">Statut</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.data.users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <p className="font-bold text-slate-900">
                        {u.fullName}{" "}
                        {u.isPlatformAdmin && (
                          <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Super Admin
                          </span>
                        )}
                      </p>
                      <p className="text-xs font-mono text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{u.phone || "—"}</td>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-800">{u.businessCount}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{dt(u.createdAt)}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          u.isActive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                        }`}
                      >
                        {u.isActive ? "Actif" : "Bloqué"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-2">
                        <Link to={`/admin/users/${u.id}`} className="inline-flex items-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                          Détails
                        </Link>
                        <Button
                          size="sm"
                          variant={u.isActive ? "danger" : "secondary"}
                          loading={patchUser.isPending}
                          onClick={() => patchUser.mutate({ id: u.id, body: { isActive: !u.isActive } })}
                        >
                          {u.isActive ? "Bloquer" : "Activer"}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={patchUser.isPending}
                          onClick={() =>
                            patchUser.mutate({ id: u.id, body: { isPlatformAdmin: !u.isPlatformAdmin } })
                          }
                        >
                          {u.isPlatformAdmin ? "Retirer Admin" : "Nommer Admin"}
                        </Button>
                      </div>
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
            <span>
              Page {query.data.page} sur {query.data.pages} ({query.data.total} utilisateurs)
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
