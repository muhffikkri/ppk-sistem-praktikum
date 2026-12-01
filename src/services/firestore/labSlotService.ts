/**
 * Pelepasan slot lab lama (#68). Cek bentrok kini dilakukan worker; slot hanya
 * dilepas saat sesi lama dibatalkan agar kunci rules tidak menghalangi lab.
 */
import { doc, type WriteBatch } from 'firebase/firestore';

import { diffSlots } from '../../domain/labSlotRules';
import { db } from '../firebase';

const LAB_SLOTS = 'lab_slots';

export type SlotOwner = {
  sessionId: string;
  courseName: string;
  groupName: string;
  createdBy: string;
};

function parseSlotId(id: string): { labId: string; hourMs: number } {
  const split = id.lastIndexOf('_');
  return { labId: id.slice(0, split), hourMs: Number(id.slice(split + 1)) };
}

/** Tambahkan pembuatan dan pelepasan slot ke batch sesi. */
export function queueSlotChanges(
  batch: WriteBatch,
  previous: readonly string[],
  next: readonly string[],
  owner: SlotOwner,
): void {
  const { create, release } = diffSlots(previous, next);
  for (const id of release) batch.delete(doc(db, LAB_SLOTS, id));
  for (const id of create) {
    batch.set(doc(db, LAB_SLOTS, id), { ...parseSlotId(id), ...owner });
  }
}
