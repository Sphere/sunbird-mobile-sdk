import { FileServiceImpl } from './file-service-impl';
import { Filesystem } from '@capacitor/filesystem';

jest.mock('@capacitor/filesystem', () => ({
    Filesystem: {
        readdir: jest.fn(),
        stat: jest.fn(),
    },
    Encoding: {},
    Directory: {},
}));

describe('FileServiceImpl', () => {
    let fileService: FileServiceImpl;

    beforeEach(() => {
        jest.clearAllMocks();
        fileService = new FileServiceImpl();
        (Filesystem.readdir as jest.Mock).mockResolvedValue({ files: [{ name: 'do_1' }, 'manifest.json'] });
        (Filesystem.stat as jest.Mock).mockImplementation(({ path }) => Promise.resolve({
            type: path.endsWith('.json') ? 'file' : 'directory',
            uri: path,
        }));
    });

    describe('listDir', () => {
        it('should keep the file:/// scheme when joining entry paths', async () => {
            const entries = await fileService.listDir('file:///storage/emulated/0/Android/data/app/files/content/');

            expect(Filesystem.stat).toHaveBeenCalledWith({ path: 'file:///storage/emulated/0/Android/data/app/files/content/do_1' });
            expect(Filesystem.stat).toHaveBeenCalledWith({ path: 'file:///storage/emulated/0/Android/data/app/files/content/manifest.json' });
            expect(entries.map((e) => [e.name, e.isDirectory, e.isFile])).toEqual([
                ['do_1', true, false],
                ['manifest.json', false, true],
            ]);
        });

        it('should join a plain path without a trailing slash', async () => {
            const entries = await fileService.listDir('/storage/emulated/0/content');

            expect(entries[0].fullPath).toBe('/storage/emulated/0/content/do_1');
        });

        it('should rethrow when the directory cannot be read', async () => {
            (Filesystem.readdir as jest.Mock).mockRejectedValue(new Error('missing'));
            jest.spyOn(console, 'error').mockImplementation(() => undefined);

            await expect(fileService.listDir('file:///storage/missing')).rejects.toThrow('missing');
        });
    });
});
