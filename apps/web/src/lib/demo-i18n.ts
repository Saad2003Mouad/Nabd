import {
  demoOrganizations,
  type DemoDoctor,
  type DemoOrganization,
} from './demo-data';
import type { Locale } from './i18n';

type DoctorEnglish = {
  title: string;
  branch: string;
  city: string;
  languages: string[];
  nextSlot: string;
  bio: string;
  services: string[];
};

const doctorEnglish: Record<string, DoctorEnglish> = {
  doc_sara: {
    title: 'Consultant, Family Medicine',
    branch: 'Main Branch — Hadda',
    city: "Sana'a",
    languages: ['Arabic', 'English'],
    nextSlot: 'Today · 4:30 PM',
    bio: 'Family medicine consultant with 12 years of experience in preventive care, chronic disease management, and women’s health.',
    services: ['Family medicine consultation', 'Chronic disease follow-up', 'Comprehensive checkup'],
  },
  doc_ahmed: {
    title: 'Consultant, Cardiology',
    branch: 'Main Building',
    city: "Sana'a",
    languages: ['Arabic', 'English'],
    nextSlot: 'Tomorrow · 9:00 AM',
    bio: 'Cardiology consultant specializing in hypertension, heart failure, and cardiovascular prevention.',
    services: ['Cardiology consultation', 'ECG', 'Blood pressure follow-up'],
  },
  doc_mariam: {
    title: 'Specialist, Pediatrics',
    branch: 'Main Branch — Hadda',
    city: "Sana'a",
    languages: ['Arabic'],
    nextSlot: 'Today · 6:00 PM',
    bio: 'Pediatrics and neonatology specialist focused on growth monitoring, vaccinations, and respiratory conditions.',
    services: ['Pediatric consultation', 'Growth monitoring', 'Vaccinations'],
  },
  doc_khalid: {
    title: 'Consultant, General Surgery',
    branch: 'Main Building',
    city: "Sana'a",
    languages: ['Arabic', 'English'],
    nextSlot: 'Sunday · 10:30 AM',
    bio: 'General and laparoscopic surgery consultant with broad experience in abdominal and hernia procedures.',
    services: ['Surgical consultation', 'Laparoscopic surgery', 'Post-operative follow-up'],
  },
  doc_noor: {
    title: 'Specialist, Mental Health',
    branch: 'Al Mansoura Branch',
    city: 'Aden',
    languages: ['Arabic', 'English'],
    nextSlot: 'Tomorrow · 11:00 AM',
    bio: 'Clinical psychologist providing confidential support for anxiety, depression, and everyday stress.',
    services: ['Psychological consultation', 'Follow-up sessions', 'Anxiety support'],
  },
  doc_lina: {
    title: 'Specialist, Dermatology',
    branch: 'Al Mansoura Branch',
    city: 'Aden',
    languages: ['Arabic', 'English'],
    nextSlot: 'Today · 5:00 PM',
    bio: 'Dermatology and cosmetic medicine specialist treating acne, eczema, and pigmentation.',
    services: ['Dermatology consultation', 'Acne treatment', 'Mole screening'],
  },
  doc_yousef: {
    title: 'Consultant, Internal Medicine',
    branch: 'Main Branch — Hadda',
    city: "Sana'a",
    languages: ['Arabic'],
    nextSlot: 'Tomorrow · 8:30 AM',
    bio: 'Internal medicine consultant focused on diabetes, hypertension, and digestive health.',
    services: ['Internal medicine consultation', 'Diabetes follow-up', 'General checkup'],
  },
  doc_huda: {
    title: 'Specialist, Obstetrics & Gynecology',
    branch: 'Main Building',
    city: "Sana'a",
    languages: ['Arabic', 'English'],
    nextSlot: 'Today · 7:00 PM',
    bio: 'Obstetrics and gynecology consultant providing pregnancy, delivery, and women’s health care.',
    services: ['OB/GYN consultation', 'Pregnancy follow-up', 'Ultrasound'],
  },
};

type ServiceEnglish = { name: string; department: string };

const serviceEnglish: Record<string, ServiceEnglish> = {
  sv1: { name: 'Family medicine consultation', department: 'Family medicine' },
  sv2: { name: 'Pediatric consultation', department: 'Pediatrics' },
  sv3: { name: 'Chronic disease follow-up', department: 'Internal medicine' },
  sv4: { name: 'Comprehensive checkup', department: 'Family medicine' },
  sv5: { name: 'Video consultation', department: 'Family medicine' },
  sv6: { name: 'ECG', department: 'Cardiology' },
};

type OrganizationEnglish = {
  typeLabel: string;
  city: string;
  area: string;
  description: string;
  tags: string[];
};

