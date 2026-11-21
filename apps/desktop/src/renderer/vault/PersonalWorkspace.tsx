import { Link } from "react-router-dom";
import { Button, EmptyState, PageHeader } from "../components/ui";
import { useOptionalVault } from "./Vault";
export function PersonalWorkspace({
  title,
  home = false,
}: {
  title: string;
  home?: boolean;
}) {
  const vault = useOptionalVault();
  return (
    <div className="page-shell vault-empty">
      <PageHeader
        title={
          home
            ? `Welcome, ${vault?.status?.profile?.label ?? "to your workspace"}`
            : title
        }
        description={
          home
            ? "Your personal vault is unlocked on this computer."
            : "Your Banking records are available in Banking."
        }
      />
      <EmptyState
        title={
          home ? "A clear beginning" : `No ${title.toLowerCase()} records yet`
        }
        description={
          home
            ? "Record your own accounts, balances and deposits in Banking. Your personal vault contains no demonstration balances."
            : "This workspace does not have its own financial workflows yet. Your bank accounts and deposits remain available in Banking."
        }
        action={
          <>
            <Link className="button button-primary" to="/banking">
              Open Banking
            </Link>
            <Button
              onClick={() =>
                void vault?.run((api) => api.selectWorkspace("demo"))
              }
            >
              Explore with fictional demo data
            </Button>
          </>
        }
      />
      <p className="muted small-copy">
        Private financial context is denied to external providers by default. No
        bank or AI provider is connected.
      </p>
    </div>
  );
}
