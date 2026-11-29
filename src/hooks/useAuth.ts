import { useCallback, useEffect, useState } from 'react';
import { User } from '@/types';
import { authService } from '@/services';
import { supabase } from '@/lib/supabaseClient';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let requestVersion = 0;

    const refreshUser = async () => {
      const currentRequest = ++requestVersion;
      try {
        const currentUser = await authService.getCurrentUser();
        if (active && currentRequest === requestVersion) {
          setUser(currentUser);
        }
      } catch {
        // Always release the auth loading state even if the profile request
        // fails. A later auth event can retry the lookup.
        if (active && currentRequest === requestVersion) {
          setUser(null);
        }
      } finally {
        if (active && currentRequest === requestVersion) {
          setLoading(false);
        }
      }
    };

    void refreshUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      if (!session?.user) {
        requestVersion += 1;
        setUser(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      void refreshUser();
    });

    return () => {
      active = false;
      requestVersion += 1;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const loggedInUser = await authService.login({ email, password });
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const newUser = await authService.register({ name, email, password });
    setUser(newUser);
    return newUser;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const loginAsDemo = useCallback(async (email: string) => {
    const demoUser = await authService.loginAsDemo(email);
    setUser(demoUser);
    return demoUser;
  }, []);

  const updateProfile = useCallback(
    async (
      updates: Partial<
        Pick<User, 'name' | 'username' | 'avatarUrl' | 'avatarColor' | 'profileGifUrl'>
      >,
    ) => {
      if (!user) return;
      const updated = await authService.updateProfile(user.id, updates);
      setUser(updated);
      return updated;
    },
    [user],
  );

  return {
    user,
    loading,
    login,
    register,
    logout,
    loginAsDemo,
    updateProfile,
  };
}
