# Mode selection rubric

Two modes. Decide from discovery, then confirm with the user (unless `--mode` was given).

| Signal | → Mirror | → Recreate |
|---|---|---|
| Heavy WebGL / Three.js / canvas / WASM | ✅ | |
| Complex bespoke JS animation hard to re-derive | ✅ | |
| User wants to edit / rebrand / maintain the code | | ✅ |
| Mostly static content / marketing copy | | ✅ |
| No-code builder (Framer/Webflow/Wix) | ✅ default (preserve runtime) | ✅ if the goal is rebrand/edit |
| Source is missing/messy and must become clean | | ✅ |
| "Make it look/behave exactly like the original" | ✅ | |
| "Give me clean components I own" | | ✅ |

**Ambiguous?** Suggest **Mirror** first (lowest risk of losing behavior), and offer Recreate as a follow-up.

**Both are valid outputs** — the difference is what the user gets:
- **Mirror** = the deployed experience, offline-runnable, minimally editable.
- **Recreate** = clean source you own, fully editable, fidelity validated but secondary.

Always state which mode you chose and why in the report.
