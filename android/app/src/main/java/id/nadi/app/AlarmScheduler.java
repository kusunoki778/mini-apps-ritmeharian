package id.nadi.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Menjadwalkan alarm pasti ke AlarmManager dan menyimpannya agar bisa dipulihkan
// setelah reboot. Dipakai plugin NativeAlarm (Tier 2: alarm layar penuh).
final class AlarmScheduler {

    static final String EXTRA_NOTIFICATION_ID = "notificationId";
    static final String EXTRA_TRIGGER_AT = "triggerAt";
    static final String EXTRA_LABEL = "label";
    static final String EXTRA_ALARM_ID = "alarmId";
    static final String EXTRA_SNOOZE_MINUTES = "snoozeMinutes";
    static final String EXTRA_SOUND_ID = "soundId";
    static final String EXTRA_SNOOZED = "snoozed";
    static final String EXTRA_VIBRATE = "vibrate";
    static final String EXTRA_SNOOZE_LIMIT = "snoozeLimit";
    static final String EXTRA_SNOOZE_COUNT = "snoozeCount";
    static final String DEFAULT_SOUND_ID = "nadi";
    static final int TIMER_ID = 199_999_999;

    private static final String PREFS = "nadi_alarm_store";
    private static final String KEY = "scheduled";

    private AlarmScheduler() {}

    static void schedule(Context context, int notificationId, long triggerAt, String label,
                         String alarmId, int snoozeMinutes, String soundId) {
        schedule(context, notificationId, triggerAt, label, alarmId, snoozeMinutes, soundId,
                false, true, 0, 0);
    }

    static void schedule(Context context, int notificationId, long triggerAt, String label,
                         String alarmId, int snoozeMinutes, String soundId, boolean snoozed) {
        schedule(context, notificationId, triggerAt, label, alarmId, snoozeMinutes, soundId,
                snoozed, true, 0, 0);
    }

    static void schedule(Context context, int notificationId, long triggerAt, String label,
                         String alarmId, int snoozeMinutes, String soundId, boolean snoozed,
                         boolean vibrate, int snoozeLimit, int snoozeCount) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;

        PendingIntent intent = pendingIntent(context, notificationId, triggerAt, label, alarmId,
                snoozeMinutes, soundId, snoozed, vibrate, snoozeLimit, snoozeCount);

        boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || manager.canScheduleExactAlarms();

