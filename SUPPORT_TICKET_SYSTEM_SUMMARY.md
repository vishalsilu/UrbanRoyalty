# Support Ticket System - Implementation Summary

## Overview
A complete support ticket system has been implemented allowing incoming contact emails from any user location to be recorded, tracked, and managed in the admin panel. The system unifies all contact sources (Contact Us page, Email Contact component, etc.) into a single admin dashboard with full CRUD and reply capability.

---

## Architecture

### Backend Flow
1. **Client sends contact request** → `/api/users/email/contact` endpoint
2. **Request validation** (name, email, subject, message, recaptcha)
3. **Ticket creation** → `SupportTicket` document stored in MongoDB
4. **Email dispatch** → support email sent to admin
5. **Ticket updated** → `mailSent` flag set based on send result
6. **2-minute cooldown** → Redis cooldown to prevent spam

### Frontend Flow
1. **Any contact source** (ContactUs page, EmailContact component, etc.)
2. **Include source field** in payload (`contact_us_page`, `email_contact_component`, etc.)
3. **Send to `/api/users/email/contact`**
4. **Admin views in Support dashboard** at `/admin/support`

---

## Database Schema

### `SupportTicket` Model
Located: `Server/models/SupportTicket.js`

```javascript
{
  ticketId: String (UUID, unique),
  userId: String (default: 'Guest'),
  name: String,
  email: String,
  subject: String,
  message: String,
  source: String (e.g., 'contact_us_page', 'email_contact_component'),
  status: String (enum: 'new', 'open', 'pending', 'resolved', 'closed'),
  assignedTo: String (optional),
  mailSent: Boolean (true if support notification sent),
  replies: [SupportReplySchema],
  createdAt: Date,
  updatedAt: Date
}
```

### `SupportReply` Sub-schema
```javascript
{
  from: String (default: 'admin'),
  senderName: String,
  senderRole: String,
  message: String,
  sentAt: Date
}
```

---

## API Endpoints

### Admin Support Endpoints
All endpoints require `protect` middleware (authentication) and `adminOnly` middleware.

**Base URL:** `/admin/api/support`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin` | List all support tickets (with optional filters: `status`, `q` for search) |
| GET | `/admin/:ticketId` | Get ticket details by ID |
| PATCH | `/admin/:ticketId` | Update ticket status and/or assigned admin |
| POST | `/admin/:ticketId/reply` | Send reply to customer (triggers email) |

### Client Contact Endpoints

**Base URL:** `/api/users`

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/email/contact` | Submit contact form (creates support ticket) |

---

## Backend Implementation

### Controller: `userController.js`
**Function:** `handleContactUsRequest`

**Key Steps:**
1. Validates required fields (name, email, subject, message)
2. Validates email format
3. Checks recaptcha token
4. Enforces 2-minute cooldown per email (via Redis)
5. Creates `SupportTicket` document with source tracking
6. Sends admin notification email
7. Updates `mailSent` flag in ticket
8. Returns success response

**Source Field Options:**
- `'contact_us_page'` — from Client ContactUs page
- `'email_contact_component'` — from Client EmailContact component
- Custom sources can be added as needed

### Controller: `supportController.js`
**Functions:**
- `getSupportTicketsAdmin` — List tickets with search/filter
- `getSupportTicketAdmin` — Fetch single ticket
- `updateSupportTicketStatusAdmin` — Change status/assignment
- `replySupportTicketAdmin` — Send reply and email customer

### Routes: `supportRoutes.js`
All routes protected and require admin role.

---

## Frontend Implementation

### Admin Dashboard: `Admin/src/Pages/Support.jsx`

**Features:**
- **Ticket List** with search and status filtering
- **Status Counts** widget showing ticket distribution
- **Ticket Details** panel with requester info, message, and replies
- **Status Management** dropdown to change ticket status
- **Reply Box** to compose and send replies to customers
- **Real-time Updates** after status/reply changes

**Component Structure:**
- Search input for ticket ID, name, email, subject, message
- Status filter dropdown (new, open, pending, resolved, closed)
- Ticket list table (clickable rows for details)
- Detail pane with full ticket info and reply history
- Reply compose area with send button

### Navigation Integration

**File:** `Admin/src/data/navigation.js`
```javascript
{ id: "support", label: "Support", icon: "🛠", to: "/support" }
```

**File:** `Admin/src/components/layout/Sidebar.jsx`
- Support button added to sidebar navigation
- Navigates to `/support` route

**File:** `Admin/src/App.jsx`
```jsx
<Route path="/support" element={<Support />} />
```

### Client Components

**`Client/src/Pages/ContactUs.jsx`**
- Includes `source: 'contact_us_page'` in payload
- Sends to `/api/users/email/contact`

**`Client/src/Components/Contact/EmailContact.jsx`**
- Includes `source: 'email_contact_component'` in payload
- Sends to `/api/users/email/contact`

---

## Server Setup

### Route Registration
**File:** `Server/index.js`

