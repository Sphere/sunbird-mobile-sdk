import { Device } from '@capacitor/device';
import * as SHA1 from 'crypto-js/sha1';

// Values used until initPlatformUtil() has run. SdkImpl.init() calls it first,
// so the services never see them; they match what the old window.device
// fallback gave in this app, which has no cordova-plugin-device.
const DEFAULT_PLATFORM = 'android';
const DEFAULT_DEVICE_ID = '';

let _platform: string | undefined;
let _deviceId: string | undefined;
let _osVersion: string | undefined;

export async function initPlatformUtil(sdkPlatform: 'capacitor'): Promise<void> {
    if (sdkPlatform !== 'capacitor') {
        throw new Error('FATAL_ERROR: Invalid platform');
    }
    const [idResult, infoResult] = await Promise.all([
        Device.getId(),
        Device.getInfo()
    ]);
    _deviceId = SHA1(idResult.identifier).toString();
    _platform = infoResult.platform;
    _osVersion = infoResult.osVersion;
}

export function getPlatform(): string {
    return _platform ?? DEFAULT_PLATFORM;
}

export function getDeviceId(): string {
    return _deviceId ?? DEFAULT_DEVICE_ID;
}

const TELEMETRY_PLATFORM_NAMES: { [platform: string]: string } = {
    android: 'Android',
    ios: 'iOS'
};

/**
 * Value for telemetry `pdata.platform`, e.g. "Android-14" or "iOS-18.2".
 * Read from @capacitor/device in initPlatformUtil, with the same casing
 * cordova-plugin-device gave, so existing reports keep matching.
 */
export function getTelemetryPlatform(): string {
    const platform = getPlatform();
    const name = TELEMETRY_PLATFORM_NAMES[platform] || platform;
    return `${name}-${_osVersion}`;
}
