# ROAR Coffee Pilot (`roar-coffee-pilot`) — V2.3

- **Isolation:** Strict workspace `roar-coffee-pilot`, `DEMO` mode only (zero live posts).
- **Content Range:** `CJ000–CJ150` (plus World Menu `RWM`, Coffee Fast `RCF`, Journal `J`, Nutrition 360 `NP`, World Atlas `CWA`, Lab `RL`).
- **3-Image Ratio Spec:** Image 01 `4:5`, Image 02 `1:1`, Image 03 `1:1`.
- **Cadence:** 2 approved posts/day (`Asia/Ho_Chi_Minh`, honoring quiet hours `22:00–07:00`).
- **Quality Rules:** Bilingual VI/EN captions, mandatory hashtags (`#ROARCoffee`, `#CaPheRangMoc`), no raw markdown `**`, destination URL/CTA, and next-post teaser.
- **V2.3 Acceptance Dry-Run:** `POST /api/socivi/v23/magic-upload/v3/roar-150-acceptance` validates **150 rows / 450 image references** split into **6 resumable chunks of 25** with **0 errors** (explicitly labeled as metadata-only test fixture; `binaryUploadClaimed: false`).
