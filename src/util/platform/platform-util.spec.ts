// With esModuleInterop, `import * as SHA1 from 'crypto-js/sha1'` yields a non-callable namespace
// object under ts-jest. Flag the real module as an ES module so the namespace import is the function itself.
jest.mock('crypto-js/sha1', () => {
    const mockRealSha1 = jest.requireActual('crypto-js/sha1');
    const mockSha1: any = (...args) => mockRealSha1(...args);
    mockSha1.__esModule = true;
    return mockSha1;
});

const mockGetInfo = jest.fn();
const mockGetId = jest.fn();
jest.mock('@capacitor/device', () => ({
    Device: {
        getInfo: (...args: any[]) => mockGetInfo(...args),
        getId: (...args: any[]) => mockGetId(...args)
    }
}));

type PlatformUtil = typeof import('./platform-util');

describe('platform-util getTelemetryPlatform', () => {
    let util: PlatformUtil;

    beforeEach(() => {
        jest.resetModules();
        mockGetInfo.mockReset();
        mockGetId.mockResolvedValue({identifier: 'abc'});
        delete (window as any).device;
        util = require('./platform-util');
    });

    afterEach(() => {
        delete (window as any).device;
    });

    it('should return Android-<osVersion> in capacitor mode on android', async () => {
        mockGetInfo.mockResolvedValue({platform: 'android', osVersion: '14'});
        await util.initPlatformUtil('capacitor');
        expect(util.getTelemetryPlatform()).toBe('Android-14');
    });

    it('should return iOS-<osVersion> in capacitor mode on ios', async () => {
        mockGetInfo.mockResolvedValue({platform: 'ios', osVersion: '18.2'});
        await util.initPlatformUtil('capacitor');
        expect(util.getTelemetryPlatform()).toBe('iOS-18.2');
    });

    it('should keep unknown platform names as given', async () => {
        mockGetInfo.mockResolvedValue({platform: 'web', osVersion: '10'});
        await util.initPlatformUtil('capacitor');
        expect(util.getTelemetryPlatform()).toBe('web-10');
    });

    it('should not need window.device in capacitor mode', async () => {
        mockGetInfo.mockResolvedValue({platform: 'android', osVersion: '13'});
        await util.initPlatformUtil('capacitor');
        expect((window as any).device).toBeUndefined();
        expect(util.getTelemetryPlatform()).toBe('Android-13');
    });

    it('should use window.device in cordova mode', async () => {
        (window as any).device = {platform: 'Android', version: '12', uuid: 'u'};
        await util.initPlatformUtil('cordova');
        expect(util.getTelemetryPlatform()).toBe('Android-12');
        expect(mockGetInfo).not.toHaveBeenCalled();
    });

    it('should fall back to sdkVersion when window.device has no version', () => {
        (window as any).device = {platform: 'Android', sdkVersion: '30'};
        expect(util.getTelemetryPlatform()).toBe('Android-30');
    });

    it('should return the old undefined value before init when there is no window.device', () => {
        expect(util.getTelemetryPlatform()).toBe('undefined-undefined');
    });
});
