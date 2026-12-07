# Pulse — Design Notes

## Key Design Decisions

1. **Debit First Minute on Connect (vs. Hold)**
   * Chose to **debit ₹1 immediately on connect** (`POST /calls`), requiring `balance >= 1`.
   * This keeps wallet state simple and atomic: there is only one `balance` number on the user record rather than separate `balance` and `held` fields.

2. **Server-Side Minute Billing & Zero-Balance Auto-End**
   * The server computes `elapsedSeconds` strictly from its own `startedAtMs` timestamp (`Math.floor((nowMs - startedAtMs) / 1000)`). The client never calculates charges or sends elapsed time.
   * Started minutes are computed as `Math.max(1, Math.ceil(elapsedSeconds / 60))` (`0–60s` = minute 1, `61–120s` = minute 2).
   * Each call tracks `billedMinutes`. A heartbeat only charges when `startedMinutes > billedMinutes`, so multiple heartbeats within the same minute never double-bill.
   * **Zero-balance rule:** Because each started minute is paid upfront, when minute `N` is paid and `balance` drops to `₹0`, the caller keeps their paid minute `N`. When minute `N + 1` begins and `balance < ratePerMinute`, `settleElapsedMinutes` sets `status: "ended"` and `endReason: "zero_balance"` with **no extra debit** (balance never goes negative).
   * Both `heartbeatCall` and `endCall` share `settleElapsedMinutes` so a 61-second call bills `₹2` consistently even if the user taps **End Call** before the next 15-second heartbeat fires.

3. **Double-Tap Safety**
   * **Client:** `PulseContext` uses a synchronous `startingCallRef` lock plus disabled button state while `POST /calls` is in flight.
   * **Server:** `POST /calls` checks if the caller already has an `active` call to the same listener and returns that existing call idempotently instead of creating a second call or charging again.

4. **In-Memory Store & Bearer Token Auth**
   * Used `Map`-based in-memory storage (`backend/src/models/store.ts`) with a `resetStore()` helper so tests run fast and deterministically with `node:test` and `t.mock.timers`.
   * Used random 48-char hex Bearer tokens stored in `store.sessions` instead of JWT + refresh tokens to keep auth minimal and easy to trace.

5. **Cut First (Out of Scope)**
   * Skipped refresh tokens, payment webhooks, listener search/pagination, scaling infrastructure, and CallKit / Android foreground services as instructed.

---

## One Thing the AI Got Wrong (Fixed During Build)

1. **React Compiler Hooks Violations in `frontend/src/app/call.tsx`**
   * The initial generated `CallScreen` mutated a ref directly during render (`sendHeartbeatRef.current = sendHeartbeat`) and called `setDisplaySeconds(activeCall.elapsedSeconds)` synchronously inside a `useEffect`.
   * Running `npx expo lint` (which enforces React 19 / React Compiler rules) flagged both with `react-hooks/refs` and `react-hooks/set-state-in-effect` errors.
   * **Fix:** Removed `sendHeartbeatRef` and passed the memoized `sendHeartbeat` callback directly in the heartbeat `useEffect` dependency array, and moved `setDisplaySeconds(updated.elapsedSeconds)` into the async heartbeat response callback instead of calling `setState` synchronously inside an effect.
