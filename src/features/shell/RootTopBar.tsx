import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';

import type { RootStackParamList } from '../../app/navigation';
import { isAssistantRole } from '../../domain/asprakScope';
import { AppTopBar } from '../../shared/ui';
import { useAuth } from '../../state';
import { NotificationBellButton } from '../notifications/NotificationBellButton';

type Props = {
  /** Override the portal caption; defaults to the signed-in role's portal. */
  subtitle?: string;
  /** Extra actions appended after the standard shortcuts. */
  trailing?: ReactNode;
  /** Visual variant: 'default' | 'banner' (default: 'banner'). */
  variant?: 'default' | 'banner';
};

/**
 * The single top bar used by every root-level page. Keeping the brand,
 * portal caption and shortcut trio in one place makes the chrome identical
 * on Home, Schedule, Attendance, Calendar and Profile.
 */
export function RootTopBar({
  subtitle,
  trailing,
  variant = 'default',
}: Props) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const portal =
    subtitle ??
    (user?.role === 'lab_assistant'
      ? 'Portal Aslab'
      : isAssistantRole(user?.role)
        ? 'Portal Asisten'
        : 'Portal Praktikan');

  return (
    <AppTopBar
      title="LabPresensi"
      subtitle={portal}
      variant={variant}
      trailing={
        <>
          <NotificationBellButton
            onPress={() => navigation.navigate('Notifications')}
          />
          {trailing}
        </>
      }
    />
  );
}
