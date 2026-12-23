import { DownloadStatus } from './download-status';

/**
 * Types of the callback-style download manager API used by the download, content,
 * course and certificate services and the telemetry auto-sync. Moved here from
 * `plugins/cordova-plugin-android-downloadmanager.d.ts` (Phase 8 gap A) so the
 * Cordova typing files can be deleted without breaking these callers.
 */
export interface EnqueueRequest {
    uri: string;
    title: string;
    description: string;
    mimeType: string;

    visibleInDownloadsUi: true;
    notificationVisibility: number;

    // Either of the next three properties
    destinationInExternalFilesDir?: {
        dirType: string;
        subPath: string;
    };
    destinationInExternalPublicDir?: {
        dirType: string;
        subPath: string;
    };
    destinationUri?: string;

    headers: { [key: string]: string }[];
}

export interface EnqueueFilter {
    ids?: string[];
    status?: DownloadStatus;
}

export interface EnqueuedEntry {
    id: string;
    title: string;
    description: string;
    mediaType: string;
    localFilename: string;
    localUri: string;
    mediaproviderUri: string;
    uri: string;
    lastModifiedTimestamp: number;
    status: DownloadStatus;
    reason: number;
    bytesDownloadedSoFar: number;
    totalSizeBytes: number;
}

export interface DownloadSpeedLog {
    totalKBdownloaded: number;
    distributionInKBPS: { [key: string]: number };
}

export interface DownloadManagerApi {
    enqueue: (enqueueRequest: EnqueueRequest, callback?: (err, id: string) => void) => void;
    query: (filter: EnqueueFilter | undefined, callback?: (err, entries: EnqueuedEntry[]) => void) => void;
    remove: (ids: string[], callback?: (err, removeCount: number) => void) => void;
    fetchSpeedLog: (successCallback: (args: any, downloadSpeedLog: DownloadSpeedLog) => void, errorCallback: () => void) => void;
}
