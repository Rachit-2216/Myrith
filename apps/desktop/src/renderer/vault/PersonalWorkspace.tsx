import { Button, EmptyState, PageHeader } from "../components/ui";
import { useOptionalVault } from "./Vault";
export function PersonalWorkspace({ title, home = false }: { title: string; home?: boolean }) {
  const vault = useOptionalVault();
  return <div className="page-shell vault-empty"><PageHeader title={home ? `Welcome, ${vault?.status?.profile?.label ?? "to your workspace"}` : title} description={home ? "Your personal vault is unlocked on this computer." : "Your private workspace is ready for the next stage."} /><EmptyState title={home ? "A clear beginning" : `No ${title.toLowerCase()} records yet`} description="Financial accounts, transactions and analysis are not available in this build. Your personal workspace contains no demonstration balances or fictional records." action={<Button onClick={() => void vault?.run(api => api.selectWorkspace("demo"))}>Explore with fictional demo data</Button>} /><p className="muted small-copy">Private financial context is denied to external providers by default. No bank or AI provider is connected.</p></div>;
}
