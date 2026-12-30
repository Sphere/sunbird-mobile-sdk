import {CapacitorHttp} from '@capacitor/core';
import {
    CsHttpClientError,
    CsHttpRequestType,
    CsHttpSerializer,
    CsHttpServerError,
    CsNetworkError,
    CsResponse
} from '@project-sunbird/client-services/core/http-service';
import {Observable} from 'rxjs';

/** Same timeout as the native HTTP plugin used before the Capacitor migration (60 s). */
const TIMEOUT_MS = 60000;

/** Key client-services uses for its HTTP adapter binding (`InjectionTokens.core.HTTP_ADAPTER`). */
const HTTP_ADAPTER = Symbol.for('HTTP_ADAPTER');

const ROUTED_MARK = '__nativeHttpAdapterRouted';

const CONTENT_TYPES: { [serializer: string]: string | undefined } = {
    [CsHttpSerializer.JSON]: 'application/json',
    [CsHttpSerializer.URLENCODED]: 'application/x-www-form-urlencoded',
    [CsHttpSerializer.UTF8]: 'text/plain'
};

/**
 * HTTP adapter for client-services that sends requests natively (CapacitorHttp), so they are not
 * subject to the WebView's CORS rules. Before the Capacitor migration client-services used its
 * native Cordova HTTP adapter; this keeps the same results:
 * - 2xx resolves with a `CsResponse` (body parsed as JSON when possible).
 * - 4xx errors with `CsHttpClientError`, any other status with `CsHttpServerError`, both carrying
 *   the response (`errorMesg` 'SERVER_ERROR').
 * - A request that never reaches the server errors with `CsNetworkError`.
 */
export class CsNativeHttpAdapter {
    private globalHeaders: { [key: string]: string } = {};
    private serializer: CsHttpSerializer = CsHttpSerializer.JSON;

    setSerializer(httpSerializer: CsHttpSerializer): void {
        this.serializer = httpSerializer;
    }

    addHeaders(headers: { [key: string]: string }): void {
        Object.keys(headers || {}).forEach((key) => this.addHeader(key, headers[key]));
    }

    addHeader(key: string, value: string): void {
        this.globalHeaders[key] = value;
    }

    get(baseUrl: string, path: string, headers: any, parameters: any, httpSerializer: CsHttpSerializer): Observable<CsResponse> {
        return this.invokeRequest(CsHttpRequestType.GET, baseUrl + path, parameters, headers, httpSerializer);
    }

    delete(baseUrl: string, path: string, headers: any, parameters: any, httpSerializer: CsHttpSerializer): Observable<CsResponse> {
        return this.invokeRequest(CsHttpRequestType.DELETE, baseUrl + path, parameters, headers, httpSerializer);
    }

    patch(baseUrl: string, path: string, headers: any, body: any, httpSerializer: CsHttpSerializer): Observable<CsResponse> {
        return this.invokeRequest(CsHttpRequestType.PATCH, baseUrl + path, body, headers, httpSerializer);
    }

    post(baseUrl: string, path: string, headers: any, body: any, httpSerializer: CsHttpSerializer): Observable<CsResponse> {
        return this.invokeRequest(CsHttpRequestType.POST, baseUrl + path, body, headers, httpSerializer);
    }

    private invokeRequest(
        type: CsHttpRequestType, url: string, payload: any, headers: any, httpSerializer?: CsHttpSerializer
    ): Observable<CsResponse> {
        return new Observable<CsResponse>((observer) => {
            const serializer = httpSerializer || this.serializer;
            const requestHeaders = this.buildHeaders(headers, serializer);
            const hasBody = type === CsHttpRequestType.POST || type === CsHttpRequestType.PATCH;

            CapacitorHttp.request({
                url,
                method: type,
                headers: requestHeaders,
                data: hasBody ? payload : undefined,
                params: hasBody ? undefined : this.toParams(payload),
                connectTimeout: TIMEOUT_MS,
                readTimeout: TIMEOUT_MS
            }).then((response) => {
                const csResponse = new CsResponse();
                csResponse.body = this.parseBody(response.data);
                csResponse.responseCode = response.status;
                csResponse.headers = response.headers;
                if (response.status >= 200 && response.status < 300) {
                    csResponse.errorMesg = '';
                    observer.next(csResponse);
                    observer.complete();
                    return;
                }
                csResponse.errorMesg = 'SERVER_ERROR';
                const message = `${url} -\n${this.asText(response.data)}`;
                observer.error(response.status >= 400 && response.status <= 499
                    ? new CsHttpClientError(message, csResponse)
                    : new CsHttpServerError(message, csResponse));
            }).catch((err) => {
                observer.error(new CsNetworkError(`${url} -\n${(err && err.message) || err || ''}`));
            });
        });
    }

    private buildHeaders(headers: any, serializer: CsHttpSerializer): { [key: string]: string } {
        const merged: { [key: string]: string } = {...this.globalHeaders, ...(headers || {})};
        const contentType = CONTENT_TYPES[serializer];
        if (contentType) {
            Object.keys(merged).filter((key) => key.toLowerCase() === 'content-type').forEach((key) => delete merged[key]);
            merged['Content-Type'] = contentType;
        }
        return merged;
    }

    private toParams(parameters: any): { [key: string]: string } | undefined {
        if (!parameters || typeof parameters !== 'object' || !Object.keys(parameters).length) {
            return undefined;
        }
        const params: { [key: string]: string } = {};
        Object.keys(parameters).forEach((key) => params[key] = String(parameters[key]));
        return params;
    }

    private parseBody(data: any): any {
        if (typeof data !== 'string') {
            return data;
        }
        try {
            return JSON.parse(data);
        } catch (e) {
            return data;
        }
    }

    private asText(data: any): string {
        if (data === undefined || data === null) {
            return '';
        }
        return typeof data === 'string' ? data : JSON.stringify(data);
    }
}

/**
 * Makes client-services build `CsNativeHttpAdapter` wherever it binds its HTTP adapter, whatever
 * `core.httpAdapter` the caller passes (the SDK and the app both pass 'HttpClientBrowserAdapter').
 * The adapter has to be in place while `updateConfig()` runs, because the SDK picks up the HTTP
 * service from inside that call (its update-config callback). Call once, before `init()`.
 */
export function useNativeHttpAdapter(csModule: any): void {
    if (!csModule || csModule[ROUTED_MARK]) {
        return;
    }
    const originalUpdateConfig = csModule.updateConfig;
    csModule.updateConfig = function (this: any, ...args: any[]) {
        routeAdapterBinding(this._container);
        return originalUpdateConfig.apply(this, args);
    };
    csModule[ROUTED_MARK] = true;
}

function routeAdapterBinding(container: any): void {
    if (!container || container[ROUTED_MARK]) {
        return;
    }
    ['bind', 'rebind'].forEach((method) => {
        const original = container[method].bind(container);
        container[method] = (id: any) => {
            const syntax = original(id);
            // rebind() calls bind() inside, so its result may already be routed
            return id === HTTP_ADAPTER && typeof syntax.toDynamicValue === 'function'
                ? {to: () => syntax.toDynamicValue(() => new CsNativeHttpAdapter())}
                : syntax;
        };
    });
    container[ROUTED_MARK] = true;
}
