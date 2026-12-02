/**
 * One in-flight batch build, owned outside React so leaving the panel does not
 * cancel it and returning to the panel can still show its progress.
 */
let active: AbortController | null = null
let loadAllActive: AbortController | null = null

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

/** Claim the load-all slot; null while another load-all is running. */
export function beginLoadAll(): AbortController | null {
  if (loadAllActive !== null) return null
  loadAllActive = new AbortController()
  return loadAllActive
}

/** Release the load-all slot for the controller that owns it. */
export function endLoadAll(controller: AbortController): void {
  if (loadAllActive === controller) loadAllActive = null
}

/** Abort the current load-all, if any. */
export function stopLoadAll(): void {
  loadAllActive?.abort()
}
