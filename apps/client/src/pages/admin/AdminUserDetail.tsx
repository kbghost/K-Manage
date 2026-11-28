import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft } from "../../components/icons";
import { api } from "../../lib/api";
import { Card, PageHeader, Spinner, errMsg } from "../../components/ui";

interface BusinessAccount {
  id: string;
  name?: string;
  currency?: string;
  address?: string;
  phone?: string;
  email?: string;
  createdAt?: string;
  memberSince: string;
  role: string;
  subscription: {
    status: "trial" | "active" | "expired";
    trialStartedAt: string;
    trialEndsAt: string;
    currentPeriodEndsAt?: string | null;
    coveredMonths?: number;
    remainingMonths?: number;
    manualSuspended?: boolean;
  } | null;
}

interface UserDetail {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  isActive: boolean;
  isPlatformAdmin: boolean;
  createdAt: string;
  lastLoginAt?: string;
  businesses: BusinessAccount[];
}

const date = (value?: string | null) =>
  value ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(value)) : "—";

export default function AdminUserDetail() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({
    queryKey: ["admin", "user", id],
    enabled: !!id,
    queryFn: async () => (await api<UserDetail>("GET", `/admin/users/${id}`, undefined, { tenant: false })).data,
  });

  if (query.isLoading) return <Spinner label="Chargement du compte commerçant..." />;
  if (query.isError || !query.data) {
    return (
      <Card title="Compte introuvable">
        <p className="text-sm text-red-700">{errMsg(query.error)}</p>
        <Link to="/admin/users" className="mt-4 inline-block text-sm font-semibold text-emerald-700">
          ← Retour aux comptes commerçants
        </Link>
      </Card>
    );
  }

  const user = query.data;
  return (
    <div className="space-y-6">
      <div>
        <Link to="/admin/users" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900">
          <ChevronLeft className="size-4" /> Retour aux comptes commerçants
        </Link>
        <PageHeader title={user.fullName} subtitle="Dossier du compte commerçant · Consultation seule" />
      </div>

      <Card title="Compte et coordonnées">
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">E-mail</dt><dd className="font-medium">{user.email}</dd></div>
          <div><dt className="text-slate-500">Téléphone</dt><dd className="font-medium">{user.phone || "Non renseigné"}</dd></div>
          <div><dt className="text-slate-500">Statut</dt><dd className="font-medium">{user.isActive ? "Actif" : "Bloqué"}</dd></div>
          <div><dt className="text-slate-500">Rôle plateforme</dt><dd className="font-medium">{user.isPlatformAdmin ? "Super Admin" : "Commerçant"}</dd></div>
          <div><dt className="text-slate-500">Inscrit le</dt><dd className="font-medium">{date(user.createdAt)}</dd></div>
          <div><dt className="text-slate-500">Dernière connexion</dt><dd className="font-medium">{date(user.lastLoginAt)}</dd></div>
        </dl>
      </Card>

      <Card title={`Boutiques et abonnements (${user.businesses.length})`}>
        {user.businesses.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">Ce compte n'est membre d'aucune boutique.</p>
        ) : (
          <div className="space-y-4">
            {user.businesses.map((business) => (
              <div key={business.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{business.name || "Boutique indisponible"}</p>
                    <p className="text-xs text-slate-500">Rôle : {business.role} · Devise : {business.currency || "—"}</p>
                  </div>
                  <Link to={`/admin/businesses/${business.id}`} className="text-xs font-semibold text-emerald-700 hover:underline">
                    Consulter la boutique
                  </Link>
                </div>
                <dl className="mt-3 grid gap-x-8 gap-y-2 text-xs sm:grid-cols-2">
                  <div><dt className="text-slate-500">E-mail boutique</dt><dd>{business.email || "—"}</dd></div>
                  <div><dt className="text-slate-500">Téléphone boutique</dt><dd>{business.phone || "—"}</dd></div>
                  <div><dt className="text-slate-500">Adresse</dt><dd>{business.address || "—"}</dd></div>
                  <div><dt className="text-slate-500">Membre depuis</dt><dd>{date(business.memberSince)}</dd></div>
                  <div><dt className="text-slate-500">Statut abonnement</dt><dd>{business.subscription?.manualSuspended ? "Suspendu" : business.subscription?.status || "Aucun"}</dd></div>
                  {business.subscription?.status === "trial" && (
                    <div><dt className="text-slate-500">Fin de l'essai en cours</dt><dd>{date(business.subscription.trialEndsAt)}</dd></div>
                  )}
                  {business.subscription?.status === "active" && (
                    <>
                      <div><dt className="text-slate-500">Mois couverts</dt><dd>{business.subscription.coveredMonths ?? 1}</dd></div>
                      <div><dt className="text-slate-500">Mois restants (estimation)</dt><dd>{business.subscription.remainingMonths ?? 1}</dd></div>
                      <div><dt className="text-slate-500">Fin de période</dt><dd>{date(business.subscription.currentPeriodEndsAt)}</dd></div>
                    </>
                  )}
                  {business.subscription?.status === "expired" && (
                    <div><dt className="text-slate-500">Fin de l'accès</dt><dd>{business.subscription.currentPeriodEndsAt ? date(business.subscription.currentPeriodEndsAt) : "Accès expiré"}</dd></div>
                  )}
                </dl>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
