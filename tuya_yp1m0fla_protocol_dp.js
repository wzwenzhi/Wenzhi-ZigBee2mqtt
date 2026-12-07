const exposes = require("zigbee-herdsman-converters/lib/exposes");
const tuya = require("zigbee-herdsman-converters/lib/tuya");

const e = exposes.presets;
const ea = exposes.access;
const temperatureQueryIntervalSeconds = 30;
const temperatureQueryTimers = new Map();
const timeSyncTimers = new Map();

// Same readable format as 6a4vxfnv, but preserve this model's day byte and 5-45 C range.
function scheduleForDay(day) {
    return {
        from: (value) => {
            if ((!Buffer.isBuffer(value) && !Array.isArray(value)) || value.length !== 17) {
                throw new Error("Invalid schedule payload: expected a day byte and four time/temperature periods");
            }
            const periods = [];
            for (let offset = 1; offset < value.length; offset += 4) {
                const hour = String(value[offset]).padStart(2, "0");
                const minute = String(value[offset + 1]).padStart(2, "0");
                const temperature = ((value[offset + 2] * 256 + value[offset + 3]) / 10).toFixed(1);
                periods.push(`${hour}:${minute}/${temperature}`);
            }
            return periods.join(" ");
        },
        to: (value) => {
            if (typeof value !== "string") {
                throw new Error("Schedule must be text, for example: 06:00/20 08:00/18 17:30/21 22:30/17");
            }
            const periods = value.trim().split(/\s+/);
            if (periods.length !== 4) {
                throw new Error("Schedule must contain exactly four HH:MM/temperature periods");
            }

            const payload = [day];
            let previousMinutes = -1;
            for (const period of periods) {
                const match = /^(\d{2}):(\d{2})\/(\d+(?:\.\d+)?)$/.exec(period);
                if (!match) throw new Error(`Invalid schedule period: ${period}; use HH:MM/temperature`);

                const hour = Number(match[1]);
                const minute = Number(match[2]);
                const temperature = Number(match[3]);
                if (hour > 23 || minute > 59) {
                    throw new Error(`Invalid time in schedule: ${match[1]}:${match[2]}`);
                }
                if (temperature < 5 || temperature > 45 || !Number.isInteger(temperature * 2)) {
                    throw new Error("Schedule temperatures must be 5-45 C in 0.5 C steps");
                }

                const minutes = hour * 60 + minute;
                if (minutes <= previousMinutes) {
                    throw new Error("Schedule times must be in increasing order, without duplicates");
                }
                previousMinutes = minutes;

                const scaled = Math.round(temperature * 10);
                payload.push(hour, minute, (scaled >> 8) & 0xff, scaled & 0xff);
            }
            return payload;
        },
    };
}

const controlMode = {
    from: (value) => (value ? "auto" : "manual"),
    to: (value) => {
        const normalized = String(value).toLowerCase();
        if (normalized === "auto") return true;
        if (normalized === "manual") return false;
        throw new Error(`Unsupported control_mode: ${value}`);
    },
};

function numberTo4Bytes(value) {
    const hex = Math.floor(value).toString(16).padStart(8, "0");
    return [
        Number.parseInt(hex.slice(0, 2), 16),
        Number.parseInt(hex.slice(2, 4), 16),
        Number.parseInt(hex.slice(4, 6), 16),
        Number.parseInt(hex.slice(6, 8), 16),
    ];
}

async function sendTime(device, endpointOverride) {
    const endpoint = endpointOverride ?? device?.getEndpoint?.(1) ?? device?.endpoints?.[0];
    if (!endpoint) return;

    const utcTime = Math.round(Date.now() / 1000);
    const localTime = utcTime - new Date().getTimezoneOffset() * 60;
    await endpoint.command(
        "manuSpecificTuya",
        "mcuSyncTime",
        {
            payloadSize: 8,
            payload: [...numberTo4Bytes(utcTime), ...numberTo4Bytes(localTime)],
        },
        {},
    );
}

