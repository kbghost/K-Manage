import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "../../components/icons";
import { api } from "../../lib/api";
import { Button, Card, Input, PageHeader, Spinner, Textarea, errMsg } from "../../components/ui";

interface PlatformConfig {
  trialDays: number;
  monthlyPrice: number;
  manualPaymentEnabled: boolean;
  paymentInstructions: string;
  mtnMomoNumber: string;
  moovMoneyNumber: string;
  celtiisNumber: string;
  supportPhone: string;
  supportEmail: string;
}

export default function AdminConfig() {
  const qc = useQueryClient();
  const [form, setForm] = useState<PlatformConfig | null>(null);
  const [saved, setSaved] = useState(false);

  const cfgQ = useQuery({
    queryKey: ["admin", "config"],
    queryFn: async () => (await api<PlatformConfig>("GET", "/admin/config", undefined, { tenant: false })).data,
  });

  useEffect(() => {
    if (cfgQ.data && !form) setForm(cfgQ.data);
  }, [cfgQ.data, form]);

  const save = useMutation({
    mutationFn: async (body: PlatformConfig) =>
      (await api<PlatformConfig>("PATCH", "/admin/config", body, { tenant: false })).data,
    onSuccess: async (data) => {
      setForm(data);
      setSaved(true);
      await qc.invalidateQueries({ queryKey: ["admin", "config"] });
    },
  });

  if (cfgQ.isLoading || !form) return <Spinner label="Chargement de la configuration..." />;
  if (cfgQ.isError) return <p className="text-sm text-red-700">{errMsg(cfgQ.error)}</p>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configuration de la plateforme"
        subtitle="Durée d'essai gratuit, tarif mensuel et coordonnées de paiement manuel"
      />

      <Card>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            setSaved(false);
            save.mutate(form);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Durée de l'essai gratuit (jours)"
              type="number"
              min={1}
              max={90}
              value={form.trialDays}
              onChange={(e) => setForm({ ...form, trialDays: Number(e.target.value) || 21 })}
            />
            <Input
              label="Tarif mensuel (FCFA)"
              type="number"
              min={500}
              step={100}
              value={form.monthlyPrice}
              onChange={(e) => setForm({ ...form, monthlyPrice: Number(e.target.value) || 7000 })}
            />
          </div>

          <div className="flex items-center gap-2.5">
            <input
              id="manual-enabled"
              type="checkbox"
              checked={form.manualPaymentEnabled}
              onChange={(e) => setForm({ ...form, manualPaymentEnabled: e.target.checked })}
              className="size-4 rounded border-slate-300 text-emerald-600"
            />
            <label htmlFor="manual-enabled" className="text-sm font-medium text-slate-800">
              Activer les demandes de paiement manuel par les commerçants
            </label>
          </div>

          <Textarea
            label="Instructions affichées sur la page Abonnement"
            value={form.paymentInstructions}
            onChange={(e) => setForm({ ...form, paymentInstructions: e.target.value })}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Numéro MTN MoMo"
              value={form.mtnMomoNumber}
              onChange={(e) => setForm({ ...form, mtnMomoNumber: e.target.value })}
              placeholder="+229 97 00 00 00"
            />
            <Input
              label="Numéro Moov Money"
              value={form.moovMoneyNumber}
              onChange={(e) => setForm({ ...form, moovMoneyNumber: e.target.value })}
              placeholder="+229 95 00 00 00"
            />
            <Input
              label="Numéro Celtiis Cash"
              value={form.celtiisNumber}
              onChange={(e) => setForm({ ...form, celtiisNumber: e.target.value })}
              placeholder="+229 40 00 00 00"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Téléphone support / WhatsApp"
              value={form.supportPhone}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
              placeholder="+229 ..."
            />
            <Input
              label="E-mail support"
              type="email"
              value={form.supportEmail}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
              placeholder="support@k-manage.com"
            />
          </div>

          {save.error && <p className="text-sm text-red-700">{errMsg(save.error)}</p>}
          {saved && (
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="size-4" /> Configuration enregistrée.
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending}>
              Enregistrer la configuration
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
