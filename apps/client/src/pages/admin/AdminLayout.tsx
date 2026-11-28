import { useState } from "react";
import { Navigate, NavLink, Outlet } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Store,
  Users,
  X,
} from "../../components/icons";
import { useAuth } from "../../lib/auth";
import { cx, Spinner } from "../../components/ui";

const ADMIN_NAV = [
  { to: "/admin", label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: "/admin/payments", label: "Paiements manuels", icon: CreditCard },
  { to: "/admin/businesses", label: "Boutiques", icon: Store },
  { to: "/admin/users", label: "Comptes commerçants", icon: Users },
  { to: "/admin/customers", label: "Clients des boutiques", icon: Users },
  { to: "/admin/config", label: "Configuration", icon: Settings },
];

export default function AdminLayout() {
  const { user, loading, businesses, signOut } = useAuth();
  const [drawer, setDrawer] = useState(false);

  if (loading) return <Spinner label="Vérification des droits administrateur..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.isPlatformAdmin) return <Navigate to="/" replace />;

  const navContent = (onPick?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-700/30">
          <ShieldCheck className="size-6" />
        </div>
        <div>
          <p className="text-base font-bold text-white leading-tight">K-Manage Admin</p>
          <p className="text-[11px] text-slate-400">Super Administration</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {ADMIN_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onPick}
            className={({ isActive }) =>
              cx(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white",
              )
            }
          >
            <item.icon className="size-5 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-2">
        {businesses.length > 0 && (
          <NavLink
            to="/"
            className="flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition"
          >
            <span className="flex items-center gap-2">
              <ChevronLeft className="size-4" /> Retour à ma boutique
            </span>
            <ArrowRight className="size-3.5 opacity-60" />
          </NavLink>
        )}
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/10 transition"
        >
          <LogOut className="size-4" /> Se déconnecter
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 shrink-0 bg-slate-950 lg:block">{navContent()}</aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <div className="relative h-full w-72 bg-slate-950 shadow-2xl">
            <button
              onClick={() => setDrawer(false)}
              aria-label="Fermer"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            >
              <X className="size-5" />
            </button>
            {navContent(() => setDrawer(false))}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawer(true)}
              aria-label="Menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
              <ShieldCheck className="size-3.5" /> Espace Super Admin
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Connecté : <strong className="text-slate-800">{user.email}</strong>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
