# Driver detail emails

> Current status: SMTP-backed automatic delivery and the one-tap server send
> action are disabled. The app currently exposes only **Open in email app**,
> which does not require SMTP. Set `ENABLE_AUTOMATED_DRIVER_EMAILS` to `true`
> in both the mobile and Functions feature flags when the provider is ready.

RMSH Rentals queues an email when a new driver (`customers` document) is
created in Firestore. Administrators can also queue the same email from the
driver detail screen. Recipient addresses are managed under **More → Driver
detail emails**.

The email contains the driver's saved fields and attaches remote profile,
driving-licence, and document images. Local-only images are never emailed; the
automatic trigger runs after the normal sync flow uploads them to Firebase
Storage and writes their download URLs to Firestore.

## One-time Firebase setup

The backend writes trusted email jobs to the `mail` collection. Install
Firebase's official **Trigger Email** extension to process those jobs:

```bash
firebase ext:install firebase/firestore-send-email --project=rmsh-rentals-b7655
```

During installation:

- Set the email documents collection to `mail`.
- Configure an SMTP server from the chosen email provider.
- Configure the default FROM address to an address permitted by that provider.
- Keep the optional users and templates collections empty unless they are
  needed for another feature.

Then deploy the application backend:

```bash
firebase deploy --only firestore:rules,functions
```

Finally, open **More → Driver detail emails**, enter one or more addresses, and
save. Addresses may be separated by commas, spaces, semicolons, or new lines.

## Behaviour

- Automatic email: sent once when a new `customers/{customerId}` Firestore
  document is created. The deterministic mail job ID prevents duplicate jobs
  if Firebase retries the trigger.
- Manual email: **Email driver details** on the driver profile queues a new job
  each time it is pressed.
- Native draft: **Open in email app** creates a pre-addressed draft containing
  all driver fields and Firebase image links. This works without SMTP, but the
  user must tap Send. Standard `mailto:` drafts cannot portably attach binary
  files across both iOS and Android, so images are included as download links.
- If no recipients are configured, automatic delivery is skipped and manual
  delivery returns an actionable error.
- Only authenticated administrators can invoke manual delivery. Mobile clients
  cannot read or write the `mail` collection.

Delivery progress and SMTP errors can be inspected in the `mail` collection's
`delivery` field after the Trigger Email extension is installed.
