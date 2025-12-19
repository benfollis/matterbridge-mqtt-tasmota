import { MatterbridgeMqttTasmotaPlatform } from './platform.js';
import { Matterbridge, PlatformConfig } from 'matterbridge';
// import { AnsiLogger } from 'node-ansi-logger';

export default function initializePlugin(matterbridge: Matterbridge, log: any, config: PlatformConfig) {
    return new MatterbridgeMqttTasmotaPlatform(matterbridge, log, config);
}
