/**
 * The glTF op reducer now lives in `@sudobility/gltf_types`, so this client
 * state layer and the authoritative server (`@sudobility/blender_api`) share a
 * single implementation and can never disagree about what an op does. It is
 * re-exported here to preserve blender_lib's public surface and the internal
 * import used by the document store.
 */
export { applyOp, applyOps } from '@sudobility/gltf_types';