        if (notificationId != TIMER_ID && canExact) {
            // Alarm diperlakukan seperti jam bawaan sistem: pasti, lolos mode hemat daya,
            // dan boleh menyalakan layanan latar depan walau aplikasi tertutup. Sistem
            // juga menampilkannya di info alarm berikutnya.
            manager.setAlarmClock(alarmClockInfo(context, notificationId, triggerAt), intent);
        } else if (canExact) {
            manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, intent);
        } else {
            // Izin alarm pasti belum diberikan. Pakai alarm tidak pasti agar tetap berbunyi.
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, intent);
        }

        persist(context, notificationId, triggerAt, label, alarmId, snoozeMinutes, soundId,
                snoozed, vibrate, snoozeLimit, snoozeCount);
    }

    // Info untuk setAlarmClock: intent yang membuka aplikasi saat pengguna menekan
    // penanda alarm berikutnya di sistem. Memakai ulang intent yang sama dengan
    // konten notifikasi alarm.
    private static AlarmManager.AlarmClockInfo alarmClockInfo(Context context, int notificationId,
                                                              long triggerAt) {
        Intent show = new Intent(context, MainActivity.class);
        show.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent showIntent = PendingIntent.getActivity(context, notificationId + 1, show,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new AlarmManager.AlarmClockInfo(triggerAt, showIntent);
    }

    static void cancel(Context context, int notificationId) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager != null) {
            PendingIntent pending = PendingIntent.getBroadcast(context, notificationId,
                    new Intent(context, AlarmReceiver.class),
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pending != null) {
                manager.cancel(pending);
                pending.cancel();
            }
        }
        remove(context, notificationId);
    }

    // Penyelarasan ulang dari lapisan web. Alarm yang sedang ditunda dilewati supaya
    // membuka aplikasi tidak membatalkan tunda yang sudah dipasang.
    static void cancelAll(Context context) {
        long now = System.currentTimeMillis();
        JSONArray stored = read(context);
        for (int index = 0; index < stored.length(); index += 1) {
            JSONObject item = stored.optJSONObject(index);
            if (item == null) continue;
            if (item.optInt(EXTRA_NOTIFICATION_ID, 0) == TIMER_ID) continue;
            if (item.optBoolean(EXTRA_SNOOZED, false) && item.optLong(EXTRA_TRIGGER_AT, 0) > now) {
                continue;
            }
            cancel(context, item.optInt(EXTRA_NOTIFICATION_ID, 0));
        }
    }

    // Alarm yang sudah mulai berbunyi tidak lagi berstatus tunda.
    static synchronized void markFired(Context context, int notificationId) {
        JSONArray stored = read(context);
        JSONObject target = null;
        for (int index = 0; index < stored.length(); index += 1) {
            JSONObject item = stored.optJSONObject(index);
            if (item != null && item.optInt(EXTRA_NOTIFICATION_ID, 0) == notificationId) {
                target = item;
                break;
            }
        }
        if (target == null || !target.optBoolean(EXTRA_SNOOZED, false)) return;

        try {
            target.put(EXTRA_SNOOZED, false);
        } catch (JSONException ignored) {
            return;
        }
        prefs(context).edit().putString(KEY, stored.toString()).apply();
    }

    // Dipakai setelah reboot untuk memasang ulang alarm yang masih di masa depan.
    static void rescheduleAll(Context context) {
        JSONArray stored = read(context);
        long now = System.currentTimeMillis();
        for (int index = 0; index < stored.length(); index += 1) {
            JSONObject item = stored.optJSONObject(index);
            if (item == null) continue;
            long triggerAt = item.optLong(EXTRA_TRIGGER_AT, 0);
            if (triggerAt <= now) continue;
            schedule(context, item.optInt(EXTRA_NOTIFICATION_ID, 0), triggerAt,
                    item.optString(EXTRA_LABEL, "Alarm"), item.optString(EXTRA_ALARM_ID, ""),
                    item.optInt(EXTRA_SNOOZE_MINUTES, 5),
                    item.optString(EXTRA_SOUND_ID, DEFAULT_SOUND_ID),
                    item.optBoolean(EXTRA_SNOOZED, false),
                    item.optBoolean(EXTRA_VIBRATE, true),
                    item.optInt(EXTRA_SNOOZE_LIMIT, 0),
                    item.optInt(EXTRA_SNOOZE_COUNT, 0));
        }
    }

    private static PendingIntent pendingIntent(Context context, int notificationId, long triggerAt,
                                               String label, String alarmId, int snoozeMinutes,
                                               String soundId, boolean snoozed, boolean vibrate,
                                               int snoozeLimit, int snoozeCount) {
        Intent intent = new Intent(context, AlarmReceiver.class);
        intent.putExtra(EXTRA_NOTIFICATION_ID, notificationId);
        intent.putExtra(EXTRA_TRIGGER_AT, triggerAt);
        intent.putExtra(EXTRA_LABEL, label);
        intent.putExtra(EXTRA_ALARM_ID, alarmId);
        intent.putExtra(EXTRA_SNOOZE_MINUTES, snoozeMinutes);
        intent.putExtra(EXTRA_SOUND_ID, soundId);
        intent.putExtra(EXTRA_SNOOZED, snoozed);
        intent.putExtra(EXTRA_VIBRATE, vibrate);
        intent.putExtra(EXTRA_SNOOZE_LIMIT, snoozeLimit);
        intent.putExtra(EXTRA_SNOOZE_COUNT, snoozeCount);
        return PendingIntent.getBroadcast(context, notificationId, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static synchronized void persist(Context context, int notificationId, long triggerAt,
                                             String label, String alarmId, int snoozeMinutes,
                                             String soundId, boolean snoozed, boolean vibrate,
                                             int snoozeLimit, int snoozeCount) {
        JSONArray next = new JSONArray();
        JSONArray stored = read(context);
        for (int index = 0; index < stored.length(); index += 1) {
            JSONObject item = stored.optJSONObject(index);
            if (item != null && item.optInt(EXTRA_NOTIFICATION_ID, 0) != notificationId) {
                next.put(item);
            }
        }

        JSONObject entry = new JSONObject();
        try {
            entry.put(EXTRA_NOTIFICATION_ID, notificationId);
            entry.put(EXTRA_TRIGGER_AT, triggerAt);
            entry.put(EXTRA_LABEL, label);
            entry.put(EXTRA_ALARM_ID, alarmId);
            entry.put(EXTRA_SNOOZE_MINUTES, snoozeMinutes);
            entry.put(EXTRA_SOUND_ID, soundId);
            entry.put(EXTRA_SNOOZED, snoozed);
            entry.put(EXTRA_VIBRATE, vibrate);
            entry.put(EXTRA_SNOOZE_LIMIT, snoozeLimit);
            entry.put(EXTRA_SNOOZE_COUNT, snoozeCount);
        } catch (JSONException ignored) {
            return;
        }
        next.put(entry);
        prefs(context).edit().putString(KEY, next.toString()).apply();
    }

    private static synchronized void remove(Context context, int notificationId) {
        JSONArray next = new JSONArray();
        JSONArray stored = read(context);
        for (int index = 0; index < stored.length(); index += 1) {
            JSONObject item = stored.optJSONObject(index);
            if (item != null && item.optInt(EXTRA_NOTIFICATION_ID, 0) != notificationId) {
                next.put(item);
            }
        }
        prefs(context).edit().putString(KEY, next.toString()).apply();
    }

    private static synchronized void clear(Context context) {
        prefs(context).edit().remove(KEY).apply();
    }

    private static JSONArray read(Context context) {
        String raw = prefs(context).getString(KEY, "[]");
        try {
            return new JSONArray(raw == null ? "[]" : raw);
        } catch (JSONException error) {
            return new JSONArray();
        }
    }
}
