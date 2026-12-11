/**
 * @sudobility/blender_lib
 *
 * React state + sync layer for the Blender web viewer/editor. The op-apply
 * reducer and the zustand document store (with undo/redo) are framework-free;
 * the data hooks (react-query) and the socket-sync glue compose the viewer/
 * editor UI with the transport client. No Blender knowledge, no r3f — the app
 * composes @sudobility/gltf_editor with this store.
 */
export { applyOp, applyOps } from './apply/index.js';
export {
  createDocumentStore,
  type DocumentState,
  type DocumentStore,
} from './store/index.js';
export {
  BlenderClientProvider,
  useBlenderClient,
  useScenes,
  useScene,
  useDocument,
} from './hooks/index.js';
export {
  createSync,
  type SyncOptions,
  type SyncStatus,
  type SyncHandle,
} from './sync/index.js';
