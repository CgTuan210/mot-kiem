import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8');

describe('iOS Capacitor 8.7.2 & Xcode 27.2 config guards', () => {
  it('SceneDelegate không override thuộc tính non-open prefersHomeIndicatorAutoHidden của CAPBridgeViewController', () => {
    const scene = read('ios/App/App/SceneDelegate.swift');
    expect(scene).not.toMatch(/override\s+var\s+prefersHomeIndicatorAutoHidden/);
    expect(scene).toContain('CAPBridgeViewController()');
    expect(scene).toContain('SceneDelegateProxy.shared.scene(');
  });

  it('capacitor.config.json bật SystemBars.hidden để tự ẩn home indicator + status bar chuẩn Capacitor 8', () => {
    const cfg = JSON.parse(read('capacitor.config.json'));
    expect(cfg.plugins?.SystemBars?.hidden).toBe(true);
    expect(cfg.plugins?.StatusBar?.overlaysWebView).toBe(true);
    expect(cfg.ios?.contentInset).toBe('never');
  });

  it('Info.plist có UIApplicationSceneManifest và khóa màn ngang', () => {
    const plist = read('ios/App/App/Info.plist');
    expect(plist).toContain('<key>UIApplicationSceneManifest</key>');
    expect(plist).toContain('SceneDelegate');
    expect(plist).toContain('UIInterfaceOrientationLandscapeLeft');
    expect(plist).toContain('UIInterfaceOrientationLandscapeRight');
  });

  it('project.pbxproj và Podfile giữ IPHONEOS_DEPLOYMENT_TARGET >= 15.0', () => {
    const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
    const targets = pbx.match(/IPHONEOS_DEPLOYMENT_TARGET = [\d.]+;/g) ?? [];
    expect(targets.length).toBeGreaterThanOrEqual(4);
    for (const t of targets) {
      const ver = parseFloat(t.replace(/[^\d.]/g, ''));
      expect(ver).toBeGreaterThanOrEqual(15.0);
    }
    const podfile = read('ios/App/Podfile');
    expect(podfile).toContain("platform :ios, '15.0'");
  });

  it('Info.plist và SceneDelegate đăng ký và chuyển tiếp deep link motkiem:// cho Telegram OAuth', () => {
    const plist = read('ios/App/App/Info.plist');
    expect(plist).toContain('<key>CFBundleURLTypes</key>');
    expect(plist).toContain('<string>motkiem</string>');
    const scene = read('ios/App/App/SceneDelegate.swift');
    expect(scene).toContain('motkiem:deeplink');
    expect(scene).toContain('__motkiemDeepLink');
    const worker = read('worker/src/index.ts');
    expect(worker).toContain("const IOS_OAUTH_REDIRECT = 'motkiem://auth';");
    expect(worker).toContain("url.searchParams.get('app') === 'ios'");
  });
});
