const fz = require('zigbee-herdsman-converters/converters/fromZigbee');
const tz = require('zigbee-herdsman-converters/converters/toZigbee');
const exposes = require('zigbee-herdsman-converters/lib/exposes');
const e = exposes.presets;
const ea = exposes.access;
const legacy = require('zigbee-herdsman-converters/lib/legacy');
const tuya = require('zigbee-herdsman-converters/lib/tuya');



module.exports = [{
	fingerprint: [{
		modelID: 'TS0601',
		manufacturerName: '_TZE204_gkfbdvyx',
	}, {
		modelID: 'TS0601',
		manufacturerName: '_TZE28C1000000_gkfbdvyx',
	}],
	model: 'ZY-M100-24GV3.1',
	vendor: 'TuYa',
	description: '置一科技·执梦智能24G人体存在传感器',
	fromZigbee: [tuya.fz.datapoints],
	toZigbee: [tuya.tz.datapoints],
	onEvent: legacy.onEventSetLocalTime,
	exposes: [

		e.presence().withLabel('Presence state').withDescription('人体有无状态'),


		e.illuminance().withDescription('光照值'),

		exposes.numeric('distance', ea.STATE).withDescription('目标距离'),

		e.binary('find_switch', ea.STATE_SET, 'ON', 'OFF').withDescription('距离探测开关'),
		exposes.numeric('radar_sensitivity', ea.STATE_SET).withLabel('Radar motion sensitivity').withValueMin(1)
		.withValueMax(10)
		.withValueStep(1)
		.withDescription('雷达运动灵敏度'),

		exposes.numeric('presence_sensitivity', ea.STATE_SET).withLabel('Radar presence sensitivity').withValueMin(1)
		.withValueMax(10)
		.withValueStep(1)
		.withDescription('雷达静止灵敏度'),

		exposes.numeric('detection_distance_min', ea.STATE_SET).withValueMin(0)
		.withValueMax(6)
		.withValueStep(0.5)
		.withUnit('米').withDescription('雷达感应最短距离'),

		exposes.numeric('detection_distance_max', ea.STATE_SET).withValueMin(0.5)
		.withValueMax(9)
		.withValueStep(0.5)
		.withUnit('米').withDescription('雷达感应最远距离'),

		exposes.numeric('presence_timeout', ea.STATE_SET).withLabel('Unmanned delay time').withValueMin(5)
		.withValueMax(15000)
		.withValueStep(5)
		.withUnit('秒').withDescription('无人延迟时间'),



	],
	meta: {
		multiEndpoint: true,
		tuyaDatapoints: [
			[1, null, {
				from: function(v) {
					return {
						presence: v === 1 || v === 2
					};
				}
			}],
			[2, 'radar_sensitivity', tuya.valueConverter.raw],
			[3, 'detection_distance_min', tuya.valueConverter.divideBy100],
			[4, 'detection_distance_max', tuya.valueConverter.divideBy100],

			[9, 'distance', tuya.valueConverter.divideBy10],
			[101, 'find_switch', tuya.valueConverter.onOff],
			[102, 'presence_sensitivity', tuya.valueConverter.raw],
			[103, 'illuminance', tuya.valueConverter.raw],
			[105, 'presence_timeout', tuya.valueConverter.raw],


		],
	},


}, ];


