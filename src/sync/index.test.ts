import { expect, it } from 'vitest';
import { FakeSocket } from '@sudobility/blender_client/test';
import type { GltfDoc } from '@sudobility/gltf_types';
import { createDocumentStore } from '../store/index.js';
import { createSync } from './index.js';

it('orders a slow snapshot before incoming edits and keeps queued local edits through acknowledgement', async () => {
  const doc: GltfDoc = { nodes: [{ extras: { eid: 'cube' } }] },
    store = createDocumentStore(doc);
  const socket = new FakeSocket();
  let load!: (doc: GltfDoc) => void;
  const snapshot = new Promise<GltfDoc>((resolve) => {
    load = resolve;
  });
  const handle = createSync({
    store,
    sessionToken: 'cookie',
    url: 'ws://localhost',
    sceneId: 'world',
    socketFactory: () => socket,
    fetchSnapshot: () => snapshot,
  });
  const message = (m: unknown) =>
    socket.emit('message', { data: JSON.stringify(m) });
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  handle.start();
  socket.emit('open', {});
  handle.sendEdit([{ k: 'node.rename', eid: 'cube', name: 'Local' }]);
  message({ type: 'welcome', revision: 4, snapshotRef: 'ref', protocol: 1 });
  message({
    type: 'event',
    revision: 5,
    ops: [{ k: 'node.create', parent: null, eid: 'peer' }],
  });
  await tick();
  expect(socket.sent.map((m) => JSON.parse(m).type)).toEqual(['hello']);
  load(doc);
  await tick();
  const edit = JSON.parse(socket.sent.at(-1)!);
  expect(edit.type).toBe('op');
  message({ type: 'ack', opId: edit.opId, revision: 6 });
  await tick();
  expect(store.getState().revision).toBe(6);
  expect(
    store
      .getState()
      .doc()
      .nodes?.map((n) => n.extras?.eid)
  ).toEqual(['cube', 'peer']);
  expect(store.getState().doc().nodes?.[0]?.name).toBe('Local');
  expect(handle.canUndo()).toBe(true);
  handle.undo();
  expect(JSON.parse(socket.sent.at(-1)!)).toEqual({
    type: 'undo',
    opId: edit.opId,
  });
  handle.stop();
});
