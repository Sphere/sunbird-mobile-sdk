import {Response} from '../../../api';
import {ExportContentContext} from '../..';
import {FileService} from '../../../util/file/def/file-service';
import {Path} from '../../../util/file/util/path';

export class DeleteTempDir {

    constructor(private fileService: FileService) {
    }

    public async execute(exportContext: ExportContentContext): Promise<Response> {
        const response: Response = new Response();
        const tmpDirPath = exportContext.destinationFolder!.concat('tmp/');
        // a failed delete never fails the export
        await this.fileService.removeRecursively(Path.ensureFileUri(tmpDirPath)).catch(() => undefined);
        response.body = exportContext;
        return response;
    }
}
