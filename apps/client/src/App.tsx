import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./lib/auth";
import { api } from "./lib/api";
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from "./pages/AuthPages";
import { EmptyState, Skeleton } from "./components/ui";
import { ClipboardList, Loader2, ShieldAlert } from "./components/icons";

const AppShell = lazy(() => import("./layouts/AppShell"));
const Landing = lazy(() => import("./pages/Landing"));
const Onboarding = lazy(() => import("./pages/Onboarding"));

const Billing = lazy(() => import("./pages/Billing"));

export const routePrefetch: Record<string, () => Promise<unknown>> = {
  "/": () => import("./pages/Dashboard"),
  "/pos": () => import("./pages/Pos"),
  "/products": () => import("./pages/Products"),
  "/stock": () => import("./pages/Stock"),
  "/sales": () => import("./pages/Sales"),
  "/customers": () => import("./pages/Customers"),
  "/suppliers": () => import("./pages/Suppliers"),
  "/purchases": () => import("./pages/Purchases"),
  "/expenses": () => import("./pages/Expenses"),
  "/cash": () => import("./pages/Cash"),
  "/reports": () => import("./pages/Reports"),
  "/members": () => import("./pages/Members"),
  "/settings": () => import("./pages/Settings"),
  "/audit": () => import("./pages/Audit"),
  "/profile": () => import("./pages/Profile"),
  "/billing": () => import("./pages/Billing"),
  "/admin": () => Promise.all([import("./pages/admin/AdminLayout"), import("./pages/admin/AdminDashboard")]),
  "/admin/payments": () => import("./pages/admin/AdminPayments"),
  "/admin/businesses": () => import("./pages/admin/AdminBusinesses"),
  "/admin/users": () => import("./pages/admin/AdminUsers"),
  "/admin/customers": () => import("./pages/admin/AdminCustomers"),
  "/admin/config": () => import("./pages/admin/AdminConfig"),
};

function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="min-h-screen bg-grain p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-lg">
            <ClipboardList className="size-6" />
          </span>
          <span>
            <span className="block text-lg font-semibold text-slate-900">K-Manage</span>
            <span className="block text-xs text-slate-500">Gestion de commerce</span>
          </span>
        </header>
        <section role="status" aria-live="polite" aria-label={label} className="mt-10">
          <div className="mb-4 flex items-center gap-3 text-sm font-medium text-slate-600">
            <Loader2 className="size-5 animate-spin text-brand-700" aria-hidden="true" />
            <span>{label}</span>
          </div>
          <div aria-hidden="true" className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:col-span-3">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="mt-4 h-32 w-full rounded-xl" />
            </div>
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="mt-4 h-8 w-1/2" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function RoutePrefetcher() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    if (!user) return;
    const path = pathname.startsWith("/admin") ? "/admin" : pathname;
    if (path !== "/admin") void import("./layouts/AppShell");
    void routePrefetch[path]?.();
  }, [user, pathname]);
  return null;
}

