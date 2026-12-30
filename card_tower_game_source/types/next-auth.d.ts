import 'next-auth';

declare module 'next-auth' {
  interface User {
    id: string;
    continent?: string;
    role?: string;
  }
  interface Session {
    user: User & {
      id: string;
      continent?: string;
      role?: string;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    continent?: string;
    role?: string;
  }
}
