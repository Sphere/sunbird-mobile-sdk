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

    it('should return the Capacitor shim without any global set', () => {
        const manager = mod.getDownloadManager();
        expect(typeof manager.enqueue).toBe('function');
        expect(typeof manager.fetchSpeedLog).toBe('function');
        expect((window as any).downloadManager).toBeUndefined();
    });

    it('should create the Capacitor shim once', () => {
        expect(mod.getDownloadManager()).toBe(mod.getDownloadManager());
    });

    it('should send enqueue to the Capacitor plugin', (done) => {
        mockEnqueue.mockResolvedValue({id: '42'});
        mod.getDownloadManager().enqueue({uri: 'https://x/y.zip', title: 't'} as any, (err, id) => {
            expect(err).toBeUndefined();
            expect(id).toBe('42');
            expect(mockEnqueue).toHaveBeenCalledWith(expect.objectContaining({url: 'https://x/y.zip', headers: []}));
            done();
        });
    });

});