const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminPayments = lazy(() => import("./pages/admin/AdminPayments"));
const AdminBusinesses = lazy(() => import("./pages/admin/AdminBusinesses"));
const AdminBusinessDetail = lazy(() => import("./pages/admin/AdminBusinessDetail"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminUserDetail = lazy(() => import("./pages/admin/AdminUserDetail"));
const AdminCustomers = lazy(() => import("./pages/admin/AdminCustomers"));
const AdminCustomerDetail = lazy(() => import("./pages/admin/AdminCustomerDetail"));
const AdminConfig = lazy(() => import("./pages/admin/AdminConfig"));

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Pos = lazy(() => import("./pages/Pos"));
const Products = lazy(() => import("./pages/Products"));
const Stock = lazy(() => import("./pages/Stock"));
const Sales = lazy(() => import("./pages/Sales"));
const Customers = lazy(() => import("./pages/Customers"));
const Suppliers = lazy(() => import("./pages/Suppliers"));
const Purchases = lazy(() => import("./pages/Purchases"));
const Expenses = lazy(() => import("./pages/Expenses"));
const Cash = lazy(() => import("./pages/Cash"));
const Reports = lazy(() => import("./pages/Reports"));
const Members = lazy(() => import("./pages/Members"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const Audit = lazy(() => import("./pages/Audit"));
const Profile = lazy(() => import("./pages/Profile"));

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth(); const loc = useLocation();
  if (loading) return <LoadingScreen label="Préparation de votre espace..." />;
  if (!user) return loc.pathname === "/" ? <Landing /> : <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}
function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Vérification de votre session..." />;
  return user ? <Navigate to={user.isPlatformAdmin ? "/admin" : "/"} replace /> : <>{children}</>;
}
export function Guard({ perm, children }: { perm: string; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(perm)) return <EmptyState icon={ShieldAlert} title="Acces non autorise" text="Votre role ne permet pas d'ouvrir cette page. Contactez le proprietaire du commerce si besoin." />;
  return <>{children}</>;
}
function Home() {
  const { can } = useAuth();
  if (can("reports.read")) return <Dashboard />;
  return <Navigate to={can("sales.create") ? "/pos" : can("products.read") ? "/products" : "/profile"} replace />;
}
function Gate() {
  const { user, businesses, business, businessLoading, activeId } = useAuth();
  const location = useLocation();
  const billing = useQuery({
    queryKey: ["billing", activeId],
    enabled: !!user && !!activeId,
    queryFn: async () => (await api<{ access: boolean }>("GET", "/billing/current")).data,
  });
  if (!user) return <Navigate to="/login" replace />;
  if (businessLoading) return <LoadingScreen label="Chargement de votre boutique..." />;
  if (businesses.length === 0) {
    if (user.isPlatformAdmin) return <Navigate to="/admin" replace />;
    return <div className="min-h-full p-4"><Onboarding /></div>;
  }
  if (!business) return <LoadingScreen label="Ouverture de votre boutique..." />;
  if (billing.isLoading) return <LoadingScreen label="Vérification de votre abonnement..." />;
  if (billing.isError || !billing.data) return <EmptyState title="Abonnement indisponible" text="Impossible de vérifier l’accès à cette boutique. Vérifiez votre connexion puis rechargez la page." action={<button className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white" onClick={() => void billing.refetch()}>Réessayer</button>} />;
  if (!billing.data.access && location.pathname !== "/billing") return <Navigate to="/billing" replace />;
  return <AppShell />;
}

export default function App() {
  const P = (perm: string, el: ReactNode) => <Guard perm={perm}>{el}</Guard>;
  return (
    <>
      <RoutePrefetcher />
      <Suspense fallback={<LoadingScreen label="Chargement de la page..." />}>
        <Routes>
          <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/welcome" element={<Landing />} />
          <Route path="/details" element={<Landing defaultSection="details" />} />
          <Route path="/tarifs" element={<Landing defaultSection="tarifs" />} />
          <Route path="/admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
            <Route index element={<AdminDashboard />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="businesses" element={<AdminBusinesses />} />
            <Route path="businesses/:id" element={<AdminBusinessDetail />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="users/:id" element={<AdminUserDetail />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="customers/:id" element={<AdminCustomerDetail />} />
            <Route path="config" element={<AdminConfig />} />
          </Route>
          <Route element={<RequireAuth><Gate /></RequireAuth>}>
            <Route index element={<Home />} />
            <Route path="billing" element={<Billing />} />
            <Route path="pos" element={P("sales.create", <Pos />)} />
            <Route path="products" element={P("products.read", <Products />)} />
            <Route path="stock" element={P("stock.read", <Stock />)} />
            <Route path="sales" element={P("sales.read", <Sales />)} />
            <Route path="customers" element={P("customers.read", <Customers />)} />
            <Route path="suppliers" element={P("suppliers.read", <Suppliers />)} />
            <Route path="purchases" element={P("purchases.read", <Purchases />)} />
            <Route path="expenses" element={P("expenses.read", <Expenses />)} />
            <Route path="cash" element={P("cash.manage", <Cash />)} />
            <Route path="reports" element={P("reports.read", <Reports />)} />
            <Route path="members" element={P("members.manage", <Members />)} />
            <Route path="audit" element={P("audit.read", <Audit />)} />
            <Route path="settings" element={P("settings.update", <SettingsPage />)} />
            <Route path="profile" element={<Profile />} />
            <Route path="*" element={<EmptyState title="Page introuvable" />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
