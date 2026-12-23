# ROAR Coffee Pilot Guide (`roar-coffee-pilot`)

- **Workspace ID**: `roar-coffee-pilot` (`DEMO` mode, isolated from `nexo-pilot`).
- **Series & Codes**: 9 series + `NP` (`ROAR Nutrition 360`) helper constant (`ROAR_NUTRITION_SERIES_CODE`).
- **Coffee Journey Spec Validator**: `POST /api/socivi/pilot/roar/validate-coffee-journey` enforces:
  - Exactly 3 images (`4:5`, `1:1`, `1:1`).
  - No raw markdown bold (`**`) in social captions.
  - Required hashtags (`#ROARCoffee`, `#CaPheRangMoc`).
  - Website link presence and next-post teaser check.
- **Seed Endpoint**: `POST /api/socivi/pilot/roar/seed`.
