import { Capacitor } from '@capacitor/core';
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
  inventory?: { kind: string; id: string }[];
}

export function isOnlineConfigured(): boolean {
  // Temporarily disabled while focusing on core offline gameplay.
  return false;
}

export function isNativeIos(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

export function getSessionToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(SESSION_KEY) : null;
  } catch {
    return null;
  }
}

function storeSessionToken(token: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SESSION_KEY, token);
  } catch {
    // Ignore storage errors on restricted browsers.
  }
}

export function consumeSessionFromUrl(rawUrl: string): string | null {
  const hashIdx = rawUrl.indexOf('#');
  if (hashIdx === -1) return null;
  const params = new URLSearchParams(rawUrl.slice(hashIdx + 1));
  const token = params.get('session');
  if (!token) return null;
  storeSessionToken(token);
  return token;
}

export function consumeSessionFromUrlHash(): string | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { __motkiemDeepLink?: string };
  if (typeof win.__motkiemDeepLink === 'string' && win.__motkiemDeepLink) {
    const raw = win.__motkiemDeepLink;
    delete win.__motkiemDeepLink;
    const token = consumeSessionFromUrl(raw);
    if (token) return token;
  }
  if (!window.location.hash.includes('session=')) return null;
  const token = consumeSessionFromUrl(window.location.hash);
  if (!token) return null;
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
  const base = `${API_BASE}/api/auth/telegram/start`;
  return isNativeIos() ? `${base}?app=ios` : base;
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

export type FetchMeResult =
  | { ok: true; profile: ServerProfile }
  | { ok: false; reason: 'not_configured' | 'unauthorized' | 'network' | 'http'; status?: number };

export async function fetchMeResult(): Promise<FetchMeResult> {
  if (!isOnlineConfigured()) return { ok: false, reason: 'not_configured' };
  const token = getSessionToken();
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`${API_BASE}/api/me`, { headers, credentials: 'include' });
    if (res.status === 401) return { ok: false, reason: 'unauthorized', status: 401 };
    if (!res.ok) return { ok: false, reason: 'http', status: res.status };
    const data = (await res.json()) as { ok?: boolean; profile?: ServerProfile };
    if (data?.ok && data.profile) return { ok: true, profile: data.profile };
    return { ok: false, reason: 'http', status: res.status };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function fetchMe(): Promise<ServerProfile | null> {
  const res = await fetchMeResult();
  return res.ok ? res.profile : null;
}

export async function pushCloudSave(dataJson: string, version: number): Promise<{ ok: boolean; version?: number; error?: string } | null> {
  return apiRequest('/api/save', {
    method: 'PUT',
    body: JSON.stringify({ dataJson, version }),
  });
}

export async function claimStageClearOnline(stageIndex: number, runId: string): Promise<{
  ok: boolean;
  xuAwarded?: number;
  xu?: number;
  isFirstClear?: boolean;
  multiplier?: number;
  error?: string;
} | null> {
  return apiRequest('/api/stage-clear', {
    method: 'POST',
    body: JSON.stringify({ stageIndex, runId }),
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
