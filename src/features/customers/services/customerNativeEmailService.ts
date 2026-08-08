import { Linking } from 'react-native';
import type { Customer } from '@core/types/domain';

const displayValue = (value: unknown): string => {
  if (value === undefined || value === null || value === '') {
    return 'Not provided';
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : 'None';
  }
  return String(value);
};

const remoteLinks = (value: string | string[] | undefined): string[] => {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.filter(
    uri => uri.startsWith('https://') || uri.startsWith('http://'),
  );
};

const buildImageSection = (customer: Customer): string[] => {
  const images = [
    ...remoteLinks(customer.photo).map((url, index) => [
      `Profile photo ${index + 1}`,
      url,
    ]),
    ...remoteLinks(customer.drivingLicenseImages).map((url, index) => [
      `Driving licence ${index + 1}`,
      url,
    ]),
    ...remoteLinks(customer.documents).map((url, index) => [
      `Driver document ${index + 1}`,
      url,
    ]),
  ];

  if (images.length === 0) {
    return ['Images', 'No synced image links are available.'];
  }

  return [
    'Images',
    ...images.flatMap(([label, url]) => [`${label}:`, url]),
  ];
};

const buildBody = (customer: Customer): string =>
  [
    'RMSH Rentals - Driver details',
    '',
    `Driver ID: ${displayValue(customer.id)}`,
    `Full name: ${displayValue(customer.name)}`,
    `Age: ${displayValue(customer.age)}`,
    `Phone: ${displayValue(customer.phone)}`,
    `Email: ${displayValue(customer.email)}`,
    `Address: ${displayValue(customer.address)}`,
    `Licence number: ${displayValue(customer.licenseNumber)}`,
    `Blacklisted: ${displayValue(customer.isBlacklisted)}`,
    `Total rentals: ${displayValue(customer.totalRentals)}`,
    `Total spent: ${displayValue(customer.totalSpent)}`,
    `Fine history: ${displayValue(customer.fineHistory)}`,
    `Accident history: ${displayValue(customer.accidentHistory)}`,
    `Created: ${displayValue(customer.createdAt)}`,
    `Last updated: ${displayValue(customer.updatedAt)}`,
    '',
    ...buildImageSection(customer),
  ].join('\n');

export const customerNativeEmailService = {
  async openDraft(customer: Customer, recipients: string[]): Promise<void> {
    if (recipients.length === 0) {
      throw new Error('Add at least one driver email recipient in Settings first.');
    }

    const subject = `RMSH Rentals driver details - ${customer.name}`;
    const mailtoUrl = `mailto:${recipients.join(',')}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(buildBody(customer))}`;

    const supported = await Linking.canOpenURL(mailtoUrl);
    if (!supported) {
      throw new Error('No email app is configured on this phone.');
    }
    await Linking.openURL(mailtoUrl);
  },
};
