# CLAUDE.md — @sudobility/blender_lib

React state + sync layer for the Blender web viewer/editor. **No r3f, no Blender knowledge** —
the app composes `@sudobility/gltf_editor` with this store. Part of the design in the
`blender_plans` repo.

## Stack
- TypeScript (strict), ESM, JSX. Deps: gltf_types, blender_types, blender_client, zustand.
- Peers: react, react-dom, @tanstack/react-query.
- Build: `tsc -p tsconfig.build.json && node scripts/fix-esm-imports.mjs`; vitest; eslint/prettier.
- Published `@sudobility/blender_lib` to GitHub Packages via `Sudobility/workflows` CI.

## Layout
- `src/apply/` — pure immutable op reducer (`applyOp`/`applyOps`). Unit-tested.
- `src/store/` — zustand vanilla document store; baseline + replayed op-groups; undo/redo.
- `src/hooks/` — react-query data hooks + `BlenderClientProvider` (`.tsx`).
- `src/sync/` — `createSync` glue between a `BlenderSocket` and a store.

## Rules
- The store derives the doc from a baseline + applied ops; never mutate docs in place
  outside the reducer. Undo/redo work by replay, not inverse ops.
- Keep Firebase out — the host passes a token into `BlenderApiClient`/`createSync`.
- Mesh/animation reducer cases extend `src/apply`; keep them pure.

## Git policy
Do not commit/push unless explicitly asked in the turn.
