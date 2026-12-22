# SOCIVI Content Package Specification (`campaign.socivi.zip` v2.0)

Standard portable, versioned ZIP archive for moving campaigns between authorized SOCIVI workspaces.

## Archive Layout
```text
<slug>.socivi.zip
├── manifest.json            # format="socivi.content-package", schemaVersion="2.0", SHA-256 checksums, secretsIncluded=false
├── master_data.json         # Redacted ContentMasterItem array
├── brand/brand_dna.json     # Redacted BrandDnaRecord array
├── captions/all_captions.json
├── prompts/all_prompts.json
├── workflow.json            # Workflow definitions (no credentials)
└── schedule.json            # Scheduled timestamps + Asia/Ho_Chi_Minh timezone + channels
```

## Validation & Security Rules
- Importer rejects any ZIP missing `manifest.json`, unsupported format/version, path traversal (`..`, absolute paths), forbidden file extensions, payloads > 25 MB, or SHA-256 checksum mismatches.
- Exporter recursively drops any property matching `/(secret|token|apikey|api_key|password|credential|authorization)/i`.
