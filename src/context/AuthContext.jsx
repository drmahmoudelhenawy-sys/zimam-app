import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../lib/firebase';
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut as firebaseSignOut, 
    onAuthStateChanged,
    updateProfile,
    sendPasswordResetEmail
} from 'firebase/auth';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                setCurrentUser({
                    id: user.uid,
                    email: user.email,
                    name: user.displayName || 'مستخدم',
                });
            } else {
                setCurrentUser(null);
            }
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const register = async (email, password, name) => {
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(userCredential.user, { displayName: name });
            setCurrentUser({
                id: userCredential.user.uid,
                email: userCredential.user.email,
                name: name
            });
            return userCredential.user;
        } catch (error) {
            let errorMsg = 'تعذر إنشاء الحساب, حاول مرة أخرى';
            if (error.code === 'auth/email-already-in-use') errorMsg = 'البريد الإلكتروني مسجل بالفعل';
            else if (error.code === 'auth/weak-password') errorMsg = 'كلمة المرور ضعيفة: يجب أن لا تقل عن 6 أحرف.';
            throw new Error(errorMsg);
        }
    };

    const login = async (email, password) => {
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
            return userCredential.user;
        } catch (error) {
            console.error(error);
            let errorMsg = `بيانات الدخول غير صحيحة (${error.code})`;
            if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') errorMsg = 'البريد الإلكتروني أو كلمة المرور غير صحيحة. جرّب "نسيت كلمة المرور؟"';
            else if (error.code === 'auth/too-many-requests') errorMsg = 'تم إيقاف الدخول مؤقتاً بسبب محاولات كثيرة خاطئة. انتظر قليلاً أو أعد تعيين كلمة المرور.';
            else if (error.code === 'auth/user-disabled') errorMsg = 'هذا الحساب معطّل من لوحة Firebase.';
            else if (error.code === 'auth/network-request-failed') errorMsg = 'لا يوجد اتصال بالإنترنت.';
            throw new Error(errorMsg);
        }
    };

    const resetPassword = async (email) => {
        try {
            await sendPasswordResetEmail(auth, email.trim());
        } catch (error) {
            console.error(error);
            throw new Error(error.code === 'auth/invalid-email' ? 'البريد الإلكتروني غير صالح' : `تعذر إرسال رابط إعادة التعيين (${error.code})`);
        }
    };

    const logout = () => {
        return firebaseSignOut(auth);
    };

    return (
        <AuthContext.Provider value={{ currentUser, register, login, logout, resetPassword, loading }}>
            {loading ? <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">جاري الاتصال السحابي...</div> : children}
        </AuthContext.Provider>
    );
};
