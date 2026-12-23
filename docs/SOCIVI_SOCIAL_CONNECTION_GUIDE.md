# SOCIVI Social Connection Guide (MP14)

- **Core Official Adapters (6)**: Facebook Pages, Instagram Business, TikTok, YouTube, LinkedIn, Zalo OA.
- **Extended Adapters (5)**: Threads, X (Twitter), Pinterest, Telegram, WordPress.
- **Honest Status**: Unconfigured providers report `CONFIGURATION_REQUIRED` or `PLANNED` (never simulated as live connected).
- **Manual Fallback Package**: Use `POST /api/socivi/publisher/manual-package` to generate a ready-to-post caption, hashtag block, ordered media list, character-limit check, and step-by-step instructions when an API is unconfigured or pending review.