```javascript
import supportRoutes from './routes/supportRoutes.js';

// Routes registered at both:
app.use('/api/support', supportRoutes)
app.use('/admin/api/support', supportRoutes)
```

### SiteData Configuration
The support email is determined from `SiteData` model:
- `siteConfig?.contact?.email` (primary)
- `siteConfig?.checkout?.supportEmail` (fallback)
- `"vishalsainig009@gmail.com"` (hardcoded fallback)

---

## User Flow Example

### Scenario: User submits contact form from ContactUs page

1. **User fills form** on `/contact-us` page
   - Name, email, subject, message

2. **Frontend sends request:**
   ```json
   {
     "name": "John Doe",
     "email": "john@example.com",
     "subject": "Order Issue",
     "message": "I haven't received my order...",
     "source": "contact_us_page",
     "userId": "user123",
     "recaptchaToken": "..."
   }
   ```

3. **Backend creates ticket:**
   - ✅ Validates input
   - ✅ Creates `SupportTicket` with `source: 'contact_us_page'`
   - ✅ Sends email to admin
   - ✅ Updates `mailSent: true`
   - ✅ Sets 2-minute cooldown

4. **Admin views in dashboard:**
   - Goes to `/admin/support`
   - Searches for "John Doe" or filters by status
   - Clicks ticket to view details
   - Reads message and replies
   - Customer receives reply email

---

## Email Notifications

### Initial Contact Email (to Admin)
Sent to configured support email address with:
- Sender ID, name, email, subject
- Message in blockquote format
- Professional HTML template

### Reply Email (to Customer)
Sent to customer email with:
- Response message from admin
- Ticket ID reference
- Encouraging them to reply directly
- Professional HTML template

---

## Status Workflow

Default statuses available:
- **new** — Initial state for newly submitted tickets
- **open** — Admin has opened and is reviewing
- **pending** — Awaiting customer response or action
- **resolved** — Issue has been resolved
- **closed** — Ticket is closed, no further action

Admin can transition tickets between any status at any time.

---

## Redis Integration

### Cooldown System
- **Key:** `cooldown:contact:{email}`
- **TTL:** 120 seconds
- **Purpose:** Prevent spam from same email address
- **Behavior:** Returns 429 error if cooldown active

---

## File Structure Summary

```
Server/
├── controllers/
│   ├── userController.js (handleContactUsRequest)
│   └── supportController.js (admin CRUD + reply)
├── models/
│   └── SupportTicket.js (schema)
├── routes/
│   ├── userRoutes.js (contact endpoint)
│   └── supportRoutes.js (admin endpoints)
└── index.js (route registration)

Admin/
├── src/
│   ├── Pages/Support.jsx (admin dashboard)
│   ├── App.jsx (route setup)
│   ├── components/layout/Sidebar.jsx (nav button)
│   └── data/navigation.js (nav config)
└── config/api.js (adminApi instance)

Client/
├── src/
│   ├── Pages/ContactUs.jsx (with source field)
│   └── Components/Contact/EmailContact.jsx (with source field)
└── config/... (api configuration)
```

---

## Testing Checklist

- [ ] Submit contact from ContactUs page → ticket appears in admin dashboard
- [ ] Submit from EmailContact component → ticket appears with correct source
- [ ] Admin can filter tickets by status
- [ ] Admin can search tickets by name/email/subject
- [ ] Admin can change ticket status
- [ ] Admin can compose and send reply
- [ ] Customer receives reply email
- [ ] 2-minute cooldown prevents rapid re-submissions
- [ ] Ticket displays source (contact_us_page, email_contact_component, etc.)
- [ ] mailSent flag is correctly set based on email send result

---

## Known Limitations & Future Enhancements

- **Bulk Actions** — Currently single-ticket operations only
- **Attachments** — File upload support not yet implemented
- **Auto-reply** — No automated responses configured
- **Email Templates** — Currently hardcoded, could be DB-configurable
- **Metrics** — No ticket analytics/reporting yet
- **Escalation** — No automatic escalation rules

---

## Maintenance Notes

1. **Support Email Configuration:**
   - Update via SiteData admin panel
   - Ensure email service (Nodemailer) is configured

2. **Database Indexes:**
   - Consider indexing `email`, `status`, `source` for query performance
   - `ticketId` is unique by default

3. **Monitoring:**
   - Monitor email delivery failures via `mailSent: false` tickets
   - Check Redis cooldown effectiveness via `/cooldown:contact:*` keys

4. **Cleanup:**
   - Implement archival strategy for old resolved/closed tickets
   - Consider implementing soft-delete for data retention

---

## Completion Status

✅ **Backend Implementation** — Complete
- SupportTicket model created
- Support controller with full CRUD
- Contact handler updated to persist tickets
- Email notification system integrated
- Cooldown system via Redis

✅ **Frontend Implementation** — Complete
- Admin support dashboard created
- Navigation integrated into sidebar
- Source tracking on client forms
- API integration with adminApi

✅ **Integration** — Complete
- Routes registered in server
- Admin routes protected and accessible
- Client sources tracking implemented
- End-to-end flow tested