const organizationEnglish: Record<string, OrganizationEnglish> = {
  org_nabd_demo: {
    typeLabel: 'Medical Center',
    city: "Sana'a",
    area: 'Hadda',
    description: 'Integrated care bringing family medicine, cardiology, and pediatrics together in one digital environment.',
    tags: ['Family medicine', 'Cardiology', 'Pediatrics', 'Laboratory'],
  },
  org_raha: {
    typeLabel: 'Hospital',
    city: "Sana'a",
    area: 'Al Sitteen',
    description: 'Private hospital with emergency, surgery, internal medicine, and intensive care services.',
    tags: ['Emergency', 'Surgery', 'Internal medicine', 'ICU'],
  },
  org_salam: {
    typeLabel: 'Specialist Clinic',
    city: 'Aden',
    area: 'Al Mansoura',
    description: 'Specialist clinics in dermatology, aesthetics, mental health, and physiotherapy.',
    tags: ['Dermatology', 'Mental health', 'Aesthetics'],
  },
  org_ameen_lab: {
    typeLabel: 'Medical Laboratory',
    city: 'Taiz',
    area: 'Al Hawban',
    description: 'Accurate laboratory testing with home sample collection and digital reports.',
    tags: ['Lab tests', 'Home collection', 'Reports'],
  },
  org_scan: {
    typeLabel: 'Imaging Center',
    city: "Sana'a",
    area: 'Taiz Street',
    description: 'MRI, CT, and ultrasound imaging with consultant-reviewed reports.',
    tags: ['MRI', 'CT', 'Ultrasound'],
  },
  org_shifa: {
    typeLabel: 'Clinic',
    city: 'Ibb',
    area: 'Al Mashhad',
    description: 'Primary care, family medicine, and chronic disease follow-up.',
    tags: ['Family medicine', 'Chronic care', 'Pediatrics'],
  },
};

export function localizeDoctor(doctor: DemoDoctor, locale: Locale) {
  if (locale === 'ar') {
    return {
      name: doctor.name,
      title: doctor.title,
      specialty: doctor.specialty,
      organization: doctor.organization,
      branch: doctor.branch,
      city: doctor.city,
      languages: doctor.languages,
      nextSlot: doctor.nextSlot,
      bio: doctor.bio,
      services: doctor.services,
    };
  }

  const english = doctorEnglish[doctor.id];
  const organization = demoOrganizations.find((item) => item.slug === doctor.organizationSlug);

  return {
    name: doctor.nameEn,
    title: english?.title ?? doctor.title,
    specialty: doctor.specialtyEn,
    organization: organization?.nameEn ?? doctor.organization,
    branch: english?.branch ?? doctor.branch,
    city: english?.city ?? doctor.city,
    languages: english?.languages ?? doctor.languages,
    nextSlot: english?.nextSlot ?? doctor.nextSlot,
    bio: english?.bio ?? doctor.bio,
    services: english?.services ?? doctor.services,
  };
}

export function localizeService(
  service: { id: string; name: string; department: string },
  locale: Locale,
) {
  if (locale === 'ar') return { name: service.name, department: service.department };
  const english = serviceEnglish[service.id];
  return {
    name: english?.name ?? service.name,
    department: english?.department ?? service.department,
  };
}

export function localizeOrganization(organization: DemoOrganization, locale: Locale) {
  if (locale === 'ar') {
    return {
      name: organization.name,
      typeLabel: organization.typeLabel,
      city: organization.city,
      area: organization.area,
      description: organization.description,
      tags: organization.tags,
    };
  }

  const english = organizationEnglish[organization.id];

  return {
    name: organization.nameEn,
    typeLabel: english?.typeLabel ?? organization.typeLabel,
    city: english?.city ?? organization.city,
    area: english?.area ?? organization.area,
    description: english?.description ?? organization.description,
    tags: english?.tags ?? organization.tags,
  };
}

/* ------------------------------------------------------------------ */
/* Patient demo content                                                */
/* These fixtures mirror the Arabic demo data; English strings live    */
/* here so every portal screen switches language without duplication.  */
/* ------------------------------------------------------------------ */

const patientAppointmentEnglish: Record<string, {
  doctor: string;
  specialty: string;
  organization: string;
  branch: string;
  reason: string;
}> = {
  apt_1: {
    doctor: 'Dr. Sara Alabsi',
    specialty: 'Family Medicine',
    organization: 'NABD Medical Center',
    branch: 'Main Branch — Hadda',
    reason: 'Blood pressure follow-up',
  },
  apt_2: {
    doctor: 'Dr. Mariam Alshami',
    specialty: 'Pediatrics',
    organization: 'NABD Medical Center',
    branch: 'Main Branch — Hadda',
    reason: 'Vaccination follow-up',
  },
  apt_3: {
    doctor: 'Dr. Ahmed Alhaddad',
    specialty: 'Cardiology',
    organization: 'Raha Hospital',
    branch: 'Main Building',
    reason: 'Routine cardiac check',
  },
};

type PatientAppointment = {
  id: string;
  doctor: string;
  specialty: string;
  organization: string;
  branch: string;
  reason: string;
};

export function localizePatientAppointment(appointment: PatientAppointment, locale: Locale) {
  if (locale === 'ar') return appointment;
  const english = patientAppointmentEnglish[appointment.id];
  return english ? { ...appointment, ...english } : appointment;
}

