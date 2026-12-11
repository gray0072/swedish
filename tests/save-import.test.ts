import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '@/store/appStore';
import { SAVE_BACKUP_KEY, freshSave, readSaveBackup, summarizeSave } from '@/store/persist';

const file = (xp: number, extra: Record<string, unknown> = {}) => ({
  ...freshSave(),
  wallet: { xp, coins: 7, coinsSpent: 0 },
  ...extra,
});

describe('importing progress', () => {
  beforeEach(() => {
    localStorage.removeItem(SAVE_BACKUP_KEY);
    useAppStore.getState().resetSave(false);
  });

  it('summarises a file, with its export date when it has one', () => {
    expect(summarizeSave(file(120, { exportedAt: '2026-03-04T10:00:00.000Z' }))).toEqual({
      xp: 120,
      coins: 7,
      lessonsPassed: 0,
      exportedAt: '2026-03-04',
    });
    expect(summarizeSave(file(5)).exportedAt).toBeNull();
    expect(() => summarizeSave({ nope: true })).toThrow();
  });

  it('parks the current save as the backup before replacing it', () => {
    useAppStore.getState().addCoins(50);
    expect(useAppStore.getState().importSave(file(300))).toBe(true);
    expect(useAppStore.getState().wallet.xp).toBe(300);
    const backup = readSaveBackup();
    expect(backup?.save.wallet.coins).toBe(50);
    expect(backup?.save.wallet.xp).toBe(0);
  });

  it('keeps one slot: the next import overwrites the backup', () => {
    useAppStore.getState().importSave(file(300));
    useAppStore.getState().importSave(file(900));
    expect(readSaveBackup()?.save.wallet.xp).toBe(300);
  });

  it('leaves both the save and the backup alone for a file that is not a save', () => {
    useAppStore.getState().addCoins(5);
    expect(useAppStore.getState().importSave({ hello: 'world' })).toBe(false);
    expect(useAppStore.getState().wallet.coins).toBe(5);
    expect(readSaveBackup()).toBeNull();
  });

  it('restores the backup and the replaced save becomes the new backup', () => {
    useAppStore.getState().addCoins(50);
    useAppStore.getState().importSave(file(300));
    expect(useAppStore.getState().restoreBackup()).toBe(true);
    expect(useAppStore.getState().wallet).toMatchObject({ xp: 0, coins: 50 });
    expect(readSaveBackup()?.save.wallet.xp).toBe(300);
  });

  it('has nothing to restore without a backup', () => {
    expect(useAppStore.getState().restoreBackup()).toBe(false);
  });

  it('does not carry the file’s export stamp into the save', () => {
    useAppStore.getState().importSave(file(1, { exportedAt: '2026-01-01T00:00:00.000Z' }));
    expect('exportedAt' in useAppStore.getState()).toBe(false);
  });

  it('stamps resetAt when signed in so the cloud merge takes the import as the truth', () => {
    useAppStore.getState().importSave(file(10, { resetAt: null }), true);
    expect(useAppStore.getState().resetAt).not.toBeNull();
    useAppStore.getState().importSave(file(20), false);
    // signed out: this device's own stamp is kept, not replaced by the file's
    expect(useAppStore.getState().resetAt).not.toBeNull();
  });
});
