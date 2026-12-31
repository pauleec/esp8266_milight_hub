import { makeApi, Zodios, type ZodiosOptions } from "@zodios/core";
import { z } from "zod";

const RemoteType = z.enum([
  "rgbw",
  "cct",
  "rgb_cct",
  "rgb",
  "fut089",
  "fut091",
  "fut020",
]);
const Alias = z
  .object({
    alias: z.string(),
    id: z.number().int().optional(),
    device_id: z.number().int(),
    group_id: z.number().int(),
    device_type: RemoteType,
  })
  .passthrough();
const putAliasesId_Body = z.any();
const BooleanResponse = z.any();
const State = z.enum(["ON", "OFF"]);
const ColorMode = z.enum(["brightness", "rgb", "color_temp", "onoff"]);
const NormalizedGroupState = z
  .object({
    alias: z.string(),
    state: State,
    color: z
      .object({ r: z.number().int(), g: z.number().int(), b: z.number().int() })
      .passthrough(),
    level: z.number().int().gte(0).lte(100),
    kelvin: z.number().int().gte(0).lte(100),
    bulb_mode: z.string(),
    mode: z.number().int().gte(0).lte(9),
    color_mode:
      ColorMode,
  })
  .partial()
  .passthrough();
const GatewayListItem = z
  .object({
    state: NormalizedGroupState,
    device: z
      .object({
        id: z.number(),
        device_id: z.number(),
        device_type: RemoteType,
        group_id: z.number(),
        alias: z.string(),
      })
      .passthrough(),
  })
  .passthrough();
const BulbId = z
  .object({
    device_id: z.number().int().gte(0).lte(65536),
    group_id: z.number().int().gte(0).lte(8),
    device_type: RemoteType,
  })
  .passthrough();
const GroupStateCommand = z.enum([
  "unpair",
  "pair",
  "set_white",
  "night_mode",
  "level_up",
  "level_down",
  "temperature_up",
  "temperature_down",
  "next_mode",
  "previous_mode",
  "mode_speed_down",
  "mode_speed_up",
  "toggle",
]);
const TransitionField = z.enum([
  "hue",
  "saturation",
  "brightness",
  "level",
  "kelvin",
  "color_temp",
  "color",
  "status",
]);
const TransitionValue = z.union([z.number(), z.string()]);
const TransitionArgs = z
  .object({
    field:
      TransitionField,
    start_value: TransitionValue,
    end_value: TransitionValue,
    duration: z
      .number()
      ,
    period: z
      .number()
      .int()
      ,
  })
  .partial()
  .passthrough();
const GroupStateCommands = z
  .object({
    command: z.union([
      GroupStateCommand,
      z
        .object({ command: z.literal("transition"), args: TransitionArgs })
        .partial()
        .passthrough(),
    ]),
    commands: z.array(GroupStateCommand),
  })
  .partial()
  .passthrough();
const GroupState = z
  .object({
    state: State,
    status: State,
    hue: z
      .number()
      .int()
      .gte(0)
      .lte(359)
      ,
    saturation: z
      .number()
      .int()
      .gte(0)
      .lte(100)
      ,
    kelvin: z
      .number()
      .int()
      .gte(0)
      .lte(100)
      ,
    temperature: z
      .number()
      .int()
      .gte(0)
      .lte(100)
      ,
    color_temp: z
      .number()
      .int()
      .gte(153)
      .lte(370)
      ,
    mode: z
      .number()
      .int()
      ,
    color: z.union([
      z.string(),
      z
        .object({
          r: z.number().int(),
          g: z.number().int(),
          b: z.number().int(),
        })
        .partial()
        .passthrough(),
    ]),
    level: z
      .number()
      .int()
      .gte(0)
      .lte(100)
      ,
    brightness: z
      .number()
      .int()
      .gte(0)
      .lte(255)
      ,
    effect: z.enum(["night_mode", "white_mode"]),
    transition: z.number()
      ,
    color_mode:
      ColorMode,
  })
  .partial()
  .passthrough();
