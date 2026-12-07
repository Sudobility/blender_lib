import { resolveEid, type EditOp, type GltfDoc } from '@sudobility/gltf_types';

/**
 * Pure, immutable op reducer: apply a glTF {@link EditOp} to a document and
 * return a new document. Framework-free so it unit-tests without React.
 *
 * This scaffold implements the common object-level ops; mesh/animation ops
 * follow the same pattern (resolve eid → mutate a clone → return). Ops it does
 * not yet model are returned unchanged, so a client can still fast-forward to a
 * server snapshot.
 */
function cloneDoc(doc: GltfDoc): GltfDoc {
  return JSON.parse(JSON.stringify(doc)) as GltfDoc;
}

export function applyOp(doc: GltfDoc, op: EditOp): GltfDoc {
  const next = cloneDoc(doc);

  switch (op.k) {
    case 'node.transform': {
      const node = resolveEid(next, op.eid) as
        | { translation?: number[]; rotation?: number[]; scale?: number[] }
        | undefined;
      if (node) {
        node.translation = [...op.transform.t];
        node.rotation = [...op.transform.r];
        node.scale = [...op.transform.s];
      }
      return next;
    }
    case 'node.rename': {
      const node = resolveEid(next, op.eid);
      if (node) node.name = op.name;
      return next;
    }
    case 'node.create': {
      next.nodes ??= [];
      next.nodes.push({
        name: op.name,
        extras: { eid: op.eid },
        ...(op.transform
          ? {
              translation: [...op.transform.t],
              rotation: [...op.transform.r],
              scale: [...op.transform.s],
            }
          : {}),
      });
      return next;
    }
    case 'node.delete': {
      if (Array.isArray(next.nodes)) {
        next.nodes = next.nodes.filter(
          (n) => (n.extras as { eid?: string } | undefined)?.eid !== op.eid
        );
      }
      return next;
    }
    case 'material.setParam': {
      const mat = resolveEid(next, op.eid) as
        Record<string, unknown> | undefined;
      if (mat) mat[op.path] = op.value;
      return next;
    }
    default:
      return next;
  }
}

export function applyOps(doc: GltfDoc, ops: readonly EditOp[]): GltfDoc {
  return ops.reduce(applyOp, doc);
}
