import { Matterbridge, MatterbridgeDynamicPlatform, PlatformConfig, MatterbridgeEndpoint } from 'matterbridge';
import * as mqtt from 'mqtt';
export declare class MatterbridgeMqttTasmotaPlatform extends MatterbridgeDynamicPlatform {
    mqttClient: mqtt.MqttClient | undefined;
    devices: Map<string, MatterbridgeEndpoint>;
    topicPrefixToMac: Map<string, string>;
    constructor(matterbridge: Matterbridge, log: any, config: PlatformConfig);
    onStart(reason?: string): Promise<void>;
    handleMqttMessage(topic: string, message: string): void;
    handleDiscovery(topic: string, message: string): Promise<void>;
    createTasmotaDevice(mac: string, deviceName: string, deviceTopic: string): Promise<void>;
    handleStatus(topic: string, message: string): void;
    onConfigure(): Promise<void>;
    onShutdown(reason?: string): Promise<void>;
}
