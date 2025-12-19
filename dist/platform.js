import { MatterbridgeDynamicPlatform, MatterbridgeEndpoint, onOffSwitch, } from 'matterbridge';
// import { AnsiLogger } from 'node-ansi-logger';
import * as mqtt from 'mqtt';
export class MatterbridgeMqttTasmotaPlatform extends MatterbridgeDynamicPlatform {
    mqttClient;
    devices = new Map();
    topicPrefixToMac = new Map();
    constructor(matterbridge, log, config) {
        super(matterbridge, log, config);
    }
    async onStart(reason) {
        this.log.info('onStart called with reason:', reason);
        const mqttUrl = this.config.mqttUrl || 'mqtt://localhost:1883';
        const mqttUsername = this.config.mqttUsername;
        const mqttPassword = this.config.mqttPassword;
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
    handleMqttMessage(topic, message) {
        if (topic.startsWith('tasmota/discovery/')) {
            this.handleDiscovery(topic, message);
        }
        else if (topic.startsWith('stat/') || topic.startsWith('tele/')) {
            this.handleStatus(topic, message);
        }
    }
    async handleDiscovery(topic, message) {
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
        }
        catch (e) {
            this.log.error('Error parsing discovery message', e);
        }
    }
    async createTasmotaDevice(mac, deviceName, deviceTopic) {
        const device = new MatterbridgeEndpoint(onOffSwitch, { id: mac }, this.config.debug);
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
    handleStatus(topic, message) {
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
    async onConfigure() {
        this.log.info('onConfigure called');
    }
    async onShutdown(reason) {
        this.log.info('onShutdown called with reason:', reason);
        if (this.mqttClient) {
            this.mqttClient.end();
        }
    }
}
