import { requestPersistentStorage } from '@/core/storage';
import { usePlayers } from '@/stores/players';

/** One-time app start-up work. */
export function bootstrap() {
  void usePlayers.getState().loadProfiles();
  // Best effort: protects local data from eviction where the browser allows it.
  void requestPersistentStorage();
}
