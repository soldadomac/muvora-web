import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView, ScrollView, View, Text, TextInput, Pressable,
  Image, StatusBar, ActivityIndicator, StyleSheet
} from 'react-native';
import { supabase } from './Supabase.js';

const COLORS = {
  bg: '#101820', card: '#1C2A34', border: '#2B3B46',
  green: '#16B8A6', white: '#FFFFFF', muted: '#9BAAB5',
  darkGreen: '#16443F', red: '#FF9EAA'
};

function localDateInTimezone(timeZone = 'America/Porto_Velho') {
  let safeTimeZone = timeZone || 'America/Porto_Velho';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTimeZone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return values.year + '-' + values.month + '-' + values.day;
  } catch (error) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Porto_Velho', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return values.year + '-' + values.month + '-' + values.day;
  }
}

function formatDateBR(isoDate) {
  const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? match[3] + '/' + match[2] + '/' + match[1] : '';
}

function parseDateBR(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 8);
  const display = digits.length > 4
    ? digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4)
    : digits.length > 2
      ? digits.slice(0, 2) + '/' + digits.slice(2)
      : digits;
  if (digits.length !== 8) return { display, iso: null };
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const check = new Date(Date.UTC(year, month - 1, day));
  const valid = year >= 2020 && check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  return { display, iso: valid ? year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0') : null };
}

