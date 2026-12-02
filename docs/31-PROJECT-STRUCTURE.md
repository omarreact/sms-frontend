# 31 — Project Structure

Production implementation is blocked until approval. The approved structure should be feature-oriented:

```text
apps/
  web/
  api/
packages/
  database/
  contracts/
  authorization/
  i18n/
  ui/
docs/
tests/
```

Each ERP module owns application services, schemas and tests. Database migrations remain centralized and reviewed. Shared code cannot bypass tenant or authorization invariants.
