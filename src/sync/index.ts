import { BlenderSocket, type SocketFactory } from '@sudobility/blender_client';
import { applyOps, type EditOp, type GltfDoc } from '@sudobility/gltf_types';
import type { ServerMessage } from '@sudobility/blender_types';
import type { DocumentStore } from '../store/index.js';

export type SyncStatus = 'connecting' | 'saving' | 'saved' | 'disconnected';
export interface SyncOptions {
  url: string;
  sessionToken: string;
  sceneId: string;
  store: DocumentStore;
  getSessionToken?: () => Promise<string>;
  fetchSnapshot: (ref: string) => Promise<GltfDoc>;
  onStatus?: (status: SyncStatus) => void;
  onError?: (message: string) => void;
  socketFactory?: SocketFactory;
}
export interface SyncHandle {
  start(): void;
  stop(): void;
  sendEdit(ops: EditOp[]): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
}
type Pending =
  | { type: 'op'; opId: string; ops: EditOp[] }
  | { type: 'undo' | 'redo'; opId: string };
export function createSync(opts: SyncOptions): SyncHandle {
  const queue: Pending[] = [],
    undo: string[] = [],
    redo: string[] = [];
  let socket: BlenderSocket | null = null;
  let confirmed = opts.store.getState().doc(),
    revision = opts.store.getState().revision;
  let ready = false,
    sent = false,
    running = false,
    generation = 0,
    retryDelay = 500;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const publish = () => {
    opts.store.setState({
      baseline: confirmed,
      revision,
      applied: queue.flatMap((p) => (p.type === 'op' ? [p.ops] : [])),
      redoStack: [],
    });
    opts.onStatus?.(!ready ? 'connecting' : queue.length ? 'saving' : 'saved');
  };
  const send = () => {
    const p = queue[0];
    if (!ready || sent || !p || !socket) return;
    sent = true;
    try {
      socket.send(
        p.type === 'op' ? { ...p, seq: 0, baseRevision: revision } : p
      );
    } catch {
      socket.close();
    }
  };
  async function receive(msg: ServerMessage, epoch: number) {
    if (msg.type === 'welcome' || msg.type === 'snapshot') {
      const doc = await opts.fetchSnapshot(msg.snapshotRef);
      if (epoch !== generation) return;
      confirmed = doc;
      revision = msg.revision;
      ready = true;
      retryDelay = 500;
    } else if (msg.type === 'event') {
      if (msg.revision <= revision) return;
      confirmed = applyOps(confirmed, msg.ops);
      revision = msg.revision;
    } else if (msg.type === 'ack') {
      const p = queue[0];
      if (p?.opId !== msg.opId) return;
      sent = false;
      queue.shift();
      if (p.type === 'op') {
        if (msg.revision > revision) confirmed = applyOps(confirmed, p.ops);
        revision = Math.max(revision, msg.revision);
        undo.push(p.opId);
        redo.length = 0;
      } else {
        const from = p.type === 'undo' ? undo : redo,
          to = p.type === 'undo' ? redo : undo;
        from.pop();
        to.push(p.opId);
        ready = false; // the gateway follows with the new baseline
      }
    } else if (msg.type === 'reject') {
      if (queue[0]?.opId === msg.opId) queue.shift();
      sent = false;
      ready = false;
      undo.length = 0;
      redo.length = 0;
      opts.onError?.(msg.message);
      socket?.send({ type: 'requestSnapshot', fromRevision: revision });
    } else return;
    publish();
    send();
  }
  function connect() {
    const epoch = ++generation;
    let inbox = Promise.resolve();
    const connection = new BlenderSocket({
      url: opts.url,
      socketFactory: opts.socketFactory,
      onOpen: () => {
        void Promise.resolve(
          opts.getSessionToken ? opts.getSessionToken() : opts.sessionToken
        )
          .then((token) => {
            if (epoch === generation)
              connection.send({
                type: 'hello',
                sessionToken: token,
                sceneId: opts.sceneId,
                protocol: 1,
              });
          })
          .catch(() => connection.close());
      },
      onMessage: (msg) => {
        inbox = inbox
          .then(() => (epoch === generation ? receive(msg, epoch) : undefined))
          .catch(() => {
            if (epoch === generation) connection.close();
          });
      },
      onClose: () => {
        if (epoch !== generation || !running) return;
        generation++;
        ready = false;
        sent = false;
        opts.onStatus?.('disconnected');
        retry = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 8000);
      },
    });
    socket = connection;
    opts.onStatus?.('connecting');
    connection.connect();
  }
  const canHistory = () => ready && !queue.length;
  function history(type: 'undo' | 'redo') {
    const opId = (type === 'undo' ? undo : redo).at(-1);
    if (!opId || !canHistory()) return;
    queue.push({ type, opId });
    publish();
    send();
  }
  return {
    start() {
      if (!running) {
        running = true;
        connect();
      }
    },
    stop() {
      running = false;
      generation++;
      clearTimeout(retry);
      ready = false;
      socket?.close();
      socket = null;
    },
    sendEdit(ops) {
      if (!ops.length) return;
      queue.push({ type: 'op', opId: globalThis.crypto.randomUUID(), ops });
      publish();
      send();
    },
    undo: () => history('undo'),
    redo: () => history('redo'),
    canUndo: () => canHistory() && !!undo.length,
    canRedo: () => canHistory() && !!redo.length,
  };
}
