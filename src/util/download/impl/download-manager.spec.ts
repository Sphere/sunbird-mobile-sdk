const mockEnqueue = jest.fn();
const mockFetchSpeedLog = jest.fn();
jest.mock('capacitor-plugin-downloadmanager', () => ({
    DownloadManager: {
        enqueue: (...a: any[]) => mockEnqueue(...a),
        query: jest.fn(),
        remove: jest.fn(),
        fetchSpeedLog: (...a: any[]) => mockFetchSpeedLog(...a),
    }
}));

const mockSdkPlatform = jest.fn();
jest.mock('../../platform/platform-util', () => ({
    getSdkPlatform: () => mockSdkPlatform(),
}));

type DownloadManagerModule = typeof import('./download-manager');

describe('getDownloadManager', () => {
    let mod: DownloadManagerModule;

    beforeEach(() => {
        jest.resetModules();
        mockEnqueue.mockReset();
        mockFetchSpeedLog.mockReset();
        delete (window as any).downloadManager;
        mod = require('./download-manager');
    });

    afterEach(() => {
        delete (window as any).downloadManager;
    });

    it('should return the Capacitor shim in capacitor mode without any global set', () => {
        mockSdkPlatform.mockReturnValue('capacitor');
        const manager = mod.getDownloadManager();
        expect(typeof manager.enqueue).toBe('function');
        expect(typeof manager.fetchSpeedLog).toBe('function');
        expect((window as any).downloadManager).toBeUndefined();
    });

    it('should create the Capacitor shim once', () => {
        mockSdkPlatform.mockReturnValue('capacitor');
        expect(mod.getDownloadManager()).toBe(mod.getDownloadManager());
    });

    it('should send enqueue to the Capacitor plugin', (done) => {
        mockSdkPlatform.mockReturnValue('capacitor');
        mockEnqueue.mockResolvedValue({id: '42'});
        mod.getDownloadManager().enqueue({uri: 'https://x/y.zip', title: 't'} as any, (err, id) => {
            expect(err).toBeUndefined();
            expect(id).toBe('42');
            expect(mockEnqueue).toHaveBeenCalledWith(expect.objectContaining({url: 'https://x/y.zip', headers: []}));
            done();
        });
    });

    it('should return the Cordova global in cordova mode', () => {
        mockSdkPlatform.mockReturnValue('cordova');
        const cordovaManager = {enqueue: jest.fn()};
        (window as any).downloadManager = cordovaManager;
        expect(mod.getDownloadManager()).toBe(cordovaManager);
        expect(mockEnqueue).not.toHaveBeenCalled();
    });
});
