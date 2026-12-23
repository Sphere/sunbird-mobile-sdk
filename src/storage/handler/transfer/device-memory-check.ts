import {TransferContentContext} from '../transfer-content-handler';
import {DbService} from '../../../db';
import {FileService} from '../../../util/file/def/file-service';
import {ContentStorageHandler} from '../../../content/handlers/content-storage-handler';
import {ContentSpaceUsageSummaryResponse} from '../../../content';
import {ContentUtil} from '../../../content/util/content-util';
import {LowMemoryError} from '../../errors/low-memory-error';
import {defer, Observable} from 'rxjs';

export class DeviceMemoryCheck {
    constructor(private dbService: DbService, private fileService: FileService) {
    }

    execute(context: TransferContentContext): Observable<TransferContentContext> {
        return defer(async () => {
            const usableSpace = await this.getFreeUsableSpace();
            const storageHandler = new ContentStorageHandler(this.dbService);
            const contentStorageResponse: ContentSpaceUsageSummaryResponse[] = await storageHandler.getContentUsageSummary(
                [context.sourceFolder!]);
            let spaceRequired = 0;
            if (contentStorageResponse && contentStorageResponse.length) {
                spaceRequired = contentStorageResponse[0].sizeOnDevice;
            }
            if (!ContentUtil.isFreeSpaceAvailable(usableSpace, spaceRequired, 0)) {
                throw new LowMemoryError('Available memory not sufficient for transfer operation');
            } else {
                return context;
            }

        });
    }

    private async getFreeUsableSpace(): Promise<number> {
        return this.fileService.getFreeDiskSpace();
    }

}
