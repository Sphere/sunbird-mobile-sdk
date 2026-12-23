import { CopyToDestination } from './copy-to-destination';
import {FileService} from '../../../util/file/def/file-service';
import {ContentEntry} from '../../db/schema';
import {Response} from '../../../api';
import { FilePathService } from '../../../services/file-path/file-path.service';
import { FilePaths } from '../../../services/file-path/file-path.enum';
import { getPlatform } from '../../../util/platform/platform-util';

// FilePathService calls Capacitor Filesystem.getUri, which is unavailable under jsdom.
jest.mock('../../../services/file-path/file-path.service', () => ({
    FilePathService: {
        getFilePath: jest.fn(() => Promise.resolve('file:///cache-folder/'))
    }
}));
jest.mock('../../../util/platform/platform-util', () => ({
    getPlatform: jest.fn(() => 'android')
}));

describe('CopyToDestination', () => {
    let copyToDestination: CopyToDestination;
    const mockFileService: Partial<FileService> = {
        copyFile: jest.fn(() => Promise.resolve({} as any))
    };

    const contentEntrySchema: ContentEntry.SchemaMap[] = [{
        identifier: 'IDENTIFIER',
        server_data: 'SERVER_DATA',
        local_data: '{"children": [{"DOWNLOAD": 1}, "do_234", "do_345"], "artifactUrl": "http:///do_123"}',
        mime_type: 'MIME_TYPE',
        manifest_version: 'MAINFEST_VERSION',
        content_type: 'CONTENT_TYPE',
        content_state: 2,
        primary_category: 'textbook'
    }];

    const buildResponse = (): Response => {
        const response: Response = new Response();
        response.body = {
            destinationFolder: 'SAMPLE_DESTINATION_FOLDER',
            tmpLocationPath: 'SAMPLE_TEMP_PATH',
            contentModelsToExport: contentEntrySchema,
            items: ['artifactUrl'],
            metadata: {'SAMPLE_KEY': 'SAMPLE_META_DATA'},
            ecarFilePath: 'sampledir/samplefile'
        };
        return response;
    };

    beforeAll(() => {
        copyToDestination = new CopyToDestination(mockFileService as FileService);
    });

    beforeEach(() => {
        jest.clearAllMocks();
        (getPlatform as jest.Mock).mockReturnValue('android');
    });

    it('should be create a instance of copy asset', () => {
        expect(copyToDestination).toBeTruthy();
    });

    it('should copy the file to the requested folder when saveLocally is true', async () => {
        // arrange
        mockFileService.copyFile = jest.fn(() => Promise.resolve({} as any));
        copyToDestination = new CopyToDestination(mockFileService as FileService);
        const contentExportRequest = {
            destinationFolder: 'dest-folder',
            contentIds: [''],
            saveLocally: true
        };
        const response = buildResponse();
        // act
        const result = await copyToDestination.execute(response, contentExportRequest);
        // assert
        expect(result).toBe(response);
        expect(FilePathService.getFilePath).toHaveBeenCalledWith(FilePaths.CACHE);
        expect(mockFileService.copyFile).toHaveBeenCalledWith('sampledir', 'samplefile', 'dest-folder', 'samplefile');
    });

    it('should copy the file to the documents folder on iOS when saveLocally is false', async () => {
        // arrange
        (getPlatform as jest.Mock).mockReturnValue('ios');
        mockFileService.copyFile = jest.fn(() => Promise.resolve({} as any));
        copyToDestination = new CopyToDestination(mockFileService as FileService);
        const contentExportRequest = {
            destinationFolder: 'dest-folder',
            contentIds: [''],
            saveLocally: false
        };
        const response = buildResponse();
        // act
        const result = await copyToDestination.execute(response, contentExportRequest);
        // assert
        expect(result).toBe(response);
        expect(FilePathService.getFilePath).toHaveBeenCalledWith(FilePaths.DOCUMENTS);
        expect(mockFileService.copyFile).toHaveBeenCalledWith('sampledir', 'samplefile',
            'file:///cache-folder/', 'samplefile');
    });

    it('should copy the file using FileService', async () => {
        // arrange
        mockFileService.copyFile = jest.fn(() => Promise.resolve({} as any));
        copyToDestination = new CopyToDestination(mockFileService as FileService);
        const response = buildResponse();
        const contentExportRequest = {
            destinationFolder: 'dest-folder',
            contentIds: [''],
            saveLocally: false
        };
        // act
        const result = await copyToDestination.execute(response, contentExportRequest);
        // assert
        expect(result).toBe(response);
        expect(mockFileService.copyFile).toHaveBeenCalledWith('sampledir', 'samplefile',
            'file:///cache-folder/', 'samplefile');
    });

    it('should reject if FileService.copyFile fails', async () => {
        // arrange
        mockFileService.copyFile = jest.fn(() => Promise.reject(new Error('copy failed')));
        copyToDestination = new CopyToDestination(mockFileService as FileService);
        const contentExportRequest = {
            destinationFolder: 'dest-folder',
            contentIds: [''],
            saveLocally: true
        };
        // act / assert
        await expect(copyToDestination.execute(buildResponse(), contentExportRequest)).rejects.toThrow('copy failed');
    });

});
