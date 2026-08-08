const admin = require('firebase-admin');
const { HttpsError } = require('firebase-functions/v2/https');
const { logger } = require('firebase-functions');

const MAIL_COLLECTION = 'mail';
const SETTINGS_DOCUMENT = 'appSettings/global';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeHtml = value =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const displayValue = value => {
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

const fieldRow = (label, value) => `
  <tr>
    <th style="padding:8px;text-align:left;vertical-align:top;border-bottom:1px solid #e5e7eb;">${escapeHtml(label)}</th>
    <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(displayValue(value))}</td>
  </tr>`;

const buildCustomerEmailHtml = customer => {
  const fields = [
    ['Driver ID', customer.id],
    ['Full name', customer.name],
    ['Age', customer.age],
    ['Phone', customer.phone],
    ['Email', customer.email],
    ['Address', customer.address],
    ['Licence number', customer.licenseNumber],
    ['Blacklisted', customer.isBlacklisted],
    ['Total rentals', customer.totalRentals],
    ['Total spent', customer.totalSpent],
    ['Fine history', customer.fineHistory],
    ['Accident history', customer.accidentHistory],
    ['Created', customer.createdAt],
    ['Last updated', customer.updatedAt],
  ];

  return `<!doctype html>
<html>
  <body style="font-family:Arial,sans-serif;color:#172033;line-height:1.5;">
    <h1 style="color:#183b67;">Driver details: ${escapeHtml(customer.name)}</h1>
    <p>The driver information saved in RMSH Rentals is shown below. Attached files include the profile photo, driving licence image, and supporting documents when available.</p>
    <table style="border-collapse:collapse;width:100%;max-width:760px;">
      ${fields.map(([label, value]) => fieldRow(label, value)).join('')}
    </table>
  </body>
</html>`;
};

const extensionFromUrl = url =>
  url.match(/\.(jpe?g|png|webp|heic|heif)(?:%3F|\?|$)/i)?.[1]?.toLowerCase() ??
  'jpg';

const asRemoteUrls = value => {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.filter(
    uri =>
      typeof uri === 'string' &&
      (uri.startsWith('https://') || uri.startsWith('http://')),
  );
};

const buildAttachments = customer => {
  const groups = [
    ['profile-photo', asRemoteUrls(customer.photo)],
    ['driving-licence', asRemoteUrls(customer.drivingLicenseImages)],
    ['driver-document', asRemoteUrls(customer.documents)],
  ];
  const seen = new Set();

  return groups.flatMap(([label, urls]) =>
    urls.flatMap((url, index) => {
      if (seen.has(url)) {
        return [];
      }
      seen.add(url);
      return [
        {
          filename: `${label}-${index + 1}.${extensionFromUrl(url)}`,
          path: url,
        },
      ];
    }),
  );
};

const getRecipients = async () => {
  const settingsSnapshot = await admin.firestore().doc(SETTINGS_DOCUMENT).get();
  const configured = settingsSnapshot.data()?.driverReportRecipients;
  if (!Array.isArray(configured)) {
    return [];
  }

  return Array.from(
    new Set(
      configured
        .map(value => String(value).trim().toLowerCase())
        .filter(email => EMAIL_PATTERN.test(email)),
    ),
  ).slice(0, 25);
};

const buildMailDocument = (customer, recipients, source, requestedByUid) => ({
  to: recipients,
  message: {
    subject: `RMSH Rentals driver details - ${customer.name}`,
    html: buildCustomerEmailHtml(customer),
    attachments: buildAttachments(customer),
  },
  metadata: {
    customerId: customer.id,
    source,
    requestedByUid: requestedByUid ?? null,
    queuedAt: new Date().toISOString(),
  },
});

const queueCustomerEmail = async ({
  customer,
  source,
  requestedByUid,
  documentId,
}) => {
  const recipients = await getRecipients();
  if (recipients.length === 0) {
    return { queued: false, recipientCount: 0 };
  }

  const mail = buildMailDocument(
    customer,
    recipients,
    source,
    requestedByUid,
  );
  const mailCollection = admin.firestore().collection(MAIL_COLLECTION);

  if (documentId) {
    try {
      await mailCollection.doc(documentId).create(mail);
    } catch (error) {
      if (error?.code !== 6 && error?.code !== 'already-exists') {
        throw error;
      }
      logger.info('Driver email was already queued', { documentId });
    }
  } else {
    await mailCollection.add(mail);
  }

  return { queued: true, recipientCount: recipients.length };
};

const assertAdmin = async auth => {
  if (!auth) {
    throw new HttpsError('unauthenticated', 'Please sign in to send email.');
  }

  const userSnapshot = await admin
    .firestore()
    .collection('users')
    .doc(auth.uid)
    .get();
  if (userSnapshot.data()?.role !== 'admin') {
    throw new HttpsError(
      'permission-denied',
      'Only administrators can send driver details.',
    );
  }
};

module.exports = {
  async queueNewCustomerEmail(snapshot) {
    const customer = { id: snapshot.id, ...snapshot.data() };
    const result = await queueCustomerEmail({
      customer,
      source: 'customer-created',
      documentId: `customer-created-${snapshot.id}`,
    });

    if (!result.queued) {
      logger.info('New driver email skipped because no recipients are configured', {
        customerId: snapshot.id,
      });
    }
  },

  async queueManualCustomerEmail(request) {
    await assertAdmin(request.auth);
    const customerId = request.data?.customerId;
    if (typeof customerId !== 'string' || !customerId.trim()) {
      throw new HttpsError('invalid-argument', 'A valid driver ID is required.');
    }

    const customerSnapshot = await admin
      .firestore()
      .collection('customers')
      .doc(customerId)
      .get();
    if (!customerSnapshot.exists) {
      throw new HttpsError('not-found', 'The driver could not be found.');
    }

    const customer = { id: customerSnapshot.id, ...customerSnapshot.data() };
    const result = await queueCustomerEmail({
      customer,
      source: 'manual',
      requestedByUid: request.auth.uid,
    });
    if (!result.queued) {
      throw new HttpsError(
        'failed-precondition',
        'Add at least one driver email recipient in Settings first.',
      );
    }

    return { recipientCount: result.recipientCount };
  },
};
