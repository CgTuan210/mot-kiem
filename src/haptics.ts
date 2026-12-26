import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar } from '@capacitor/status-bar';
import type { SlashKind } from './logic';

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

  hit(stage: number, kind: SlashKind) {
    if (kind === 'big' || kind === 'parry' || stage >= 4) {
      this.impact(ImpactStyle.Heavy);
    } else if (stage >= 3) {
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
