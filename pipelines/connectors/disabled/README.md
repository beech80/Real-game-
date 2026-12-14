# Disabled connectors

These are designed but switched off until you provide the account, key, license or SDK they need. Calling one raises `Disabled`.

See `registry.py` for each connector's purpose and requirements, and `docs/integrations.md` for how to enable one.

- Enabling one is a human decision logged in `knowledge/decision-log.md`.
- Paid ones also need a `spend` approval each time they are used.

| Connector | What it needs |
|---|---|
| Meshy | `MESHY_API_KEY`, paid plan decision |
| Fab | Epic account, per-asset license terms |
| Substance | Adobe Substance license |
| tracker | choice of tracker, plus an API token |
| Wwise | Audiokinetic license (MetaSounds is the default) |
| EOS | product and sandbox IDs, client secret |
| Steam | Steamworks partner account and app ID |
| console SDKs | developer agreements, SDK access, and an NDA storage location you choose |
| Sentry | DSN, plus a privacy review (children's game) |
| localization | vendor and key |
| Perforce | server and credentials |

**Contract test:** `test_disabled_connectors_refuse`.
