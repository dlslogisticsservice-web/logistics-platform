'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LogisticsOutsourcedDriversRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/logistics/drivers');
  }, [router]);

  return null;
}
