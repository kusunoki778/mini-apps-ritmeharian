package id.nadi.app

import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BloodGlucoseRecord
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeightRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.math.roundToInt

@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var permissionLauncher: ActivityResultLauncher<Set<String>>? = null
    private var pendingPermissionCall: PluginCall? = null

    private val requiredPermissions = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(BloodPressureRecord::class),
        HealthPermission.getReadPermission(BloodGlucoseRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(HeightRecord::class),
        HealthPermission.getReadPermission(HydrationRecord::class),
    )

    override fun load() {
        super.load()
        val contract = PermissionController.createRequestPermissionResultContract()
        permissionLauncher = activity.registerForActivityResult(contract) { granted ->
            val call = pendingPermissionCall
            pendingPermissionCall = null
            if (call != null) {
                val result = JSObject()
                result.put("granted", granted.isNotEmpty())
                result.put("grantedCount", granted.size)
                result.put("totalPermissions", requiredPermissions.size)
                call.resolve(result)
            }
        }
    }

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }

    private fun sdkStatusString(): String {
        return when (HealthConnectClient.getSdkStatus(context)) {
            HealthConnectClient.SDK_AVAILABLE -> "available"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "provider_update_required"
            else -> "unavailable"
        }
    }

    @PluginMethod
    fun checkAvailability(call: PluginCall) {
        val status = sdkStatusString()
        if (status != "available") {
            val res = JSObject()
            res.put("status", status)
            res.put("granted", false)
            res.put("grantedCount", 0)
            res.put("totalPermissions", requiredPermissions.size)
            call.resolve(res)
            return
        }

        scope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val granted = client.permissionController.getGrantedPermissions()
                val matched = granted.intersect(requiredPermissions)
                val res = JSObject()
                res.put("status", status)
                res.put("granted", matched.isNotEmpty())
                res.put("grantedCount", matched.size)
                res.put("totalPermissions", requiredPermissions.size)
                call.resolve(res)
            } catch (error: Exception) {
                call.reject("Gagal memeriksa status Health Connect: ${error.message}", error)
            }
        }
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        if (sdkStatusString() != "available") {
            call.reject("Health Connect tidak tersedia di perangkat ini.")
            return
        }
        val launcher = permissionLauncher
        if (launcher == null) {
            call.reject("Peluncur izin Health Connect belum siap.")
            return
        }

        pendingPermissionCall = call
        activity.runOnUiThread {
            try {
                launcher.launch(requiredPermissions)
            } catch (error: Exception) {
                pendingPermissionCall = null
                call.reject("Gagal membuka dialog izin Health Connect: ${error.message}", error)
            }
        }
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        activity.runOnUiThread {
            try {
                val intent = if (sdkStatusString() == "provider_update_required") {
                    Intent(Intent.ACTION_VIEW).apply {
                        data = Uri.parse("market://details?id=com.google.android.apps.healthdata")
                        setPackage("com.android.vending")
                    }
                } else {
                    Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
                }
                activity.startActivity(intent)
                call.resolve()
            } catch (_: Exception) {
                try {
                    val fallback = Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata"),
                    )
                    activity.startActivity(fallback)
                    call.resolve()
                } catch (error: Exception) {
                    call.reject("Tidak bisa membuka pengaturan Health Connect: ${error.message}", error)
                }
            }
        }
    }

    @PluginMethod
    fun syncRecent(call: PluginCall) {
        if (sdkStatusString() != "available") {
            call.reject("Health Connect tidak tersedia di perangkat ini.")
            return
        }

        val days = (call.getInt("days") ?: 7).coerceIn(1, 30)
        val zone = ZoneId.systemDefault()
        val now = Instant.now()
        val start = LocalDate.now(zone).minusDays((days - 1).toLong()).atStartOfDay(zone).toInstant()
        val range = TimeRangeFilter.between(start, now)
        val dateFormatter = DateTimeFormatter.ISO_LOCAL_DATE

        scope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val payload = JSObject()
                payload.put("syncedAt", now.toEpochMilli())

                // 1. Langkah harian (diagregasi per tanggal lokal)
                val stepsByDayMap = linkedMapOf<String, Long>()
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(StepsRecord::class, timeRangeFilter = range),
                    )
                    for (record in response.records) {
                        val key = record.startTime.atZone(zone).toLocalDate().format(dateFormatter)
                        stepsByDayMap[key] = (stepsByDayMap[key] ?: 0L) + record.count
                    }
                }
                val stepsByDay = JSArray()
                for ((dateKey, count) in stepsByDayMap) {
                    val row = JSObject()
                    row.put("dateKey", dateKey)
                    row.put("steps", count)
                    stepsByDay.put(row)
                }
                payload.put("stepsByDay", stepsByDay)

                // 2. Sesi olahraga (jalan / lari / latihan)
                val exercises = JSArray()
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(ExerciseSessionRecord::class, timeRangeFilter = range),
                    )
                    for (record in response.records) {
                        val item = JSObject()
                        val durationMin = Duration.between(record.startTime, record.endTime)
                            .toMinutes()
                            .coerceAtLeast(1)
                        val kind = when (record.exerciseType) {
                            ExerciseSessionRecord.EXERCISE_TYPE_RUNNING,
                            ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL -> "run"
                            ExerciseSessionRecord.EXERCISE_TYPE_WALKING -> "walk"
                            else -> "workout"
                        }
                        item.put("id", record.metadata.id)
                        item.put("kind", kind)
                        item.put("startedAt", record.startTime.toEpochMilli())
                        item.put("dateKey", record.startTime.atZone(zone).toLocalDate().format(dateFormatter))
                        item.put("durationMin", durationMin)
                        if (!record.title.isNullOrBlank()) {
                            item.put("note", record.title)
                        }
                        exercises.put(item)
                    }
                }
                payload.put("exercises", exercises)

                // 3. Detak jantung (ambil rata-rata per sesi rekaman)
                val heartRates = JSArray()
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(HeartRateRecord::class, timeRangeFilter = range),
                    )
                    for (record in response.records) {
                        if (record.samples.isEmpty()) continue
                        val avgBpm = record.samples.map { it.beatsPerMinute }.average().roundToInt()
                        val item = JSObject()
                        item.put("id", record.metadata.id)
                        item.put("bpm", avgBpm)
                        item.put("measuredAt", record.endTime.toEpochMilli())
                        heartRates.put(item)
                    }
                }
                payload.put("heartRates", heartRates)

                // 4. Tekanan darah
                val bloodPressures = JSArray()
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(BloodPressureRecord::class, timeRangeFilter = range),
                    )
                    for (record in response.records) {
                        val item = JSObject()
                        item.put("id", record.metadata.id)
                        item.put("systolic", record.systolic.inMillimetersOfMercury.roundToInt())
                        item.put("diastolic", record.diastolic.inMillimetersOfMercury.roundToInt())
                        item.put("measuredAt", record.time.toEpochMilli())
                        bloodPressures.put(item)
                    }
                }
                payload.put("bloodPressures", bloodPressures)

                // 5. Gula darah
                val bloodGlucoses = JSArray()
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(BloodGlucoseRecord::class, timeRangeFilter = range),
                    )
                    for (record in response.records) {
                        val contextStr = when (record.relationToMeal) {
                            BloodGlucoseRecord.RELATION_TO_MEAL_FASTING -> "fasting"
                            BloodGlucoseRecord.RELATION_TO_MEAL_AFTER_MEAL -> "post_meal"
                            else -> "random"
                        }
                        val item = JSObject()
                        item.put("id", record.metadata.id)
                        item.put("glucoseMgDl", record.level.inMilligramsPerDeciliter.roundToInt())
                        item.put("glucoseContext", contextStr)
                        item.put("measuredAt", record.time.toEpochMilli())
                        bloodGlucoses.put(item)
                    }
                }
                payload.put("bloodGlucoses", bloodGlucoses)

                // 6. Berat badan
                val weights = JSArray()
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(WeightRecord::class, timeRangeFilter = range),
                    )
                    for (record in response.records) {
                        val item = JSObject()
                        item.put("id", record.metadata.id)
                        item.put("weightKg", record.weight.inKilograms)
                        item.put("measuredAt", record.time.toEpochMilli())
                        weights.put(item)
                    }
                }
                payload.put("weights", weights)

                // 7. Tinggi badan terakhir
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(HeightRecord::class, timeRangeFilter = range),
                    )
                    val latest = response.records.maxByOrNull { it.time }
                    if (latest != null) {
                        payload.put("latestHeightCm", latest.height.inMeters * 100.0)
                    }
                }

                // 8. Asupan air minum (hidrasi)
                val waterLogs = JSArray()
                runCatching {
                    val response = client.readRecords(
                        ReadRecordsRequest(HydrationRecord::class, timeRangeFilter = range),
                    )
                    for (record in response.records) {
                        val ml = record.volume.inMilliliters.roundToInt()
                        if (ml <= 0) continue
                        val item = JSObject()
                        item.put("id", record.metadata.id)
                        item.put("amountMl", ml)
                        item.put("dateKey", record.startTime.atZone(zone).toLocalDate().format(dateFormatter))
                        item.put("createdAt", record.startTime.toEpochMilli())
                        waterLogs.put(item)
                    }
                }
                payload.put("waterLogs", waterLogs)

                call.resolve(payload)
            } catch (error: Exception) {
                call.reject("Gagal menyinkronkan data Health Connect: ${error.message}", error)
            }
        }
    }
}
