import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { type ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../app/navigation';
import { canManageLabMaster } from '../../domain/asprakScope';
import {
  changeLabAssignment,
  loadAssignableUsers,
  type AssignableUser,
} from '../../services/firestore/labDistributionService';
import {
  BackButton,
  Banner,
  Button,
  EmptyState,
  ErrorState,
  Screen,
  SectionHeader,
  SegmentedControl,
  SelectField,
  SkeletonList,
  TextField,
} from '../../shared/ui';
import { spacing } from '../../theme/tokens';
import { useAssistantSessionsViewModel, useAuth } from '../../state';
import { useAslabDashboard } from '../dashboard/useAslabDashboard';
import {
  AttentionLabSection,
  UserSearchSuggestions,
  type LabDistributionStatus,
} from './DistributionWidgets';
import { LabAccessDenied } from './LabAccessDenied';
import { useLabManagement } from './useLabManagement';

type Props = NativeStackScreenProps<RootStackParamList, 'AslabLabDistribution'>;
type Action = 'participant' | 'assistant' | 'move';

const MAX_SUGGESTIONS = 5;

function mergeAssignableUsers(
  primary: AssignableUser[],
  fallback: AssignableUser[],
): AssignableUser[] {
  const map = new Map<string, AssignableUser>();
  for (const u of fallback) map.set(u.uid, u);
  for (const u of primary) map.set(u.uid, u);
  return [...map.values()].sort((a, b) =>
    a.displayName.localeCompare(b.displayName),
  );
}

export function AslabLabDistributionScreen({ navigation, route }: Props) {
  const { user } = useAuth();
  const { labs, loading, error, retry } = useLabManagement();
  const dashboard = useAslabDashboard('week', 0);
  const assistantVm = useAssistantSessionsViewModel();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [action, setAction] = useState<Action>(
    route.params?.initialAction ?? 'participant',
  );
  const [targetId, setTargetId] = useState(route.params?.labId ?? '');
  const [sourceId, setSourceId] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [selectedUser, setSelectedUser] = useState<AssignableUser | null>(null);
  const [studentsPool, setStudentsPool] = useState<AssignableUser[]>([]);
  const [assistantsPool, setAssistantsPool] = useState<AssignableUser[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const isLabManager = canManageLabMaster(user?.role);

  useEffect(() => {
    if (!isLabManager) return;
    let active = true;
    void Promise.all([
      loadAssignableUsers('student'),
      loadAssignableUsers('assistant'),
    ]).then(([students, assistants]) => {
      if (!active) return;
      setStudentsPool(students);
      setAssistantsPool(assistants);
    });
    return () => {
      active = false;
    };
  }, [isLabManager]);

  const scoped = useMemo(
    () =>
      labs.filter((lab) => user?.managedCourseIds?.includes(lab.courseId ?? '')),
    [labs, user?.managedCourseIds],
  );

  // Hitung jumlah Asprak & praktikan per lab aktif agar Aslab tahu persis lab mana yang perlu perhatian.
  const labStatuses = useMemo<LabDistributionStatus[]>(() => {
    const classById = new Map(dashboard.classes.map((c) => [c.id, c]));
    const assistantsByLab = new Map<string, Set<string>>();
    const participantsByLab = new Map<string, Set<string>>();

    const addIds = (
      target: Map<string, Set<string>>,
      labId: string | null | undefined,
      ids: readonly string[] | undefined,
    ) => {
      if (!labId || !ids?.length) return;
      let set = target.get(labId);
      if (!set) {
        set = new Set<string>();
        target.set(labId, set);
      }
      for (const uid of ids) {
        if (uid) set.add(uid);
      }
    };

    for (const cls of dashboard.classes) {
      addIds(assistantsByLab, cls.labId, cls.assistantIds);
      addIds(participantsByLab, cls.labId, cls.participantIds);
    }
    for (const session of dashboard.sessions) {
      if (session.status === 'cancelled') continue;
      const cls = session.classId ? classById.get(session.classId) : undefined;
      const labId = session.labId ?? cls?.labId;
      addIds(assistantsByLab, labId, [
        ...(cls?.assistantIds ?? []),
        ...(session.assistantIds ?? []),
      ]);
      addIds(participantsByLab, labId, [
        ...(cls?.participantIds ?? []),
        ...(session.participantIds ?? []),
      ]);
    }

    return scoped.map((lab) => {
      const assistantCount = assistantsByLab.get(lab.id)?.size ?? 0;
      const participantCount = participantsByLab.get(lab.id)?.size ?? 0;
      return {
        lab,
        assistantCount,
        participantCount,
        needsAssistant: lab.isActive && assistantCount === 0,
        needsParticipant: lab.isActive && participantCount === 0,
      };
    });
  }, [scoped, dashboard.classes, dashboard.sessions]);

  const statusByLabId = useMemo(
    () => new Map(labStatuses.map((item) => [item.lab.id, item])),
    [labStatuses],
  );

  const attentionLabs = useMemo(
    () =>
      labStatuses.filter(
        (item) => item.needsAssistant || item.needsParticipant,
      ),
    [labStatuses],
  );

  const activeStudents = useMemo(() => {
    const fallback: AssignableUser[] = assistantVm.studentsDirectory.map(
      (s) => ({
        uid: s.uid,
        displayName: s.displayName || s.email || s.uid,
        email: s.email ?? '',
        nim: s.nim ?? null,
        role: 'student',
      }),
    );
    return mergeAssignableUsers(studentsPool, fallback);
  }, [studentsPool, assistantVm.studentsDirectory]);

  const activePool = action === 'assistant' ? assistantsPool : activeStudents;

  const searchMatches = useMemo(() => {
    const q = identifier.trim().toLowerCase();
    if (!q || selectedUser) return [];
    return activePool
      .filter((person) => {
        const name = person.displayName.toLowerCase();
        const email = person.email.toLowerCase();
        const nim = (person.nim ?? '').toLowerCase();
        return name.includes(q) || email.includes(q) || nim.includes(q);
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [identifier, selectedUser, activePool]);

  const source = scoped.find((lab) => lab.id === sourceId);
  const targets = scoped.filter(
    (lab) =>
      lab.isActive &&
      (action !== 'move' ||
        (source?.courseId === lab.courseId && sourceId !== lab.id)),
  );
  const target = targets.find((lab) => lab.id === targetId);
  const canMoveBetweenLabs = useMemo(() => {
    const countsByCourse = new Map<string, number>();
    for (const lab of scoped) {
      if (!lab.isActive || !lab.courseId) continue;
      countsByCourse.set(
        lab.courseId,
        (countsByCourse.get(lab.courseId) ?? 0) + 1,
      );
    }
    return [...countsByCourse.values()].some((count) => count >= 2);
  }, [scoped]);

  const options = (items: typeof labs) =>
    items.map((lab) => {
      const st = statusByLabId.get(lab.id);
      const counts = st
        ? `${st.assistantCount} asprak · ${st.participantCount} praktikan`
        : undefined;
      return {
        value: lab.id,
        label: lab.name,
        description: [lab.building, counts].filter(Boolean).join(' · '),
      };
    });

  const handleActionChange = (next: Action) => {
    setAction(next);
    setSelectedUser(null);
    setIdentifier('');
    setFeedback(null);
  };

  const handlePickFromAttention = (
    labId: string,
    nextAction: 'assistant' | 'participant',
  ) => {
    setAction(nextAction);
    setTargetId(labId);
    setSelectedUser(null);
    setIdentifier('');
    setFeedback(null);
  };

  const handleSelectUser = (person: AssignableUser) => {
    setSelectedUser(person);
    setIdentifier(person.email || person.nim || person.displayName);
    setFeedback(null);
  };

  const handleIdentifierChange = (text: string) => {
    setIdentifier(text);
    if (selectedUser) setSelectedUser(null);
  };

  const submitIdentifier = selectedUser
    ? selectedUser.email || selectedUser.nim || identifier.trim()
    : identifier.trim();

  async function submit() {
    if (!target || !submitIdentifier || submitting) return;
    if (action === 'move' && !source) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const input = { identifier: submitIdentifier, labId: target.id };
      const result = await changeLabAssignment(
        action === 'move'
          ? { ...input, action, fromLabId: sourceId }
          : { ...input, action },
      );
      setFeedback(
        result.ok
          ? {
              ok: true,
              message:
                action === 'move'
                  ? 'Praktikan berhasil dipindahkan ke lab tujuan.'
                  : 'Penempatan tersimpan.',
            }
          : result,
      );
      if (result.ok) {
        setIdentifier('');
        setSelectedUser(null);
      }
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (searchMatches.length > 0) {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [searchMatches.length]);

  const scrollInputIntoView = () => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 180);
  };

  if (!isLabManager) {
    return <LabAccessDenied onBack={() => navigation.goBack()} />;
  }

  const canSubmit =
    Boolean(target) &&
    (action !== 'move' || Boolean(source)) &&
    Boolean(submitIdentifier) &&
    !submitting;

  return (
    <Screen withDock={false} scrollRef={scrollRef}>
      <BackButton title="Distribusi Lab" onPress={() => navigation.goBack()} />
      {loading ? (
        <SkeletonList variant="row" count={3} label="Memuat laboratorium…" />
      ) : error ? (
        <ErrorState title="Gagal memuat lab" message={error} onRetry={retry} />
      ) : scoped.length === 0 ? (
        <EmptyState
          icon="business-outline"
          title="Belum ada lab"
          description="Tambahkan lab pada mata kuliah yang ditugaskan sebelum menempatkan praktikan atau Asprak."
          action={
            <Button
              label="Tambah lab"
              variant="primary"
              onPress={() => navigation.navigate('AssistantLabForm', {})}
            />
          }
        />
      ) : (
        <View style={styles.content}>
          <AttentionLabSection
            items={attentionLabs}
            selectedLabId={targetId}
            onPickAction={handlePickFromAttention}
          />

          <View style={styles.formSection}>
            <SectionHeader title="Atur Penempatan" />
            <SegmentedControl<Action>
              accessibilityLabel="Jenis penempatan"
              value={action}
              onChange={handleActionChange}
              options={[
                { value: 'participant', label: 'Praktikan' },
                { value: 'assistant', label: 'Asprak' },
                { value: 'move', label: 'Pindah lab' },
              ]}
            />

            {action === 'move' && !canMoveBetweenLabs ? (
              <Banner
                tone="warning"
                title="Belum bisa pindah lab"
                message="Diperlukan minimal 2 lab aktif pada mata kuliah yang sama untuk memindahkan praktikan."
              />
            ) : null}

            {action === 'move' ? (
              <SelectField
                label="Lab asal"
                options={options(scoped)}
                value={source?.id ?? null}
                onChange={(value) => {
                  setSourceId(value);
                  setTargetId('');
                }}
                placeholder="Pilih lab asal"
              />
            ) : null}

            <SelectField
              label="Lab tujuan"
              options={options(targets)}
              value={target?.id ?? null}
              onChange={setTargetId}
              placeholder={
                action === 'move' && !source
                  ? 'Pilih lab asal terlebih dahulu'
                  : 'Pilih lab tujuan'
              }
            />

            <View style={styles.searchGroup}>
              <TextField
                label={
                  action === 'assistant'
                    ? 'Nama, email, atau NIM Asprak'
                    : 'Nama, email, atau NIM praktikan'
                }
                placeholder="Ketik nama, NIM, atau email…"
                value={identifier}
                onChangeText={handleIdentifierChange}
                onFocus={scrollInputIntoView}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <UserSearchSuggestions
                matches={searchMatches}
                selectedUser={selectedUser}
                onSelect={handleSelectUser}
                onClearSelection={() => {
                  setSelectedUser(null);
                  setIdentifier('');
                }}
              />
            </View>

            <Button
              label={
                action === 'move' ? 'Pindahkan praktikan' : 'Simpan penempatan'
              }
              onPress={submit}
              disabled={!canSubmit}
              loading={submitting}
            />
          </View>
        </View>
      )}
      {feedback ? (
        <Banner
          tone={feedback.ok ? 'success' : 'danger'}
          title={feedback.ok ? 'Tersimpan' : 'Gagal'}
          message={feedback.message}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  formSection: { gap: spacing.md },
  searchGroup: { gap: spacing.xs },
});
