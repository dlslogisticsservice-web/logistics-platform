'use client';

import { useEffect, useState } from 'react';

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const [isReady, setIsReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const isLoggedInValue = localStorage.getItem('isLoggedIn');
    const orgValue = localStorage.getItem('org');
    if (!isLoggedInValue || !orgValue) {
      window.location.replace('/login');
      return;
    }
    setIsLoggedIn(true);
    setIsReady(true);
  }, []);

  if (!isReady || !isLoggedIn) {
    return null;
  }

  return <>{children}</>;
}