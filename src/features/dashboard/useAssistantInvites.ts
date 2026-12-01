import { useState } from 'react';

import { splitIdentifierList } from '../../domain/studentGroup';
import { inviteAssistants } from '../../services/sessionServer/enrollment';

export type InviteNotice = { tone: 'success' | 'danger'; message: string };

export type AssistantInvitesState = {
  emails: string;
  setEmails: (value: string) => void;
  sending: boolean;
  notice: InviteNotice | null;
  send: () => Promise<void>;
};

/** Undangan Asprak bulk: tempel daftar email, worker menulis undangannya (asumsi 5). */
export function useAssistantInvites(): AssistantInvitesState {
  const [emails, setEmails] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<InviteNotice | null>(null);

  const send = async () => {
    const list = splitIdentifierList(emails);
    if (!list.length || sending) return;
    setSending(true);
    setNotice(null);
    try {
      const result = await inviteAssistants(list);
      if (!result.ok) {
        setNotice({ tone: 'danger', message: result.message });
        return;
      }
      const { invited, alreadyInvited, invalid } = result.data;
      const parts = [`${invited.length} diundang`];
      if (alreadyInvited) parts.push(`${alreadyInvited} sudah diundang`);
      if (invalid.length) parts.push(`tidak valid: ${invalid.join(', ')}`);
      setNotice({ tone: 'success', message: `${parts.join(', ')}.` });
      setEmails(invalid.join('\n'));
    } finally {
      setSending(false);
    }
  };

  return { emails, setEmails, sending, notice, send };
}
