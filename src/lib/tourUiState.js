// UI-only state shared between the guided walkthrough (AppTour in Home.jsx) and
// the real surfaces it spotlights. The tour sets it once per step, before the
// step's surfaces render, so a panel that mounts a moment later (the settings
// modal opening on the distribution tab) still starts in the right demo state.
// Nothing here touches entities: `badge` only overrides the red counter drawn on
// the settings icon, and `demoGroupAlert` only switches which alert list the
// distribution tab displays ("before" = synthetic demo alerts, "after" = none).

const EMPTY = { badge: 0, demoGroupAlert: null };

let state = EMPTY;
const listeners = new Set();

export function setTourUiState(patch) {
  state = { ...EMPTY, ...patch };
  listeners.forEach((listener) => listener(state));
}

export function getTourUiState() {
  return state;
}

export function subscribeTourUiState(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}