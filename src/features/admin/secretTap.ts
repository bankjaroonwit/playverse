import { useAdmin } from '@/stores/admin';

let taps: number[] = [];
/** Call on each tap of the secret spot; opens the console on the seventh quick tap. */
export function secretTap(): void {
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 2500), now];
  if (taps.length >= 7) {
    taps = [];
    useAdmin.getState().setOpen(true);
  }
}
