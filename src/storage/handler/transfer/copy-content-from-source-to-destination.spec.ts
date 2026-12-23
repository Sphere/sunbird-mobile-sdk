import {CopyContentFromSourceToDestination} from './copy-content-from-source-to-destination';
import { EventsBusService, ExistingContentAction } from '../../..';
import { TransferContentContext, MoveContentResponse, MoveContentStatus } from '../transfer-content-handler';
import { ContentEntry } from '../../../content/db/schema';
import { CancellationError } from '../../errors/cancellation-error';
import { of } from 'rxjs';
import { FileService } from '../../../util/file/def/file-service';

const mockFilesystemRename = jest.fn();
jest.mock('@capacitor/filesystem', () => ({
    Filesystem: {
        rename: (...a: any[]) => mockFilesystemRename(...a),
    },
}));

describe('CopyContentFromSourceToDestination', () => {
    let copyContentFromSourceToDestination: CopyContentFromSourceToDestination;
    const mockEventBusService: Partial<EventsBusService> = {};
    const mockFileService: Partial<FileService> = {};

    const SOURCE_PATH = '/storage/emulated/0/source/content/IDENTIFIER';
    const DESTINATION_FOLDER = '/storage/emulated/0/destination/content/';

    const contentInSource = (path?: string): ContentEntry.SchemaMap[] => [{
        identifier: 'IDENTIFIER',
        server_data: 'SERVER_DATA',
        local_data: '{"childNodes": [{"DOWNLOAD": 1}, "do_234", "do_345"], "artifactUrl": "http:///do_123"}',
        mime_type: '',
        manifest_version: 'MAINFEST_VERSION',
        content_type: 'textbook',
        content_state: 2,
        path,
        primary_category: 'textbook'
    }];

    const buildRequest = (status: MoveContentStatus | undefined, existingContentAction?: ExistingContentAction,
                          identifier = 'IDENTIFIER'): TransferContentContext => ({
        contentIds: ['SAMPLE_ID'],
        destinationFolder: DESTINATION_FOLDER,
        contentsInSource: contentInSource(SOURCE_PATH),
        hasTransferCancelled: false,
        existingContentAction,
        duplicateContents: [{identifier, status} as MoveContentResponse]
    });

    // rename of <dest>/IDENTIFIER to <dest>/IDENTIFIER_temp, copy of the source into <dest>/IDENTIFIER,
    // then removal of the _temp copy and of the source folder
    const expectSourceCopiedOverDestination = () => {
        expect(mockFilesystemRename).toHaveBeenCalledWith({
            from: `file://${DESTINATION_FOLDER}IDENTIFIER`,
            to: `file://${DESTINATION_FOLDER}IDENTIFIER_temp`
        });
        expect(mockFileService.copyDir).toHaveBeenCalledWith(
            'file:///storage/emulated/0/source/content', 'IDENTIFIER',
            'file:///storage/emulated/0/destination/content', 'IDENTIFIER'
        );
        expect((mockFileService.removeRecursively as jest.Mock).mock.calls.map((c) => c[0])).toEqual([
            `file://${DESTINATION_FOLDER}IDENTIFIER_temp`,
            `file://${SOURCE_PATH}`
        ]);
    };

    const expectNothingMoved = () => {
        expect(mockFilesystemRename).not.toHaveBeenCalled();
        expect(mockFileService.copyDir).not.toHaveBeenCalled();
        expect(mockFileService.removeRecursively).not.toHaveBeenCalled();
    };

    beforeAll(() => {
        copyContentFromSourceToDestination = new CopyContentFromSourceToDestination(
            mockEventBusService as EventsBusService,
            mockFileService as FileService
        );
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockFilesystemRename.mockReset();
        mockFilesystemRename.mockResolvedValue(undefined);
        mockFileService.copyDir = jest.fn().mockResolvedValue({});
        mockFileService.removeRecursively = jest.fn().mockResolvedValue({success: true});
        mockEventBusService.emit = jest.fn();
    });

    it('should be create a instance of CopyContentFromSourceToDestination', () => {
        expect(copyContentFromSourceToDestination).toBeTruthy();
    });

    it('should handle storage transfer', (done) => {
        // arrange
        const request: TransferContentContext = {
            contentIds: ['SAMPLE_ID'],
            destinationFolder: 'SAMPLE_DESTINATION_FOLDER/',
            contentsInSource: contentInSource(),
            hasTransferCancelled: true,
        };
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            done.fail('expected a CancellationError');
        }, (e) => {
            // assert: the temp folder in the destination is cleaned up before cancelling
            expect(mockFileService.removeRecursively).toHaveBeenCalledWith('file://SAMPLE_DESTINATION_FOLDER/temp/');
            expect(e instanceof CancellationError).toBeTruthy();
            done();
        });
    });

    it('should handle storage transfer', (done) => {
        // arrange: content is not in the destination, so it is copied into <dest>/temp/
        const request = buildRequest(MoveContentStatus.HIGHER_VERSION_IN_DESTINATION,
            ExistingContentAction.KEEP_HIGER_VERSION, 'SAMPLE_IDENTIFIER');
        mockEventBusService.emit = jest.fn().mockImplementation(() => of({}));
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            // assert
            expect(mockFileService.copyDir).toHaveBeenCalledWith(
                'file:///storage/emulated/0/source/content', 'IDENTIFIER',
                'file:///storage/emulated/0/destination/content/temp', 'IDENTIFIER'
            );
            expect(mockFileService.removeRecursively).not.toHaveBeenCalled();
            expect(mockEventBusService.emit).toHaveBeenCalled();
            done();
        });
    });

    it('should still report progress when copying into the temp folder fails', (done) => {
        // arrange
        const request = buildRequest(MoveContentStatus.HIGHER_VERSION_IN_DESTINATION,
            ExistingContentAction.KEEP_HIGER_VERSION, 'SAMPLE_IDENTIFIER');
        mockFileService.copyDir = jest.fn().mockRejectedValue({code: 'COPY_FAILED'});
        copyContentFromSourceToDestination.execute(request).subscribe((context) => {
            // assert
            expect(mockFileService.copyDir).toHaveBeenCalled();
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expect(context).toBe(request);
            done();
        }, (e) => done.fail(e));
    });

    it('should return StorageTransferProgress', (done) => {
        // arrange
        const request = buildRequest(MoveContentStatus.HIGHER_VERSION_IN_DESTINATION, undefined);
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expectNothingMoved();
            done();
        });
    });

    it('should return void if status is SAME_VERSION_IN_BOT', (done) => {
        // arrange
        const request = buildRequest(MoveContentStatus.SAME_VERSION_IN_BOTH, ExistingContentAction.KEEP_HIGER_VERSION);
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expectNothingMoved();
            done();
        });
    });

    it('should invoked for case ExistingContentAction.KEEP_HIGER_VERSION and status HIGHER_VERSION_IN_DESTINATION', (done) => {
        // arrange
        const request = buildRequest(MoveContentStatus.HIGHER_VERSION_IN_DESTINATION, ExistingContentAction.KEEP_HIGER_VERSION);
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expectNothingMoved();
            done();
        });
    });

    it('should invoked for case ExistingContentAction.KEEP_HIGER_VERSION and status is not matched', (done) => {
        // arrange
        const request = buildRequest(MoveContentStatus.LOWER_VERSION_IN_DESTINATION, ExistingContentAction.KEEP_HIGER_VERSION);
        // act
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expectSourceCopiedOverDestination();
            done();
        });
    });

    it('should invoked for case ExistingContentAction.KEEP_LOWER_VERSION and status LOWER_VERSION_IN_DESTINATION', (done) => {
        // arrange
        const request = buildRequest(MoveContentStatus.LOWER_VERSION_IN_DESTINATION, ExistingContentAction.KEEP_LOWER_VERSION);
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expectNothingMoved();
            done();
        });
    });

    it('should invoked for case ExistingContentAction.KEEP_LOWER_VERSION and status is not matched', (done) => {
        // arrange
        const request = buildRequest(undefined, ExistingContentAction.KEEP_LOWER_VERSION);
        // act
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expectSourceCopiedOverDestination();
            done();
        });
    });

    it('should invoked for case ExistingContentAction.KEEP_SOURCE', (done) => {
        // arrange
        const request = buildRequest(undefined, ExistingContentAction.KEEP_SOURCE);
        // act
        copyContentFromSourceToDestination.execute(request).subscribe(() => {
            expect(mockEventBusService.emit).toHaveBeenCalled();
            expectSourceCopiedOverDestination();
            done();
        });
    });
});
