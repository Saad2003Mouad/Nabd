import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, type Medication } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { Badge, Card, EmptyState, ErrorBanner, LoadingView, PrimaryButton } from '@/components/ui';
import { Screen } from '@/components/screen';
import { colors, space } from '@/theme';

type MedicineResponse = { items: Medication[]; serverTime: string };

export default function MedicationsScreen() {
  const { token } = useAuth();
  const { ar, t } = useLocale();
  const [saving, setSaving] = useState('');
  const load = useCallback(() => apiRequest<MedicineResponse>('/api/v1/me/medications', { token }), [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);

  async function recordDose(medication: Medication, time: string, status: 'TAKEN' | 'SKIPPED') {
    const reminder = medication.reminder;
    if (!reminder?.enabled) return;
    const scheduledAt = wallClockInstant(reminder.timezone, time);
    const key = `${medication.id}-${time}`;
    setSaving(key);
    try {
      await apiRequest(`/api/v1/me/medication-reminders/${reminder.id}/dose`, { token, method: 'POST', body: { scheduledAt: scheduledAt.toISOString(), status } });
      await refresh(true);
    } catch (caught) {
      Alert.alert(ar ? 'تعذر تسجيل الجرعة' : 'Could not record dose', caught instanceof Error ? caught.message : '');
    } finally {
      setSaving('');
    }
  }

  return (
    <Screen title={ar ? 'أدويتي' : 'My medicines'} subtitle={ar ? 'الأدوية في الوصفات الطبية الصادرة لك.' : 'Medicines from prescriptions issued to you.'} refreshing={refreshing} onRefresh={() => void refresh(true)}>
      <Card style={styles.note}>
        <Ionicons name="information-circle-outline" size={19} color={colors.navy} />
        <Text style={[styles.noteText, ar && styles.rtl]}>{ar ? 'هذه القائمة مصدرها وصفاتك المسجلة. لا تغيّر الجرعة أو توقف الدواء دون الرجوع إلى طبيبك.' : 'This list comes from your recorded prescriptions. Do not change a dose or stop a medicine without consulting your clinician.'}</Text>
      </Card>
      {loading ? <LoadingView label={ar ? 'جارٍ تحميل أدويتك…' : 'Loading medicines…'} /> : null}
      <ErrorBanner message={error} />
      {!loading && !error && !data?.items.length ? <Card><EmptyState title={ar ? 'لا توجد وصفات نشطة' : 'No active prescriptions'} body={ar ? 'ستظهر الأدوية هنا عندما تصدر لك وصفة إلكترونية.' : 'Medicines will appear here when an electronic prescription is issued to you.'} icon="medkit-outline" /></Card> : null}
      {data?.items.map((medication) => (
        <Card key={medication.id} style={styles.medicineCard}>
          <View style={styles.headerLine}>
            <View style={styles.iconBox}><Ionicons name="medkit-outline" size={19} color={colors.coral} /></View>
            <View style={styles.medicineHeading}>
              <Text style={[styles.medicineName, ar && styles.rtl]}>{medication.medicationName}{medication.strength ? ` · ${medication.strength}` : ''}</Text>
              <Text style={[styles.provider, ar && styles.rtl]}>{medication.organizationName}</Text>
            </View>
            <Badge label={ar ? 'وصفة' : 'Prescription'} tone="success" />
          </View>
          <View style={styles.details}>
            {medication.dose ? <Detail icon="thermometer-outline" label={ar ? 'الجرعة' : 'Dose'} value={medication.dose} /> : null}
            {medication.frequency ? <Detail icon="time-outline" label={ar ? 'التكرار' : 'Frequency'} value={medication.frequency} /> : null}
            {medication.route ? <Detail icon="enter-outline" label={ar ? 'طريقة الاستخدام' : 'Route'} value={medication.route} /> : null}
            {medication.durationDays ? <Detail icon="calendar-outline" label={ar ? 'المدة' : 'Duration'} value={t(`${medication.durationDays} يوم`, `${medication.durationDays} days`)} /> : null}
          </View>
          {medication.instructions ? <Text style={[styles.instructions, ar && styles.rtl]}>{medication.instructions}</Text> : null}
          <View style={styles.prescriberLine}>
            <Text style={styles.small}>{ar ? 'تاريخ الوصفة' : 'Prescribed'} · {new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-GB', { dateStyle: 'medium' }).format(new Date(medication.issuedAt))}</Text>
          </View>

          {medication.reminder?.enabled ? (
            <View style={styles.scheduleBox}>
              <Text style={[styles.scheduleTitle, ar && styles.rtl]}>{ar ? 'سجل جرعات اليوم' : 'Today’s dose log'}</Text>
              {medication.reminder.timesOfDay.map((time) => {
                const planned = wallClockInstant(medication.reminder!.timezone, time);
                const existing = medication.reminder!.doses.find((dose) => dose.scheduledAt === planned.toISOString());
                const ready = planned.getTime() <= Date.now() + 5 * 60_000;
                return (
                  <View key={time} style={styles.doseLine}>
                    <Text style={styles.timeText}>{time}</Text>
                    {existing ? (
                      <Badge label={existing.status === 'TAKEN' ? (ar ? 'تم تناولها' : 'Taken') : (ar ? 'تم التخطي' : 'Skipped')} tone={existing.status === 'TAKEN' ? 'success' : 'warning'} />
                    ) : (
                      <View style={styles.doseActions}>
                        <PrimaryButton compact label={ar ? 'تم' : 'Taken'} icon="checkmark-outline" onPress={() => void recordDose(medication, time, 'TAKEN')} loading={saving === `${medication.id}-${time}`} disabled={!ready || !!saving} tone="blue" />
                        <PrimaryButton compact label={ar ? 'تخطي' : 'Skip'} onPress={() => void recordDose(medication, time, 'SKIPPED')} disabled={!ready || !!saving} tone="soft" />
                      </View>
                    )}
                  </View>
                );
              })}
              <Text style={[styles.small, ar && styles.rtl]}>{ar ? 'يمكن تسجيل الجرعة بعد موعدها. لا يرسل هذا السجل تنبيهات تلقائية.' : 'A dose can be recorded after its scheduled time. This log does not send automatic alerts.'}</Text>
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

function Detail({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return <View style={styles.detailRow}><Ionicons name={icon} size={13} color={colors.blue} /><Text style={styles.detailText}>{label}: {value}</Text></View>;
}

function wallClockInstant(timeZone: string, time: string) {
  const now = new Date();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => Number(today.find((item) => item.type === type)?.value);
  const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(part('year'), part('month') - 1, part('day'), hour, minute);
  let result = new Date(target);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const local = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(result);
    const value = (name: string) => Number(local.find((item) => item.type === name)?.value);
    const represented = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'));
    result = new Date(result.getTime() + target - represented);
  }
  return result;
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: space[2], backgroundColor: colors.blueMist },
  noteText: { flex: 1, color: colors.navy, fontSize: 10, lineHeight: 18, textAlign: 'right' },
  medicineCard: { gap: space[3] },
  headerLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2] },
  iconBox: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.coralMist, alignItems: 'center', justifyContent: 'center' },
  medicineHeading: { flex: 1, gap: 4 },
  medicineName: { color: colors.ink, fontSize: 13, lineHeight: 19, fontWeight: '800', textAlign: 'right' },
  provider: { color: colors.textMuted, fontSize: 9, textAlign: 'right' },
  details: { gap: 7, paddingVertical: space[2], borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
  detailRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  detailText: { color: colors.ink, fontSize: 10 },
  instructions: { color: colors.textMuted, fontSize: 10, lineHeight: 18, textAlign: 'right' },
  prescriberLine: { alignItems: 'flex-end' },
  small: { color: colors.textMuted, fontSize: 9, lineHeight: 16 },
  scheduleBox: { gap: space[2], padding: space[3], borderRadius: 14, backgroundColor: colors.canvas },
  scheduleTitle: { color: colors.navy, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  doseLine: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: space[2], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: space[2] },
  timeText: { color: colors.ink, fontSize: 11, fontWeight: '700' },
  doseActions: { flexDirection: 'row', gap: 6 },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
