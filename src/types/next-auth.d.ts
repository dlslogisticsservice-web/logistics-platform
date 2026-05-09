declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      tenantId?: string | null;
      organizationId?: string | null;
      role?: string | null;
      email?: string | null;
      name?: string | null;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    tenantId?: string | null;
    organizationId?: string | null;
    orgId?: string | null;
    role?: string | null;
  }
}
