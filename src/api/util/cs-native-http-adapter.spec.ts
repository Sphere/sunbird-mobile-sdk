const mockRequest = jest.fn();
jest.mock('@capacitor/core', () => ({
    CapacitorHttp: {
        request: (...a: any[]) => mockRequest(...a),
    },
}));

import {Container} from 'inversify';
import {
    CsHttpClientError,
    CsHttpSerializer,
    CsHttpServerError,
    CsNetworkError
} from '@project-sunbird/client-services/core/http-service';
import {CsNativeHttpAdapter, useNativeHttpAdapter} from './cs-native-http-adapter';

const HTTP_ADAPTER = Symbol.for('HTTP_ADAPTER');

describe('CsNativeHttpAdapter', () => {
    let adapter: CsNativeHttpAdapter;

    beforeEach(() => {
        mockRequest.mockReset();
        adapter = new CsNativeHttpAdapter();
    });

    it('sends a POST natively with global and request headers and a JSON body', (done) => {
        mockRequest.mockResolvedValue({status: 200, data: {result: 'ok'}, headers: {a: 'b'}});
        adapter.addHeaders({'X-Device-Id': 'device-1', 'Content-Type': 'application/json'});

        adapter.post('https://host', '/api/read', {'X-Extra': '1'}, {id: 'x'}, CsHttpSerializer.JSON).subscribe((response) => {
            expect(mockRequest).toHaveBeenCalledWith(expect.objectContaining({
                url: 'https://host/api/read',
                method: 'POST',
                data: {id: 'x'},
                params: undefined,
                headers: {'X-Device-Id': 'device-1', 'X-Extra': '1', 'Content-Type': 'application/json'},
                connectTimeout: 60000,
                readTimeout: 60000
            }));
            expect(response.body).toEqual({result: 'ok'});
            expect(response.responseCode).toBe(200);
            expect(response.errorMesg).toBe('');
            expect(response.headers).toEqual({a: 'b'});
            done();
        });
    });

    it('sends GET parameters as strings and parses a text JSON body', (done) => {
        mockRequest.mockResolvedValue({status: 200, data: '{"n":1}', headers: {}});

        adapter.get('https://host', '/api/list', {}, {limit: 10, q: 'a'}, CsHttpSerializer.JSON).subscribe((response) => {
            expect(mockRequest).toHaveBeenCalledWith(expect.objectContaining({
                method: 'GET', data: undefined, params: {limit: '10', q: 'a'}
            }));
            expect(response.body).toEqual({n: 1});
            done();
        });
    });

    it('keeps a body that is not JSON as text and sends no params when there are none', (done) => {
        mockRequest.mockResolvedValue({status: 204, data: 'plain', headers: {}});

        adapter.delete('https://host', '/api/item', {}, {}, CsHttpSerializer.JSON).subscribe((response) => {
            expect(mockRequest).toHaveBeenCalledWith(expect.objectContaining({method: 'DELETE', params: undefined}));
            expect(response.body).toBe('plain');
            done();
        });
    });

    it('sets the content type that matches the serializer', (done) => {
        mockRequest.mockResolvedValue({status: 200, data: {}, headers: {}});
        adapter.addHeader('content-type', 'application/json');

        adapter.patch('https://host', '/api/form', {}, 'a=1', CsHttpSerializer.URLENCODED).subscribe(() => {
            expect(mockRequest.mock.calls[0][0].headers).toEqual({'Content-Type': 'application/x-www-form-urlencoded'});
            done();
        });
    });

    it('uses the serializer set on the adapter when the request has none', (done) => {
        mockRequest.mockResolvedValue({status: 200, data: {}, headers: {}});
        adapter.setSerializer(CsHttpSerializer.UTF8);

        adapter.post('https://host', '/api/text', {}, 'hello', undefined as any).subscribe(() => {
            expect(mockRequest.mock.calls[0][0].headers['Content-Type']).toBe('text/plain');
            done();
        });
    });

    it('leaves the content type alone for the raw serializer', (done) => {
        mockRequest.mockResolvedValue({status: 200, data: {}, headers: {}});

        adapter.post('https://host', '/api/raw', {'Content-Type': 'application/octet-stream'}, 'x', CsHttpSerializer.RAW).subscribe(() => {
            expect(mockRequest.mock.calls[0][0].headers).toEqual({'Content-Type': 'application/octet-stream'});
            done();
        });
    });

    it('errors with CsHttpClientError and the response for a 4xx status', (done) => {
        mockRequest.mockResolvedValue({status: 401, data: {params: {err: 'UNAUTHORIZED'}}, headers: {}});

        adapter.get('https://host', '/api/me', {}, undefined, CsHttpSerializer.JSON).subscribe({
            error: (err) => {
                expect(err instanceof CsHttpClientError).toBe(true);
                expect(err.response.responseCode).toBe(401);
                expect(err.response.errorMesg).toBe('SERVER_ERROR');
                expect(err.response.body).toEqual({params: {err: 'UNAUTHORIZED'}});
                done();
            }
        });
    });

    it('errors with CsHttpServerError for a 5xx status', (done) => {
        mockRequest.mockResolvedValue({status: 503, data: null, headers: {}});

        adapter.get('https://host', '/api/down', {}, undefined, CsHttpSerializer.JSON).subscribe({
            error: (err) => {
                expect(err instanceof CsHttpServerError).toBe(true);
                expect(err.response.responseCode).toBe(503);
                done();
            }
        });
    });

    it('errors with CsNetworkError when the request never reaches the server', (done) => {
        mockRequest.mockRejectedValue(new Error('offline'));

        adapter.get('https://host', '/api/any', {}, undefined, CsHttpSerializer.JSON).subscribe({
            error: (err) => {
                expect(err instanceof CsNetworkError).toBe(true);
                done();
            }
        });
    });
});

