import { describe, it, expect } from 'vitest';
import { applyOp, createDocumentStore } from './index.js';
import type { GltfDoc } from '@sudobility/gltf_types';

const base: GltfDoc = {
  nodes: [{ name: 'Cube', extras: { eid: 'n1' } }],
};

describe('applyOp', () => {
  it('writes TRS for node.transform, immutably', () => {
    const next = applyOp(base, {
      k: 'node.transform',
      eid: 'n1',
      transform: { t: [1, 2, 3], r: [0, 0, 0, 1], s: [1, 1, 1] },
    });
    expect(next.nodes![0]!.translation).toEqual([1, 2, 3]);
    // original untouched
    expect(base.nodes![0]!.translation).toBeUndefined();
  });

  it('creates and deletes nodes', () => {
    const created = applyOp(base, {
      k: 'node.create',
      eid: 'n2',
      parent: null,
    });
    expect(created.nodes).toHaveLength(2);
    const deleted = applyOp(created, { k: 'node.delete', eid: 'n1' });
    expect(deleted.nodes!.map((n) => n.extras?.eid)).toEqual(['n2']);
  });
});

describe('createDocumentStore', () => {
  it('applies, undoes and redoes op groups', () => {
    const store = createDocumentStore(base, 5);
    const move = {
      k: 'node.transform' as const,
      eid: 'n1',
      transform: {
        t: [9, 0, 0] as [number, number, number],
        r: [0, 0, 0, 1] as [number, number, number, number],
        s: [1, 1, 1] as [number, number, number],
      },
    };

    store.getState().apply([move]);
    expect(store.getState().doc().nodes![0]!.translation).toEqual([9, 0, 0]);
    expect(store.getState().canUndo()).toBe(true);

    store.getState().undo();
    expect(store.getState().doc().nodes![0]!.translation).toBeUndefined();
    expect(store.getState().canRedo()).toBe(true);

    store.getState().redo();
    expect(store.getState().doc().nodes![0]!.translation).toEqual([9, 0, 0]);
  });

  it('reset installs a new baseline and clears history', () => {
    const store = createDocumentStore(base, 1);
    store.getState().apply([{ k: 'node.delete', eid: 'n1' }]);
    store.getState().reset({ nodes: [{ extras: { eid: 'x' } }] }, 7);
    expect(store.getState().revision).toBe(7);
    expect(store.getState().canUndo()).toBe(false);
    expect(store.getState().doc().nodes![0]!.extras?.eid).toBe('x');
  });
});
