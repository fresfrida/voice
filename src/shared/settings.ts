// The only code that touches chrome.storage.
import { DEFAULT_SETTINGS, type StoredSettings } from "./types";

export async function getSettings(): Promise<StoredSettings> {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  return { ...DEFAULT_SETTINGS, ...stored } as StoredSettings;
}

export async function updateSettings(partial: Partial<StoredSettings>): Promise<void> {
  await chrome.storage.local.set(partial);
}
