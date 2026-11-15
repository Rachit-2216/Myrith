// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VaultApi } from "../../shared/vault-api";
import type { VaultStatus } from "../../shared/vault-types";
import { VaultProvider, useOptionalVault, VaultGate } from "./Vault";
import { validatePassphrase } from "./passphrase";
import { VaultForm } from "./VaultForm";
import { VaultSettings } from "./VaultSettings";
const unlocked: VaultStatus = { state: "UNLOCKED", workspace: "personal", epoch: 1, revision: 2, hasVault: true, profile: { id: "one", label: "Local person" }, autoLockMinutes: 5, retryAfter: 0, credentialProtection: false, lastBackupAt: null, events: [] };
afterEach(() => {cleanup();vi.useRealTimers();});
function Probe() { const vault = useOptionalVault(); return <><span>{vault?.status?.state}</span><VaultGate><input aria-label="private draft" defaultValue="private canary" /></VaultGate></>; }
describe("trusted workspace boundary", () => {
  it("returns to the locked welcome screen after a verified restore", async () => {
    const restored = {...unlocked,state:"LOCKED",revision:4,epoch:2} as VaultStatus;
    const restore = vi.fn().mockResolvedValue({ok:true,data:{cancelled:false,status:restored}});
    const api = {restore,getStatus:vi.fn().mockResolvedValue({ok:true,data:{...unlocked,state:"LOCKED"}}),subscribe:() => () => {}} as unknown as VaultApi;
    render(<VaultProvider api={api}><VaultGate><div>Protected canary</div></VaultGate></VaultProvider>);
    fireEvent.click(await screen.findByRole("button",{name:"Restore encrypted backup"}));
    fireEvent.change(screen.getByLabelText("Backup passphrase"),{target:{value:"backup vault phrase"}});
    fireEvent.change(screen.getByLabelText("New vault passphrase"),{target:{value:"restored vault phrase"}});
    fireEvent.change(screen.getByLabelText("Confirm passphrase"),{target:{value:"restored vault phrase"}});
    fireEvent.click(screen.getByRole("checkbox",{name:/losing the passphrase/i}));
    fireEvent.click(screen.getByRole("button",{name:"Choose backup and restore"}));
    expect(await screen.findByRole("heading",{name:"Welcome back"})).toBeTruthy();
    expect(screen.queryByLabelText("Backup passphrase")).toBeNull();
    expect(screen.queryByText("Protected canary")).toBeNull();
  });
  it.each(["ERROR","RECOVERY_REQUIRED"] as const)("allows fictional Demo when private storage is %s", async state => {
    const status: VaultStatus = {...unlocked,state,workspace:"personal"};
    const selectWorkspace = vi.fn().mockResolvedValue({ok:true,data:{...status,workspace:"demo",revision:3,epoch:2,profile:null}});
    const unlock = vi.fn();
    const api = {selectWorkspace,unlock,getStatus:vi.fn().mockResolvedValue({ok:true,data:status}),subscribe:() => () => {}} as unknown as VaultApi;
    render(<VaultProvider api={api}><VaultGate><div>Fictional Demo workspace</div></VaultGate></VaultProvider>);
    expect(await screen.findByRole("heading",{name:"Recover your local vault"})).toBeTruthy();
    expect(screen.queryByText("Fictional Demo workspace")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Explore Demo Mode"}));
    expect(await screen.findByText("Fictional Demo workspace")).toBeTruthy();
    expect(selectWorkspace).toHaveBeenCalledWith("demo");
    expect(unlock).not.toHaveBeenCalled();
  });
  it("routes an unlocked Settings restore through the locked access screen", async () => {
    const lock = vi.fn().mockResolvedValue({ok:true,data:{...unlocked,state:"LOCKED",revision:3,epoch:2}});
    const restore = vi.fn();
    const api = {lock,restore,getStatus:vi.fn().mockResolvedValue({ok:true,data:unlocked}),subscribe:() => () => {}} as unknown as VaultApi;
    render(<VaultProvider api={api}><VaultGate><VaultSettings /></VaultGate></VaultProvider>);
    fireEvent.click(await screen.findByRole("button",{name:"Lock to restore backup"}));
    expect(await screen.findByRole("heading",{name:"Welcome back"})).toBeTruthy();
    expect(lock).toHaveBeenCalledTimes(1);
    expect(restore).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Restore encrypted backup"}));
    expect(screen.getByRole("heading",{name:"Restore an encrypted backup"})).toBeTruthy();
  });
  it("removes protected DOM on lock and ignores a late older unlocked event", async () => {
    let receive: (s: VaultStatus) => void = () => {};
    const api = { getStatus: vi.fn().mockResolvedValue({ ok: true, data: unlocked }), subscribe: (listener: typeof receive) => { receive = listener; return () => {}; } } as unknown as VaultApi;
    render(<VaultProvider api={api}><Probe /></VaultProvider>);
    await screen.findByLabelText("private draft");
    act(() => receive({ ...unlocked, state: "LOCKED", workspace: "personal", revision: 3, epoch: 2, profile: { id: "one", label: "Personal vault" } }));
    expect(screen.queryByLabelText("private draft")).toBeNull();
    act(() => receive(unlocked));
    expect(screen.queryByLabelText("private draft")).toBeNull();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });
  it("fails closed without the trusted bridge", async () => {
    render(<VaultProvider><VaultGate><div>Protected canary</div></VaultGate></VaultProvider>);
    expect(await screen.findByText(/trusted local runtime is unavailable/i)).toBeTruthy();
    expect(screen.queryByText("Protected canary")).toBeNull();
  });
  it("does not mount protected content when lock notifications cannot be subscribed", async () => {
    const api = { getStatus: vi.fn().mockResolvedValue({ok:true,data:unlocked}), subscribe: () => {throw new Error("unsafe canary");} } as unknown as VaultApi;
    render(<VaultProvider api={api}><VaultGate><div>Protected canary</div></VaultGate></VaultProvider>);
    expect(await screen.findByText(/trusted local runtime is unavailable/i)).toBeTruthy();
    expect(screen.queryByText("Protected canary")).toBeNull();
    expect(screen.queryByText("unsafe canary")).toBeNull();
  });
  it("clears a retry delay locally so the unlock form can be used again", async () => {
    vi.useFakeTimers();
    const api = {getStatus:vi.fn().mockResolvedValue({ok:true,data:{...unlocked,state:"LOCKED",retryAfter:1000}}),subscribe:() => () => {}} as unknown as VaultApi;
    render(<VaultProvider api={api}><VaultGate><div>Protected</div></VaultGate></VaultProvider>);
    await act(async () => {await Promise.resolve();});
    expect((screen.getByRole("button",{name:"Unlock vault"}) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => {vi.advanceTimersByTime(1100);});
    expect((screen.getByRole("button",{name:"Unlock vault"}) as HTMLButtonElement).disabled).toBe(false);
    vi.useRealTimers();
  });
  it("keeps invalid confirmation out of the create API", async () => {
    const create = vi.fn();
    const api = { create, getStatus: vi.fn().mockResolvedValue({ok:true,data:{...unlocked,state:"NOT_INITIALIZED",workspace:"welcome",hasVault:false,profile:null}}), subscribe: () => () => {} } as unknown as VaultApi;
    render(<VaultProvider api={api}><VaultGate><div>Protected canary</div></VaultGate></VaultProvider>);
    fireEvent.click(await screen.findByRole("button", {name:"Create personal vault"}));
    fireEvent.change(screen.getByLabelText("Profile name"),{target:{value:"Local person"}});
    fireEvent.change(screen.getByLabelText("Passphrase"),{target:{value:"twelve chars long"}});
    fireEvent.change(screen.getByLabelText("Confirm passphrase"),{target:{value:"different phrase"}});
    fireEvent.click(screen.getByRole("button", {name:"Create vault"}));
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByText("Passphrases do not match.")).toBeTruthy();
  });
  it("requires acknowledgment that a passphrase change cannot revoke old backups", async () => {
    const changePassphrase = vi.fn().mockResolvedValue({ok:true,data:{...unlocked,revision:3}});
    const api = {changePassphrase,getStatus:vi.fn().mockResolvedValue({ok:true,data:unlocked}),subscribe:() => () => {}} as unknown as VaultApi;
    render(<VaultProvider api={api}><VaultGate><VaultForm mode="change" /></VaultGate></VaultProvider>);
    fireEvent.change(await screen.findByLabelText("Current passphrase"),{target:{value:"old vault phrase"}});
    fireEvent.change(screen.getByLabelText("New vault passphrase"),{target:{value:"new vault phrase"}});
    fireEvent.change(screen.getByLabelText("Confirm passphrase"),{target:{value:"new vault phrase"}});
    fireEvent.click(screen.getByRole("button",{name:"Change passphrase"}));
    expect(changePassphrase).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox",{name:/old backups remain valid/i}));
    fireEvent.click(screen.getByRole("button",{name:"Change passphrase"}));
    expect(changePassphrase).toHaveBeenCalledWith({session:{profileId:"one",epoch:1},oldPassphrase:"old vault phrase",newPassphrase:"new vault phrase"});
    expect((screen.getByLabelText("Current passphrase") as HTMLInputElement).value).toBe("");
  });
});
describe("passphrase policy", () => {
  it("counts code points and accepts spaces without composition rules", () => {
    expect(validatePassphrase("🙂".repeat(12))).toBe("");
    expect(validatePassphrase(" ".repeat(12))).toBe("");
    expect(validatePassphrase("🙂".repeat(11))).not.toBe("");
    expect(validatePassphrase("a".repeat(1025))).not.toBe("");
  });
});
