import { BlenderSocket, type SocketFactory } from '@sudobility/blender_client';
import type { EditOp } from '@sudobility/gltf_types';
import type { DocumentStore } from '../store/index.js';

/**
 * Wires a BlenderSocket to a document store: outbound local ops are sent as
 * `op` messages, and inbound `event`/`snapshot` messages update the store. The
 * store owns undo/redo; the socket owns the wire. Snapshot fetching (resolving
 * a `snapshotRef` to a GltfDoc) is injected so this stays transport-only.
 */
export interface SyncOptions {
  url: string;
  sessionToken: string;
  sceneId: string;
  store: DocumentStore;
  /** Resolve a server snapshotRef to a document (e.g. via BlenderApiClient/CDN). */
  fetchSnapshot: (
    snapshotRef: string
  ) => Promise<import('@sudobility/gltf_types').GltfDoc>;
  socketFactory?: SocketFactory;
}

export interface SyncHandle {
  start: () => void;
  stop: () => void;
  /** Send a local edit group to the server. */
  sendEdit: (ops: EditOp[]) => void;
}

export function createSync(opts: SyncOptions): SyncHandle {
  let opCounter = 0;
  const socket = new BlenderSocket({
    url: opts.url,
    socketFactory: opts.socketFactory,
    onOpen: () =>
      socket.send({
        type: 'hello',
        sessionToken: opts.sessionToken,
        sceneId: opts.sceneId,
        protocol: 1,
      }),
    onMessage: (msg) => {
      switch (msg.type) {
        case 'welcome':
        case 'snapshot':
          void opts
            .fetchSnapshot(msg.snapshotRef)
            .then((doc) => opts.store.getState().reset(doc, msg.revision));
          break;
        case 'event':
          opts.store.getState().apply(msg.ops);
          break;
        default:
          break;
      }
    },
  });

  return {
    start: () => socket.connect(),
    stop: () => socket.close(),
    sendEdit: (ops) => {
      opts.store.getState().apply(ops);
      socket.send({
        type: 'op',
        opId: `op-${++opCounter}`,
        seq: 0,
        baseRevision: opts.store.getState().revision,
        ops,
      });
    },
  };
}