describe('useNativeHttpAdapter', () => {
    class BrowserAdapter {}

    // Stand-in for CsModule: init() creates the container and calls updateConfig(), which binds
    // the adapter first and then (on rebind) runs the update-config callback, as client-services does.
    const createModule = () => ({
        _container: undefined as any,
        _isInitialised: false,
        onUpdateConfigCallback: undefined as any,
        init(config: any, callback?: () => void) {
            this.onUpdateConfigCallback = callback;
            this._container = new Container();
            this.updateConfig(config);
            this._isInitialised = true;
        },
        updateConfig(config: any) {
            const method = this._isInitialised ? 'rebind' : 'bind';
            this._container[method](HTTP_ADAPTER).to(BrowserAdapter).inSingletonScope();
            this._container[method]('HOST').toConstantValue(config.host);
            if (method === 'rebind' && this.onUpdateConfigCallback) {
                this.onUpdateConfigCallback();
            }
        }
    });

    it('makes the module build the native adapter on init and on every config update', () => {
        const csModule = createModule();
        let adapterSeenByCallback: any;
        useNativeHttpAdapter(csModule);

        csModule.init({host: 'a'}, () => adapterSeenByCallback = csModule._container.get(HTTP_ADAPTER));
        expect(csModule._container.get(HTTP_ADAPTER) instanceof CsNativeHttpAdapter).toBe(true);
        expect(csModule._container.get(HTTP_ADAPTER)).toBe(csModule._container.get(HTTP_ADAPTER));

        csModule.updateConfig({host: 'b'});
        expect(adapterSeenByCallback instanceof CsNativeHttpAdapter).toBe(true);
        expect(csModule._container.get('HOST')).toBe('b');
    });

    it('installs only once and ignores a missing module', () => {
        const csModule = createModule();
        useNativeHttpAdapter(csModule);
        const wrapped = csModule.updateConfig;
        useNativeHttpAdapter(csModule);
        expect(csModule.updateConfig).toBe(wrapped);
        expect(() => useNativeHttpAdapter(undefined)).not.toThrow();
    });
});

describe('useNativeHttpAdapter with the real client-services module', () => {
    it('gives the HTTP service the native adapter after init and after a config update', async () => {
        const {CsModule} = require('@project-sunbird/client-services');
        const config = {
            core: {httpAdapter: 'HttpClientBrowserAdapter', global: {channelId: 'c'}, api: {host: 'https://host', authentication: {}}},
            services: {}
        };
        let serviceSeenByCallback: any;
        useNativeHttpAdapter(CsModule.instance);

        await CsModule.instance.init(config, () => serviceSeenByCallback = CsModule.instance.httpService);
        expect(CsModule.instance.httpService.http instanceof CsNativeHttpAdapter).toBe(true);

        CsModule.instance.updateConfig({...config, core: {...config.core, global: {channelId: 'd'}}});
        expect(serviceSeenByCallback.http instanceof CsNativeHttpAdapter).toBe(true);
        expect(CsModule.instance.httpService.http instanceof CsNativeHttpAdapter).toBe(true);
    });
});
