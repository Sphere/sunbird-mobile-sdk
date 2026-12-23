import { DbService } from '../../../db';
import { DeviceMemoryCheck } from './device-memory-check';
import { ContentEntry } from '../../../content/db/schema';
import { MoveContentResponse, MoveContentStatus, TransferContentContext } from '../transfer-content-handler';
import { ExistingContentAction } from '../..';
import {ContentStorageHandler} from '../../../content/handlers/content-storage-handler';
import { CancellationError } from '../../errors/cancellation-error';
import { LowMemoryError } from '../../errors/low-memory-error';
import { FileService } from '../../../util/file/def/file-service';

jest.mock('../../../content/handlers/content-storage-handler');

describe('DeviceMemoryCheck', () => {
    let deviceMemoryCheck: DeviceMemoryCheck;
    const mockDbService: Partial<DbService> = {};
    const mockFileService: Partial<FileService> = {};

    beforeAll(() => {
        deviceMemoryCheck = new DeviceMemoryCheck(
            mockDbService as DbService,
            mockFileService as FileService
        );
    });

    beforeEach(() => {
        jest.clearAllMocks();
        (ContentStorageHandler as any as jest.Mock<ContentStorageHandler>).mockClear();
    });

    it('should be create a instance of DeviceMemoryCheck', () => {
        expect(deviceMemoryCheck).toBeTruthy();
    });

    it('should check memory before file transfer operation', (done) => {
        // arrange
        // less free space than the 10 KB buffer the check requires
        mockFileService.getFreeDiskSpace = jest.fn().mockResolvedValue(1024);

        const rootContentsInDb: ContentEntry.SchemaMap[] = [{
            identifier: 'IDENTIFIER',
            server_data: 'SERVER_DATA',
            local_data: '{"childNodes": [{"DOWNLOAD": 1}, "do_234", "do_345"], "artifactUrl": "http:///do_123"}',
            mime_type: '',
            manifest_version: 'MAINFEST_VERSION',
            content_type: 'CONTENT_TYPE',
            content_state: 2,
            path: 'SAMPLE_PATH',
            primary_category: 'textbook'
        }];
        const dupContents: MoveContentResponse[] = [
            {
                identifier: 'SAMPLE_IDENTIFIER',
                status: MoveContentStatus.HIGHER_VERSION_IN_DESTINATION
            }
        ];
        const request: TransferContentContext = {
            contentIds: ['SAMPLE_ID'],
            destinationFolder: 'SAMPLE_DESTINATION_FOLDER/',
            contentsInSource: rootContentsInDb,
            hasTransferCancelled: false,
            existingContentAction: ExistingContentAction.KEEP_HIGER_VERSION,
            duplicateContents: dupContents
        };
        // act
        deviceMemoryCheck.execute(request).subscribe(() => {
            done.fail('expected a LowMemoryError');
        }, (e) => {
            // assert
            expect(mockFileService.getFreeDiskSpace).toHaveBeenCalled();
            expect(e instanceof LowMemoryError).toBeTruthy();
            done();
        });
    });

    it('should pass the context on when enough free space is available', (done) => {
        // arrange
        mockFileService.getFreeDiskSpace = jest.fn().mockResolvedValue(1024 * 1024 * 1024);
        const request: TransferContentContext = {
            contentIds: ['SAMPLE_ID'],
            destinationFolder: 'SAMPLE_DESTINATION_FOLDER/',
            sourceFolder: 'SAMPLE_SOURCE_FOLDER/',
            hasTransferCancelled: false
        };
        // act
        deviceMemoryCheck.execute(request).subscribe((context) => {
            // assert
            expect(mockFileService.getFreeDiskSpace).toHaveBeenCalled();
            expect(context).toBe(request);
            done();
        }, (e) => done.fail(e));
    });
});
