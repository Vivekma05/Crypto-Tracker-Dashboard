import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [users, setUsers] = useState([]);
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(true);

    // Fetch profile from profiles table
    const fetchProfile = useCallback(async (userId, userEmail) => {
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();

        if (error) {
            console.error('Error fetching profile:', error.message);
            if (error.code === 'PGRST116' && userEmail) {
                console.log('Profile not found, creating manually...');
                const { data: newProfile, error: insertError } = await supabase
                    .from('profiles')
                    .insert({
                        id: userId,
                        name: 'User',
                        email: userEmail,
                        role: 'user',
                    })
                    .select()
                    .single();
                if (!insertError && newProfile) return newProfile;
                console.error('Failed to create profile:', insertError?.message);
            }
            return null;
        }
        return data;
    }, []);

    // Helper: set user from profile
    const setUserFromProfile = useCallback((authUser, profile) => {
        setUser({
            id: authUser.id,
            email: authUser.email,
            name: profile.name,
            role: profile.role,
            avatar_url: profile.avatar_url,
            createdAt: profile.created_at,
        });
    }, []);

    // Initialize: listen to auth state changes
    useEffect(() => {
        supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
            setSession(currentSession);
            if (currentSession?.user) {
                const profile = await fetchProfile(currentSession.user.id, currentSession.user.email);
                if (profile) setUserFromProfile(currentSession.user, profile);
            }
            setLoading(false);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (event, currentSession) => {
                setSession(currentSession);
                if (currentSession?.user) {
                    // Defer profile fetch to avoid blocking the Supabase auth lock.
                    // This prevents deadlocks when verifyOtp triggers onAuthStateChange.
                    const authUser = currentSession.user;
                    setTimeout(async () => {
                        const profile = await fetchProfile(authUser.id, authUser.email);
                        if (profile) setUserFromProfile(authUser, profile);
                    }, 0);
                } else {
                    setUser(null);
                }
            }
        );

        return () => subscription.unsubscribe();
    }, [fetchProfile, setUserFromProfile]);

    // ─── SIGN IN WITH PASSWORD (direct, no OTP) ─────────────────────
    const loginWithPassword = useCallback(async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
            return { success: false, error: error.message };
        }

        const profile = await fetchProfile(data.user.id, data.user.email);
        if (profile) {
            setUserFromProfile(data.user, profile);
            supabase.from('activity_log').insert({
                action: 'User logged in (password)',
                user_email: data.user.email,
                user_id: data.user.id,
            }).then(({ error: logErr }) => {
                if (logErr) console.warn('Activity log insert failed:', logErr.message);
            });
        }

        return { success: true };
    }, [fetchProfile, setUserFromProfile]);

    // ─── SEND OTP VIA GMAIL SMTP ─────────────────────────────────────
    const sendOtp = useCallback(async (email, purpose) => {
        try {
            const res = await fetch('/api/otp/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, purpose }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                return { success: false, error: data.error || 'Failed to send OTP', code: data.code };
            }
            return { success: true };
        } catch (err) {
            console.error('Send OTP error:', err);
            return { success: false, error: 'Network error. Please try again.' };
        }
    }, []);

    // ─── SIGN IN WITH OTP (verify OTP → get magic link token → session) ──
    const loginWithOtp = useCallback(async (email, otp) => {
        try {
            // Backend verifies OTP and returns a Supabase magic link token
            const res = await fetch('/api/otp/verify-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, otp }),
            });
            const responseData = await res.json();

            if (!res.ok || !responseData.success) {
                return { success: false, error: responseData.error || 'Invalid OTP' };
            }

            // Use the magic link token to establish a Supabase session.
            // Wrap in a timeout to prevent infinite hang from auth lock contention.
            const verifyPromise = supabase.auth.verifyOtp({
                token_hash: responseData.token_hash,
                type: 'magiclink',
            });

            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('timeout')), 12000)
            );

            let authData, authError;
            try {
                const result = await Promise.race([verifyPromise, timeoutPromise]);
                authData = result.data;
                authError = result.error;
            } catch (timeoutErr) {
                // If verifyOtp timed out due to lock, check if session was actually created
                const { data: { session: currentSession } } = await supabase.auth.getSession();
                if (currentSession?.user) {
                    // Session was created despite the lock — let onAuthStateChange handle it
                    const profile = await fetchProfile(currentSession.user.id, currentSession.user.email);
                    if (profile) {
                        setUserFromProfile(currentSession.user, profile);
                        supabase.from('activity_log').insert({
                            action: 'User logged in (OTP)',
                            user_email: currentSession.user.email,
                            user_id: currentSession.user.id,
                        }).catch(() => {});
                    }
                    return { success: true };
                }
                return { success: false, error: 'Login timed out. Please try again.' };
            }

            if (authError) {
                return { success: false, error: authError.message };
            }

            // Session created — onAuthStateChange will handle setting user state.
            // But also set it directly to ensure immediate navigation.
            if (authData?.user) {
                const profile = await fetchProfile(authData.user.id, authData.user.email);
                if (profile) {
                    setUserFromProfile(authData.user, profile);
                    supabase.from('activity_log').insert({
                        action: 'User logged in (OTP)',
                        user_email: authData.user.email,
                        user_id: authData.user.id,
                    }).catch(() => {});
                }
            }

            return { success: true };
        } catch (err) {
            console.error('OTP login error:', err);
            // Last resort: check if session was created despite errors
            try {
                const { data: { session: s } } = await supabase.auth.getSession();
                if (s?.user) {
                    const profile = await fetchProfile(s.user.id, s.user.email);
                    if (profile) setUserFromProfile(s.user, profile);
                    return { success: true };
                }
            } catch (_) {}
            return { success: false, error: 'Login failed. Please try again.' };
        }
    }, [fetchProfile, setUserFromProfile]);

    // ─── VERIFY OTP ONLY (for signup flow) ───────────────────────────
    const verifyOtp = useCallback(async (email, otp) => {
        try {
            const res = await fetch('/api/otp/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, otp }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                return { success: false, error: data.error || 'Invalid OTP' };
            }
            return { success: true };
        } catch (err) {
            console.error('Verify OTP error:', err);
            return { success: false, error: 'Verification failed. Please try again.' };
        }
    }, []);

    // ─── REGISTER (called after OTP verification) ────────────────────
    const register = useCallback(async (name, email, password) => {
        if (password.length < 6) {
            return { success: false, error: 'Password must be at least 6 characters' };
        }

        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: { name },
            },
        });

        if (error) {
            return { success: false, error: error.message };
        }

        if (!data.user) {
            return { success: false, error: 'Failed to create account.' };
        }

        // If Supabase requires email confirmation, data.session will be null.
        // Since we already verified the email via our Gmail OTP, confirm it
        // via the admin API and then sign in with password.
        if (!data.session) {
            try {
                // Confirm email via backend admin API
                const confirmRes = await fetch('/api/otp/confirm-email', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: data.user.id }),
                });
                const confirmData = await confirmRes.json();
                if (!confirmRes.ok || !confirmData.success) {
                    console.warn('Email confirm failed:', confirmData.error);
                }

                // Now sign in with password to create a session
                const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
                    email,
                    password,
                });

                if (signInError) {
                    return { success: false, error: signInError.message };
                }

                // Wait for profile trigger to create the profile
                await new Promise(r => setTimeout(r, 500));

                const profile = await fetchProfile(signInData.user.id, signInData.user.email);
                if (profile) {
                    if (profile.name === 'User' || !profile.email) {
                        await supabase
                            .from('profiles')
                            .update({ name, email })
                            .eq('id', signInData.user.id);
                        profile.name = name;
                        profile.email = email;
                    }
                    setUserFromProfile(signInData.user, { ...profile, name: profile.name || name });
                }

                supabase.from('activity_log').insert({
                    action: 'New user registered (OTP verified)',
                    user_email: signInData.user.email,
                    user_id: signInData.user.id,
                }).catch(() => {});

                return { success: true };
            } catch (err) {
                console.error('Post-signup flow error:', err);
                return { success: false, error: 'Account created but login failed. Try signing in.' };
            }
        }

        // If session was returned directly (email confirmation disabled)
        await new Promise(r => setTimeout(r, 500));

        const profile = await fetchProfile(data.user.id, data.user.email);
        if (profile) {
            if (profile.name === 'User' || !profile.email) {
                await supabase
                    .from('profiles')
                    .update({ name, email })
                    .eq('id', data.user.id);
                profile.name = name;
                profile.email = email;
            }
            setUserFromProfile(data.user, { ...profile, name: profile.name || name });
        }

        supabase.from('activity_log').insert({
            action: 'New user registered (OTP verified)',
            user_email: data.user.email,
            user_id: data.user.id,
        }).catch(() => {});

        return { success: true };
    }, [fetchProfile, setUserFromProfile]);

    // Logout
    const logout = useCallback(async () => {
        if (user) {
            await supabase.from('activity_log').insert({
                action: 'User logged out',
                user_email: user.email,
                user_id: user.id,
            });
        }
        await supabase.auth.signOut();
        setUser(null);
        setSession(null);
    }, [user]);

    const isAdmin = user?.role === 'admin';

    // Admin: fetch all users
    const fetchUsersWithEmails = useCallback(async () => {
        const { data: profiles, error: profilesError } = await supabase
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: false });

        if (profilesError || !profiles) {
            console.error('Error fetching profiles:', profilesError?.message);
            return;
        }

        setUsers(profiles.map(p => ({
            id: p.id,
            email: p.email || 'N/A',
            name: p.name,
            role: p.role,
            avatar_url: p.avatar_url,
            createdAt: p.created_at,
        })));
    }, []);

    // Admin: update user role
    const updateUserRole = useCallback(async (userId, newRole) => {
        const { error } = await supabase
            .from('profiles')
            .update({ role: newRole })
            .eq('id', userId);

        if (error) {
            console.error('Error updating role:', error.message);
            return;
        }

        const target = users.find(u => u.id === userId);
        supabase.from('activity_log').insert({
            action: `User role changed to ${newRole}`,
            user_email: target?.email || 'unknown',
            user_id: user?.id,
        });

        await fetchUsersWithEmails();

        if (user?.id === userId) {
            setUser(prev => ({ ...prev, role: newRole }));
        }
    }, [users, user, fetchUsersWithEmails]);

    // Admin: delete user
    const deleteUser = useCallback(async (userId) => {
        const target = users.find(u => u.id === userId);

        const { error } = await supabase
            .from('profiles')
            .delete()
            .eq('id', userId);

        if (error) {
            console.error('Error deleting user:', error.message);
            return;
        }

        supabase.from('activity_log').insert({
            action: 'User deleted',
            user_email: target?.email || 'unknown',
            user_id: user?.id,
        });

        await fetchUsersWithEmails();
    }, [users, user, fetchUsersWithEmails]);

    // Get activity log
    const getActivityLog = useCallback(async () => {
        const { data, error } = await supabase
            .from('activity_log')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) {
            console.error('Error fetching activity log:', error.message);
            return [];
        }
        return (data || []).map(entry => ({
            id: entry.id,
            action: entry.action,
            userEmail: entry.user_email,
            timestamp: new Date(entry.created_at).getTime(),
        }));
    }, []);

    const value = {
        user,
        users,
        loading,
        isAdmin,
        session,
        loginWithPassword,
        loginWithOtp,
        sendOtp,
        verifyOtp,
        register,
        logout,
        updateUserRole,
        deleteUser,
        getActivityLog,
        refreshUsers: fetchUsersWithEmails,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

export default AuthContext;
