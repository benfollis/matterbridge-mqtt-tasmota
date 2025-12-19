
import {
    Matterbridge,
    MatterbridgeDynamicPlatform,
    PlatformConfig,
    MatterbridgeEndpoint,
    onOffSwitch,
} from 'matterbridge';

// import { AnsiLogger } from 'node-ansi-logger';
import * as mqtt from 'mqtt';

export class MatterbridgeMqttTasmotaPlatform extends MatterbridgeDynamicPlatform {
    mqttClient: mqtt.MqttClient | undefined;
    devices: Map<string, MatterbridgeEndpoint> = new Map();
    topicPrefixToMac: Map<string, string> = new Map();

    constructor(matterbridge: Matterbridge, log: any, config: PlatformConfig) {
        super(matterbridge, log, config);
    }

    override async onStart(reason?: string) {
        this.log.info('onStart called with reason:', reason);

        const mqttUrl = (this.config.mqttUrl as string) || 'mqtt://localhost:1883';
        const mqttUsername = this.config.mqttUsername as string | undefined;
        const mqttPassword = this.config.mqttPassword as string | undefined;

        this.log.info(`Connecting to MQTT broker at ${mqttUrl}`);

        this.mqttClient = mqtt.connect(mqttUrl, {
            username: mqttUsername,
            password: mqttPassword,
        });

        this.mqttClient.on('connect', () => {
            this.log.info('Connected to MQTT broker');
            this.mqttClient?.subscribe('tasmota/discovery/#');
            this.mqttClient?.subscribe('stat/+/+');
            this.mqttClient?.subscribe('tele/+/+');
        });

        this.mqttClient.on('message', (topic, message) => {
            this.handleMqttMessage(topic, message.toString());
        });
    }

    handleMqttMessage(topic: string, message: string) {
        if (topic.startsWith('tasmota/discovery/')) {
            this.handleDiscovery(topic, message);
        } else if (topic.startsWith('stat/') || topic.startsWith('tele/')) {
            this.handleStatus(topic, message);
        }
    }

    async handleDiscovery(topic: string, message: string) {
        try {
            const payload = JSON.parse(message);
            // Topic format: tasmota/discovery/MAC/config
            // Payload: { "ip": "...", "dn": "Device Name", "fn": ["FriendlyName", ...], "t": "topic", ... }

            const topicParts = topic.split('/');
            const mac = payload.mac || (topicParts.length > 2 ? topicParts[2] : null);

            if (!mac) {
                this.log.debug(`Could not extract MAC from topic ${topic} or payload`);
                return;
            }

            const deviceName = payload.dn || (payload.fn && payload.fn[0]) || payload.name || `Tasmota ${mac}`;
            const deviceTopic = payload.t || `tasmota_${mac}`;

            this.log.debug(`Parsed discovery: MAC=${mac}, Name=${deviceName}, Topic=${deviceTopic}`);

            if (!this.devices.has(mac)) {
                this.log.info(`Discovered new Tasmota device: ${deviceName}`);
                await this.createTasmotaDevice(mac, deviceName, deviceTopic);
            }
        } catch (e) {
            this.log.error('Error parsing discovery message', e);
        }
    }

    async createTasmotaDevice(mac: string, deviceName: string, deviceTopic: string) {
        const device = new MatterbridgeEndpoint(onOffSwitch, { id: mac }, this.config.debug as boolean);

        device.createDefaultBasicInformationClusterServer(deviceName, mac, 0xFFF1, 'Tasmota', 0x8000, 'Tasmota Switch');
        device.createDefaultOnOffClusterServer();

        await this.registerDevice(device);

        this.devices.set(mac, device);
        this.topicPrefixToMac.set(deviceTopic, mac);

        device.addCommandHandler('on', async ({ request, attributes, endpoint }) => {
            this.log.info(`Sending ON to ${deviceName}`);
            this.mqttClient?.publish(`cmnd/${deviceTopic}/POWER`, 'ON');
        });

        device.addCommandHandler('off', async ({ request, attributes, endpoint }) => {
            this.log.info(`Sending OFF to ${deviceName}`);
            this.mqttClient?.publish(`cmnd/${deviceTopic}/POWER`, 'OFF');
        });

        device.addCommandHandler('toggle', async ({ request, attributes, endpoint }) => {
            this.log.info(`Sending TOGGLE to ${deviceName}`);
            this.mqttClient?.publish(`cmnd/${deviceTopic}/POWER`, 'TOGGLE');
        });
    }

    handleStatus(topic: string, message: string) {
        const topicParts = topic.split('/');
        const commandTopicPrefix = topicParts[1];
        const command = topicParts[2];

        if (command === 'POWER') {
            const mac = this.topicPrefixToMac.get(commandTopicPrefix);
            if (mac) {
                const device = this.devices.get(mac);
                if (device) {
                    const isOn = message === 'ON';
                    this.log.debug(`Updating ${mac} power to ${isOn}`);
                    device.setAttribute('OnOff', 'onOff', isOn, this.log);
                }
            }
        }
    }

    override async onConfigure() {
        this.log.info('onConfigure called');
    }

    override async onShutdown(reason?: string) {
        this.log.info('onShutdown called with reason:', reason);
        if (this.mqttClient) {
            this.mqttClient.end();
        }
    }
}
