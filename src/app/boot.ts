import { ProfileStore } from '@/profile/ProfileStore';

/**
 * Load the player's local profile before the first frame.
 */
export async function boot(): Promise<{ profile: ProfileStore }> {
  return { profile: new ProfileStore() };
}
