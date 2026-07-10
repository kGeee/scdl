import SettingsForm from "../_components/SettingsForm";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-neutral-400 mt-1">
          Stored in <code className="text-neutral-300">~/.scdl/config.json</code>. Restart the dev
          server after changing binary paths.
        </p>
      </div>
      <SettingsForm />
    </div>
  );
}
