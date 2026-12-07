import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { pulseApi } from '../services/pulseApi';
import {
  AuthSession,
  CallState,
  Listener,
  OtpRequestResponse,
} from '../types/pulse';

interface PulseContextValue {
  session: AuthSession | null;
  balance: number;
  listeners: Listener[];
  activeCall: CallState | null;
  requestOtp: (phone: string) => Promise<OtpRequestResponse>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  logout: () => void;
  refreshHomeData: () => Promise<void>;
  topUp: (amount: number) => Promise<void>;
  startCall: (listenerId: string) => Promise<CallState>;
  sendHeartbeat: (callId: string) => Promise<CallState>;
  endCall: (callId: string) => Promise<CallState>;
  clearEndedCall: () => void;
}

const PulseContext = createContext<PulseContextValue | null>(null);

export function PulseProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [listeners, setListeners] = useState<Listener[]>([]);
  const [activeCall, setActiveCall] = useState<CallState | null>(null);

  // Ref guard prevents duplicate start-call requests from rapid double-taps
  const startingCallRef = useRef(false);

  const requestOtp = useCallback(async (phone: string) => {
    return pulseApi.requestOtp(phone);
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const result = await pulseApi.verifyOtp(phone, code);
    const list = await pulseApi.getListeners(result.token);
    setSession({ token: result.token, phone: result.phone });
    setBalance(result.balance);
    setListeners(list);
  }, []);

  const logout = useCallback(() => {
    setSession(null);
    setBalance(0);
    setListeners([]);
    setActiveCall(null);
    startingCallRef.current = false;
  }, []);

  const refreshHomeData = useCallback(async () => {
    if (!session) return;
    const [wallet, list] = await Promise.all([
      pulseApi.getWallet(session.token),
      pulseApi.getListeners(session.token),
    ]);
    setBalance(wallet.balance);
    setListeners(list);
  }, [session]);

  const topUp = useCallback(
    async (amount: number) => {
      if (!session) throw new Error('Not authenticated.');
      const wallet = await pulseApi.topUpWallet(session.token, amount);
      setBalance(wallet.balance);
    },
    [session],
  );

  const startCall = useCallback(
    async (listenerId: string) => {
      if (!session) throw new Error('Not authenticated.');
      if (startingCallRef.current) {
        throw new Error('Call is already starting.');
      }

      startingCallRef.current = true;
      try {
        const call = await pulseApi.startCall(session.token, listenerId);
        setActiveCall(call);
        setBalance(call.balanceRemaining);
        return call;
      } finally {
        startingCallRef.current = false;
      }
    },
    [session],
  );

  const sendHeartbeat = useCallback(
    async (callId: string) => {
      if (!session) throw new Error('Not authenticated.');
      const call = await pulseApi.sendHeartbeat(session.token, callId);
      setActiveCall(call);
      setBalance(call.balanceRemaining);
      return call;
    },
    [session],
  );

  const endCall = useCallback(
    async (callId: string) => {
      if (!session) throw new Error('Not authenticated.');
      const call = await pulseApi.endCall(session.token, callId);
      setActiveCall(call);
      setBalance(call.balanceRemaining);
      return call;
    },
    [session],
  );

  const clearEndedCall = useCallback(() => {
    setActiveCall(null);
  }, []);

  return (
    <PulseContext.Provider
      value={{
        session,
        balance,
        listeners,
        activeCall,
        requestOtp,
        verifyOtp,
        logout,
        refreshHomeData,
        topUp,
        startCall,
        sendHeartbeat,
        endCall,
        clearEndedCall,
      }}
    >
      {children}
    </PulseContext.Provider>
  );
}

export function usePulse(): PulseContextValue {
  const ctx = useContext(PulseContext);
  if (!ctx) {
    throw new Error('usePulse must be used inside PulseProvider');
  }
  return ctx;
}
