import { DownloadManager } from 'capacitor-plugin-downloadmanager';
import { getSdkPlatform } from '../../platform/platform-util';
import {
    DownloadManagerApi,
    DownloadSpeedLog,
    EnqueuedEntry,
    EnqueueFilter,
    EnqueueRequest
} from '../def/download-manager-api';

export { DownloadManagerApi };

// Global set by cordova-plugin-android-downloadmanager (Cordova mode only).
declare const downloadManager: DownloadManagerApi;

/**
 * Callback-style adapter over the promise-based `capacitor-plugin-downloadmanager`,
 * with the same shape as the Cordova `downloadManager` global (types in
 * `../def/download-manager-api.ts`), so the download, content,
 * course and certificate services and the telemetry auto-sync use one API on both
 * platforms through getDownloadManager().
 */
function createDownloadManagerShim(): DownloadManagerApi {
    return {
        enqueue(request: EnqueueRequest, callback?: (err, id: string) => void) {
            const { uri, headers, ...rest } = request;
            DownloadManager.enqueue({ ...rest, url: uri, headers: [] })
                .then((result) => callback && callback(undefined, result.id))
                .catch((err) => callback && callback(err, undefined as unknown as string));
        },
        query(filter: EnqueueFilter | undefined, callback?: (err, entries: EnqueuedEntry[]) => void) {
            DownloadManager.query(filter)
                .then((result) => callback && callback(undefined, result.downloads as EnqueuedEntry[]))
                .catch((err) => callback && callback(err, []));
        },
        remove(ids: string[], callback?: (err, removeCount: number) => void) {
            DownloadManager.remove({ ids })
                .then((result) => callback && callback(undefined, result.removed))
                .catch((err) => callback && callback(err, 0));
        },
        fetchSpeedLog(successCallback: (args: any, downloadSpeedLog: DownloadSpeedLog) => void, errorCallback: () => void) {
            DownloadManager.fetchSpeedLog()
                .then((result) => successCallback(undefined, result))
                .catch(() => errorCallback());
        }
    };
}

let capacitorShim: DownloadManagerApi | undefined;

/**
 * The download manager for the current platform: in Capacitor mode the shim
 * over `capacitor-plugin-downloadmanager` (created on first use, so callers no
 * longer depend on DownloadServiceCapacitorImpl having been constructed first);
 * otherwise the global from cordova-plugin-android-downloadmanager.
 */
export function getDownloadManager(): DownloadManagerApi {
    if (getSdkPlatform() === 'capacitor') {
        if (!capacitorShim) {
            capacitorShim = createDownloadManagerShim();
        }
        return capacitorShim;
    }
    return downloadManager;
}
