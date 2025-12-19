# matterbridge-mqtt-tasmota

A [Matterbridge](https://github.com/Luligu/matterbridge) plugin to integrate [Tasmota](https://tasmota.github.io/docs/) devices into the Matter ecosystem via MQTT.

This plugin allows you to control your Tasmota-flashed devices (switches, plugs, lights) using Matter, enabling local control from Apple Home, Google Home, Amazon Alexa, and Home Assistant.

## Features

- **Auto-Discovery**: Automatically detects Tasmota devices using the Tasmota native discovery protocol (`SetOption19 0`).
- **Zero Configuration Mapping**: No need to manually define every device; they appear automatically as they broadcast discovery messages.
- **Local Control**: All communication happens locally over MQTT.
- **Bi-directional Sync**: Controls devices from Matter and updates Matter state when physical buttons are pressed on the device.
- **Fast & Lightweight**: Built on `mqtt.js` and `matterbridge`.

## Prerequisites

- **Node.js** v22 or later.
- **Matterbridge** installed and running.
- **MQTT Broker** (e.g., Mosquitto, EMQX) running and accessible.
- **Tasmota Devices** configured with:
  - MQTT enabled.
  - Tasmota Native Discovery enabled (`SetOption19 0` in Tasmota console).

## Installation

You can install this plugin directly into your Matterbridge environment.

### Option 1: Linking (Development/Local)

If you have cloned this repository:

```bash
cd matterbridge-mqtt-tasmota
npm install
npm run build
npm link

cd /path/to/your/matterbridge
npm link matterbridge-mqtt-tasmota
```

### Option 2: NPM (Future)

*Once published to npm:*
```bash
matterbridge -add matterbridge-mqtt-tasmota
```

## Configuration

Add the plugin configuration to your `matterbridge.json` (usually located in `~/.matterbridge/matterbridge.json` or similar).

```json
{
  "name": "matterbridge-mqtt-tasmota",
  "type": "DynamicPlatform",
  "path": "matterbridge-mqtt-tasmota",
  "mqttUrl": "mqtt://localhost:1883",
  "mqttUsername": "your_username",
  "mqttPassword": "your_password",
  "debug": false
}
```

### Configuration Options

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `name` | string | `matterbridge-mqtt-tasmota` | The unique name for the plugin instance. |
| `type` | string | `DynamicPlatform` | Must be `DynamicPlatform`. |
| `path` | string | - | The path or package name of the plugin. |
| `mqttUrl` | string | `mqtt://localhost:1883` | The URL of your MQTT broker. |
| `mqttUsername`| string | - | Optional MQTT username. |
| `mqttPassword`| string | - | Optional MQTT password. |
| `debug` | boolean| `false` | Enable verbose logging for debugging. |

## Tasmota Setup

For this plugin to discover your devices, you must enable Tasmota native discovery on each Tasmota device.

1. Go to the Console of your Tasmota device.
2. Type the following command and press enter:
   ```
   SetOption19 0
   ```
3. The device will restart and send a discovery message to the `tasmota/discovery` topic.

## Troubleshooting

- **Devices not showing up?**
  - Verify your MQTT broker is running.
  - Check that Tasmota devices have `SetOption19 0` enabled. 
  - Check the Matterbridge logs for "Discovered new Tasmota device".
  - Ensure the `mqttUrl` is reachable from the machine running Matterbridge.

- **Status not updating?**
  - Ensure the Tasmota device is publishing to `stat/%topic%/POWER`. This is the default behavior.

## License

ISC
