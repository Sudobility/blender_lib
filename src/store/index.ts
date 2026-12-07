import { createStore } from 'zustand/vanilla';
import type { EditOp, GltfDoc } from '@sudobility/gltf_types';
import { applyOps } from '../apply/index.js';

/**
 * Document store. Keeps a server `baseline` snapshot plus a stack of locally
 * applied op-groups, and derives the live document by replaying them. Undo/redo
 * move groups between the applied stack and the redo stack — no inverse ops
 * required, since the document is always recomputed from the baseline.
 */
export interface DocumentState {
  baseline: GltfDoc;
  applied: EditOp[][];
  redoStack: EditOp[][];
  revision: number;
  /** Apply a local edit group (one undo unit). Clears the redo stack. */
  apply: (ops: EditOp[]) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  /** Replace the baseline with a fresh server snapshot and drop local history. */
  reset: (doc: GltfDoc, revision: number) => void;
  /** The live document (baseline + applied ops). */
  doc: () => GltfDoc;
}

export function createDocumentStore(baseline: GltfDoc, revision = 0) {
  return createStore<DocumentState>((set, get) => ({
    baseline,
    applied: [],
    redoStack: [],
    revision,
    apply: (ops) =>
      set((s) => ({ applied: [...s.applied, ops], redoStack: [] })),
    undo: () =>
      set((s) => {
        if (s.applied.length === 0) return s;
        const last = s.applied[s.applied.length - 1]!;
        return {
          applied: s.applied.slice(0, -1),
          redoStack: [...s.redoStack, last],
        };
      }),
    redo: () =>
      set((s) => {
        if (s.redoStack.length === 0) return s;
        const grp = s.redoStack[s.redoStack.length - 1]!;
        return {
          applied: [...s.applied, grp],
          redoStack: s.redoStack.slice(0, -1),
        };
      }),
    canUndo: () => get().applied.length > 0,
    canRedo: () => get().redoStack.length > 0,
    reset: (doc, rev) =>
      set({ baseline: doc, applied: [], redoStack: [], revision: rev }),
    doc: () => {
      const s = get();
      return applyOps(s.baseline, s.applied.flat());
    },
  }));
}

export type DocumentStore = ReturnType<typeof createDocumentStore>;