function clearTimeSyncTimers(key) {
    const timers = timeSyncTimers.get(key);
    if (timers) {
        for (const timer of timers) clearTimeout(timer);
    }
    timeSyncTimers.delete(key);
}

function scheduleTimeSync(device) {
    const key = device.ieeeAddr ?? device.ieeeAddress;
    clearTimeSyncTimers(key);

    const timers = new Set();
    for (const delayMs of [5_000, 60_000]) {
        const timer = setTimeout(async () => {
            timers.delete(timer);
            await sendTime(device).catch(() => undefined);
            if (timers.size === 0) timeSyncTimers.delete(key);
        }, delayMs);
        timer.unref?.();
        timers.add(timer);
    }
    timeSyncTimers.set(key, timers);
}

const timeSync = {
    cluster: "manuSpecificTuya",
    type: ["commandMcuSyncTime"],
    convert: async (model, msg) => {
        await sendTime(msg.device, msg.endpoint);
    },
};

async function queryDevice(device) {
    const endpoint = device?.getEndpoint?.(1) ?? device?.endpoints?.[0];
    if (endpoint) {
        await endpoint.command("manuSpecificTuya", "dataQuery", {}).catch(() => undefined);
    }
}

async function queryOnEvent(eventOrType, data, legacyDevice) {
    const modernEvent = typeof eventOrType === "object" && eventOrType !== null && "type" in eventOrType;
    const type = modernEvent ? eventOrType.type : eventOrType;
    const eventData = modernEvent ? eventOrType.data : data;
    const device = eventData?.device ?? legacyDevice;
    const key = device?.ieeeAddr ?? device?.ieeeAddress ?? eventData?.ieeeAddr;
    if (type === "stop") {
        const timer = temperatureQueryTimers.get(key);
        if (timer) clearTimeout(timer);
        temperatureQueryTimers.delete(key);
        clearTimeSyncTimers(key);
        return;
    }

    if (!device) return;

    if (type === "deviceAnnounce") {
        await queryDevice(device);
        await sendTime(device).catch(() => undefined);
        scheduleTimeSync(device);
        return;
    }

    if (type === "start") {
        const existingTimer = temperatureQueryTimers.get(key);
        if (existingTimer) clearTimeout(existingTimer);
        await queryDevice(device);
        await sendTime(device).catch(() => undefined);
        scheduleTimeSync(device);

        const scheduleNextQuery = () => {
            const timer = setTimeout(async () => {
                await queryDevice(device);
                if (temperatureQueryTimers.get(key) === timer) scheduleNextQuery();
            }, temperatureQueryIntervalSeconds * 1000);
            timer.unref?.();
            temperatureQueryTimers.set(key, timer);
        };
        scheduleNextQuery();
    }
}

