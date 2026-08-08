import Share, { Social } from 'react-native-share';
import ReactNativeBlobUtil from 'react-native-blob-util';
import type { Customer } from '@core/types/domain';

const ATTACHMENT_CACHE_SESSION = 'rmsh-driver-email-attachments';

interface CustomerImage {
  label: string;
  uri: string;
  filename: string;
}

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

const asUris = (value: string | string[] | undefined): string[] =>
  (Array.isArray(value) ? value : value ? [value] : []).filter(Boolean);

const extensionFromUri = (uri: string): string =>
  uri.match(/\.(jpe?g|png|webp|heic|heif)(?:%3F|\?|$)/i)?.[1]?.toLowerCase() ??
  'jpg';

const collectCustomerImages = (customer: Customer): CustomerImage[] => {
  const images: CustomerImage[] = [
    ...asUris(customer.photo).map((uri, index) => ({
      label: `Profile photo ${index + 1}`,
      uri,
      filename: `profile-photo-${index + 1}.${extensionFromUri(uri)}`,
    })),
    ...asUris(customer.drivingLicenseImages).map((uri, index) => ({
      label: `Driving licence ${index + 1}`,
      uri,
      filename: `driving-licence-${index + 1}.${extensionFromUri(uri)}`,
    })),
    ...asUris(customer.documents).map((uri, index) => ({
      label: `Driver document ${index + 1}`,
      uri,
      filename: `driver-document-${index + 1}.${extensionFromUri(uri)}`,
    })),
  ];
  const seen = new Set<string>();
  return images.filter(image => {
    if (seen.has(image.uri)) {
      return false;
    }
    seen.add(image.uri);
    return true;
  });
};

const isRemoteUri = (uri: string): boolean =>
  uri.startsWith('https://') || uri.startsWith('http://');

const ensureFileUri = (path: string): string =>
  path.includes('://') ? path : `file://${path}`;

const prepareAttachment = async (
  image: CustomerImage,
): Promise<{ url: string; filename: string }> => {
  if (!isRemoteUri(image.uri)) {
    return { url: ensureFileUri(image.uri), filename: image.filename };
  }

  const extension = extensionFromUri(image.uri);
  const response = await ReactNativeBlobUtil.config({
    fileCache: true,
    appendExt: extension,
    session: ATTACHMENT_CACHE_SESSION,
  }).fetch('GET', image.uri);
  const status = response.info().status;
  if (status < 200 || status >= 300) {
    response.flush();
    throw new Error(`Could not download ${image.label} (HTTP ${status}).`);
  }

  return {
    url: ensureFileUri(response.path()),
    filename: image.filename,
  };
};

const clearPreviousAttachmentCache = async (): Promise<void> => {
  await ReactNativeBlobUtil.session(ATTACHMENT_CACHE_SESSION)
    .dispose()
    .catch(() => undefined);
};

const buildBody = (customer: Customer, images: CustomerImage[]): string =>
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
    images.length > 0
      ? `Attached images: ${images.map(image => image.label).join(', ')}`
      : 'Attached images: None',
  ].join('\n');

export const customerNativeEmailService = {
  async openDraft(customer: Customer, recipients: string[]): Promise<void> {
    if (recipients.length === 0) {
      throw new Error(
        'Add at least one driver email recipient in Settings first.',
      );
    }

    await clearPreviousAttachmentCache();
    const images = collectCustomerImages(customer);
    const attachments = await Promise.all(images.map(prepareAttachment));

    const shareOptions = {
      title: `RMSH Rentals driver details - ${customer.name}`,
      subject: `RMSH Rentals driver details - ${customer.name}`,
      message: buildBody(customer, images),
      email: recipients.join(','),
      useInternalStorage: true,
      ...(attachments.length > 0
        ? {
            urls: attachments.map(attachment => attachment.url),
            filenames: attachments.map(attachment => attachment.filename),
          }
        : {}),
    };

    try {
      await Share.shareSingle({
        ...shareOptions,
        social: Social.Email,
      });
    } catch {
      // Apple Mail may not be configured and some Android devices do not have
      // Gmail. Fall back to the system share panel so another mail app can be
      // selected while preserving the attachments.
      await Share.open({ ...shareOptions, failOnCancel: false });
    }
  },
};
