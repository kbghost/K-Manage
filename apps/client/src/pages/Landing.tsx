import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Menu,
  Package,
  Printer,
  Receipt,
  ScanLine,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  Wallet,
  X,
} from "../components/icons";
import { Button, Modal } from "../components/ui";

type TabId = "pos" | "stock" | "credits" | "reports";

const PREVIEW_TABS: { id: TabId; label: string; caption: string }[] = [
  { id: "pos", label: "Caisse & Ventes", caption: "Encaissement rapide en FCFA, espèces ou Mobile Money, avec ticket 58/80mm." },
  { id: "stock", label: "Stocks & Alertes", caption: "Quantités exactes en rayon et alertes automatiques avant la rupture." },
  { id: "credits", label: "Crédits clients", caption: "Suivi des dettes, acomptes et historiques sans carnet papier égaré." },
  { id: "reports", label: "Bénéfice & Rapports", caption: "Chiffre d'affaires, dépenses et marge brute calculés automatiquement." },
];

const PROBLEMS = [
  {
    title: "Des ruptures de stock découvertes trop tard",
    text: "Un client demande un article phare, mais le rayon est vide sans que personne n'ait prévenu à temps.",
  },
  {
    title: "Des carnets de dettes difficiles à suivre",
    text: "Entre les acomptes notés sur papier et les oublis, il devient compliqué de savoir exactement qui doit combien.",
  },
  {
    title: "Aucune visibilité sur le vrai bénéfice",
    text: "La caisse semble pleine le soir, mais après les achats fournisseurs et les dépenses, le gain réel reste flou.",
  },
  {
    title: "Des erreurs de caisse en fin de journée",
    text: "Sans suivi structuré des ouvertures, fermetures et encaissements par employé, les écarts s'accumulent.",
  },
];

const FAQS = [
  {
    q: "Puis-je utiliser K-Manage sur mon téléphone et sur ordinateur ?",
    a: "Oui. K-Manage fonctionne directement dans votre navigateur sur smartphone Android, iPhone, tablette et ordinateur, sans installation complexe.",
  },
  {
    q: "Comment fonctionne l'essai gratuit de 21 jours ?",
    a: "Dès que vous créez votre boutique, vous profitez de 21 jours d'essai gratuit avec accès à toutes les fonctionnalités. Aucune carte bancaire n'est demandée.",
  },
  {
    q: "Que se passe-t-il après l'essai gratuit ?",
    a: "L'abonnement est de 7 000 FCFA / mois par boutique. Après les 21 jours, l'accès est bloqué jusqu'au règlement par Mobile Money (MTN MoMo, Moov Money, Celtiis) et validation par l'administrateur.",
  },
  {
    q: "Mes employés peuvent-ils utiliser l'application sans voir mes bénéfices ?",
    a: "Oui. Vous attribuez à chaque employé un rôle précis (Gérant, Caissier, Magasinier). Un caissier peut vendre sans accéder aux prix d'achat ni aux rapports financiers.",
  },
];

function PreviewPos() {
  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
            <ShoppingCart className="size-4" />
          </span>
          <span className="font-semibold text-slate-800">Point de vente — Comptoir</span>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
          Caisse ouverte · 25 000 F
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
          <p className="text-[11px] font-semibold text-slate-600">Panier en cours (3 articles)</p>
          <div className="space-y-1.5 text-slate-700">
            <div className="flex justify-between"><span>Riz parfumé 25 kg × 1</span><span className="font-semibold tabular-nums">19 500 F</span></div>
            <div className="flex justify-between"><span>Huile végétale 5 L × 1</span><span className="font-semibold tabular-nums">6 800 F</span></div>
            <div className="flex justify-between"><span>Sucre paquet × 1</span><span className="font-semibold tabular-nums">1 200 F</span></div>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
            <span>Total net</span>
            <span className="text-emerald-700 tabular-nums">27 500 FCFA</span>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 flex flex-col justify-between gap-2">
          <div>
            <p className="font-semibold text-emerald-950">Règlement & Ticket</p>
            <p className="mt-1 text-[11px] text-emerald-800">Espèces, Mobile Money ou crédit client enregistré automatiquement.</p>
          </div>
          <div className="rounded-lg bg-white p-2.5 border border-emerald-100 flex items-center justify-between">
            <span className="text-[11px] text-slate-600">Ticket #V-000142</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <Printer className="size-3.5" /> 58 / 80 mm
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewStock() {
  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-amber-50 text-amber-700">
            <Package className="size-4" />
          </span>
          <span className="font-semibold text-slate-800">État des stocks en rayon</span>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">Suivi temps réel</span>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
          <div>
            <p className="font-semibold text-slate-800">Lait en poudre 400 g</p>
            <p className="text-[11px] text-slate-500">SKU : LAIT-400 · Seuil : 10</p>
          </div>
          <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">38 boîtes</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5">
          <div>
            <p className="font-semibold text-slate-900">Savon de ménage (carton)</p>
            <p className="text-[11px] text-amber-800">Stock faible · Seuil d'alerte : 5</p>
          </div>
          <span className="rounded-md bg-amber-200 px-2 py-0.5 font-semibold text-amber-900">3 cartons</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
          <div>
            <p className="font-semibold text-slate-800">Spaghetti 500 g</p>
            <p className="text-[11px] text-slate-500">SKU : SPAG-500 · 450 F / u</p>
          </div>
          <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">120 paquets</span>
        </div>
      </div>
    </div>
  );
}

