import {DeleteSourceFolder} from './delete-source-folder';
import { EventsBusService, ExistingContentAction } from '../../..';
import { ContentEntry } from '../../../content/db/schema';
import { MoveContentResponse, MoveContentStatus, TransferContentContext } from '../transfer-content-handler';
import { FileService } from '../../../util/file/def/file-service';

describe('DeleteSourceFolder', () => {
    let deleteSourceFolder: DeleteSourceFolder;
    const mockEventsBusService: Partial<EventsBusService> = {};
    const mockFileService: Partial<FileService> = {};

    const contentInSource = (): ContentEntry.SchemaMap[] => [{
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

    const buildRequest = (dupContents: MoveContentResponse[],
                          existingContentAction?: ExistingContentAction): TransferContentContext => ({
        contentIds: ['SAMPLE_ID'],
        destinationFolder: 'SAMPLE_DESTINATION_FOLDER/',
        contentsInSource: contentInSource(),
        hasTransferCancelled: false,
        existingContentAction,
        duplicateContents: dupContents
    });

    const removedPaths = () => (mockFileService.removeRecursively as jest.Mock).mock.calls.map((c) => c[0]);

    beforeAll(() => {
        deleteSourceFolder = new DeleteSourceFolder(
            mockEventsBusService as EventsBusService,
            mockFileService as FileService
        );
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockFileService.removeRecursively = jest.fn().mockResolvedValue({success: true});
        mockFileService.copyDir = jest.fn().mockResolvedValue({});
    });

    it('should be created a instance of DeleteSourceFolder', () => {
        expect(deleteSourceFolder).toBeTruthy();
    });

    it('should update storage management for does not exist existing content', (done) => {
        // arrange
        const request = buildRequest([{
            identifier: 'SAMPLE_IDENTIFIER',
            status: MoveContentStatus.HIGHER_VERSION_IN_DESTINATION
        }], ExistingContentAction.KEEP_HIGER_VERSION);
        // act
        deleteSourceFolder.execute(request).subscribe(() => {
            // assert: temp copy moved into destination, then temp, source and temp root removed
            expect(mockFileService.copyDir).toHaveBeenCalledWith(
                'file://SAMPLE_DESTINATION_FOLDER/temp', 'IDENTIFIER',
                'file://SAMPLE_DESTINATION_FOLDER', 'IDENTIFIER'
            );
            expect(removedPaths()).toEqual([
                'file://SAMPLE_DESTINATION_FOLDER/temp/IDENTIFIER',
                'file://SAMPLE_PATH',
                'file://SAMPLE_DESTINATION_FOLDER/temp/'
            ]);
            done();
        });
    });

    it('should update storage management ', (done) => {
        // arrange
        const request = buildRequest([{
            identifier: 'IDENTIFIER',
            status: MoveContentStatus.SAME_VERSION_IN_BOTH
        }]);
        // act
        deleteSourceFolder.execute(request).subscribe(() => {
            // assert: no existingContentAction, so nothing is copied or deleted
            expect(mockFileService.copyDir).not.toHaveBeenCalled();
            expect(mockFileService.removeRecursively).not.toHaveBeenCalled();
            done();
        });
    });

    it('should delete source folder for same version', (done) => {
        // arrange
        const request = buildRequest([{
            identifier: 'IDENTIFIER',
            status: MoveContentStatus.SAME_VERSION_IN_BOTH
        }], ExistingContentAction.KEEP_HIGER_VERSION);
        // act
        deleteSourceFolder.execute(request).subscribe(() => {
            // assert: same version in both, so it is skipped
            expect(mockFileService.copyDir).not.toHaveBeenCalled();
            expect(mockFileService.removeRecursively).not.toHaveBeenCalled();
            done();
        });
    });

    it('should delete source folder for switch case higher version', (done) => {
        // arrange
        const request = buildRequest([{
            identifier: 'IDENTIFIER',
            status: MoveContentStatus.HIGHER_VERSION_IN_DESTINATION
        }], ExistingContentAction.KEEP_HIGER_VERSION);
        // act
        deleteSourceFolder.execute(request).subscribe(() => {
            // assert: destination keeps the higher version; only the temp root is removed
            expect(mockFileService.copyDir).not.toHaveBeenCalled();
            expect(removedPaths()).toEqual(['file://SAMPLE_DESTINATION_FOLDER/temp/']);
            done();
        });
    });

    it('should delete source folder for switch case lower version', (done) => {
        // arrange
        const request = buildRequest([{
            identifier: 'IDENTIFIER',
            status: MoveContentStatus.LOWER_VERSION_IN_DESTINATION
        }], ExistingContentAction.KEEP_LOWER_VERSION);
        // act
        deleteSourceFolder.execute(request).subscribe(() => {
            // assert: destination keeps the lower version; only the temp root is removed
            expect(removedPaths()).toEqual(['file://SAMPLE_DESTINATION_FOLDER/temp/']);
            done();
        });
    });

    it('should delete source folder for switch case keep source', (done) => {
        // arrange
        const request = buildRequest([{
            identifier: 'IDENTIFIER',
            status: MoveContentStatus.LOWER_VERSION_IN_DESTINATION
        }], ExistingContentAction.KEEP_SOURCE);
        // act
        deleteSourceFolder.execute(request).subscribe(() => {
            // assert: destination _temp copy and the source path are removed, then the temp root
            expect(removedPaths()).toEqual([
                'file://SAMPLE_DESTINATION_FOLDER/IDENTIFIER_temp',
                'file://SAMPLE_PATH',
                'file://SAMPLE_DESTINATION_FOLDER/temp/'
            ]);
            done();
        });
    });

    it('should remove source and destination when the destination has the lower version and higher is kept', (done) => {
        // arrange
        const request = buildRequest([{
            identifier: 'IDENTIFIER',
            status: MoveContentStatus.LOWER_VERSION_IN_DESTINATION
        }], ExistingContentAction.KEEP_HIGER_VERSION);
        // act
        deleteSourceFolder.execute(request).subscribe(() => {
            expect(removedPaths()).toEqual([
                'file://SAMPLE_DESTINATION_FOLDER/IDENTIFIER_temp',
                'file://SAMPLE_PATH',
                'file://SAMPLE_DESTINATION_FOLDER/temp/'
            ]);
            done();
        });
    });
});
