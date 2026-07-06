/*
Scratch 3 MQTT Extension (Queue Version)
*/

const ArgumentType = require('../../extension-support/argument-type');
const BlockType = require('../../extension-support/block-type');
const formatMessage = require('format-message');

const {
    Form_disconnect,
    Form_isconnect,
    Form_ContentPort,
    Form_Content_off,
    Form_Subscribe_Topic,
    Form_Publish_Topic,
    Form_FormDmqttMsg,
    Form_FormDmqttTopic,
    Form_getConnectState
} = require('./translation');

let mqtt = require('mqtt/dist/mqtt');

// ======================
// Global state
// ======================
let theLocale = null;

let client = {};
let clientId = '';

let mqtt_queue = [];   // ⭐ 핵심: 메시지 큐
let mqtt_topic = '';
let mqtt_message = "";
// ======================
// Class
// ======================
class Scratch3Mqtt {
    constructor(runtime) {
        theLocale = this._setLocale();
        this.runtime = runtime;
    }

    _setLocale() {
        switch (formatMessage.setup().locale) {
        case 'ko':
            return 'ko';
        default:
            return 'en';
        }
    }

    // ======================
    // Block info
    // ======================
    getInfo() {
        theLocale = this._setLocale();

        return {
            id: 'mqtt',
            color1: '#003D79',
            color2: '#34B0F7',
            name: 'MQTT',

            blocks: [
                {
                    opcode: 'connect_mqtt',
                    blockType: BlockType.COMMAND,
                    text: Form_ContentPort[theLocale],
                    arguments: {
                        URL: {
                            type: ArgumentType.STRING,
                            defaultValue: 'wss://broker.emqx.io:8084/mqtt',
                        },
                        USR: {
                            type: ArgumentType.STRING,
                            defaultValue: ' ',
                        },
                        PWS: {
                            type: ArgumentType.STRING,
                            defaultValue: ' ',
                        }
                    },
                },

                {
                    opcode: 'connect_off',
                    blockType: BlockType.COMMAND,
                    text: Form_Content_off[theLocale],
                },

                {
                    opcode: 'subscribe_topic',
                    blockType: BlockType.COMMAND,
                    text: Form_Subscribe_Topic[theLocale],
                    arguments: {
                        TOPIC: {
                            type: ArgumentType.STRING,
                            defaultValue: 'student01/cmd',
                        }
                    },
                },

                {
                    opcode: 'publish_topic',
                    blockType: BlockType.COMMAND,
                    text: Form_Publish_Topic[theLocale],
                    arguments: {
                        TOPIC: {
                            type: ArgumentType.STRING,
                            defaultValue: 'student01/cmd',
                        },
                        PUBLISH: {
                            type: ArgumentType.STRING,
                            defaultValue: 'Hello',
                        }
                    },
                },

                {
                    opcode: 'mqtt_msg',
                    blockType: BlockType.REPORTER,
                    text: Form_FormDmqttMsg[theLocale],
                },

                {
                    opcode: 'mqtt_tpc',
                    blockType: BlockType.REPORTER,
                    text: Form_FormDmqttTopic[theLocale],
                },

                {
                    opcode: 'mqtt_hasNew',
                    blockType: BlockType.BOOLEAN,
                    text: 'new message?',
                },

                {
                    opcode: 'getConnectState',
                    blockType: BlockType.REPORTER,
                    text: Form_getConnectState[theLocale],
                }
            ],
        };
    }

    // ======================
    // MQTT connect
    // ======================
    async connect_mqtt(args) {
        clientId = 'mqttx_' + Math.random().toString(16).substr(2, 8);

        const url = args.URL;
        const usr = args.USR;
        const pws = args.PWS;

        let options = {
            keepalive: 30,
            clientId: clientId,
            protocolId: 'MQTT',
            protocolVersion: 4,
            clean: true,
            reconnectPeriod: 1000,
            connectTimeout: 30000,
        };

        if (usr && usr !== ' ') {
            options.username = usr;
            options.password = pws;
        }

        client = mqtt.connect(url, options);

        client.on('connect', () => {
            mqtt_queue = [];
            console.log('MQTT connected:', clientId);
        });

        client.on('message', (topic, message) => {

            const msg = message.toString();

            mqtt_queue.push({
                topic: topic,
                msg: message.toString(),
                time: Date.now()
            });

            mqtt_message = msg;
            mqtt_topic = topic;

            //console.log('queue size:', mqtt_queue.length);
            console.log('Received:', msg);
        });

        client.on('error', (err) => {
            console.error(err);
        });

        client.on('close', () => {
            console.log('MQTT closed');
        });
    }

    // ======================
    // subscribe
    // ======================
    async subscribe_topic(args) {
        const topic = args.TOPIC;

        if (!client || !client.subscribe) return;

        client.subscribe(topic, { qos: 0 });
        mqtt_topic = topic;
    }

    // ======================
    // publish
    // ======================
    async publish_topic(args) {
        if (!client || !client.publish) return;

        client.publish(
            args.TOPIC,
            args.PUBLISH,
            { qos: 0, retain: false }
        );
    }

    // ======================
    // MESSAGE (QUEUE)
    // ======================
    mqtt_hasNew() {
        return mqtt_queue.length > 0;
    }

    mqtt_msg() {
    //     if (mqtt_queue.length === 0) return '';

    //    // return mqtt_queue.shift().msg; // FIFO
    //     return mqtt_message;
        if (mqtt_queue.length === 0) {
            return '';
        }

        const data = mqtt_queue.shift();

        mqtt_message = data.msg;
        mqtt_topic = data.topic;

        return mqtt_message;
    }

    mqtt_tpc() {
        if (mqtt_queue.length === 0) return '';
        return mqtt_queue[0].topic;
    }

    // ======================
    // disconnect
    // ======================
    async connect_off() {

        mqtt_queue = [];

        if (client && client.end) {
            client.end();
        }

        client = {};
    }

    // ======================
    // status
    // ======================
    getConnectState() {
        if (client && client.connected) {
            return Form_isconnect[theLocale];
        } else {
            return Form_disconnect[theLocale];
        }
    }
}

module.exports = Scratch3Mqtt;