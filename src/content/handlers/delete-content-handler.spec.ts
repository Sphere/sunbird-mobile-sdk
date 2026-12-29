import { DeleteContentHandler } from './delete-content-handler';
import { DbService } from '../../db';
import { FileService } from '../../util/file/def/file-service';
import { SharedPreferences } from '../..';
import { ContentEntry } from '../db/schema';
import { ContentUtil } from '../util/content-util';
import { of } from 'rxjs';
import { ArrayUtil } from '../../util/array-util';
import { ContentData, FileName, MimeType, State, Visibility } from '..';

jest.mock('../util/content-util');

describe('DeleteContentHandler', () => {
    let deleteContentHandler: DeleteContentHandler;

    const mockDbService: Partial<DbService> = {};
    const mockFileService: Partial<FileService> = {};
    const mockSharedPreferences: Partial<SharedPreferences> = {};

    beforeAll(() => {
        deleteContentHandler = new DeleteContentHandler(
            mockDbService as DbService,
            mockFileService as FileService,
            mockSharedPreferences as SharedPreferences
        );
    });

    beforeEach(() => {
        jest.clearAllMocks();
        // ContentUtil is auto-mocked; the Capacitor branch turns the base path into a file:// URI,
        // so getBasePath must return the real (unchanged) path.
        jest.spyOn(ContentUtil, 'getBasePath').mockImplementation((p: string) => p);
        mockFileService.removeRecursively = jest.fn().mockResolvedValue({success: true});
    });

    it('should be able to create an instance of deleteContentHandler', () => {
        expect(deleteContentHandler).toBeTruthy();
    });

    describe('deleteAllChildren', () => {
        it('should be deleted all children', async (done) => {
            // arrange
            mockFileService.getMetaData = jest.fn().mockResolvedValue({size: 0, modificationTime: new Date()});
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path',
                primary_category: 'textbook'
            };
            mockDbService.execute = jest.fn().mockImplementation(() => {
            });
            (mockDbService.execute as jest.Mock).mockReturnValue(of([{
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: '{"children": [{"DOWNLOAD": 1}, "do_234", "do_345"]}',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path'
            }]));
            mockDbService.beginTransaction = jest.fn().mockImplementation(() => of({}));
            mockDbService.update = jest.fn().mockImplementation(() => of({}));
            mockDbService.endTransaction = jest.fn().mockImplementation(() => {
            });
            const isChildContent = true;
            mockFileService.readAsText = jest.fn().mockImplementation(() => {
            });
            const readAsText = (mockFileService.readAsText as jest.Mock)
                .mockResolvedValue('{"ver": "1.0", "archive": {"items": [{"status": "pass", "identifier": "do-123"}, {"status": "pass", "identifier": "do-223"}]}}');
            readAsText().then((value) => {
                return value;
            });
            jest.spyOn(ContentUtil, 'getFirstPartOfThePathNameOnLastDelimiter').mockImplementation(() => {
                return 'value';
            });
            mockSharedPreferences.putString = jest.fn(() => of(undefined));
            mockFileService.removeRecursively = jest.fn().mockResolvedValue({success: true});
            // act
            await deleteContentHandler.deleteAllChildren(request, isChildContent).then(() => {
                // assert
                expect(mockFileService.getMetaData).toHaveBeenCalledWith('file://http://sample-path');
                expect(mockDbService.beginTransaction).toHaveBeenCalled();
                expect(mockDbService.update).toHaveBeenCalled();
                expect(mockDbService.endTransaction).toHaveBeenCalled();
                expect(mockFileService.readAsText).toHaveBeenCalled();
                expect(mockSharedPreferences.putString).toHaveBeenCalled();
                done();
            });
        });

        it('should be deleted all children for contentRootPath is undefined', async (done) => {
            // arrange
            mockFileService.getMetaData = jest.fn().mockResolvedValue({size: 0, modificationTime: new Date()});
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path',
                primary_category: 'textbook'
            };
            mockDbService.execute = jest.fn().mockImplementation(() => {
            });
            (mockDbService.execute as jest.Mock).mockReturnValue(of([{
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: '{"children": [{"DOWNLOAD": 1}, "do_234", "do_345"]}',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path'
            }]));
            mockDbService.beginTransaction = jest.fn().mockImplementation(() => of({}));
            mockDbService.update = jest.fn().mockImplementation(() => of({}));
            mockDbService.endTransaction = jest.fn().mockImplementation(() => {
            });
            const isChildContent = true;
            mockFileService.readAsText = jest.fn().mockImplementation(() => {
            });
            const readAsText = (mockFileService.readAsText as jest.Mock)
                .mockResolvedValue('{"ver": "1.0", "archive": {"items": [{"status": "pass", "identifier": "do-123"}, {"status": "pass", "identifier": "do-223"}]}}');
            readAsText().then((value) => {
                return value;
            });
            jest.spyOn(ContentUtil, 'getFirstPartOfThePathNameOnLastDelimiter').mockImplementation(() => {
                return undefined;
            });
            // deleteOrUpdateContent() fires rm() without awaiting it, so a failing rm surfaces as an
            // unhandled rejection (fatal under Node >= 15). This test targets contentRootPath === undefined,
            // so the recursive delete succeeds here.
            mockFileService.removeRecursively = jest.fn().mockResolvedValue({success: true});
            // act
            await deleteContentHandler.deleteAllChildren(request, isChildContent).then(() => {
                // assert
                expect(mockFileService.getMetaData).toHaveBeenCalledWith('file://http://sample-path');
                expect(mockDbService.beginTransaction).toHaveBeenCalled();
                expect(mockDbService.update).toHaveBeenCalled();
                expect(mockDbService.endTransaction).toHaveBeenCalled();
                expect(mockFileService.readAsText).toHaveBeenCalled();
                done();
            });
        });

        it('should be deleted all children for catch part', async (done) => {
            // arrange
            mockFileService.getMetaData = jest.fn().mockResolvedValue({size: 0, modificationTime: new Date()});
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path',
                primary_category: 'textbook'
            };
            mockDbService.execute = jest.fn().mockImplementation(() => {
            });
            (mockDbService.execute as jest.Mock).mockReturnValue(of([{
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: '{"children": [{"DOWNLOAD": 1}, "do_234", "do_345"]}',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path'
            }]));
            mockDbService.beginTransaction = jest.fn().mockImplementation(() => of({}));
            mockDbService.update = jest.fn().mockImplementation(() => of({}));
            mockDbService.endTransaction = jest.fn().mockImplementation(() => {
            });
            const isChildContent = true;
            mockFileService.readAsText = jest.fn(() => Promise.reject({ error: 'error' }));
            // act
            await deleteContentHandler.deleteAllChildren(request, isChildContent).then(() => {
                // assert
                expect(mockFileService.getMetaData).toHaveBeenCalledWith('file://http://sample-path');
                expect(mockDbService.beginTransaction).toHaveBeenCalled();
                expect(mockDbService.update).toHaveBeenCalled();
                expect(mockDbService.endTransaction).toHaveBeenCalled();
                expect(mockFileService.readAsText).toHaveBeenCalled();
                done();
            });
        });

        it('should be deleted all children for catch part', async (done) => {
            // arrange
            mockFileService.getMetaData = jest.fn().mockResolvedValue({size: 0, modificationTime: new Date()});
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path',
                primary_category: 'textbook'
            };
            mockDbService.execute = jest.fn().mockImplementation(() => {
            });
            (mockDbService.execute as jest.Mock).mockReturnValue(of([{
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: '{"children": [{"DOWNLOAD": 1}, "do_234", "do_345"]}',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                path: 'http://sample-path'
            }]));
            mockDbService.beginTransaction = jest.fn().mockImplementation(() => of({}));
            mockDbService.update = jest.fn().mockImplementation(() => of({}));
            mockDbService.endTransaction = jest.fn().mockImplementation(() => {
            });
            const isChildContent = true;
            mockFileService.readAsText = jest.fn(() => Promise.reject({ error: 'error' }));
            // act
            await deleteContentHandler.deleteAllChildren(request, isChildContent).then(() => {
                // assert
                expect(mockFileService.getMetaData).toHaveBeenCalledWith('file://http://sample-path');
                expect(mockDbService.beginTransaction).toHaveBeenCalled();
                expect(mockDbService.update).toHaveBeenCalled();
                expect(mockDbService.endTransaction).toHaveBeenCalled();
                expect(mockFileService.readAsText).toHaveBeenCalled();
                done();
            });
        });

        it('should return void for getMetaData error part', async (done) => {
            // arrange
            mockFileService.getMetaData = jest.fn().mockRejectedValue({
                error: 'error'
            });
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: 'MIME_TYPE',
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                primary_category: 'textbook'
            };
            mockFileService.readAsText = jest.fn().mockImplementation(() => {
            });
            const readAsText = (mockFileService.readAsText as jest.Mock)
                .mockResolvedValue('{"ver": "1.0", "archive": {"items": [{"status": "pass"}]}}');
            readAsText().then((value) => {
                return value;
            });
            ContentUtil.hasChildren = jest.fn().mockImplementation(() => of([]));
            mockDbService.execute = jest.fn().mockImplementation(() => of([]));
            ArrayUtil.joinPreservingQuotes = jest.fn().mockImplementation(() => of([]));
            // act
            await deleteContentHandler.deleteAllChildren(request, true).then(() => {
                expect(mockDbService.execute).toHaveBeenCalled();
                expect(ArrayUtil.joinPreservingQuotes).toHaveBeenCalled();
                done();
            }, (e) => {
                done();
            });
            // assert
        });
    });

    describe('deleteOrUpdateContent', () => {
        it('should delete or update a content when invoked deleteOrUpdateContent()', (done) => {
            // arrange
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: MimeType.COLLECTION,
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                ref_count: 2,
                visibility: Visibility.DEFAULT,
                primary_category: 'textbook'
            };
            const isChildItems = true;
            const isChildContent = true;
            // act
            deleteContentHandler.deleteOrUpdateContent(request, isChildItems, isChildContent).then(() => {
                // assert
                expect(request.visibility).toBe(Visibility.DEFAULT.valueOf());
                done();
            });
        });

        it('should delete or update a content when invoked deleteOrUpdateContent() for mime_type is not collection', (done) => {
            // arrange
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: MimeType.ECAR,
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                ref_count: 2,
                visibility: Visibility.DEFAULT,
                primary_category: 'textbook'
            };
            const isChildItems = true;
            const isChildContent = true;
            // act
            deleteContentHandler.deleteOrUpdateContent(request, isChildItems, isChildContent).then(() => {
                // assert
                expect(request.visibility).toBe(Visibility.DEFAULT.valueOf());
                done();
            });
        });

        it('should update a content if isChildContent is false and mimeType is collection ', (done) => {
            // arrange
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: MimeType.COLLECTION.valueOf(),
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                ref_count: 2,
                visibility: Visibility.DEFAULT,
                primary_category: 'textbook'
            };
            const isChildItems = false;
            const isChildContent = false;
            // act
            deleteContentHandler.deleteOrUpdateContent(request, isChildItems, isChildContent).then(() => {
                // assert
                expect(request.mime_type).toBe(MimeType.COLLECTION.valueOf());
                done();
            });
        });

        it('should update a content if isChildContent is false and isChildItems is true', (done) => {
            // arrange
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: '',
                mime_type: MimeType.ECAR,
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                ref_count: 2,
                visibility: Visibility.DEFAULT,
                path: 'http://sample-path',
                primary_category: 'textbook'
            };
            const isChildItems = true;
            const isChildContent = false;
            // act
            deleteContentHandler.deleteOrUpdateContent(request, isChildItems, isChildContent).then(() => {
                // assert
                expect(request.mime_type).toBe(MimeType.ECAR);
                done();
            });
        });

        it('should update a content if isChildContent and isChildItems are false', (done) => {
            // arrange
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: 'LOCAL_DATA',
                mime_type: MimeType.ECAR,
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                ref_count: 2,
                visibility: Visibility.DEFAULT.valueOf(),
                primary_category: 'textbook'
            };
            const isChildItems = false;
            const isChildContent = false;
            // act
            deleteContentHandler.deleteOrUpdateContent(request, isChildItems, isChildContent).then(() => {
                // assert
                expect(request.visibility).toBe(Visibility.DEFAULT.valueOf());
                done();
            });
        });

        it('should update a content if isChildContent and isChildItems are false, visibility is not match', (done) => {
            // arrange
            const request: ContentEntry.SchemaMap = {
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: '{"children": [{"DOWNLOAD": 1}, "do_234", "do_345"], "appIcon": "sample-app-icon", "itemSetPreviewUrl": "preview-url"}',
                mime_type: MimeType.ECAR,
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                ref_count: 2,
                visibility: '',
                path: 'http://sample-path',
                size_on_device: 2,
                primary_category: 'textbook'
            };
            const isChildItems = false;
            const isChildContent = false;
            mockFileService.removeRecursively = jest.fn().mockResolvedValue({success: true});
            mockDbService.update = jest.fn(() => of(1));
            // act
            deleteContentHandler.deleteOrUpdateContent(request, isChildItems, isChildContent).then(() => {
                // assert
                expect(request.visibility).toBe('');
                expect(mockFileService.removeRecursively).toHaveBeenCalledWith('file://http://sample-path');
                expect(mockDbService.update).toHaveBeenCalled();
                done();
            });
        });
            describe('when the content folder cannot be removed (PE-54)', () => {
            const spine = (): ContentEntry.SchemaMap => ({
                identifier: 'IDENTIFIER',
                server_data: 'SERVER_DATA',
                local_data: '{"appIcon": "sample-app-icon"}',
                mime_type: MimeType.ECAR,
                manifest_version: 'MAINFEST_VERSION',
                content_type: 'CONTENT_TYPE',
                ref_count: 2,
                visibility: '',
                path: '/sample-path',
                size_on_device: 2,
                primary_category: 'textbook'
            });

            it('[negative] rejects and leaves the row as it is when the folder is still there', async () => {
                mockFileService.removeRecursively = jest.fn().mockRejectedValue(new Error('locked'));
                mockFileService.exists = jest.fn().mockResolvedValue({exists: true});
                mockDbService.update = jest.fn(() => of(1));
                const row = spine();

                await expect(deleteContentHandler.deleteOrUpdateContent(row, false, false)).rejects.toThrow('could not be removed');

                expect(mockFileService.exists).toHaveBeenCalledWith('file:///sample-path');
                expect(mockDbService.update).not.toHaveBeenCalled();
                expect(row.content_state).toBeUndefined();
            });

            it('[positive] carries on and marks the row deleted when the folder is already gone', async () => {
                mockFileService.removeRecursively = jest.fn().mockRejectedValue(new Error('not found'));
                mockFileService.exists = jest.fn().mockRejectedValue(new Error('does not exist'));
                mockDbService.update = jest.fn(() => of(1));
                const row = spine();

                await deleteContentHandler.deleteOrUpdateContent(row, false, false);

                expect(mockDbService.update).toHaveBeenCalledTimes(1);
                expect(row.content_state).toBe(State.ONLY_SPINE.valueOf());
                expect(row.size_on_device).toBe(0);
            });
        });
    });

});
