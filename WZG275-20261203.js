
const exposes = require('zigbee-herdsman-converters/lib/exposes');
const tuya = require('zigbee-herdsman-converters/lib/tuya');

const e = exposes.presets;
const ea = exposes.access;

// ============================================================
// Enum mappings
// Numeric values are provisionally assigned in the same order
// as the options provided in the device DP specification.
// These values must be verified against actual device logs.
// ============================================================

const presenceState = tuya.valueConverterBasic.lookup({
    none: tuya.enum(0),
    presence: tuya.enum(1),
});

const checkingResult = tuya.valueConverterBasic.lookup({
    checking: tuya.enum(0),
    check_success: tuya.enum(1),
    check_failure: tuya.enum(2),
    others: tuya.enum(3),
    comm_fault: tuya.enum(4),
    radar_fault: tuya.enum(5),
});

const outputMode = tuya.valueConverterBasic.lookup({
    automatic: tuya.enum(0),
    keep_open: tuya.enum(1),
    keep_close: tuya.enum(2),
    cloud_link: tuya.enum(3),
});

const sensingFunc = tuya.valueConverterBasic.lookup({
    radar_off: tuya.enum(0),
    presence: tuya.enum(1),
    motion: tuya.enum(2),
});

const ledIndicator = tuya.valueConverterBasic.lookup({
    closed: tuya.enum(0),
    trig_blink: tuya.enum(1),
    occupied: tuya.enum(2),
});

const resolution = tuya.valueConverterBasic.lookup({
    '80cm': tuya.enum(0),
    '20cm': tuya.enum(1),
});

const debugMode = tuya.valueConverterBasic.lookup({
    close: tuya.enum(0),
    open: tuya.enum(1),
});

const sceneMode = tuya.valueConverterBasic.lookup({
    default: tuya.enum(0),
    toilet: tuya.enum(1),
    kitchen: tuya.enum(2),
    bedroom: tuya.enum(3),
    corridor: tuya.enum(4),
    living_room: tuya.enum(5),
    conference: tuya.enum(6),
});

const factorySetting = tuya.valueConverterBasic.lookup({
    none: tuya.enum(0),
    restart: tuya.enum(1),
    reset_param: tuya.enum(2),
    find_dev: tuya.enum(3),
});

const excludeInterfer = tuya.valueConverterBasic.lookup({
    start: tuya.enum(0),
    ongoing: tuya.enum(1),
    complete: tuya.enum(2),
});

const illumSwitch = tuya.valueConverterBasic.lookup({
    close: tuya.enum(0),
    open: tuya.enum(1),
});

const relayState = tuya.valueConverterBasic.lookup({
    off: tuya.enum(0),
    on: tuya.enum(1),
});

// ============================================================
// Device definition
// ============================================================

