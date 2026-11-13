const DEBUG_SWITCHES = Object.freeze([
  "inspect",
  "inspect-brk",
  "inspect-port",
  "remote-debugging-port",
  "remote-debugging-pipe",
  "remote-debugging-address",
] as const);

/** Query parsed switch names only; command-line URLs and values are never inspected. */
export function isPackagedDebugLaunchBlocked(
  isPackaged: boolean,
  hasSwitch: (name: string) => boolean,
): boolean {
  return isPackaged && DEBUG_SWITCHES.some((name) => hasSwitch(name));
}