function money(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function BusinessBooking({ slug }) {
  const [store, setStore] = useState(null);
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [date, setDate] = useState(() => localDateInTimezone());
  const [dateInput, setDateInput] = useState(() => formatDateBR(localDateInTimezone()));
  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [slots, setSlots] = useState([]);
  const [reservedTimes, setReservedTimes] = useState([]);
  const [scheduleException, setScheduleException] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [appointmentId, setAppointmentId] = useState('');

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const { data: business, error: businessError } = await supabase
          .from('stores').select('*').eq('public_slug', String(slug || '').toLowerCase()).maybeSingle();
        if (businessError) throw businessError;
        if (!business) throw new Error('Este link não foi encontrado ou o estabelecimento ainda não está disponível.');
        const [serviceResult, staffResult] = await Promise.all([
          supabase.from('business_services').select('*').eq('store_id', business.id).eq('is_active', true).order('name'),
          supabase.from('business_staff').select('*').eq('store_id', business.id).eq('is_active', true).order('full_name')
        ]);
        if (serviceResult.error) throw serviceResult.error;
        if (staffResult.error) throw staffResult.error;
        if (!alive) return;
        setStore(business);
        setServices(serviceResult.data || []);
        setStaff(staffResult.data || []);
        setServiceId(serviceResult.data?.[0]?.id || '');
        setStaffId(staffResult.data?.length === 1 ? staffResult.data[0].id : '');
      } catch (err) {
        if (alive) setError(err?.message || 'Não foi possível carregar este estabelecimento.');
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [slug]);

  useEffect(() => {
    if (!store?.id || store.status !== 'active' || !store.booking_enabled || !serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setSlots([]);
      setReservedTimes([]);
      setScheduleException(null);
      setSelectedSlot(null);
      return;
    }
    if (staff.length && !staffId) {
      setSlots([]);
      setReservedTimes([]);
      setScheduleException(null);
      setSelectedSlot(null);
      return;
    }
    let alive = true;
    async function loadSlots() {
      setSlotsLoading(true);
      setReservedTimes([]);
      setSelectedSlot(null);
      setError('');
      try {
        let exceptionQuery = supabase
          .from('business_schedule_exceptions')
          .select('staff_id,title,is_closed,opens_at,closes_at')
          .eq('store_id', store.id)
          .eq('exception_date', date);
        if (staffId) {
          exceptionQuery = exceptionQuery.or(`staff_id.is.null,staff_id.eq.${staffId}`);
        } else {
          exceptionQuery = exceptionQuery.is('staff_id', null);
        }
        const { data: exceptions, error: exceptionError } = await exceptionQuery;
        if (exceptionError) throw exceptionError;
        const exception = (exceptions || []).find(item => item.staff_id === staffId) ||
          (exceptions || []).find(item => item.staff_id == null) || null;
        const { data: bookedData, error: bookedError } = await supabase.rpc('get_public_business_booked_times', {
          p_slug: slug, p_date: date, p_staff_id: staffId || null
        });
        if (bookedError) throw bookedError;
        if (alive) setReservedTimes(bookedData || []);
        if (alive) setScheduleException(exception);
        if (exception?.is_closed) {
          if (alive) setSlots([]);
          return;
        }
        const { data, error: slotsError } = await supabase.rpc('get_business_booking_slots', {
          p_slug: slug, p_date: date, p_service_id: serviceId, p_staff_id: staffId || null
        });
        if (slotsError) throw slotsError;
        if (alive) setSlots(data || []);
      } catch (err) {
        if (alive) setError(err?.message || 'Não foi possível consultar os horários.');
      } finally {
        if (alive) setSlotsLoading(false);
      }
    }
    loadSlots();
    return () => { alive = false; };
  }, [store?.id, store?.status, store?.booking_enabled, slug, date, serviceId, staffId, staff.length]);

  useEffect(() => {
    if (!store?.id) return;
    const businessLocalDate = localDateInTimezone(store.timezone || 'America/Porto_Velho');
    setDate(businessLocalDate);
    setDateInput(formatDateBR(businessLocalDate));
    setSelectedSlot(null);
  }, [store?.id, store?.timezone]);

  const selectedService = useMemo(() => services.find(item => item.id === serviceId), [services, serviceId]);
  const displaySlots = useMemo(() => {
    const merged = (slots || []).map(slot => {
      const start = new Date(slot.slot_start).getTime();
      const end = new Date(slot.slot_end || slot.slot_start).getTime();
      const reserved = (reservedTimes || []).some(item => {
        const reservedStart = new Date(item.starts_at).getTime();
        const reservedEnd = new Date(item.ends_at).getTime();
        return start < reservedEnd && end > reservedStart;
      });
      return { ...slot, isReserved: reserved };
    });
    (reservedTimes || []).forEach(item => {
      const start = new Date(item.starts_at).getTime();
      const exists = merged.some(slot => new Date(slot.slot_start).getTime() === start);
      if (!exists) merged.push({
        slot_start: item.starts_at,
        slot_end: item.ends_at,
        isReserved: true
      });
    });
    return merged.sort((a, b) => new Date(a.slot_start) - new Date(b.slot_start));
  }, [slots, reservedTimes]);
  const formatTime = value => {
    try {
      return new Date(value).toLocaleTimeString('pt-BR', {
        timeZone: store?.timezone || 'America/Porto_Velho', hour: '2-digit', minute: '2-digit'
      });
    } catch (err) {
      return new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
  };

  async function confirmBooking() {
    if (!selectedSlot || !serviceId) return;
    if (staff.length && !staffId) {
      setError('Escolha o profissional que realizará o atendimento.');
      return;
    }
    if (customerName.trim().length < 2 || customerPhone.replace(/\D/g, '').length < 10) {
      setError('Informe seu nome e um WhatsApp válido com DDD.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data, error: bookingError } = await supabase.rpc('create_public_business_booking', {
        p_slug: slug,
        p_service_id: serviceId,
        p_staff_id: staffId || null,
        p_starts_at: selectedSlot.slot_start,
        p_customer_name: customerName.trim(),
        p_customer_phone: customerPhone
      });
      if (bookingError) throw bookingError;
      setAppointmentId(String(data || ''));
      setReservedTimes(current => [...current, {
        starts_at: selectedSlot.slot_start,
        ends_at: selectedSlot.slot_end
      }].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)));
      setSelectedSlot(null);
      setSlots(current => current.filter(item => item.slot_start !== selectedSlot.slot_start));
    } catch (err) {
      setError(err?.message || 'Este horário acabou de ser reservado. Atualize e escolha outro.');
      setSelectedSlot(null);
    } finally {
      setSaving(false);
    }
  }

  const buttonStyle = (active = false) => [
    styles.choice,
    active && styles.choiceActive
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.brand}>
          {store?.logo_url
            ? <Image source={{ uri: store.logo_url }} style={styles.logo} />
            : <View style={[styles.logo, styles.logoFallback]}><Text style={{ fontSize: 34 }}>🏢</Text></View>}
          <Text style={styles.eyebrow}>AGENDAMENTO ONLINE · MUVORA</Text>
          <Text style={styles.businessName}>{store?.name || 'Agendamento'}</Text>
          <Text style={styles.location}>{[store?.city, store?.state].filter(Boolean).join(' - ')}</Text>
        </View>

        {loading && <View style={styles.center}><ActivityIndicator color={COLORS.green} size="large" /><Text style={styles.muted}>Carregando estabelecimento...</Text></View>}
        {!!error && <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>}

        {!loading && appointmentId ? (
          <View style={styles.successBox}>
            <Text style={styles.successIcon}>✓</Text>
            <Text style={styles.successTitle}>Horário reservado!</Text>
            <Text style={styles.bodyCenter}>Seu agendamento foi confirmado com sucesso.</Text>
            <Text style={styles.code}>Código: {appointmentId.slice(0, 8).toUpperCase()}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => {
              setAppointmentId(''); setCustomerName(''); setCustomerPhone('');
            }}><Text style={styles.secondaryText}>Fazer outro agendamento</Text></Pressable>
          </View>
        ) : !loading && store && (store.status !== 'active' || !store.booking_enabled) ? (
          <View style={styles.infoBox}><Text style={styles.bodyCenter}>Este estabelecimento ainda não está recebendo agendamentos online. Entre em contato diretamente com a empresa.</Text></View>
        ) : !loading && store ? (
          <>
            <Text style={styles.sectionTitle}>1. Escolha o serviço</Text>
            {services.map(item => (
              <Pressable key={item.id} onPress={() => { setServiceId(item.id); setSelectedSlot(null); }} style={buttonStyle(serviceId === item.id)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.choiceTitle}>{item.name}</Text>
                  <Text style={styles.muted}>{item.duration_minutes} min · {money(item.price)}</Text>
                </View>
                <Text style={styles.check}>{serviceId === item.id ? '✓' : '○'}</Text>
              </Pressable>
            ))}
            {!services.length && <Text style={styles.muted}>Este negócio ainda não cadastrou serviços para agendamento.</Text>}

            {staff.length > 0 && <>
              <Text style={styles.sectionTitle}>2. Escolha o profissional</Text>
              {staff.map(person => (
                <Pressable key={person.id} onPress={() => { setStaffId(person.id); setSelectedSlot(null); }} style={buttonStyle(staffId === person.id)}>
                  <View style={{ flex: 1 }}><Text style={styles.choiceTitle}>{person.full_name}</Text><Text style={styles.muted}>{person.role_title || 'Profissional'}</Text></View>
                  <Text style={styles.check}>{staffId === person.id ? '✓' : '○'}</Text>
                </Pressable>
              ))}
            </>}

            <Text style={styles.sectionTitle}>{staff.length ? '3.' : '2.'} Escolha a data</Text>
            <TextInput value={dateInput} onChangeText={value => {
              const parsed = parseDateBR(value);
              setDateInput(parsed.display);
              if (parsed.iso) {
                setDate(parsed.iso);
                setSelectedSlot(null);
              } else {
                setSelectedSlot(null);
                setSlots([]);
                setReservedTimes([]);
                setScheduleException(null);
              }
            }}
              keyboardType="numeric" maxLength={10}
              placeholder="DD/MM/AAAA" placeholderTextColor="#82909B" style={styles.input} />
            <View style={styles.scheduleHeader}>
              <View style={styles.scheduleIcon}><Text style={styles.scheduleIconText}>◷</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.scheduleTitle}>Escolha seu horário</Text>
                <Text style={styles.scheduleSubtitle}>Toque em um horário para selecionar</Text>
              </View>
              <View style={styles.availableBadge}><View style={styles.availableDot} /><Text style={styles.availableBadgeText}>Livre</Text></View>
            </View>
            {!!reservedTimes.length && !slotsLoading && <View style={styles.reservedCard}>
              <View style={styles.reservedHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.reservedTitle}>HORÁRIOS RESERVADOS</Text>
                  <Text style={styles.reservedSubtitle}>Agenda real · sem exibir dados dos clientes</Text>
                </View>
                <View style={styles.reservedCount}><Text style={styles.reservedCountText}>{reservedTimes.length}</Text></View>
              </View>
              <View style={styles.reservedList}>
                {reservedTimes.map((item, index) => <View key={item.starts_at + '-' + index} style={styles.reservedItem}>
                  <Text style={styles.reservedTime}>{formatTime(item.starts_at)}</Text>
                  <View style={styles.reservedTag}><Text style={styles.reservedTagText}>● Reservado</Text></View>
                </View>)}
              </View>
              <Text style={styles.reservedFootnote}>Esses horários já estão ocupados e não podem ser selecionados.</Text>
            </View>}
            {slotsLoading ? <View style={styles.center}><ActivityIndicator color={COLORS.green} /><Text style={styles.muted}>Buscando horários...</Text></View> :
              scheduleException?.is_closed ? <View style={styles.closedDayCard}>
                <Text style={styles.closedDayEyebrow}>ESTABELECIMENTO FECHADO</Text>
                <Text style={styles.closedDayTitle}>{scheduleException.title || 'FECHADO'}</Text>
                <Text style={styles.closedDayText}>Não há horários de atendimento nesta data.</Text>
              </View> : slots.length ? <View style={styles.scheduleCard}>
                {[
                  { key: 'morning', title: 'MANHÃ', subtitle: 'Antes das 12h', range: displaySlots.filter(slot => Number(formatTime(slot.slot_start).slice(0, 2)) < 12) },
                  { key: 'afternoon', title: 'TARDE', subtitle: 'Das 12h às 17h59', range: displaySlots.filter(slot => Number(formatTime(slot.slot_start).slice(0, 2)) >= 12 && Number(formatTime(slot.slot_start).slice(0, 2)) < 18) },
                  { key: 'evening', title: 'NOITE', subtitle: 'A partir das 18h', range: displaySlots.filter(slot => Number(formatTime(slot.slot_start).slice(0, 2)) >= 18) }
                ].filter(group => group.key !== 'evening' || group.range.length > 0).map(group => (
                  <View key={group.key} style={[styles.timeGroup, styles['timeGroup_' + group.key]]}>
                    <View style={styles.timeGroupHeading}>
                      <View style={[styles.timeGroupDot, group.key === 'morning' ? styles.morningDot : styles.afternoonDot]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.timeGroupTitle}>{group.title}</Text>
                        <Text style={styles.timeGroupSubtitle}>{group.subtitle}</Text>
                      </View>
                      <Text style={styles.timeGroupCount}>{group.range.length} {group.range.length === 1 ? 'horário' : 'horários'}</Text>
                    </View>
                    {group.range.length ? <View style={styles.slotGrid}>
                      {group.range.map(slot => {
                        const active = selectedSlot?.slot_start === slot.slot_start;
                        const reserved = !!slot.isReserved;
                        return <Pressable key={slot.slot_start} disabled={reserved} onPress={() => setSelectedSlot(slot)}
                          style={[styles.slot, active && styles.slotActive, reserved && styles.slotReserved]}>
                          <Text style={[styles.slotText, active && styles.slotTextActive, reserved && styles.slotReservedText]}>{formatTime(slot.slot_start)}</Text>
                          {reserved
                            ? <Text style={styles.slotReservedLabel}>Reservado</Text>
                            : active && <Text style={styles.slotSelectedMark}>✓</Text>}
                        </Pressable>;
                      })}
                    </View> : <Text style={styles.emptyPeriod}>Nenhum horário disponível neste período.</Text>}
                  </View>
                ))}
              </View> : <View style={styles.noSlotsCard}><Text style={styles.noSlotsIcon}>☼</Text><Text style={styles.noSlotsTitle}>Sem horários disponíveis</Text><Text style={styles.muted}>Escolha outra data para consultar novos horários.</Text></View>}

            {!scheduleException?.is_closed && <>
              <Text style={styles.sectionTitle}>{staff.length ? '4.' : '3.'} Seus dados</Text>
              <TextInput value={customerName} onChangeText={setCustomerName} placeholder="Seu nome completo"
                placeholderTextColor="#82909B" style={styles.input} />
              <TextInput value={customerPhone} onChangeText={setCustomerPhone} keyboardType="phone-pad"
                placeholder="WhatsApp com DDD" placeholderTextColor="#82909B" style={styles.input} />
              {selectedSlot && <View style={styles.infoBox}><Text style={styles.bodyCenter}>
                {selectedService?.name} · {new Date(selectedSlot.slot_start).toLocaleDateString('pt-BR', { timeZone: store?.timezone || 'America/Porto_Velho' })} às {formatTime(selectedSlot.slot_start)}
              </Text></View>}
              <Pressable disabled={saving || !selectedSlot} onPress={confirmBooking}
                style={[styles.primaryButton, (saving || !selectedSlot) && { opacity: 0.5 }]}>
                <Text style={styles.primaryText}>{saving ? 'Reservando horário...' : 'Confirmar agendamento'}</Text>
              </Pressable>
            </>}
          </>
        ) : null}

        <Text style={styles.footer}>Agendamento protegido pelo MUVORA · Você não precisa criar uma conta.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 18, paddingBottom: 42 },
  brand: { alignItems: 'center', marginBottom: 22 },
  logo: { width: 92, height: 92, borderRadius: 46, marginBottom: 12, backgroundColor: COLORS.card },
  logoFallback: { alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: COLORS.green, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  businessName: { color: COLORS.white, fontSize: 25, fontWeight: '900', textAlign: 'center', marginTop: 7 },
  location: { color: COLORS.muted, fontSize: 13, textAlign: 'center', marginTop: 6 },
  sectionTitle: { color: COLORS.white, fontSize: 17, fontWeight: '900', marginTop: 20, marginBottom: 10 },
  choice: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 13, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, marginBottom: 9 },
  choiceActive: { borderColor: COLORS.green, backgroundColor: COLORS.darkGreen },
  choiceTitle: { color: COLORS.white, fontSize: 15, fontWeight: '800', marginBottom: 4 },
  check: { color: COLORS.green, fontSize: 19, fontWeight: '900', marginLeft: 12 },
  muted: { color: COLORS.muted, fontSize: 13, marginTop: 5 },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, color: COLORS.white, padding: 14, borderRadius: 12, marginBottom: 10 },
  scheduleHeader: { flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 20, marginBottom: 12, padding: 14, borderRadius: 16, backgroundColor: '#15332F', borderWidth: 1, borderColor: '#23665D' },
  scheduleIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#1C514A', alignItems: 'center', justifyContent: 'center' },
  scheduleIconText: { color: '#69E5D4', fontSize: 29, fontWeight: '900', lineHeight: 34 },
  scheduleTitle: { color: COLORS.white, fontSize: 16, fontWeight: '900' },
  scheduleSubtitle: { color: '#B2C9C7', fontSize: 11, marginTop: 3 },
  availableBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 20, backgroundColor: '#1D554C' },
  availableDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#69E5D4' },
  availableBadgeText: { color: '#C8FFF5', fontSize: 10, fontWeight: '900' },
  scheduleCard: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: 14 },
  reservedCard: { backgroundColor: '#30262B', borderWidth: 1, borderColor: '#80505A', borderRadius: 15, padding: 14, marginBottom: 12 },
  reservedHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 11 },
  reservedTitle: { color: '#FFD5DC', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  reservedSubtitle: { color: '#C9AEB3', fontSize: 10, marginTop: 3 },
  reservedCount: { minWidth: 28, height: 28, borderRadius: 14, backgroundColor: '#59353D', alignItems: 'center', justifyContent: 'center' },
  reservedCountText: { color: '#FFD5DC', fontSize: 12, fontWeight: '900' },
  reservedList: { gap: 7 },
  reservedItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#3A2C31', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 11 },
  reservedTime: { color: COLORS.white, fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  reservedTag: { backgroundColor: '#59353D', paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8 },
  reservedTagText: { color: '#FFC1CB', fontSize: 10, fontWeight: '900' },
  reservedFootnote: { color: '#C9AEB3', fontSize: 10, marginTop: 9, lineHeight: 15 },
  timeGroup: { marginBottom: 15, padding: 12, borderRadius: 13, backgroundColor: '#172630', borderWidth: 1, borderColor: '#30434D' },
  timeGroup_morning: { borderLeftWidth: 4, borderLeftColor: '#E7B85C' },
  timeGroup_afternoon: { borderLeftWidth: 4, borderLeftColor: '#16B8A6' },
  timeGroupHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 11 },
  timeGroupDot: { width: 9, height: 9, borderRadius: 5 },
  morningDot: { backgroundColor: '#E7B85C' },
  afternoonDot: { backgroundColor: '#16B8A6' },
  timeGroupTitle: { color: COLORS.white, fontSize: 13, fontWeight: '900', letterSpacing: 1.2 },
  timeGroupSubtitle: { color: COLORS.muted, fontSize: 10, marginTop: 2 },
  timeGroupCount: { color: '#B8C8CF', fontSize: 10, fontWeight: '800' },
  emptyPeriod: { color: '#82939D', fontSize: 12, paddingVertical: 5 },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  slot: { minWidth: 83, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: '#3B5964', backgroundColor: '#22343E' },
  slotActive: { borderColor: COLORS.green, backgroundColor: '#16443F', shadowColor: COLORS.green, shadowOpacity: 0.22, shadowRadius: 8, elevation: 3 },
  slotReserved: { borderColor: '#80505A', backgroundColor: '#3A2C31', opacity: 0.9 },
  slotReservedText: { color: '#D6B7BD' },
  slotReservedLabel: { color: '#FFC1CB', fontSize: 10, fontWeight: '900' },
  slotText: { color: COLORS.white, fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  slotTextActive: { color: '#69E5D4' },
  slotSelectedMark: { color: '#69E5D4', fontSize: 12, fontWeight: '900' },
  closedDayCard: { alignItems: 'center', padding: 22, borderRadius: 16, backgroundColor: '#40242B', borderWidth: 1, borderColor: '#A83A49' },
  closedDayEyebrow: { color: '#FF9EAA', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  closedDayTitle: { color: COLORS.white, fontSize: 21, fontWeight: '900', textAlign: 'center', marginTop: 8 },
  closedDayText: { color: '#E8B8BE', fontSize: 12, textAlign: 'center', marginTop: 6 },
  noSlotsCard: { alignItems: 'center', padding: 22, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  noSlotsIcon: { color: COLORS.muted, fontSize: 30, marginBottom: 7 },
  noSlotsTitle: { color: COLORS.white, fontSize: 15, fontWeight: '900' },
  primaryButton: { backgroundColor: COLORS.green, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 14 },
  primaryText: { color: COLORS.bg, fontSize: 15, fontWeight: '900' },
  secondaryButton: { borderWidth: 1, borderColor: COLORS.green, padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 18 },
  secondaryText: { color: COLORS.green, fontWeight: '900' },
  infoBox: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 14, marginTop: 12 },
  bodyCenter: { color: COLORS.white, textAlign: 'center', lineHeight: 21 },
  errorBox: { backgroundColor: '#40242B', borderWidth: 1, borderColor: '#7D2630', padding: 13, borderRadius: 12, marginBottom: 12 },
  errorText: { color: '#FFD7DC', lineHeight: 20 },
  successBox: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.green, borderRadius: 16, padding: 22, alignItems: 'center' },
  successIcon: { color: COLORS.green, fontSize: 42, fontWeight: '900' },
  successTitle: { color: COLORS.white, fontSize: 23, fontWeight: '900', marginVertical: 8 },
  code: { color: COLORS.green, marginTop: 14, fontWeight: '900' },
  center: { alignItems: 'center', padding: 20 },
  footer: { color: COLORS.muted, textAlign: 'center', fontSize: 11, marginTop: 24 }
});