const definition = {
    fingerprint: [
        {
            modelID: 'TS0601',
            manufacturerName: '_TZE28C1000000_grjthazn',
        },
    ],

    model: 'WZG275-ZB-RL',
    vendor: 'Wenzhi',
    description: 'Zigbee mmWave Human Presence Sensor',

    extend: [
        tuya.modernExtend.tuyaBase({
            dp: true,
        }),
    ],

    exposes: [
        // DP 1: Presence state
        e.enum('presence_state', ea.STATE, [
            'none',
            'presence',
        ]),

        // DP 2: Presence sensitivity
        e.numeric('sensitivity', ea.STATE_SET)
            .withValueMin(0)
            .withValueMax(9)
            .withValueStep(1),

        // DP 3: Minimum detection distance
        e.numeric('near_detection', ea.STATE_SET)
            .withUnit('cm')
            .withValueMin(0)
            .withValueMax(840)
            .withValueStep(1),

        // DP 4: Maximum detection distance
        e.numeric('far_detection', ea.STATE_SET)
            .withUnit('cm')
            .withValueMin(0)
            .withValueMax(840)
            .withValueStep(1),

        // DP 6: Device diagnostic status
        e.enum('checking_result', ea.STATE, [
            'checking',
            'check_success',
            'check_failure',
            'others',
            'comm_fault',
            'radar_fault',
        ]),

        // DP 20: Illuminance value
        e.numeric('illuminance_value', ea.STATE)
            .withUnit('lux')
            .withValueMin(0)
            .withValueMax(10000)
            .withValueStep(10),

        // DP 33: No-presence detection delay
        e.numeric('nobody_judge_time', ea.STATE_SET)
            .withUnit('s')
            .withValueMin(5)
            .withValueMax(3600)
            .withValueStep(5),

        // DP 101: Motion sensitivity
        e.numeric('move_sensity', ea.STATE_SET)
            .withValueMin(0)
            .withValueMax(9)
            .withValueStep(1),

        // DP 102: Output mode
        e.enum('output_mode', ea.STATE_SET, [
            'automatic',
            'keep_open',
            'keep_close',
            'cloud_link',
        ]),

        // DP 103: Sensing mode
        e.enum('sensing_func', ea.STATE_SET, [
            'radar_off',
            'presence',
            'motion',
        ]),

        // DP 104: LED indicator mode
        e.enum('led_indicator', ea.STATE_SET, [
            'closed',
            'trig_blink',
            'occupied',
        ]),

        // DP 105: Detection resolution
        e.enum('resolution', ea.STATE_SET, [
            '80cm',
            '20cm',
        ]),

        // DP 106: Target countdown
        e.numeric('target_countdown', ea.STATE)
            .withUnit('s')
            .withValueMin(0)
            .withValueMax(3600)
            .withValueStep(1),

        // DP 107: Target distance
        e.numeric('target_close_dis', ea.STATE)
            .withUnit('cm')
            .withValueMin(0)
            .withValueMax(840)
            .withValueStep(1),

        // DP 108: Debug mode
        e.enum('debug_mode', ea.STATE_SET, [
            'close',
            'open',
        ]),

        // DP 109: Scene mode
        e.enum('scence_mode', ea.STATE_SET, [
            'default',
            'toilet',
            'kitchen',
            'bedroom',
            'corridor',
            'living_room',
            'conference',
        ]),

        // DP 110: Blocking time
        e.numeric('block_time', ea.STATE_SET)
            .withUnit('0.1s')
            .withValueMin(5)
            .withValueMax(100)
            .withValueStep(5),

        // DP 111: Device control
        // WARNING: reset_param may restore device parameters.
        e.enum('factory_setting', ea.STATE_SET, [
            'none',
            'restart',
            'reset_param',
            'find_dev',
        ]),

        // DP 112: Interference exclusion
        // WARNING: start may trigger a calibration procedure.
        e.enum('exclude_interfer', ea.STATE_SET, [
            'start',
            'ongoing',
            'complete',
        ]),

        // DP 113: Illuminance sensor switch
        e.enum('illum_siwtch', ea.STATE_SET, [
            'close',
            'open',
        ]),

        // DP 114: Motion distance gate enable status
        e.text('move_lgate_en', ea.STATE),

        // DP 115: Presence distance gate enable status
        e.text('presen_lgate_en', ea.STATE),

        // DP 116: Relay state
        // Exposed as an enum until relay behavior is verified.
        e.enum('relay_ctrl', ea.STATE_SET, [
            'off',
            'on',
        ]),

        // DP 117: Illuminance threshold
        e.numeric('illum_threshold', ea.STATE_SET)
            .withUnit('0.1lux')
            .withValueMin(0)
            .withValueMax(5000)
            .withValueStep(10),
    ],

    meta: {
        tuyaDatapoints: [
            // DP ID, property name, value converter

            [1, 'presence_state', presenceState],
            [2, 'sensitivity', tuya.valueConverter.raw],

            // Distance values use divide-by-100 conversion.
            [3, 'near_detection', tuya.valueConverter.raw],
            [4, 'far_detection', tuya.valueConverter.raw],

            [6, 'checking_result', checkingResult],

            [20, 'illuminance_value', tuya.valueConverter.divideBy10],
            [33, 'nobody_judge_time', tuya.valueConverter.raw],

            [101, 'move_sensity', tuya.valueConverter.raw],
            [102, 'output_mode', outputMode],
            [103, 'sensing_func', sensingFunc],
            [104, 'led_indicator', ledIndicator],
            [105, 'resolution', resolution],

            [106, 'target_countdown', tuya.valueConverter.raw],
            [107, 'target_close_dis', tuya.valueConverter.raw],

            [108, 'debug_mode', debugMode],
            [109, 'scence_mode', sceneMode],
            [110, 'block_time', tuya.valueConverter.raw],
            [111, 'factory_setting', factorySetting],
            [112, 'exclude_interfer', excludeInterfer],
            [113, 'illum_siwtch', illumSwitch],

            [114, 'move_lgate_en', tuya.valueConverter.raw],
            [115, 'presen_lgate_en', tuya.valueConverter.raw],

            [116, 'relay_sta', relayState],
            [117, 'illum_threshold', tuya.valueConverter.raw],
        ],
    },
};

module.exports = definition;
