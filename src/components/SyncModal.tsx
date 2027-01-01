import React, { useRef, useState } from 'react';
import {
  Cloud,
  Copy,
  Download,
  Link2,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { SyncConfig, SyncStatus, TripState } from '../types/trip';
import { buildMagicSyncLink, migrateTripState } from '../utils/storage';

interface SyncModalProps {
  syncConfig: SyncConfig;
  syncStatus: SyncStatus;
  syncError: string;
  tripState: TripState;
  onSaveSyncConfig: (config: SyncConfig) => void;
  onSyncNow: (overrideUrl?: string, overridePasscode?: string) => Promise<void>;
  onImportState: (state: TripState) => void;
  onResetToDefault: () => void;
  onCopyText: (text: string, label: string) => void;
  onClose: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  syncConfig,
  syncStatus,
  syncError,
  tripState,
  onSaveSyncConfig,
  onSyncNow,
  onImportState,
  onResetToDefault,
  onCopyText,
  onClose,
}) => {
  const [url, setUrl] = useState(syncConfig.syncUrl);
  const [passcode, setPasscode] = useState(syncConfig.syncPasscode);
  const [importError, setImportError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: SyncConfig = {
      syncUrl: url.trim(),
      syncPasscode: passcode.trim(),
      lastSyncedAt: syncConfig.lastSyncedAt,
    };
    onSaveSyncConfig(next);
    if (next.syncUrl) {
      await onSyncNow(next.syncUrl, next.syncPasscode);
    }
  };

  const handleDisconnect = () => {
    setUrl('');
    setPasscode('');
    onSaveSyncConfig({ syncUrl: '', syncPasscode: '', lastSyncedAt: '' });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(tripState, null, 2)], { type: 'application/json' });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = `cotswolds-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(dlUrl);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as TripState;
      if (!parsed || !Array.isArray(parsed.days) || !Array.isArray(parsed.reservations)) {
        throw new Error('This file is not a valid Cotswolds 2027 backup JSON.');
      }
      const migrated = migrateTripState(parsed);
      onImportState({ ...migrated, updatedAt: new Date().toISOString() });
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not read backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const magicLink = url.trim() ? buildMagicSyncLink(url, passcode) : '';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Cloud size={20} color="var(--forest)" />
            <h3>PC & Phone Sync + Backup</h3>
          </div>
          <button type="button" className="btn btn-soft btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Cloud Sync Section */}
          <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <h4 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                Zero-Login Google Sheets Cloud Sync
              </h4>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                Keep your reservation checkoffs, flights, car rental info, Key Box code, and Wi-Fi
                automatically synced between your PC and phone. Paste the deployed{' '}
                <code style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                  docs/google-apps-script.js
                </code>{' '}
                Web App URL below.
              </p>
            </div>

            <label className="field-group">
              <span className="field-label">Google Apps Script Web App URL (ending in /exec)</span>
              <input
                className="input"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
              />
            </label>

            <label className="field-group">
              <span className="field-label">Optional Sync Passcode</span>
              <input
                className="input"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Leave blank if not set in script"
              />
            </label>

            {syncError && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: 'var(--hearth-soft)',
                  border: '1px solid var(--hearth-border)',
                  color: 'var(--hearth)',
                  fontSize: '0.82rem',
                }}
              >
                {syncError}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={syncStatus === 'syncing'}
              >
                <RefreshCw size={14} />
                <span>{syncStatus === 'syncing' ? 'Syncing...' : 'Save & Sync Now'}</span>
              </button>

              {magicLink && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onCopyText(magicLink, 'Magic Phone Sync Link')}
                >
                  <Link2 size={14} />
                  <span>Copy Magic Phone Link</span>
                </button>
              )}

              {syncConfig.syncUrl && (
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={handleDisconnect}
                >
                  Disconnect
                </button>
              )}
            </div>

            {magicLink && (
              <p style={{ fontSize: '0.79rem', color: 'var(--ink-muted)' }}>
                Tip: Tap <strong>Copy Magic Phone Link</strong> on your PC and text or email it to
                your phone. Opening that link once automatically connects your phone to the same
                live trip!
              </p>
            )}
          </form>

          {/* Local JSON Backup & Restore */}
          <div
            style={{
              paddingTop: 16,
              borderTop: '1px solid var(--border-stone)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <h4 style={{ fontSize: '1.02rem' }}>Offline JSON Backup & Restore</h4>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              All edits are always saved locally on this device so the app works even with spotty
              Cotswolds rural signal. Export a backup file anytime to move data manually between PC
              and phone.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportJson}>
                <Download size={14} />
                <span>Export Backup JSON</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                <span>Import Backup JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
            </div>
            {importError && (
              <div style={{ fontSize: '0.82rem', color: 'var(--hearth)' }}>{importError}</div>
            )}
          </div>

          {/* Copy Home Base Quick Action + Reset */}
          <div
            style={{
              paddingTop: 16,
              borderTop: '1px solid var(--border-stone)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => onCopyText(tripState.villa.address, 'Home Base Address')}
            >
              <Copy size={13} />
              <span>Copy Cottage Postcode</span>
            </button>

            {!confirmReset ? (
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={13} />
                <span>Reset to Original Doc</span>
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--hearth)', fontWeight: 600 }}>
                  Erase edits?
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'var(--hearth)', color: '#fff' }}
                  onClick={() => {
                    onResetToDefault();
                    setConfirmReset(false);
                    onClose();
                  }}
                >
                  Yes, Reset
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
