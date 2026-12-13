import { createContext } from 'react';
import type { User } from './services/auth.ts';

export const UserContext = createContext<User | null>(null);
