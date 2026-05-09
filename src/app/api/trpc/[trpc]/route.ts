import { NextResponse } from 'next/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { appRouter } from '@/trpc/routers/_app';
import { logger } from '@/lib/logger';

const handler = async (req: Request) => {
  try {
    return await fetchRequestHandler({
      endpoint: '/api/trpc',
      req,
      router: appRouter,
      createContext: () => ({}),
    });
  } catch (error) {
    logger.warn('/api/trpc handler failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      {
        error: {
          message: 'tRPC handler failed',
        },
      },
      { status: 500 }
    );
  }
};

export { handler as GET, handler as POST };