const UpdateBatch = z.any();
const About = z
  .object({
    firmware: z.string(),
    version: z.string(),
    ip_address: z.string(),
    reset_reason: z.string(),
    variant: z.string(),
    free_heap: z
      .number()
      .int()
      ,
    arduino_version: z
      .string()
      ,
    queue_stats: z
      .object({
        length: z
          .number()
          .int()
          ,
        dropped_packets: z
          .number()
          .int()
          ,
      })
      .partial()
      .passthrough(),
    mqtt: z
      .object({
        configured: z.boolean(),
        connected: z.boolean(),
        status: z.string(),
      })
      .partial()
      .passthrough(),
  })
  .partial()
  .passthrough();
const BooleanResponseWithMessage = z.any();
const postSystem_Body = z.any();
const LedMode = z.enum([
  "Off",
  "Slow toggle",
  "Fast toggle",
  "Slow blip",
  "Fast blip",
  "Flicker",
  "On",
]);
const RF24Channel = z.enum(["LOW", "MID", "HIGH"]);
const GroupStateField = z.enum([
  "state",
  "status",
  "brightness",
  "level",
  "hue",
  "saturation",
  "color",
  "mode",
  "kelvin",
  "color_temp",
  "bulb_mode",
  "computed_color",
  "effect",
  "device_id",
  "group_id",
  "device_type",
  "oh_color",
  "hex_color",
  "color_mode",
]);
const Settings = z
  .object({
    admin_username: z
      .string()
      .default(""),
    admin_password: z
      .string()
      .default(""),
    ce_pin: z
      .number()
      .int()
      .default(4),
    csn_pin: z.number().int().default(15),
    reset_pin: z
      .number()
      .int()
      .default(0),
    led_pin: z.number().int().default(2),
    led_invert: z.boolean().default(false),
    esp32_led_pin_migrated: z.boolean().optional(),
    wifi_reset_button_pin: z.number().int().default(0),
    wifi_reset_button_active_low: z.boolean().default(true),
    packet_repeats: z
      .number()
      .int()
      .default(50),
    http_repeat_factor: z
      .number()
      .int()
      .default(1),
    auto_restart_period: z
      .number()
      .int()
      .default(0),
    mqtt_server: z
      .union([z.string(), z.string()])
      .nullable(),
    mqtt_username: z
      .string(),
    mqtt_password: z
      .string(),
    mqtt_topic_pattern: z
      .string(),
    mqtt_update_topic_pattern: z
      .string(),
    mqtt_state_topic_pattern: z
      .string(),
    mqtt_client_status_topic: z
      .string(),
    mqtt_retain: z
      .boolean()
      .default(true),
    simple_mqtt_client_status: z
      .boolean()
      .default(true),
    radio_interface_type: z
      .enum(["nRF24", "LT8900", "pan211"])
      .default("nRF24"),
    pan211_csn_pin: z.number().int().optional(),
    pan211_sck_pin: z.number().int().optional(),
    pan211_data_pin: z.number().int().optional(),
    pan211_r2_csn_pin: z.number().int().optional(),
    pan211_r2_sck_pin: z.number().int().optional(),
    pan211_r2_data_pin: z.number().int().optional(),
    discovery_port: z
      .number()
      .int()
      .default(48899),
    listen_repeats: z
      .number()
      .int()
      .default(3),
    state_flush_interval: z
      .number()
      .int()
      .default(10000),
    mqtt_state_rate_limit: z
      .number()
      .int()
      .default(500),
    mqtt_debounce_delay: z
      .number()
      .int()
      .default(500),
    packet_repeat_throttle_threshold: z
      .number()
      .int()
      .default(200),
    packet_repeat_throttle_sensitivity: z
      .number()
      .int()
      .gte(0)
      .lte(1000)
      .default(0),
    packet_repeat_minimum: z
      .number()
      .int()
      .default(3),
    enable_automatic_mode_switching: z
      .boolean()
      .default(false),
    led_mode_wifi_config: LedMode,
    led_mode_wifi_failed: LedMode,
    led_mode_operating: LedMode,
    led_mode_packet: LedMode,
    led_mode_packet_count: z
      .number()
      .int()
      .default(3),
    hostname: z
      .string()
      .regex(/[a-zA-Z0-9-]+/)
      .default("milight-hub"),
    rf24_power_level: z
      .enum(["MIN", "LOW", "HIGH", "MAX"])
      .default("MAX"),
    rf24_listen_channel: RF24Channel,
    wifi_static_ip: z
      .string(),
    wifi_static_ip_gateway: z
      .string(),
    wifi_static_ip_netmask: z
      .string(),
    packet_repeats_per_loop: z
      .number()
      .int()
      .default(10),
    home_assistant_discovery_prefix: z
      .string()
      .default("homeassistant/"),
    wifi_mode: z
      .enum(["b", "g", "n"])
      .default("n"),
    rf24_channels: z
      .array(RF24Channel),
    gateway_configs: z
      .array(z.array(z.number().int())),
    group_state_fields: z.array(GroupStateField),
    group_id_aliases: z.object({}).partial().passthrough(),
    default_transition_period: z.number().int(),
  })
  .partial()
  .passthrough();
