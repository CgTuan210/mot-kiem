import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar } from '@capacitor/status-bar';
import type { SlashKind } from './types';

const isNative = () => {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export async function initIosSystemUi(): Promise<void> {
  if (!isNative()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.hide();
  } catch {
    /* ignore on unsupported platforms */
  }
}

export class HapticFeedback {
  public enabled = true;

  private impact(style: ImpactStyle) {
    if (!this.enabled || !isNative()) return;
    Haptics.impact({ style }).catch(() => {});
  }

  private notify(type: NotificationType) {
    if (!this.enabled || !isNative()) return;
    Haptics.notification({ type }).catch(() => {});
  }

  hit(stageIndex: number, kind: SlashKind) {
    if (
      kind === 'ulti' ||
      kind === 'execute' ||
      kind === 'parryCounter' ||
      kind === 'charge' ||
      stageIndex >= 2
    ) {
      this.impact(ImpactStyle.Heavy);
    } else if (kind === 'combo3' || kind === 'skill1' || kind === 'skill2' || stageIndex >= 1) {
      this.impact(ImpactStyle.Medium);
    } else {
      this.impact(ImpactStyle.Light);
    }
  }

  block() {
    this.impact(ImpactStyle.Medium);
  }

  perfectBlock() {
    this.impact(ImpactStyle.Heavy);
    this.notify(NotificationType.Success);
  }

  postureBreak() {
    this.impact(ImpactStyle.Heavy);
    this.notify(NotificationType.Success);
  }

  execute() {
    this.impact(ImpactStyle.Heavy);
    this.notify(NotificationType.Success);
  }

  unblockableWarn() {
    this.notify(NotificationType.Warning);
  }

  chargeReady() {
    this.impact(ImpactStyle.Light);
  }

  hurt() {
    this.notify(NotificationType.Warning);
  }

  guardBreak() {
    this.notify(NotificationType.Error);
  }

  slam() {
    this.impact(ImpactStyle.Medium);
  }
}
