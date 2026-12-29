import type { SkinId } from './skins';

const SESSION_KEY = 'motkiem_session_v1';
const API_BASE = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE ?? '').replace(/\/$/, '');

export interface ServerProfile {
  userId: string;
  displayName: string;
  xu: number;
  starterCharacter: SkinId | null;
  unlockedCharacters: SkinId[];
  saveVersion: number;
  dataJson: string;
  clearedStages: number[];
}

export function isOnlineConfigured(): boolean {
  return API_BASE.length > 0;
}

export function getSessionToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(SESSION_KEY) : null;
  } catch {
    return null;
  }
}

export function consumeSessionFromUrlHash(): string | null {
  if (typeof window === 'undefined' || !window.location.hash.includes('session=')) return null;
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('session');
  if (!token) return null;
  try {
    localStorage.setItem(SESSION_KEY, token);
  } catch {
    // Ignore storage errors on restricted browsers.
  }
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return token;
}

export function clearSessionToken(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function telegramLoginUrl(): string | null {
  if (!isOnlineConfigured()) return null;
  return `${API_BASE}/api/auth/telegram/start`;
}

export function getApiBase(): string {
  return API_BASE;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  if (!isOnlineConfigured()) return null;
  const token = getSessionToken();
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: 'include' });
    if (res.status === 401) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchMe(): Promise<ServerProfile | null> {
  const res = await apiRequest<{ ok: boolean; profile?: ServerProfile }>('/api/me');
  return res?.ok && res.profile ? res.profile : null;
}

export async function pushCloudSave(dataJson: string, version: number): Promise<{ ok: boolean; version?: number; error?: string } | null> {
  return apiRequest('/api/save', {
    method: 'PUT',
    body: JSON.stringify({ dataJson, version }),
  });
}

export async function claimStageClearOnline(stageIndex: number): Promise<{
  ok: boolean;
  xuAwarded?: number;
  xu?: number;
  isFirstClear?: boolean;
  multiplier?: number;
} | null> {
  return apiRequest('/api/stage-clear', {
    method: 'POST',
    body: JSON.stringify({ stageIndex }),
  });
}

export async function lockStarterOnline(characterId: SkinId): Promise<{
  ok: boolean;
  starterCharacter?: SkinId;
  unlockedCharacters?: SkinId[];
  error?: string;
} | null> {
  return apiRequest('/api/character/starter', {
    method: 'POST',
    body: JSON.stringify({ characterId }),
  });
}

export async function unlockCharacterOnline(characterId: SkinId): Promise<{
  ok: boolean;
  xu?: number;
  unlockedCharacters?: SkinId[];
  error?: string;
} | null> {
  return apiRequest('/api/character/unlock', {
    method: 'POST',
    body: JSON.stringify({ characterId }),
  });
}

export async function buyScytheOnline(): Promise<{
  ok: boolean;
  xu?: number;
  weaponId?: string;
  error?: string;
} | null> {
  return apiRequest('/api/shop/scythe', { method: 'POST' });
}

export async function buyCosmeticOnline(cosmeticId: string): Promise<{
  ok: boolean;
  xu?: number;
  cosmeticId?: string;
  error?: string;
} | null> {
  return apiRequest('/api/shop/cosmetic', {
    method: 'POST',
    body: JSON.stringify({ cosmeticId }),
  });
}

export async function buyEquipmentOnline(kind: 'armor' | 'ring', itemId: string): Promise<{
  ok: boolean;
  xu?: number;
  kind?: 'armor' | 'ring';
  itemId?: string;
  error?: string;
} | null> {
  return apiRequest('/api/shop/equipment', {
    method: 'POST',
    body: JSON.stringify({ kind, itemId }),
  });
}