const patientRecordEnglish: Record<string, {
  doctor: string;
  specialty: string;
  organization: string;
  diagnosis: string;
  summary: string;
}> = {
  enc_1: {
    doctor: 'Dr. Ahmed Alhaddad',
    specialty: 'Cardiology',
    organization: 'Raha Hospital',
    diagnosis: 'Hypertension — stable',
    summary: 'Blood pressure 128/82, regular pulse. Continue amlodipine and follow up in 3 months.',
  },
  lab_1: {
    doctor: 'Ameen Medical Lab',
    specialty: 'Laboratory',
    organization: 'Ameen Medical Lab',
    diagnosis: 'Complete blood count + fasting glucose',
    summary: 'Hemoglobin 12.8, fasting glucose 96. Results are within the normal range.',
  },
  rx_1: {
    doctor: 'Dr. Ahmed Alhaddad',
    specialty: 'Cardiology',
    organization: 'Raha Hospital',
    diagnosis: 'Prescription',
    summary: 'Amlodipine 5mg — one tablet daily for 90 days.',
  },
  img_1: {
    doctor: 'Scan Imaging Center',
    specialty: 'Radiology',
    organization: 'Scan Imaging Center',
    diagnosis: 'Chest X-ray',
    summary: 'No acute inflammatory changes. Heart size is normal.',
  },
};

type PatientRecord = {
  id: string;
  doctor: string;
  specialty: string;
  organization: string;
  diagnosis: string;
  summary: string;
};

export function localizePatientRecord(record: PatientRecord, locale: Locale) {
  if (locale === 'ar') return record;
  const english = patientRecordEnglish[record.id];
  return english ? { ...record, ...english } : record;
}

const patientConsentEnglish: Record<string, { organization: string; scope: string }> = {
  consent_1: { organization: 'Raha Hospital', scope: 'Visits & prescriptions' },
  consent_2: { organization: 'Ameen Medical Lab', scope: 'Lab results only' },
  consent_3: { organization: 'Salam Specialist Clinic', scope: 'Full record' },
};

type PatientConsent = { id: string; organization: string; scope: string };

export function localizePatientConsent(consent: PatientConsent, locale: Locale) {
  if (locale === 'ar') return consent;
  const english = patientConsentEnglish[consent.id];
  return english ? { ...consent, ...english } : consent;
}

const patientNotificationEnglish: Record<string, { title: string; body: string; time: string }> = {
  n1: {
    title: 'Appointment reminder',
    body: 'Your appointment with Dr. Sara Alabsi is today at 4:30 PM.',
    time: '2 hours ago',
  },
  n2: {
    title: 'Lab result ready',
    body: 'Your complete blood count results are available now.',
    time: 'Yesterday',
  },
  n3: {
    title: 'Appointment confirmed',
    body: 'Your appointment with Dr. Mariam Alshami is confirmed.',
    time: '3 days ago',
  },
};

type PatientNotification = { id: string; title: string; body: string; time: string };

export function localizePatientNotification(notification: PatientNotification, locale: Locale) {
  if (locale === 'ar') return notification;
  const english = patientNotificationEnglish[notification.id];
  return english ? { ...notification, ...english } : notification;
}

const patientQuickActionEnglish: Record<string, string> = {
  'احجز موعدًا': 'Book an appointment',
  'ابحث عن طبيب': 'Find a doctor',
  'ملفي الصحي': 'My health record',
  'إدارة الخصوصية': 'Manage privacy',
};

export function localizeQuickAction(action: { label: string }, locale: Locale) {
  if (locale === 'ar') return action;
  return { ...action, label: patientQuickActionEnglish[action.label] ?? action.label };
}

const messageEnglish: Record<string, { from: string; preview: string; time: string; avatar: string }> = {
  m1: {
    from: 'Dr. Sara Alabsi',
    preview: 'Hello Amal, your latest lab results look good. Any new symptoms?',
    time: '10:24 AM',
    avatar: 'S',
  },
  m2: {
    from: 'NABD Medical Center',
    preview: 'Your appointment today at 4:30 PM with Dr. Sara Alabsi is confirmed.',
    time: '9:10 AM',
    avatar: 'N',
  },
  m3: {
    from: 'Ameen Medical Lab',
    preview: 'Your complete blood count results are ready to view.',
    time: 'Yesterday',
    avatar: 'A',
  },
};

type DemoMessage = { id: string; from: string; preview: string; time: string; avatar: string };

export function localizeMessage(message: DemoMessage, locale: Locale) {
  if (locale === 'ar') return message;
  const english = messageEnglish[message.id];
  return english ? { ...message, ...english } : message;
}

export function localizePatientProfile(locale: Locale) {
  return locale === 'ar'
    ? {
        city: 'صنعاء',
        memberSince: 'مايو 2025',
        allergies: ['البنسلين'],
        conditions: ['ارتفاع ضغط الدم'],
        medications: ['أملوديبين 5mg'],
      }
    : {
        city: "Sana'a",
        memberSince: 'May 2025',
        allergies: ['Penicillin'],
        conditions: ['Hypertension'],
        medications: ['Amlodipine 5mg'],
      };
}