function PreviewCredits() {
  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
            <Users className="size-4" />
          </span>
          <span className="font-semibold text-slate-800">Clients & Créances</span>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">Acomptes tracés</span>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
          <div>
            <p className="font-semibold text-slate-800">Mme Adanho Claire</p>
            <p className="text-[11px] text-slate-500">Acompte reçu : 10 000 F</p>
          </div>
          <span className="rounded-md bg-red-100 px-2 py-0.5 font-semibold text-red-800 tabular-nums">Reste : 15 000 F</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
          <div>
            <p className="font-semibold text-slate-800">M. Tossou Jean</p>
            <p className="text-[11px] text-slate-500">12 achats enregistrés</p>
          </div>
          <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">Soldé (0 F)</span>
        </div>
      </div>
    </div>
  );
}

function PreviewReports() {
  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
            <BarChart3 className="size-4" />
          </span>
          <span className="font-semibold text-slate-800">Synthèse financière</span>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">Exports CSV / Excel / PDF</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <p className="text-[11px] text-slate-500">Ventes nettes</p>
          <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">1 570 000 F</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <p className="text-[11px] text-emerald-800">Marge brute estimée</p>
          <p className="mt-1 text-base font-bold text-emerald-800 tabular-nums">385 000 F</p>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex items-center justify-between">
        <span className="text-slate-600">Dépenses & achats déduits</span>
        <span className="font-semibold text-slate-900">Bilan clair par période</span>
      </div>
    </div>
  );
}

const PREVIEW_COMPONENT: Record<TabId, () => ReactNode> = {
  pos: PreviewPos,
  stock: PreviewStock,
  credits: PreviewCredits,
  reports: PreviewReports,
};

