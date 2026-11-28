import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Store,
  TrendingUp,
  Users,
} from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, PageHeader, Spinner, errMsg } from "../../components/ui";

interface AdminStats {
  users: number;
  businesses: number;
  memberships: number;
  pendingPayments: number;
  paidPayments: number;
  totalRevenue: number;
  subscriptions: {
    trial: number;
    active: number;
    expired: number;
    suspended: number;
  };
}

const money = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;

export default function AdminDashboard() {
  const statsQ = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => (await api<AdminStats>("GET", "/admin/stats", undefined, { tenant: false })).data,
  });

  if (statsQ.isLoading) return <Spinner label="Chargement des statistiques plateforme..." />;
  if (statsQ.isError || !statsQ.data) {
    return (
      <Card title="Vue d'ensemble">
        <p className="text-sm text-red-700">{errMsg(statsQ.error)}</p>
        <Button className="mt-3" variant="secondary" onClick={() => void statsQ.refetch()}>
          Réessayer
        </Button>
      </Card>
    );
  }

  const s = statsQ.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vue d'ensemble plateforme"
        subtitle="Pilotage global des inscriptions, abonnements et validations manuelles"
      />

      {s.pendingPayments > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-amber-200 text-amber-900">
              <AlertTriangle className="size-5" />
            </span>
            <div>
              <p className="font-bold">
                {s.pendingPayments} demande(s) de paiement en attente de validation
              </p>
              <p className="text-xs text-amber-800">
                Vérifiez les références Mobile Money puis activez les abonnements correspondants.
              </p>
            </div>
          </div>
          <Link to="/admin/payments">
            <Button>
              Valider les paiements <ArrowRight className="size-4" />
            </Button>
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Utilisateurs</span>
            <Users className="size-5 text-brand-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 tabular-nums">{s.users}</p>
          <p className="mt-1 text-xs text-slate-500">{s.memberships} adhésions actives</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Boutiques</span>
            <Store className="size-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 tabular-nums">{s.businesses}</p>
          <p className="mt-1 text-xs text-slate-500">
            {s.subscriptions.active} actives · {s.subscriptions.trial} en essai
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">En attente</span>
            <CreditCard className="size-5 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-amber-700 tabular-nums">{s.pendingPayments}</p>
          <p className="mt-1 text-xs text-slate-500">Demandes de paiement manuel</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Revenus validés</span>
            <TrendingUp className="size-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700 tabular-nums">{money(s.totalRevenue)}</p>
          <p className="mt-1 text-xs text-slate-500">{s.paidPayments} paiement(s) validé(s)</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Répartition des abonnements">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="size-4" /> Actifs
              </div>
              <p className="mt-1 text-2xl font-extrabold text-emerald-950">{s.subscriptions.active}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 font-semibold text-amber-800">
                <CalendarCheck className="size-4" /> En essai (21j)
              </div>
              <p className="mt-1 text-2xl font-extrabold text-amber-950">{s.subscriptions.trial}</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="font-semibold text-red-800">Expirés</p>
              <p className="mt-1 text-2xl font-extrabold text-red-950">{s.subscriptions.expired}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-4">
              <p className="font-semibold text-slate-700">Suspendus</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{s.subscriptions.suspended}</p>
            </div>
          </div>
        </Card>

        <Card title="Actions rapides">
          <div className="grid gap-3">
            <Link
              to="/admin/payments"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50 transition"
            >
              <div>
                <p className="font-semibold text-slate-900">Gérer les paiements manuels</p>
                <p className="text-xs text-slate-500">Approuver ou rejeter les demandes Mobile Money</p>
              </div>
              <ArrowRight className="size-4 text-slate-400" />
            </Link>
            <Link
              to="/admin/businesses"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50 transition"
            >
              <div>
                <p className="font-semibold text-slate-900">Voir toutes les boutiques</p>
                <p className="text-xs text-slate-500">Activer, prolonger l'essai ou suspendre un compte</p>
              </div>
              <ArrowRight className="size-4 text-slate-400" />
            </Link>
            <Link
              to="/admin/config"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50 transition"
            >
              <div>
                <p className="font-semibold text-slate-900">Paramètres de la plateforme</p>
                <p className="text-xs text-slate-500">Durée d'essai, tarif mensuel, numéros Mobile Money</p>
              </div>
              <ArrowRight className="size-4 text-slate-400" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
