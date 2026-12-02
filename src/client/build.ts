/**
 * One in-flight batch build, owned outside React so leaving the panel does not
 * cancel it and returning to the panel can still show its progress.
 */
let active: AbortController | null = null

/** Claim the build slot; null while another build is running. */
export function beginBuild(): AbortController | null {
  if (active !== null) return null
  active = new AbortController()
  return active
}

/** Release the build slot for the controller that owns it. */
export function endBuild(controller: AbortController): void {
  if (active === controller) active = null
}

/** Abort the current build, if any. */
export function stopBuild(): void {
  active?.abort()
}

/** Whether a build is currently claimed. */
export function isBuilding(): boolean {
  return active !== null
}
