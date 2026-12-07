# Pulse

A compact paid audio-call prototype built for the **KNV-ENG-2026-001** engineering assessment. Media is mocked; the backend is the single source of truth for wallet balance, call duration, and per-minute billing.

## Chosen Track

* **Client:** React Native with Expo (`frontend/`)
* **Backend:** Node.js + TypeScript + Express (`backend/`, in-memory store)

---

## Project Structure

```text
Pulse/
├── backend/    # Express + TypeScript API, in-memory store, node:test suite
├── frontend/   # Expo Router mobile app (Login, Home/Wallet, In-Call & Summary)
├── README.md
└── NOTES.md
```

---

## Prerequisites

* Node.js (tested on v24+) and `npm`
* Expo Go on your phone (or Android Emulator / iOS Simulator / Web browser)

---

## Run Steps

### 1. Start the Backend

```bash
cd backend
npm install
# Optional: copy .env.example to .env (defaults: PORT=5000, NODE_ENV=development, CORS_ORIGIN=*)
npm run dev
```

The server starts at `http://localhost:5000`.

### 2. Start the Frontend (Expo)

```bash
cd frontend
npm install
```

If testing on a **physical phone with Expo Go**, create `frontend/.env` (or `.env.local`) pointing to your computer's LAN IP:

```env
EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5000
```

> Defaults when `EXPO_PUBLIC_API_URL` is unset: `http://10.0.2.2:5000` on Android emulator, `http://localhost:5000` on Web / iOS simulator.

Start Expo:

```bash
npx expo start -c
```

---

## Test Accounts & Seeded Data

Seeded automatically on backend startup in `backend/src/models/store.ts`:

* **Caller:** `+910000000001` — starting balance **`₹0`**
* **Listener:** `Asha` (`id: "listener_asha"`) — rate **`₹1 / min`**, auto-accepts calls
* **Mock OTP:** Generated on `POST /auth/otp/request` (4 digits, 120s expiry). Logged to the backend console (`[MOCK SMS]`) and returned in the `devCode` field when `NODE_ENV !== "production"` (also displayed in a dev banner on the Login screen).

---

## How to Top Up

### In the App
1. Sign in as `+910000000001` using the mock OTP.
2. On the Home screen, tap **`+ Add ₹5`** or **`+ Add ₹10`** in the Wallet card.

### Via API (`curl`)
```bash
# 1. Request OTP
curl -X POST http://localhost:5000/auth/otp/request \
  -H "Content-Type: application/json" \
  -d '{"phone":"+910000000001"}'

# 2. Verify OTP (replace <code> with devCode from response/logs)
curl -X POST http://localhost:5000/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{"phone":"+910000000001","code":"<code>"}'

# 3. Top up wallet (replace <token> with token from step 2)
curl -X POST http://localhost:5000/wallet/topups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"amount":5}'
```

---

## Run Tests & Checks

### Backend Automated Tests
```bash
cd backend
npm test
```

Runs `tsx --test tests/*.test.ts` covering:
1. **Double heartbeat in the same minute** results in only one charge (verified in minute 1 and across `61s` → `75s`).
2. **Auto-end at zero balance** with no extra debit (`status: "ended"`, `endReason: "zero_balance"`, wallet remains `0`).
3. **Double-tap `POST /calls`** returns the same active call without double-charging, and `POST /calls/:id/end` cleanly ends with `endReason: "user_hangup"`.

### Typechecks & Lint
```bash
# Backend
cd backend
npm run typecheck
npm run build

# Frontend
cd frontend
npx tsc --noEmit
npx expo lint
```

---

## API Reference & Field Notes

All JSON responses follow a consistent envelope:

```json
{
  "success": true,
  "message": "...",
  "data": { }
}
```

| Method & Path | Auth | Request Body | Notes / Key `data` Fields |
|---|---|---|---|
| `POST /auth/otp/request` | No | `{ "phone" }` | Returns `{ message, expiresInSeconds, devCode? }` |
| `POST /auth/otp/verify` | No | `{ "phone", "code" }` | Returns `{ token, phone, balance }` |
| `GET /auth/me` | Bearer | — | Returns `{ phone, balance }` |
| `GET /wallet` | Bearer | — | Returns `{ balance }` |
| `POST /wallet/topups` | Bearer | `{ "amount" }` | Positive integer rupees; returns `{ balance }` |
| `GET /listeners` | Bearer | — | Returns `[{ id, name, available, ratePerMinute }]` |
| `POST /calls` | Bearer | `{ "listener_id" }` | Also accepts `listenerId`. Returns `CallResult` (`callId`, `listener`, `status`, `startedAt`, `elapsedSeconds`, `billedMinutes`, `totalCharged`, `balanceRemaining`) |
| `POST /calls/:id/heartbeat` | Bearer | — | Returns updated `CallResult` (`endReason: "zero_balance"` if auto-ended) |
| `POST /calls/:id/end` | Bearer | — | Returns final `CallResult` (`endReason: "user_hangup"` or `"zero_balance"`) |
