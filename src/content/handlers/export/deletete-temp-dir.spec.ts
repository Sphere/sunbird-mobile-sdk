import {DeleteTempDir} from './deletete-temp-dir';
import {FileService} from '../../../util/file/def/file-service';

describe('DeleteTempDir', () => {
    const mockFileService = {removeRecursively: jest.fn()} as Partial<FileService> as FileService;

    beforeEach(() => {
        (mockFileService.removeRecursively as jest.Mock).mockReset();
    });

    it('should create a instance of DeleteTempDir', () => {
        expect(new DeleteTempDir(mockFileService)).toBeTruthy();
    });

    it('should delete the tmp folder with FileService', async () => {
        (mockFileService.removeRecursively as jest.Mock).mockResolvedValue({success: true});
        const request = {destinationFolder: 'file:///export/'} as any;

        const data = await new DeleteTempDir(mockFileService).execute(request);

        expect(mockFileService.removeRecursively).toHaveBeenCalledWith('file:///export/tmp/');
        expect(data.body).toBe(request);
    });

    it('should still resolve when the delete fails', async () => {
        (mockFileService.removeRecursively as jest.Mock).mockRejectedValue(new Error('no dir'));
        const request = {destinationFolder: 'file:///export/'} as any;

        const data = await new DeleteTempDir(mockFileService).execute(request);

        expect(data.body).toBe(request);
    });
});
