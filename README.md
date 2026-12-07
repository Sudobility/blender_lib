# @sudobility/blender_lib

React state + sync layer for the Blender web viewer/editor. No r3f, no Blender knowledge —
the app composes `@sudobility/gltf_editor` with this store.

## Exports

- `applyOp` / `applyOps` — pure, immutable glTF op reducer (framework-free, unit-tested).
- `createDocumentStore` — zustand (vanilla) store holding a server baseline + locally applied
  op-groups; derives the live doc by replay; undo/redo without inverse ops.
- `createSync` — wires a `BlenderSocket` to a store (hello/op out, event/snapshot in);
  `fetchSnapshot` injected so the lib stays transport-only.
- `BlenderClientProvider`, `useBlenderClient`, `useScenes`, `useScene`, `useDocument` —
  react-query data hooks scoped to a `BlenderApiClient`.

## Peers / deps

Peers: `react`, `react-dom`, `@tanstack/react-query`. Deps: `@sudobility/gltf_types`,
`@sudobility/blender_types`, `@sudobility/blender_client`, `zustand`.

Requires a `.npmrc` with `@sudobility:registry=https://npm.pkg.github.com` and a
`read:packages` token.
