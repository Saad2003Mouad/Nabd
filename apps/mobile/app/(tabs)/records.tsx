import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, type RecordSummary } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { formatDate, flagLabel, statusLabel } from '@/lib/format';
import { Badge, Card, EmptyState, ErrorBanner, LoadingView } from '@/components/ui';
import { Screen, SectionHeading } from '@/components/screen';
import { colors, radius, space } from '@/theme';

export default function HealthRecordScreen() {
  const { token } = useAuth();
  const { ar } = useLocale();
  const load = useCallback(() => apiRequest<RecordSummary>('/api/v1/me/records', { token }), [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);

  return (
    <Screen title={ar ? 'سجلي الصحي' : 'Health record'} subtitle={ar ? 'المعلومات الطبية التي تملك صلاحية الاطلاع عليها من مؤسساتك.' : 'Your information from care providers you are allowed to view.'} refreshing={refreshing} onRefresh={() => void refresh(true)}>
      <Card style={styles.privacy}>
        <Ionicons name="shield-checkmark-outline" size={19} color={colors.success} />
        <Text style={[styles.privacyText, ar && styles.rtl]}>{ar ? 'تُعرض بياناتك حسب الموافقات والصلاحيات المسجلة.' : 'Records are shown according to your active permissions and consents.'}</Text>
      </Card>
      {loading ? <LoadingView label={ar ? 'جارٍ تحميل السجل…' : 'Loading your record…'} /> : null}
      <ErrorBanner message={error} />
      {!loading && !error && data ? (
        <>
          <View style={styles.countGrid}>
            <Count label={ar ? 'المؤسسات' : 'Providers'} value={data.organizations.length} icon="business-outline" />
            <Count label={ar ? 'الحالات الصحية' : 'Conditions'} value={data.conditions.length} icon="pulse-outline" />
            <Count label={ar ? 'التحاليل' : 'Lab tests'} value={data.labs.length} icon="flask-outline" />
            <Count label={ar ? 'الزيارات' : 'Visits'} value={data.encounters.length} icon="clipboard-outline" />
          </View>

          <SectionHeading title={ar ? 'الحساسية' : 'Allergies'} />
          {data.allergies.length ? data.allergies.map((item) => (
            <Card key={item.id} style={styles.rowCard}>
              <View style={styles.rowMain}>
                <Text style={[styles.rowTitle, ar && styles.rtl]}>{item.substance}</Text>
                <Text style={[styles.detail, ar && styles.rtl]}>{[item.reaction, item.severity].filter(Boolean).join(' · ') || (ar ? 'لا توجد تفاصيل إضافية' : 'No additional details')}</Text>
              </View>
              <View style={styles.alertIcon}><Ionicons name="alert-outline" size={17} color={colors.error} /></View>
            </Card>
          )) : <Card><EmptyState title={ar ? 'لا توجد حساسيات مسجلة' : 'No allergies recorded'} icon="checkmark-circle-outline" /></Card>}

          <SectionHeading title={ar ? 'الحالات الصحية' : 'Conditions'} />
          {data.conditions.length ? data.conditions.map((item) => (
            <Card key={item.id} style={styles.rowCard}>
              <View style={styles.rowMain}>
                <Text style={[styles.rowTitle, ar && styles.rtl]}>{item.name}</Text>
                <Text style={[styles.detail, ar && styles.rtl]}>{item.code ? `${item.code} · ` : ''}{item.onsetDate ? formatDate(item.onsetDate, undefined, ar) : ''}</Text>
              </View>
              <Badge label={item.status} />
            </Card>
          )) : <Card><EmptyState title={ar ? 'لا توجد حالات صحية مسجلة' : 'No conditions recorded'} icon="heart-outline" /></Card>}

          <SectionHeading title={ar ? 'الزيارات الطبية' : 'Clinical visits'} />
          {data.encounters.length ? data.encounters.map((item, index) => (
            <Card key={`${item.signedAt ?? item.organizationName}-${index}`} style={styles.timelineCard}>
              <View style={styles.timelineRail}><View style={styles.timelineDot} />{index < data.encounters.length - 1 ? <View style={styles.timelineLine} /> : null}</View>
              <View style={styles.timelineBody}>
                <Text style={[styles.rowTitle, ar && styles.rtl]}>{item.chiefComplaint || item.diagnoses[0] || (ar ? 'زيارة طبية' : 'Clinical visit')}</Text>
                <Text style={[styles.detail, ar && styles.rtl]}>{item.doctorName} · {item.organizationName}</Text>
                {item.signedAt ? <Text style={styles.date}>{formatDate(item.signedAt, undefined, ar)}</Text> : null}
                {item.assessment ? <Text style={[styles.summary, ar && styles.rtl]}>{item.assessment}</Text> : null}
                {item.plan ? <Text style={[styles.summary, ar && styles.rtl]}>{ar ? `الخطة: ${item.plan}` : `Plan: ${item.plan}`}</Text> : null}
              </View>
            </Card>
          )) : <Card><EmptyState title={ar ? 'لا توجد زيارات متاحة بعد' : 'No visits available yet'} icon="document-text-outline" /></Card>}

          <SectionHeading title={ar ? 'نتائج المختبر' : 'Laboratory results'} />
          {data.labs.length ? data.labs.map((lab) => (
            <Card key={lab.orderedAt + lab.testNames.join()} style={styles.dataCard}>
              <View style={styles.topLine}>
                <Badge label={statusLabel(lab.status, ar, 'order')} tone={lab.status === 'COMPLETED' ? 'success' : 'soft'} />
                <Text style={[styles.rowTitle, ar && styles.rtl]}>{lab.testNames.join(ar ? '، ' : ', ')}</Text>
              </View>
              <Text style={[styles.detail, ar && styles.rtl]}>{lab.organizationName} · {formatDate(lab.resultedAt ?? lab.orderedAt, undefined, ar)}</Text>
              {lab.results.map((result, index) => (
                <View key={`${result.testName}-${index}`} style={styles.resultRow}>
                  <Text style={[styles.detail, ar && styles.rtl]}>{result.referenceRange ? `${ar ? 'المرجع' : 'Reference'}: ${result.referenceRange}` : ''}</Text>
                  <View style={styles.resultValue}>
                    {result.flag ? <Badge label={flagLabel(result.flag, ar)} tone={result.flag === 'CRITICAL' || result.flag === 'HH' || result.flag === 'LL' ? 'danger' : 'warning'} /> : null}
                    <Text style={styles.value}>{result.value ?? '—'} {result.unit ?? ''}</Text>
                    <Text style={[styles.detail, ar && styles.rtl]}>{result.testName}</Text>
                  </View>
                </View>
              ))}
            </Card>
          )) : <Card><EmptyState title={ar ? 'لا توجد نتائج مختبر متاحة' : 'No lab results available'} icon="flask-outline" /></Card>}

          <SectionHeading title={ar ? 'الوصفات' : 'Prescriptions'} />
          {data.prescriptions.length ? data.prescriptions.map((prescription) => (
            <Card key={prescription.id} style={styles.dataCard}>
              <View style={styles.topLine}>
                <Badge label={statusLabel(prescription.status, ar, 'order')} tone={prescription.status === 'DISPENSED' ? 'success' : 'soft'} />
                <Text style={[styles.rowTitle, ar && styles.rtl]}>{prescription.items.map((item) => item.medicationName).join(ar ? '، ' : ', ')}</Text>
              </View>
              <Text style={[styles.detail, ar && styles.rtl]}>{prescription.organizationName}{prescription.issuedAt ? ` · ${formatDate(prescription.issuedAt, undefined, ar)}` : ''}</Text>
              {prescription.items.map((item) => <Text key={item.id} style={[styles.summary, ar && styles.rtl]}>{[item.dose, item.frequency, item.durationDays ? (ar ? `${item.durationDays} يوم` : `${item.durationDays} days`) : null].filter(Boolean).join(' · ')}</Text>)}
            </Card>
          )) : <Card><EmptyState title={ar ? 'لا توجد وصفات متاحة' : 'No prescriptions available'} icon="medkit-outline" /></Card>}
        </>
      ) : null}
    </Screen>
  );
}

function Count({ label, value, icon }: { label: string; value: number; icon: keyof typeof Ionicons.glyphMap }) {
  return <Card style={styles.countCard}><Ionicons name={icon} size={18} color={colors.coral} /><Text style={styles.countValue}>{value}</Text><Text style={styles.detail}>{label}</Text></Card>;
}

const styles = StyleSheet.create({
  privacy: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], backgroundColor: '#F0F8F4' },
  privacyText: { flex: 1, fontSize: 10, lineHeight: 17, color: colors.success, textAlign: 'right', fontWeight: '600' },
  countGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: space[2] },
  countCard: { width: '48%', alignItems: 'center', gap: 5, paddingVertical: space[3] },
  countValue: { color: colors.navy, fontSize: 21, fontWeight: '900' },
  rowCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2] },
  rowMain: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 12, lineHeight: 19, fontWeight: '800', color: colors.ink, textAlign: 'right' },
  detail: { fontSize: 9, lineHeight: 16, color: colors.textMuted },
  alertIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.redMist },
  timelineCard: { flexDirection: 'row-reverse', gap: space[2], paddingBottom: space[4] },
  timelineRail: { width: 12, alignItems: 'center' },
  timelineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.coral, marginTop: 5 },
  timelineLine: { width: 1, flex: 1, backgroundColor: colors.line, marginTop: 4 },
  timelineBody: { flex: 1, gap: 4 },
  date: { color: colors.blue, fontSize: 9, fontWeight: '700' },
  summary: { color: colors.ink, fontSize: 10, lineHeight: 17, textAlign: 'right' },
  dataCard: { gap: space[2] },
  topLine: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  resultRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: space[2], paddingVertical: space[2], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  resultValue: { alignItems: 'flex-end', gap: 4 },
  value: { color: colors.navy, fontSize: 12, fontWeight: '800' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
