// src/lfg-ble.js
// BLE connection layer for the Smart LFG app.

import { BleManager } from "react-native-ble-plx";
import { Buffer } from "buffer";
import { Platform, PermissionsAndroid } from "react-native";

// These must match the UUIDs in the ESP32 firmware exactly
export const SERVICE_UUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";

export const CHAR = {
  runHours: "6e400002-b5a3-f393-e0a9-e50e24dcca9e",
  watts: "6e400003-b5a3-f393-e0a9-e50e24dcca9e",
  fuel: "6e400004-b5a3-f393-e0a9-e50e24dcca9e",
  exhaust: "6e400005-b5a3-f393-e0a9-e50e24dcca9e",
  burnRate: "6e400006-b5a3-f393-e0a9-e50e24dcca9e",
  vibration: "6e400007-b5a3-f393-e0a9-e50e24dcca9e",
  acoustic: "6e400008-b5a3-f393-e0a9-e50e24dcca9e",
  runState: "6e400009-b5a3-f393-e0a9-e50e24dcca9e",
  alerts: "6e40000a-b5a3-f393-e0a9-e50e24dcca9e",
};
let manager = null;
function getManager() {
  if (!manager) manager = new BleManager();
  return manager;
}

let device = null;

// Android needs explicit permission before it will scan.
export async function requestPermissions() {
  if (Platform.OS !== "android") return true;

  if (Platform.Version >= 31) {
    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    return Object.values(granted).every((v) => v === "granted");
  }

  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

// Scans for any generator advertising our service UUID.
// onFound is called for each unit discovered, so the UI can list them.
export function scanForGenerators(onFound, onError) {
  getmanager().startDeviceScan([SERVICE_UUID], null, (error, found) => {
    if (error) {
      onError?.(error);
      return;
    }
    if (found) onFound(found);
  });

  // stop after 15s so the radio isn't left scanning
  setTimeout(() =>getmanager.stopDeviceScan(), 15000);
}

export function stopScan() {
  manager.stopDeviceScan();
}

export async function connect(deviceId) {
  getmanager().stopDeviceScan();
  const d = await getmanager.connectToDevice(deviceId);
  await d.discoverAllServicesAndCharacteristics();
  device = d;
  return d;
}

export function disconnect() {
  if (device) {
    device.cancelConnection();
    device = null;
  }
}

// Subscribe to one characteristic. type is "float" or "string".
function subscribe(charUuid, type, callback) {
  if (!device) return;

  device.monitorCharacteristicForService(
    SERVICE_UUID,
    charUuid,
    (error, characteristic) => {
      if (error || !characteristic?.value) return;
      const raw = Buffer.from(characteristic.value, "base64").toString("utf-8");
      callback(type === "float" ? parseFloat(raw) : raw);
    }
  );
}

// Wires every characteristic to a single onData({ key, value }) callback.
export function subscribeAll(onData) {
  subscribe(CHAR.runHours, "float", (v) => onData("runHours", v));
  subscribe(CHAR.watts, "float", (v) => onData("watts", v));
  subscribe(CHAR.fuel, "float", (v) => onData("fuel", v));
  subscribe(CHAR.exhaust, "float", (v) => onData("exhaust", v));
  subscribe(CHAR.burnRate, "float", (v) => onData("burnRate", v));
  subscribe(CHAR.vibration, "string", (v) => onData("vibration", v));
  subscribe(CHAR.acoustic, "string", (v) => onData("acoustic", v));
  subscribe(CHAR.runState, "string", (v) => onData("runState", v));
  subscribe(CHAR.alerts, "string", (v) => onData("alert", v));
}
