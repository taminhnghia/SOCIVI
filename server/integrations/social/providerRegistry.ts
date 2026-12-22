/**
 * SocialFlow V1.3 Provider Registry.
 */
import {
  FacebookPagesProvider,
  createInstagramProvider,
  createLinkedInOrgProvider,
  createTikTokProvider,
  createYouTubeProvider,
  createZaloOAProvider,
  type FetchLike,
} from "./providers";
import type { SocialProvider, SocialProviderId } from "./types";

export class SocialProviderRegistry {
  private readonly providers = new Map<SocialProviderId, SocialProvider>();

  constructor(options: { fetchFn?: FetchLike } = {}) {
    this.register(new FacebookPagesProvider(options.fetchFn));
    this.register(createInstagramProvider());
    this.register(createZaloOAProvider());
    this.register(createTikTokProvider());
    this.register(createYouTubeProvider());
    this.register(createLinkedInOrgProvider());
  }

  register(provider: SocialProvider): void {
    this.providers.set(provider.metadata.id, provider);
  }

  get(id: SocialProviderId): SocialProvider | undefined {
    return this.providers.get(id);
  }

  list(): SocialProvider[] {
    return [...this.providers.values()].sort((a, b) => a.metadata.priority - b.metadata.priority);
  }
}

export const defaultSocialProviderRegistry = new SocialProviderRegistry();
