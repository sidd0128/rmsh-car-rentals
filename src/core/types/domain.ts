/**
 * Domain entity types shared across features, repositories, Firestore, and stores.
 */
import type { MediaUri } from './media';

export type CarStatus = 'AVAILABLE' | 'ON_RENT' | 'UPCOMING_BOOKING';
export type RentalStatus = 'ACTIVE' | 'COMPLETED' | 'UPCOMING';
export type PaymentStatus = 'PENDING' | 'DONE' | 'NOT_PAID';
export type BookingRequestStatus = 'PENDING' | 'APPROVED' | 'DECLINED';
/** How recurring rent is charged for a rental contract. */
export type BillingFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type DeletionTargetType = 'CAR' | 'CUSTOMER';

export interface DeletedRecordCounts {
  cars: number;
  customers: number;
  rentals: number;
  payments: number;
  fines: number;
  accidents: number;
  bookingRequests: number;
}

export interface RentalAgreementUpload {
  url: MediaUri;
  fileName: string;
  contentType: string;
  uploadedAt: string;
}

export interface RentalAgreementDocument {
  sourcePdfUrl?: MediaUri;
  signedDocuments: RentalAgreementUpload[];
  updatedAt?: string;
}

export interface PriceConfiguration {
  id: string;
  label: string;
  dailyRate: number;
  weeklyRate?: number;
  monthlyRate?: number;
}

export interface Rental {
  id: string;
  carId: string;
  customerId: string;
  startDate: string;
  endDate: string;
  /** Total contract value (sum of all installments). */
  agreedPrice: number;
  paymentStatus: PaymentStatus;
  status: RentalStatus;
  /** Recurring billing; omitted on legacy rentals (single payment). */
  billingFrequency?: BillingFrequency;
  /** Per-day / per-week / per-month rate at assignment. */
  rateAmount?: number;
  /** First installment collected on assignment day when true. */
  collectFirstPaymentOnAssignment?: boolean;
  /** 0–6 (Sun–Sat) rent due weekday when billingFrequency is WEEKLY. */
  rentDueWeekday?: number;
  /** 1–28 rent due day of month when billingFrequency is MONTHLY. */
  rentDueDayOfMonth?: number;
  rentalAgreement?: RentalAgreementDocument;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Car {
  id: string;
  name: string;
  brand: string;
  model: string;
  year: number;
  color: string;
  numberPlate: string;
  regoExpiryDate?: string;
  purchaseDate?: string;
  images: MediaUri[];
  status: CarStatus;
  priceConfigurations: PriceConfiguration[];
  currentBooking?: Rental;
  futureBookings: Rental[];
  totalEarnings: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  age: number;
  phone: string;
  email?: string;
  address: string;
  licenseNumber?: string;
  photo?: MediaUri;
  drivingLicenseImages: MediaUri[];
  documents: MediaUri[];
  totalSpent: number;
  totalRentals: number;
  fineHistory: string[];
  accidentHistory: string[];
  isBlacklisted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Fine {
  id: string;
  customerId: string;
  carId: string;
  amount: number;
  reason: string;
  fineDate: string;
  paidStatus: boolean;
  proofImages: MediaUri[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccidentRecord {
  id: string;
  customerId: string;
  carId: string;
  accidentDate: string;
  description: string;
  damageCost: number;
  proofImages: MediaUri[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  rentalId: string;
  customerId: string;
  carId: string;
  amount: number;
  status: PaymentStatus;
  /** When this installment is due (start of period). */
  dueDate?: string;
  installmentIndex?: number;
  /** e.g. "Week 2", "Day 3" */
  label?: string;
  periodStart?: string;
  periodEnd?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookingRequest {
  id: string;
  carId: string;
  customerId: string;
  customerName: string;
  carName: string;
  carNumberPlate: string;
  startDate: string;
  endDate: string;
  billingFrequency: BillingFrequency;
  estimatedTotalAmount: number;
  rateAmount: number;
  rentDueWeekday?: number;
  rentDueDayOfMonth?: number;
  status: BookingRequestStatus;
  rentalId?: string;
  declineReason?: string;
  resolvedBy?: string;
  requestedAt: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  id: 'global';
  autoAcceptNewBookingRequests: boolean;
  driverReportRecipients: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface DeletionAuditLog {
  id: string;
  targetType: DeletionTargetType;
  targetId: string;
  targetLabel: string;
  reason: string;
  deletedByUid?: string;
  deletedByEmail?: string;
  deletedAt: string;
  deletedCounts: DeletedRecordCounts;
  targetSnapshot: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type CreateCarPayload = Omit<
  Car,
  | 'id'
  | 'totalEarnings'
  | 'currentBooking'
  | 'futureBookings'
  | 'createdAt'
  | 'updatedAt'
>;

export type CreateCustomerPayload = Omit<
  Customer,
  | 'id'
  | 'totalSpent'
  | 'totalRentals'
  | 'fineHistory'
  | 'accidentHistory'
  | 'createdAt'
  | 'updatedAt'
>;

export type CreateRentalPayload = Omit<
  Rental,
  'id' | 'createdAt' | 'updatedAt'
>;

export type CreateBookingRequestPayload = Omit<
  BookingRequest,
  | 'id'
  | 'status'
  | 'rentalId'
  | 'declineReason'
  | 'resolvedBy'
  | 'resolvedAt'
  | 'requestedAt'
  | 'createdAt'
  | 'updatedAt'
>;

export type CreateFinePayload = Omit<Fine, 'id' | 'createdAt' | 'updatedAt'>;

export type CreateAccidentPayload = Omit<
  AccidentRecord,
  'id' | 'createdAt' | 'updatedAt'
>;

export type CreateDeletionAuditLogPayload = Omit<
  DeletionAuditLog,
  'id' | 'createdAt' | 'updatedAt'
>;
