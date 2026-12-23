# SOCIVI Media Storage Setup (MP12)

- **Default Backend**: `local_meta` (metadata only — never fakes uploaded binary files).
- **Cloudflare R2 / S3-Compatible**: Native-crypto AWS SigV4 presigned PUT/GET URLs implemented in `server/services/mediaStorageAdapters.ts`. Configure endpoint, region, bucket, access key, and secret key to enable direct browser uploads.
- **Firebase Storage**: Resumable upload adapter interface ready; requires bucket configuration.
- **Validation**: Magic-byte MIME detection (`detectFileSignature`), SHA-256 checksum enforcement (`confirmUpload`), Smart Organizer (`CJ001-01.jpg`, `RWM001-video.mp4`, `NX001-cover.png`), and orphan asset detection.
