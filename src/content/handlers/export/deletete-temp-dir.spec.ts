import {DeleteTempDir} from './deletete-temp-dir';
import {FileService} from '../../../util/file/def/file-service';

const mockSdkPlatform = jest.fn(() => 'cordova');
jest.mock('../../../util/platform/platform-util', () => ({
    getSdkPlatform: () => mockSdkPlatform(),
}));

declare const sbutility;

describe('DeleteTempDir', () => {
    let deleteTempDir: DeleteTempDir;

    beforeAll(() => {
        deleteTempDir = new DeleteTempDir();
    });

    beforeEach(() => {
        mockSdkPlatform.mockReturnValue('cordova');
    });

    it('should create a instance of DeleteTempDir', () => {
        expect(deleteTempDir).toBeTruthy();
    });

    it('should remove content from specific location', (done) => {
        const request = {
            destinationFolder: 'tmp/sample/location'
        } as any;
        sbutility.rm = jest.fn((_, __, cb, err) => cb({body: {id: 'do-123'}}));
        // act
        deleteTempDir.execute(request).then((data) => {
            expect(data.body).toStrictEqual({destinationFolder: 'tmp/sample/location'});
            done();
        });
    });

    it('should not remove content from specific location for error part', (done) => {
        const request = {
            destinationFolder: 'path-not-found'
        } as any;
        sbutility.rm = jest.fn((_, __, cb, err) => err({error: 'error'}));
        // act
        deleteTempDir.execute(request).then((e) => {
            expect(e.body).toStrictEqual({destinationFolder: 'path-not-found'});
            done();
        });
    });

    describe('capacitor', () => {
        const mockFileService = {removeRecursively: jest.fn()} as Partial<FileService> as FileService;

        beforeEach(() => {
            mockSdkPlatform.mockReturnValue('capacitor');
            sbutility.rm = jest.fn();
            (mockFileService.removeRecursively as jest.Mock).mockReset();
        });

        it('should delete the tmp folder with FileService, not sbutility', async () => {
            (mockFileService.removeRecursively as jest.Mock).mockResolvedValue({success: true});
            const request = {destinationFolder: 'file:///export/'} as any;

            const data = await new DeleteTempDir(mockFileService).execute(request);

            expect(mockFileService.removeRecursively).toHaveBeenCalledWith('file:///export/tmp/');
            expect(sbutility.rm).not.toHaveBeenCalled();
            expect(data.body).toBe(request);
        });

        it('should still resolve when the delete fails', async () => {
            (mockFileService.removeRecursively as jest.Mock).mockRejectedValue(new Error('no dir'));
            const request = {destinationFolder: 'file:///export/'} as any;

            const data = await new DeleteTempDir(mockFileService).execute(request);

            expect(data.body).toBe(request);
            expect(sbutility.rm).not.toHaveBeenCalled();
        });
    });
});
