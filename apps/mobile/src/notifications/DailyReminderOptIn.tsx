import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { createExpoLocalReminderAdapter } from "./expoLocalReminderAdapter";
import { loadNotificationRegistrationState, saveNotificationDeclined, saveNotificationScheduled, type LocalNotificationRegistrationState } from "./localNotificationRegistration";
import { scheduleLocalDailyReminder } from "./localReminderService";

const defaultReminder = {
  enabled: true,
  utcHour: 13,
  utcMinute: 0
} as const;

export function DailyReminderOptIn() {
  const [state, setState] = useState<LocalNotificationRegistrationState>({ status: "unknown" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Get a daily reminder from this iPhone when the UTC puzzle is ready.");

  useEffect(() => {
    let cancelled = false;
    loadNotificationRegistrationState().then((nextState) => {
      if (!cancelled) setState(nextState);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleEnable() {
    setBusy(true);
    setMessage("Requesting notification permission...");
    try {
      const result = await scheduleLocalDailyReminder({
        adapter: createExpoLocalReminderAdapter(),
        store: {
          saveDeclined: () => saveNotificationDeclined(),
          saveScheduled: (options) => saveNotificationScheduled(options)
        },
        reminders: defaultReminder
      });
      setState(result.localState);
      setMessage(result.status === "scheduled" ? "Daily reminders are scheduled on this iPhone." : "Reminders are off. You can keep playing.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to enable reminders right now.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDecline() {
    setBusy(true);
    const nextState = await saveNotificationDeclined();
    setState(nextState);
    setMessage("Reminders are off. You can keep playing.");
    setBusy(false);
  }

  return (
    <View style={styles.panel}>
      <View style={styles.copy}>
        <Text style={styles.title}>{state.status === "scheduled" || state.status === "registered" ? "Daily reminders on" : "Daily reminder"}</Text>
        <Text style={styles.message}>{message}</Text>
      </View>
      {state.status === "scheduled" || state.status === "registered" ? (
        <Text style={styles.status}>On</Text>
      ) : (
        <View style={styles.actions}>
          <Pressable disabled={busy} onPress={handleDecline} style={({ pressed }) => [styles.secondaryButton, busy ? styles.disabledButton : null, pressed ? styles.secondaryButtonPressed : null]}>
            <Text style={styles.secondaryButtonText}>Not now</Text>
          </Pressable>
          <Pressable disabled={busy} onPress={handleEnable} style={({ pressed }) => [styles.primaryButton, busy ? styles.disabledButton : null, pressed ? styles.primaryButtonPressed : null]}>
            <Text style={styles.primaryButtonText}>{busy ? "..." : "Enable"}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#353254",
    backgroundColor: "#101023",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  copy: {
    flex: 1,
    minWidth: 0
  },
  title: {
    color: "#f4fffb",
    fontSize: 14,
    fontWeight: "900"
  },
  message: {
    marginTop: 3,
    color: "#a8acc8",
    fontSize: 12,
    fontWeight: "700"
  },
  actions: {
    flexDirection: "row",
    gap: 8
  },
  primaryButton: {
    minHeight: 34,
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#a855f7",
    paddingHorizontal: 12
  },
  primaryButtonPressed: {
    backgroundColor: "#9333ea"
  },
  primaryButtonText: {
    color: "#080817",
    fontSize: 12,
    fontWeight: "900"
  },
  secondaryButton: {
    minHeight: 34,
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#3f3b63",
    paddingHorizontal: 10
  },
  secondaryButtonPressed: {
    backgroundColor: "#27213f"
  },
  secondaryButtonText: {
    color: "#c4b5fd",
    fontSize: 12,
    fontWeight: "900"
  },
  disabledButton: {
    opacity: 0.56
  },
  status: {
    borderRadius: 999,
    backgroundColor: "#27213f",
    color: "#c4b5fd",
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: "900"
  }
});
