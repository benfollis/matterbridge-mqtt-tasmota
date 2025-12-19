import { MatterbridgeMqttTasmotaPlatform } from './platform.js';
// import { AnsiLogger } from 'node-ansi-logger';
export default function initializePlugin(matterbridge, log, config) {
    return new MatterbridgeMqttTasmotaPlatform(matterbridge, log, config);
}
