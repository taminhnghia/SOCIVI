# SOCIVI V2.4 Media Library & Storage Honesty

## Storage Modes
- **Active Local Metadata Mode (`local_meta`):** Tracks filenames, ratios, checksums, and content links without uploading binaries to paid third-party buckets.
- **Orphan Detection:** `findOrphanMediaAssets()` surfaces unlinked assets directly in `/api/socivi/v24/data-health` and Command Center KPIs.
- **Paid Adapters (`S3/R2/GCS`):** Explicitly disabled (`CONFIGURATION_REQUIRED`) until credentials and budgets are configured.

## Multi-Image Conventions
- Pilot templates specify expected ratios (`4:5`, `1:1`, `1:1` for carousels) matched by content code prefix via Magic Upload 3.0.
