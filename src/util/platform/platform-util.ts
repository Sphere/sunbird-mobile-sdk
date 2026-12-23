import { Device } from '@capacitor/device';
import * as SHA1 from 'crypto-js/sha1';

let _platform: string | undefined;
let _deviceId: string | undefined;
let _osVersion: string | undefined;
let _sdkPlatform: 'cordova' | 'web' | 'capacitor' = 'capacitor';
let _initialized = false;

export async function initPlatformUtil(sdkPlatform: 'cordova' | 'web' | 'capacitor'): Promise<void> {
    _sdkPlatform = sdkPlatform;
    if (sdkPlatform === 'capacitor') {
        const [idResult, infoResult] = await Promise.all([
            Device.getId(),
            Device.getInfo()
        ]);
        _deviceId = SHA1(idResult.identifier).toString();
        _platform = infoResult.platform;
        _osVersion = infoResult.osVersion;
    } else {
        _platform = (typeof window !== 'undefined' && (window as any).device)
            ? (window as any).device.platform.toLowerCase()
            : 'android';
        _deviceId = (typeof window !== 'undefined' && (window as any).device)
            ? SHA1((window as any).device.uuid).toString()
            : '';
    }
    _initialized = true;
}

export function getPlatform(): string {
    if (_initialized && _platform !== undefined) {
        return _platform;
    }
    // Cordova fallback — safe for Cordova path where window.device is available
    return (typeof window !== 'undefined' && (window as any).device)
        ? (window as any).device.platform.toLowerCase()
        : 'android';
}

export function getDeviceId(): string {
    if (_initialized && _deviceId !== undefined) {
        return _deviceId;
    }
    return (typeof window !== 'undefined' && (window as any).device)
        ? SHA1((window as any).device.uuid).toString()
        : '';
}

export function getSdkPlatform(): 'cordova' | 'web' | 'capacitor' {
    return _sdkPlatform;
}

const TELEMETRY_PLATFORM_NAMES: { [platform: string]: string } = {
    android: 'Android',
    ios: 'iOS'
};

/**
 * Value for telemetry `pdata.platform`, e.g. "Android-14" or "iOS-18.2".
 * Capacitor mode uses @capacitor/device (read in initPlatformUtil) with the
 * same casing cordova-plugin-device gave, so existing reports keep matching.
 * Cordova mode, or before init, keeps the old window.device value.
 */
export function getTelemetryPlatform(): string {
    if (_initialized && _sdkPlatform === 'capacitor' && _platform !== undefined) {
        const name = TELEMETRY_PLATFORM_NAMES[_platform] || _platform;
        return `${name}-${_osVersion}`;
    }
    const device = typeof window === 'undefined' ? undefined : (window as any).device;
    return `${device?.platform}-${device?.version || device?.sdkVersion}`;
}
