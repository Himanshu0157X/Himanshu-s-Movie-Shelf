import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, firebaseEnabled } from '../firebase';

const AuthContext = createContext({ user: null, authLoading: firebaseEnabled });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(firebaseEnabled);

  useEffect(() => {
    if (!firebaseEnabled) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  return <AuthContext.Provider value={{ user, authLoading }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
