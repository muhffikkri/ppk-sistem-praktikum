import { useState } from 'react';

import {
  ROSTER_ACTION_LABEL,
  type RosterAction,
} from '../../domain/rosterActionRules';
import type { SessionRosterEntry } from '../../domain/sessionRecapRules';
import {
  Banner,
  ConfirmSheet,
  SegmentedControl,
  Text,
  TextField,
} from '../../shared/ui';
import type { RosterActionState } from './useRosterAction';

const ACTION_HINT: Record<RosterAction, string> = {
  checkIn: 'Tepat waktu atau terlambat dihitung dari jam sekarang',
  correct: '',
  cancel: 'Absen dihapus dan denda, bila ada, dibebaskan',
  leave: 'Izin langsung disetujui tanpa klasifikasi AI',
};

type Props = {
  entry: SessionRosterEntry;
  actions: RosterAction[];
  state: RosterActionState;
  onClose: () => void;
};

/** Lembar aksi presensi Asprak untuk satu Praktikan; alasan selalu wajib. */
export function RosterActionSheet({ entry, actions, state, onClose }: Props) {
  const [action, setAction] = useState<RosterAction>(actions[0]);
  const [reason, setReason] = useState('');
  const hint =
    action === 'correct'
      ? `Ubah menjadi ${entry.punctuality === 'late' ? 'tepat waktu (denda dibebaskan)' : 'terlambat (denda dibuat)'}`
      : ACTION_HINT[action];

  return (
    <ConfirmSheet
      visible
      title={entry.studentName}
      description={hint}
      tone={action === 'cancel' ? 'danger' : 'default'}
      confirmLabel={ROSTER_ACTION_LABEL[action]}
      loading={state.submitting}
      onConfirm={() => {
        if (!reason.trim()) return;
        void state.run(action, entry, reason).then((ok) => ok && onClose());
      }}
      onCancel={() => {
        state.clearError();
        onClose();
      }}
    >
      {actions.length > 1 ? (
        <SegmentedControl
          options={actions.map((value) => ({
            value,
            label: ROSTER_ACTION_LABEL[value],
          }))}
          value={action}
          onChange={setAction}
          accessibilityLabel="Pilih aksi presensi"
        />
      ) : null}
      {state.error ? (
        <Banner
          tone="danger"
          title={`${ROSTER_ACTION_LABEL[action]} gagal`}
          message={state.error}
        />
      ) : null}
      <TextField
        label="Alasan"
        placeholder="Mis. HP Praktikan mati saat absen"
        multiline
        maxLength={300}
        value={reason}
        editable={!state.submitting}
        onChangeText={setReason}
      />
      {!reason.trim() ? (
        <Text variant="caption" tone="muted">
          Alasan wajib diisi
        </Text>
      ) : null}
    </ConfirmSheet>
  );
}
