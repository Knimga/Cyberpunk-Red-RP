# Structure

## Repo Layout (Planned)
```
/
├── steering/               # Stable product/tech/structure docs (this folder)
├── specs/                  # Feature specs, organized by area
│   ├── auth/
│   ├── chat/
│   ├── conversations/
│   ├── mcp-server/
│   ├── model-instructions/
│   └── post-mvp/
├── client/                 # React frontend
├── server/                 # Node/Express backend (API + SSE)
├── mcp/                    # Node-based MCP server + lore .txt files
│   └── lore/               # Topic-specific .txt files (world, rules, factions, etc.)
└── docs/                   # Any additional documentation
```

## Spec-Driven Development
- Each feature lives in its own subfolder under `specs/`
- Specs describe requirements and behavior before implementation begins
- Steering docs (`product.md`, `tech.md`, `structure.md`) are high-level and change rarely
- Specs evolve as features are defined and refined

## Naming Conventions
- Files: `kebab-case.md`
- Spec subfolders: named after the feature area they cover