const ReadPacket = z.any();
const device_id = z.any();
const putGatewaysDeviceIdRemoteTypeGroupId_Body =
  GroupState.and(GroupStateCommands);
const postRaw_commandsRemoteType_Body = z.any();
const TransitionData = z.any();
const postTransitions_Body = z.any();
const PacketMessage = z
  .object({
    t: z.literal("packet").optional(),
    d: z
      .object({
        di: z.number().int(),
        gi: z.number().int(),
        rt: RemoteType,
      })
      .passthrough()
      ,
    p: z.array(z.number().int()),
    s: NormalizedGroupState,
    u: z
      .object({})
      .partial()
      .passthrough()
      ,
  })
  .passthrough();
const WebSocketMessage = PacketMessage;
const DeviceId = z.array(z.unknown());

export const schemas = {
  RemoteType,
  Alias,
  putAliasesId_Body,
  BooleanResponse,
  State,
  ColorMode,
  NormalizedGroupState,
  GatewayListItem,
  BulbId,
  GroupStateCommand,
  TransitionField,
  TransitionValue,
  TransitionArgs,
  GroupStateCommands,
  GroupState,
  UpdateBatch,
  About,
  BooleanResponseWithMessage,
  postSystem_Body,
  LedMode,
  RF24Channel,
  GroupStateField,
  Settings,
  ReadPacket,
  device_id,
  putGatewaysDeviceIdRemoteTypeGroupId_Body,
  postRaw_commandsRemoteType_Body,
  TransitionData,
  postTransitions_Body,
  PacketMessage,
  WebSocketMessage,
  DeviceId,
};

const endpoints = makeApi([
  { method: "get", path: "/about", alias: "getAbout", requestFormat: "json" },
  { method: "post", path: "/aliases", alias: "postAliases", requestFormat: "json" },
  { method: "put", path: "/aliases/:id", alias: "putAliasesId", requestFormat: "json" },
  { method: "delete", path: "/aliases/:id", alias: "deleteAliasesId", requestFormat: "json" },
  { method: "post", path: "/backup", alias: "postBackup", requestFormat: "form-data" },
  { method: "get", path: "/gateways", alias: "getGateways", requestFormat: "json" },
  { method: "put", path: "/gateways", alias: "putGateways", requestFormat: "json" },
  { method: "put", path: "/gateways/:deviceId/:remoteType/:groupId", alias: "putGatewaysDeviceIdRemoteTypeGroupId", requestFormat: "json" },
  { method: "get", path: "/settings", alias: "getSettings", requestFormat: "json" },
  { method: "put", path: "/settings", alias: "putSettings", requestFormat: "json" },
  { method: "post", path: "/system", alias: "postSystem", requestFormat: "json" },
]);

export const api = new Zodios(endpoints);

export function createApiClient(baseUrl: string, options?: ZodiosOptions) {
  return new Zodios(baseUrl, endpoints, options);
}