export default function Landing({ defaultSection }: { defaultSection?: "details" | "tarifs" }) {
  const [tab, setTab] = useState<TabId>("pos");
  const [detailsOpen, setDetailsOpen] = useState(defaultSection === "details");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const location = useLocation();

  useEffect(() => {
    if (location.hash === "#details" || defaultSection === "details") {
      setDetailsOpen(true);
    }
  }, [location.hash, defaultSection]);

  const activeTab = PREVIEW_TABS.find((t) => t.id === tab) ?? PREVIEW_TABS[0]!;
  const Preview = PREVIEW_COMPONENT[tab];

  return (
    <div id="accueil" className="min-h-full bg-white text-slate-800 antialiased selection:bg-emerald-100 selection:text-emerald-900">
      {/* Barre d'annonce sobre */}
      <div className="bg-emerald-900 px-4 py-2 text-center text-xs text-emerald-50">
        <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 flex-wrap">
          <span className="font-semibold">21 jours d’essai offert sans carte bancaire</span>
          <span className="hidden sm:inline text-emerald-300">·</span>
          <span className="hidden sm:inline text-emerald-100">Tarif unique et transparent via FedaPay</span>
          <Link to="/register" className="ml-1 font-semibold underline underline-offset-2 hover:text-white">
            Créer ma boutique →
          </Link>
        </div>
      </div>

      {/* En-tête */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="#accueil" className="flex items-center gap-2.5" aria-label="K-Manage, accueil">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <ClipboardList className="size-5" />
            </span>
            <div className="leading-none">
              <span className="text-lg font-bold tracking-tight text-slate-900">K-Manage</span>
              <span className="hidden sm:block text-[11px] font-medium text-slate-500 mt-0.5">Gestion commerciale</span>
            </div>
          </a>

          <nav aria-label="Navigation" className="hidden items-center gap-7 lg:flex">
            <a href="#problemes" className="text-sm font-medium text-slate-600 hover:text-emerald-700 transition-colors">Pourquoi K-Manage</a>
            <a href="#fonctionnalites" className="text-sm font-medium text-slate-600 hover:text-emerald-700 transition-colors">Fonctionnalités</a>
            <a href="#apercu" className="text-sm font-medium text-slate-600 hover:text-emerald-700 transition-colors">Aperçu</a>
            <a href="#tarif" className="text-sm font-medium text-slate-600 hover:text-emerald-700 transition-colors">Tarif</a>
            <a href="#faq" className="text-sm font-medium text-slate-600 hover:text-emerald-700 transition-colors">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors">
              Connexion
            </Link>
            <Link to="/register" className="hidden sm:inline-flex">
              <Button size="sm" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
                Essai gratuit
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-4 lg:hidden">
            <div className="flex flex-col space-y-2 text-sm font-medium">
              <a href="#problemes" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50">Pourquoi K-Manage</a>
              <a href="#fonctionnalites" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50">Fonctionnalités</a>
              <a href="#apercu" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50">Aperçu de l'interface</a>
              <a href="#tarif" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50">Tarif</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50">FAQ</a>
              <div className="pt-2 border-t border-slate-100">
                <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="block">
                  <Button className="w-full">Créer mon compte gratuit</Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Section 1 : Hero */}
        <section className="border-b border-slate-100 bg-slate-50/70 py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Store className="size-3.5" /> Conçu pour les commerçants au Bénin · FCFA (XOF)
              </p>
              <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl leading-[1.15]">
                Tout votre commerce, au même endroit.
              </h1>
              <p className="mt-4 max-w-xl text-base text-slate-600 leading-relaxed sm:text-lg">
                Gérez votre caisse, vos stocks, vos crédits clients, vos achats fournisseurs et vos dépenses depuis un seul outil simple — sur téléphone comme sur ordinateur.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/register">
                  <Button size="lg" className="rounded-xl bg-emerald-700 px-6 font-semibold text-white hover:bg-emerald-800">
                    Démarrer l'essai gratuit <ArrowRight className="size-4" />
                  </Button>
                </Link>
                <button
                  type="button"
                  onClick={() => setDetailsOpen(true)}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Voir tous les détails
                </button>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" /> 21 jours d’essai offert</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" /> Sans carte bancaire</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" /> Multi-employés & rôles</span>
              </div>
            </div>

            {/* Aperçu produit interactif */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:p-5">
              <div className="mb-3 flex flex-wrap gap-1.5 border-b border-slate-100 pb-3" role="tablist" aria-label="Aperçu des modules">
                {PREVIEW_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      tab === t.id ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <Preview />
              <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                Exemple d'interface K-Manage · {activeTab.caption}
              </p>
            </div>
          </div>
        </section>

        {/* Section 2 : Les difficultés du commerçant */}
        <section id="problemes" className="py-14 sm:py-18">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Le quotidien en boutique</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
                Remplacez les cahiers dispersés par des chiffres fiables.
              </h2>
              <p className="mt-2.5 text-sm text-slate-600 sm:text-base">
                Que vous teniez une alimentation à Cotonou, un dépôt à Abomey-Calavi ou une boutique de prêt-à-porter, K-Manage répond aux problèmes concrets du terrain.
              </p>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {PROBLEMS.map((p) => (
                <div key={p.title} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-base font-semibold text-slate-900">{p.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3 : Présentation des fonctionnalités */}
        <section id="fonctionnalites" className="border-y border-slate-100 bg-slate-50/70 py-14 sm:py-18">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Fonctionnalités incluses</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
                Un outil complet, sans complexité inutile.
              </h2>
            </div>

            {/* Deux piliers principaux */}
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                    <ShoppingCart className="size-5" />
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">Point de vente & Caisse</h3>
                </div>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  Encaissez rapidement au comptoir avec recherche instantanée, lecteur de code-barres (caméra ou douchette USB), gestion des remises, paiement fractionné (espèces, Mobile Money, crédit) et impression de reçus thermiques 58 mm ou 80 mm.
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Ouverture et clôture de caisse avec comptage des écarts</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Annulations et remboursements tracés</li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Package className="size-5" />
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">Stocks, Codes-barres & Achats</h3>
                </div>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  Suivez chaque article par catégorie, prix d'achat et prix de vente. Recevez des alertes avant rupture, générez vos étiquettes code-barres, importez votre catalogue Excel/CSV et enregistrez vos réceptions fournisseurs.
                </p>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Historique complet des mouvements de stock</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Suivi des dettes fournisseurs</li>
                </ul>
              </div>
            </div>

            {/* Modules complémentaires */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <Users className="size-5 text-emerald-700" />
                <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Clients & Crédits</h3>
                <p className="mt-1 text-xs text-slate-600">Fiches clients, ventes à crédit, acomptes et reçus de versement.</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <Wallet className="size-5 text-emerald-700" />
                <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Dépenses & Marges</h3>
                <p className="mt-1 text-xs text-slate-600">Loyer, électricité, transport et calcul de la marge brute.</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <BarChart3 className="size-5 text-emerald-700" />
                <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Rapports & Exports</h3>
                <p className="mt-1 text-xs text-slate-600">Tableaux de bord clairs et exports CSV, Excel et PDF.</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <ShieldCheck className="size-5 text-emerald-700" />
                <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Employés & Audit</h3>
                <p className="mt-1 text-xs text-slate-600">Rôles (Gérant, Caissier, Magasinier) et journal des actions.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4 : Démonstration & Bénéfices concrets */}
        <section id="apercu" className="py-14 sm:py-18">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Organisation & Clarté</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
                Sachez où va votre argent, chaque jour.
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed sm:text-base">
                K-Manage ne vous promet pas de miracles : il vous donne une comptabilité commerciale propre pour prendre de meilleures décisions.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <ScanLine className="mt-0.5 size-5 shrink-0 text-emerald-700" />
                  <span><b>Gain de temps au comptoir :</b> encaissez en quelques secondes grâce aux articles favoris et au scan de code-barres.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Receipt className="mt-0.5 size-5 shrink-0 text-emerald-700" />
                  <span><b>Moins d'oublis sur les crédits :</b> chaque dette client et chaque remboursement partiel sont horodatés.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CreditCard className="mt-0.5 size-5 shrink-0 text-emerald-700" />
                  <span><b>Multi-boutiques :</b> gérez un ou plusieurs points de vente depuis le même compte, avec des données strictement séparées.</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Exemple de bilan journalier</p>
              <p className="mt-1 text-sm text-slate-300">Ce que vous voyez dès l'ouverture du tableau de bord :</p>
              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-white/10 p-3.5">
                  <p className="text-slate-300">Ventes du jour</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">142 500 FCFA</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5">
                  <p className="text-slate-300">Argent encaissé</p>
                  <p className="mt-1 text-lg font-bold text-emerald-300 tabular-nums">127 500 FCFA</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5">
                  <p className="text-slate-300">Crédits à récupérer</p>
                  <p className="mt-1 text-lg font-bold text-amber-300 tabular-nums">48 500 FCFA</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5">
                  <p className="text-slate-300">Alertes stock</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">2 articles</p>
                </div>
              </div>
              <p className="mt-4 text-[11px] text-slate-400">Données d'illustration pour montrer l'organisation de l'écran.</p>
            </div>
          </div>
        </section>

        {/* Section 5 : Tarif unique et transparent */}
        <section id="tarif" className="border-y border-slate-100 bg-slate-50/70 py-14 sm:py-18">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Tarification simple</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Un seul tarif, toutes les fonctionnalités incluses.</h2>
            <p className="mt-2 text-sm text-slate-600">Pas de frais cachés, pas de limitation artificielle sur le nombre de produits ou de ventes.</p>

            <div className="mx-auto mt-8 max-w-lg rounded-2xl border border-emerald-200 bg-white p-6 text-left shadow-sm sm:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-5">
                <div>
                  <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    21 jours d’essai gratuit
                  </span>
                  <h3 className="mt-2 text-xl font-bold text-slate-900">Abonnement Boutique</h3>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-bold text-slate-900 tabular-nums">7 000 <span className="text-base font-semibold text-slate-600">FCFA / mois</span></p>
                </div>
              </div>

              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Articles, ventes et clients illimités</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Point de vente, codes-barres et reçus thermiques</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Gestion des employés et permissions</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-600 shrink-0" /> Paiement manuel sécurisé via FedaPay (Mobile Money / Carte)</li>
              </ul>

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <Link to="/register" className="flex-1">
                  <Button size="lg" className="w-full rounded-xl bg-emerald-700 font-semibold text-white hover:bg-emerald-800">
                    Commencer gratuitement
                  </Button>
                </Link>
                <Button variant="secondary" size="lg" onClick={() => setDetailsOpen(true)} className="rounded-xl">
                  Comparer en détail
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6 : FAQ & Appel à l'action */}
        <section id="faq" className="py-14 sm:py-18">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">Questions fréquentes</h2>
            <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {FAQS.map((item, idx) => {
                const open = faqOpen === idx;
                return (
                  <div key={item.q} className="p-5">
                    <button
                      type="button"
                      onClick={() => setFaqOpen(open ? null : idx)}
                      aria-expanded={open}
                      className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 sm:text-base"
                    >
                      <span>{item.q}</span>
                      <span className="text-emerald-700 font-bold">{open ? "−" : "+"}</span>
                    </button>
                    {open && <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{item.a}</p>}
                  </div>
                );
              })}
            </div>

            <div className="mt-12 rounded-2xl bg-emerald-800 p-6 text-center text-white sm:p-10">
              <h2 className="text-2xl font-bold sm:text-3xl">Prêt à structurer votre boutique ?</h2>
              <p className="mx-auto mt-2.5 max-w-xl text-sm text-emerald-100 sm:text-base">
                Créez votre compte en quelques secondes et testez K-Manage gratuitement pendant 21 jours.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link to="/register">
                  <Button size="lg" className="rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 font-bold">
                    Créer mon compte gratuit <ArrowRight className="size-4" />
                  </Button>
                </Link>
                <Link to="/login" className="rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors">
                  J'ai déjà un compte
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Section 7 : Footer */}
      <footer className="border-t border-slate-200 bg-slate-950 px-4 py-10 text-slate-300 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-emerald-700 text-white">
              <ClipboardList className="size-4" />
            </span>
            <span className="font-bold text-white">K-Manage</span>
            <span className="text-slate-500">· Gestion commerciale en FCFA (XOF)</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#fonctionnalites" className="hover:text-white">Fonctionnalités</a>
            <a href="#tarif" className="hover:text-white">Tarif</a>
            <Link to="/login" className="text-emerald-400 hover:text-emerald-300">Connexion</Link>
            <Link to="/register" className="text-emerald-400 hover:text-emerald-300">Inscription</Link>
          </div>
          <p className="text-slate-500">© {new Date().getFullYear()} K-Manage</p>
        </div>
      </footer>

      {/* Modale "Tous les détails" */}
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Détails de l’offre K-Manage"
        size="xl"
        footer={
          <div className="flex flex-wrap items-center justify-between w-full gap-3">
            <p className="text-xs text-slate-500">21 jours d’essai gratuit, puis 7 000 FCFA / mois (validation manuelle).</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDetailsOpen(false)}>Fermer</Button>
              <Link to="/register" onClick={() => setDetailsOpen(false)}>
                <Button className="bg-emerald-700 text-white hover:bg-emerald-800 font-semibold">
                  Créer mon compte <ArrowRight className="size-4" />
                </Button>
              </Link>
            </div>
          </div>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 text-xs text-slate-600">
          <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-900">Point de vente & Caisse</h4>
            <p>• Ventes au comptoir, remises, paiements multiples</p>
            <p>• Lecteur code-barres (caméra & douchette USB)</p>
            <p>• Tickets thermiques 58 mm / 80 mm et A4</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-900">Stocks & Fournisseurs</h4>
            <p>• Alertes de seuil et ruptures en temps réel</p>
            <p>• Import/export Excel & CSV, étiquettes code-barres</p>
            <p>• Commandes d'achat et réceptions</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-900">Clients, Crédits & Dépenses</h4>
            <p>• Carnet de dettes clients et règlements partiels</p>
            <p>• Suivi des dépenses et calcul de la marge brute</p>
            <p>• Rapports exportables en CSV, Excel et PDF</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-900">Équipe & Abonnement</h4>
            <p>• Multi-employés (Gérant, Caissier, Magasinier)</p>
            <p>• Journal d'audit des opérations sensibles</p>
            <p>• Paiement manuel via FedaPay (7 000 FCFA / mois)</p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
