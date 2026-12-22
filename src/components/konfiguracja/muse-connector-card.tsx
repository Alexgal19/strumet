'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Loader2, Unplug } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { ListGroup, ListSection } from '@/components/ui/grouped-list';
import { useToast } from '@/hooks/use-toast';
import { formatDateTime } from '@/lib/date';
import { getFirebaseServices } from '@/lib/firebase';
import { useI18n } from '@/lib/i18n';

interface ConnectorStatus {
  active: boolean;
  createdAt: string | null;
  lastUsedAt: string | null;
}

async function callApi<T>(method: 'GET' | 'POST' | 'DELETE'): Promise<T> {
  const token = await getFirebaseServices()?.auth?.currentUser?.getIdToken();
  if (!token) throw new Error('unauthenticated');
  const response = await fetch('/api/muse/token', { method, headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<T>;
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ variant: 'destructive', title: t('common.error'), description: t('settings.museCopyFailed') });
    }
  }

  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 select-all whitespace-pre-wrap break-words text-sm">{value}</p>
      </div>
      <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={copy} aria-label={`${t('settings.museCopy')}: ${label}`}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
}

/** Połączenie z asystentem Muse: adres konektora, klucz (widoczny raz) i odłączenie. */
export function MuseConnectorCard() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [status, setStatus] = useState<ConnectorStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<'replace' | 'disconnect' | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    callApi<ConnectorStatus>('GET').then(setStatus).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch {
      toast({ variant: 'destructive', title: t('common.error'), description: t('settings.museFailed') });
    } finally {
      setBusy(false);
    }
  }

  const createKey = () =>
    run(async () => {
      const { key, createdAt } = await callApi<{ key: string; createdAt: string }>('POST');
      setNewKey(key);
      setStatus({ active: true, createdAt, lastUsedAt: null });
    });

  const disconnect = () =>
    run(async () => {
      await callApi('DELETE');
      setNewKey(null);
      setStatus({ active: false, createdAt: null, lastUsedAt: null });
      toast({ title: t('settings.museDisconnected') });
    });

  const url = typeof window === 'undefined' ? '' : `${window.location.origin}/api/muse/mcp`;

  if (failed) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <p role="alert" className="text-destructive">{t('settings.museLoadFailed')}</p>
        <Button variant="outline" onClick={load}>{t('settings.museRetry')}</Button>
      </div>
    );
  }
  if (!status) return <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label={t('settings.loading')} />;

  return (
    <div className="max-w-xl space-y-6">
      <ListSection id="muse-status-title" title={t('settings.catMuse')}>
        <ListGroup>
          <div className="px-4 py-3 text-sm">
            <p className="font-medium">{status.active ? t('settings.museActive') : t('settings.museInactive')}</p>
            <p className="mt-0.5 text-muted-foreground">
              {!status.active
                ? t('settings.museAbout')
                : status.lastUsedAt
                  ? t('settings.museLastUsed', { date: formatDateTime(status.lastUsedAt) })
                  : t('settings.museNeverUsed')}
            </p>
          </div>
          <Button
            variant="ghost"
            className="min-h-12 w-full justify-start rounded-none px-4"
            disabled={busy}
            onClick={() => (status.active ? setConfirming('replace') : createKey())}
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
            {status.active ? t('settings.museNewKey') : t('settings.museCreateKey')}
          </Button>
          {status.active && (
            <Button
              variant="ghost"
              className="min-h-12 w-full justify-start rounded-none px-4 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={busy}
              onClick={() => setConfirming('disconnect')}
            >
              <Unplug className="mr-2 h-4 w-4" />
              {t('settings.museDisconnect')}
            </Button>
          )}
        </ListGroup>
      </ListSection>

      {status.active && (
        <ListSection id="muse-connect-title" title={t('settings.museHowTo')}>
          <ListGroup>
            <CopyRow label={t('settings.musePromptLabel')} value={t('settings.musePrompt', { url })} />
            {newKey ? (
              <CopyRow label={t('settings.museKeyLabel')} value={newKey} />
            ) : (
              <p className="px-4 py-3 text-sm text-muted-foreground">{t('settings.museKeyHidden')}</p>
            )}
          </ListGroup>
        </ListSection>
      )}

      <p className="text-sm text-muted-foreground">{t('settings.musePrivacy')}</p>

      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirming === 'disconnect' ? t('settings.museDisconnectTitle') : t('settings.museReplaceTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{confirming === 'disconnect' ? t('settings.museDisconnectDesc') : t('settings.museReplaceDesc')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('settings.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={confirming === 'disconnect' ? disconnect : createKey}>
              {confirming === 'disconnect' ? t('settings.museDisconnect') : t('settings.museNewKey')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
