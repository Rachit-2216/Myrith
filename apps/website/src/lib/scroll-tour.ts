export const workspaceModules = [
  "Home",
  "Banking",
  "Spending",
  "Investments",
  "Cards & Rewards",
  "Trips & Goals",
] as const;
export type WorkspaceModule = (typeof workspaceModules)[number];
export function progressForScene(module: WorkspaceModule): number {
  return (workspaceModules.indexOf(module) + 0.38) / workspaceModules.length;
}
export function sceneAtProgress(progress: number): WorkspaceModule {
  const bounded = Number.isFinite(progress)
    ? Math.max(0, Math.min(1, progress))
    : 0;
  return workspaceModules[
    Math.min(
      workspaceModules.length - 1,
      Math.floor(bounded * workspaceModules.length),
    )
  ];
}
