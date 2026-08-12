import { useState, useEffect } from "react";
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, ActivityIndicator,
} from "react-native";
import {
  requestPermissions, scanForGenerators, stopScan,
  connect, disconnect, subscribeAll,
} from "../lfg-ble";

const C = {
  bg: "#14100D",
  surface: "#1E1913",
  raised: "#28211A",
  line: "#3A2F24",
  accent: "#FF8A00",
  good: "#5FB08A",
  warn: "#F2B84B",
  bad: "#E0554A",
  text: "#F3EEE4",
  dim: "#A79A87",
  faint: "#6B6053",
};

export default function Dashboard() {
  const [status, setStatus] = useState("idle");
  const [units, setUnits] = useState([]);
  const [unitName, setUnitName] = useState("");

  const [data, setData] = useState({
    runHours: 0, watts: 0, fuel: 0, exhaust: 0,
    burnRate: 0, vibration: "--", acoustic: "--",
    runState: "stopped", alert: null,
  });

  useEffect(() => () => disconnect(), []);

  async function handleScan() {
    const ok = await requestPermissions();
    if (!ok) return;

    setUnits([]);
    setStatus("scanning");

    scanForGenerators((found) => {
      setUnits((prev) =>
        prev.some((u) => u.id === found.id) ? prev : [...prev, found]
      );
    });

    setTimeout(() => setStatus((s) => (s === "scanning" ? "idle" : s)), 15000);
  }

  async function handleConnect(unit) {
    stopScan();
    try {
      await connect(unit.id);
      setUnitName(unit.name || "Unknown unit");
      setStatus("connected");
      subscribeAll((key, value) =>
        setData((prev) => ({ ...prev, [key]: value }))
      );
    } catch {
      setStatus("idle");
    }
  }

  function handleDisconnect() {
    disconnect();
    setStatus("idle");
    setUnits([]);
  }

  const running = data.runState === "running";

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <ScrollView contentContainerStyle={s.scroll}>

        <View style={s.header}>
          <View style={s.plate}>
            <Text style={s.plateText}>
              {status === "connected" ? unitName.toUpperCase() : "NO UNIT"}
            </Text>
          </View>
          <Text style={s.title}>Smart LFG</Text>
          <Text style={s.subtitle}>Light Field Generator — Monitoring</Text>
        </View>

        {status !== "connected" && (
          <View style={s.connectPanel}>
            <TouchableOpacity
              style={s.btn}
              onPress={handleScan}
              disabled={status === "scanning"}
            >
              {status === "scanning" ? (
                <ActivityIndicator color="#14100D" />
              ) : (
                <Text style={s.btnText}>SCAN FOR GENERATORS</Text>
              )}
            </TouchableOpacity>

            {units.map((u) => (
              <TouchableOpacity
                key={u.id}
                style={s.unitRow}
                onPress={() => handleConnect(u)}
              >
                <Text style={s.unitName}>{u.name || "Unnamed unit"}</Text>
                <Text style={s.unitId}>{u.id.slice(0, 17)}</Text>
              </TouchableOpacity>
            ))}

            {status === "scanning" && units.length === 0 && (
              <Text style={s.hint}>Searching…</Text>
            )}
          </View>
        )}

        {status === "connected" && (
          <>
            <View style={[s.hero, running && s.heroRunning]}>
              <View style={s.rowCenter}>
                <View
                  style={[s.dot, { backgroundColor: running ? C.good : C.faint }]}
                />
                <Text style={[s.stateLabel, { color: running ? C.good : C.faint }]}>
                  {running ? "RUNNING" : "STOPPED"}
                </Text>
              </View>
              <Text style={s.hours}>
                {data.runHours.toFixed(1)}
                <Text style={s.hoursUnit}> hrs total</Text>
              </Text>
              <Text style={s.load}>Load output {Math.round(data.watts)} W</Text>
            </View>

            <View style={s.grid}>
              <Tile label="OUTPUT" value={Math.round(data.watts)} unit="W" />
              <Tile label="FUEL LEFT" value={data.fuel.toFixed(1)} unit="L" />
              <Tile label="EXHAUST" value={Math.round(data.exhaust)} unit="°C" />
              <Tile label="BURN RATE" value={data.burnRate.toFixed(1)} unit="L/hr" />
              <Tile label="VIBRATION" value={data.vibration} status={data.vibration} />
              <Tile label="ACOUSTIC" value={data.acoustic} status={data.acoustic} />
            </View>

            {data.alert ? (
              <View style={s.alertBox}>
                <Text style={s.alertText}>⚠ {data.alert}</Text>
              </View>
            ) : null}

            <TouchableOpacity style={s.btnGhost} onPress={handleDisconnect}>
              <Text style={s.btnGhostText}>DISCONNECT</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Tile({ label, value, unit, status }) {
  const color =
    status === "normal" ? C.good : status === "fault" ? C.bad : C.faint;
  return (
    <View style={s.tile}>
      <View style={[s.tileDot, { backgroundColor: status ? color : C.faint }]} />
      <View style={s.rowBase}>
        <Text style={s.tileValue}>{value}</Text>
        {unit ? <Text style={s.tileUnit}> {unit}</Text> : null}
      </View>
      <Text style={s.tileLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, paddingTop: 50 },

  header: { borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 16 },
  plate: {
    alignSelf: "flex-start", backgroundColor: C.raised,
    borderWidth: 1, borderColor: C.line,
    paddingHorizontal: 10, paddingVertical: 4, marginBottom: 10,
  },
  plateText: { color: C.accent, fontSize: 11, letterSpacing: 2, fontWeight: "600" },
  title: { color: C.text, fontSize: 26, fontWeight: "700" },
  subtitle: { color: C.faint, fontSize: 12, marginTop: 2 },

  connectPanel: { marginTop: 24 },
  btn: {
    backgroundColor: C.accent, borderRadius: 6,
    paddingVertical: 14, alignItems: "center",
  },
  btnText: { color: "#14100D", fontWeight: "700", letterSpacing: 1 },
  btnGhost: {
    marginTop: 20, borderWidth: 1, borderColor: C.line,
    borderRadius: 6, paddingVertical: 13, alignItems: "center",
  },
  btnGhostText: { color: C.dim, fontWeight: "600", letterSpacing: 1 },

  unitRow: {
    marginTop: 12, backgroundColor: C.surface, borderWidth: 1,
    borderColor: C.line, borderRadius: 6, padding: 14,
  },
  unitName: { color: C.text, fontSize: 15, fontWeight: "600" },
  unitId: { color: C.faint, fontSize: 11, marginTop: 2 },
  hint: { color: C.faint, textAlign: "center", marginTop: 16 },

  hero: {
    marginTop: 20, backgroundColor: C.surface, borderWidth: 1,
    borderColor: C.line, borderRadius: 10, padding: 20,
  },
  heroRunning: { backgroundColor: C.raised, borderColor: C.accent },
  rowCenter: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  rowBase: { flexDirection: "row", alignItems: "baseline" },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  stateLabel: { fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  hours: { color: C.text, fontSize: 34, fontWeight: "700" },
  hoursUnit: { color: C.faint, fontSize: 13, fontWeight: "400" },
  load: { color: C.dim, fontSize: 13, marginTop: 4 },

  grid: {
    flexDirection: "row", flexWrap: "wrap",
    justifyContent: "space-between", marginTop: 14,
  },
  tile: {
    width: "48%", backgroundColor: C.surface, borderWidth: 1,
    borderColor: C.line, borderRadius: 8, padding: 14, marginBottom: 12,
  },
  tileDot: { width: 6, height: 6, borderRadius: 3, alignSelf: "flex-end" },
  tileValue: { color: C.text, fontSize: 22, fontWeight: "700", marginTop: 10 },
  tileUnit: { color: C.faint, fontSize: 11 },
  tileLabel: { color: C.dim, fontSize: 10, letterSpacing: 1.5, marginTop: 2 },

  alertBox: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.warn,
    borderRadius: 8, padding: 14,
  },
  alertText: { color: C.warn, fontSize: 14, fontWeight: "600" },
});
