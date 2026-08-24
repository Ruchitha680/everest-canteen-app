# Data Model 010 — Tickets

## Firestore collection: `tickets/{ticketId}` (named db `canteen`, Admin SDK only)

Field names follow the existing repo conventions (`uid` as in orders/carts;
ISO-8601 string timestamps as in orders).

```ts
interface TicketDocument {
  ticketId: string;            // "TKT-<6 digits>", minted with uniqueness check (ORD pattern)
  uid: string;                 // raiser's Firebase Auth uid (= raisedByUserId)
  raisedByRole: 'user' | 'chef';
  raisedByName: string;        // resolved server-side from users/{uid}.fullName, else "Unknown member"
  title: string;               // required, trimmed
  location: string;            // required, trimmed
  category: 'electrician' | 'plumber' | 'cleaner' | 'other';
  description: string;         // optional at raise time, trimmed ('' when absent); never edited afterwards
  status: 'Open' | 'Resolved'; // only two statuses; transition Open → Resolved
  createdAt: string;           // ISO timestamp
  updatedAt: string;           // ISO timestamp, bumped on edit/resolve
}
```

## API response shape

Identical to the document minus nothing — owners already know their own name,
and chef-wide visibility is inherent. UI decides whether to render the
"Raised by" row (chef only).

## Access matrix

| Operation | User (owner) | User (other) | Chef |
|---|---|---|---|
| List | own tickets | own tickets only | all tickets (chef authority header) |
| Get by id | 200 | 403 | 200 |
| Update (title/location/category) | 200 (Open only) | 403 | 403 unless owner |
| Resolve | 401 (no chef authority) | 401 | 200 / 409 if Resolved |

## firestore.rules delta

```rules
match /tickets/{ticketId} {
  allow get, list: if request.auth != null;   // read-only, powers client snapshots
  allow create, update, delete: if false;     // writes stay API/Admin-only
}
```

Authorization for mutations is enforced exclusively by the Express layer
(`requireAuth` + ownership/role checks) because rules cannot express this
system's client-chosen chef role.
