export type BookingService = {
  id: string;
  code: string;
  name: string;
  type: string;
  durationMinutes: number;
  price: number;
  currency: string;
};

export type BookingPractice = {
  key: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  organizationType: string;
  organizationCity: string | null;
  organizationDescription: string | null;
  branchId: string;
  branchName: string;
  branchAddress: string | null;
  branchCity: string | null;
  timeZone: string;
  availableDays: number[];
  services: BookingService[];
};

export type BookingDoctor = {
  id: string;
  name: string;
  specialties: string[];
  bio: string | null;
  yearsOfExperience: number;
  languages: string[];
  photo: string | null;
  practices: BookingPractice[];
};

export type BookingSlot = { startAt: string; endAt: string };
export type BookingSlotsResponse = {
  dateKey: string;
  timeZone: string;
  slots: BookingSlot[];
};