const definition = {
    fingerprint: tuya.fingerprint("TS0601", ["_TZE204_yp1m0fla"]),
    model: "TS0601_thermostat_yp1m0fla",
    vendor: "Tuya",
    description: "Fan coil thermostat with heating, cooling, ventilation and schedules",
    fromZigbee: [tuya.fz.datapoints, timeSync],
    toZigbee: [tuya.tz.datapoints],
    configure: async (device, coordinatorEndpoint) => {
        await tuya.configureMagicPacket(device, coordinatorEndpoint);
        await queryDevice(device);
        await sendTime(device).catch(() => undefined);
        scheduleTimeSync(device);
    },
    onEvent: queryOnEvent,
    exposes: [
        e.binary("state", ea.STATE_SET, "ON", "OFF").withDescription("Turn the thermostat on or off"),
        e
            .climate()
            .withSystemMode(["cool", "heat", "fan_only"], ea.STATE_SET)
            .withFanMode(["low", "medium", "high", "auto"], ea.STATE_SET)
            .withSetpoint("current_heating_setpoint", 5, 45, 0.5, ea.STATE_SET)
            .withLocalTemperature(ea.STATE)
            .withLocalTemperatureCalibration(-14, 14, 1, ea.STATE_SET),
        e.numeric("min_temperature_limit", ea.STATE_SET).withUnit("°C").withValueMin(5).withValueMax(15).withValueStep(1),
        e.numeric("max_temperature_limit", ea.STATE_SET).withUnit("°C").withValueMin(15).withValueMax(45).withValueStep(1),
        e.binary("factory_reset", ea.STATE_SET, "ON", "OFF").withDescription("Factory reset; use with care"),
        e.child_lock(),
        e.binary("eco_mode", ea.STATE_SET, "ON", "OFF").withDescription("Energy-saving mode"),
        e.deadzone_temperature().withValueMin(0.5).withValueMax(5).withValueStep(0.5).withUnit("°C"),
        e.numeric("heating_eco_temperature", ea.STATE_SET).withUnit("°C").withValueMin(0).withValueMax(30).withValueStep(1),
        e.numeric("cooling_eco_temperature", ea.STATE_SET).withUnit("°C").withValueMin(0).withValueMax(30).withValueStep(1),
        e.enum("control_mode", ea.STATE_SET, ["manual", "auto"]).withDescription("Manual or automatic schedule control"),
        e.numeric("day_standby_brightness", ea.STATE_SET).withValueMin(0).withValueMax(10).withValueStep(1),
        e.numeric("night_standby_brightness", ea.STATE_SET).withValueMin(0).withValueMax(10).withValueStep(1),
        e.binary("working_state", ea.STATE, "ON", "OFF"),
        ...tuya.exposes.scheduleAllDays(ea.STATE_SET, "06:00/20 08:00/18 17:30/21 22:30/17"),
    ],
    meta: {
        tuyaDatapoints: [
            [1, "state", tuya.valueConverter.onOff],
            [2, "system_mode", tuya.valueConverterBasic.lookup({cool: tuya.enum(0), heat: tuya.enum(1), fan_only: tuya.enum(2)})],
            [16, "local_temperature", tuya.valueConverter.divideBy10],
            [18, "min_temperature_limit", tuya.valueConverter.divideBy10],
            [19, "local_temperature_calibration", tuya.valueConverter.raw],
            [28, "factory_reset", tuya.valueConverter.onOff],
            [34, "max_temperature_limit", tuya.valueConverter.divideBy10],
            [39, "child_lock", tuya.valueConverter.lockUnlock],
            [40, "eco_mode", tuya.valueConverter.onOff],
            [49, "fan_mode", tuya.valueConverterBasic.lookup({low: tuya.enum(0), medium: tuya.enum(1), high: tuya.enum(2), auto: tuya.enum(3)})],
            [50, "current_heating_setpoint", tuya.valueConverter.divideBy10],
            [101, "schedule_monday", scheduleForDay(1)],
            [102, "schedule_tuesday", scheduleForDay(2)],
            [103, "schedule_wednesday", scheduleForDay(3)],
            [104, "schedule_thursday", scheduleForDay(4)],
            [105, "schedule_friday", scheduleForDay(5)],
            [106, "schedule_saturday", scheduleForDay(6)],
            [107, "schedule_sunday", scheduleForDay(7)],
            [108, "deadzone_temperature", tuya.valueConverter.divideBy10],
            [109, "heating_eco_temperature", tuya.valueConverter.divideBy10],
            [110, "cooling_eco_temperature", tuya.valueConverter.divideBy10],
            [111, "control_mode", controlMode],
            [112, "day_standby_brightness", tuya.valueConverter.raw],
            [113, "night_standby_brightness", tuya.valueConverter.raw],
            [114, "working_state", tuya.valueConverterBasic.lookup({OFF: tuya.enum(0), ON: tuya.enum(1)})],
        ],
    },
};

module.exports = definition;
