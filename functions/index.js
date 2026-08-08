const admin = require('firebase-admin');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onCall } = require('firebase-functions/v2/https');
const {
  queueManualCustomerEmail,
  queueNewCustomerEmail,
} = require('./driverEmail');

admin.initializeApp();

// Keep the SMTP-backed workflow dormant until an email provider is configured.
const ENABLE_AUTOMATED_DRIVER_EMAILS = false;
const BOOKING_REQUEST_CHANNEL_ID = 'booking_requests';

const chunk = (items, size) => {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
};

const removeInvalidTokens = async (tokenDocuments, responses) => {
  const invalidTokenCodes = new Set([
    'messaging/invalid-registration-token',
    'messaging/registration-token-not-registered',
  ]);

  const batch = admin.firestore().batch();
  let invalidCount = 0;

  responses.forEach((response, index) => {
    if (response.success) {
      return;
    }

    const code = response.error && response.error.code;
    if (!invalidTokenCodes.has(code)) {
      return;
    }

    invalidCount += 1;
    batch.delete(tokenDocuments[index].ref);
  });

  if (invalidCount > 0) {
    await batch.commit();
  }
};

exports.notifyAdminsOnBookingRequestCreated = onDocumentCreated(
  'bookingRequests/{requestId}',
  async event => {
    const snapshot = event.data;
    if (!snapshot) {
      return;
    }

    const request = snapshot.data();
    if (request.status && request.status !== 'PENDING') {
      return;
    }

    const tokenSnapshot = await admin
      .firestore()
      .collection('deviceTokens')
      .where('enabled', '==', true)
      .where('role', '==', 'admin')
      .get();

    const tokenDocuments = tokenSnapshot.docs.filter(document => {
      const token = document.data().token;
      return typeof token === 'string' && token.length > 0;
    });

    if (tokenDocuments.length === 0) {
      return;
    }

    const customerName = request.customerName || 'A customer';
    const carName = request.carName || 'a car';
    const title = 'New booking request';
    const body = `${customerName} requested ${carName}.`;

    for (const tokenDocumentGroup of chunk(tokenDocuments, 500)) {
      const tokenGroup = tokenDocumentGroup.map(
        document => document.data().token,
      );
      const result = await admin.messaging().sendEachForMulticast({
        tokens: tokenGroup,
        notification: {
          title,
          body,
        },
        data: {
          type: 'booking_request',
          requestId: snapshot.id,
          title,
          body,
        },
        android: {
          priority: 'high',
          notification: {
            channelId: BOOKING_REQUEST_CHANNEL_ID,
            sound: 'default',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
            },
          },
        },
      });

      await removeInvalidTokens(tokenDocumentGroup, result.responses);
    }
  },
);

if (ENABLE_AUTOMATED_DRIVER_EMAILS) {
  exports.emailNewCustomerDetails = onDocumentCreated(
    'customers/{customerId}',
    async event => {
      if (event.data) {
        await queueNewCustomerEmail(event.data);
      }
    },
  );

  exports.sendCustomerReport = onCall(queueManualCustomerEmail);
}
