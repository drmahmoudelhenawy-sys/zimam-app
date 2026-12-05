import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Lock, Mail, User } from 'lucide-react';
import AppLogo from '../components/shared/AppLogo';

const Login = () => {
    const { login, register, resetPassword } = useAuth();
    const [isRegistering, setIsRegistering] = useState(false);
    
    const [formData, setFormData] = useState({
        name: '', email: '', password: ''
    });
    
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');

    const handleResetPassword = async () => {
        setError('');
        setInfo('');
        if (!formData.email) {
            setError('اكتب بريدك الإلكتروني أولاً ثم اضغط "نسيت كلمة المرور؟"');
            return;
        }
        try {
            await resetPassword(formData.email);
            setInfo('إذا كان البريد مسجلاً، ستصلك رسالة لإعادة تعيين كلمة المرور (راجع مجلد Spam أيضاً).');
        } catch (err) {
            setError(err.message);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setInfo('');
        try {
            if (isRegistering) {
                await register(formData.email, formData.password, formData.name);
            } else {
                await login(formData.email, formData.password);
            }
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4" style={{ 
            backgroundImage: `url('https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center'
        }}>
            {/* Overlay */}
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"></div>

            <div className="relative z-10 w-full max-w-md">
                <div className="bg-white/10 dark:bg-slate-900/40 backdrop-blur-xl border border-white/20 p-8 rounded-3xl shadow-2xl">
                    <div className="flex flex-col items-center mb-8">
                        <AppLogo variant="white" className="h-20 w-auto max-w-[12rem] object-contain mb-4 drop-shadow-lg" />
                        <p className="text-slate-300 text-sm">نظام إدارة المحترفين الأول</p>
                    </div>

                    {error && (
                        <div className="bg-rose-500/10 border border-rose-500/50 text-rose-200 px-4 py-3 rounded-xl text-sm mb-6 text-center">
                            {error}
                        </div>
                    )}

                    {info && (
                        <div className="bg-emerald-500/10 border border-emerald-500/50 text-emerald-200 px-4 py-3 rounded-xl text-sm mb-6 text-center">
                            {info}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {isRegistering && (
                            <div className="relative">
                                <div className="absolute top-1/2 -translate-y-1/2 right-4 text-slate-400"><User size={18} /></div>
                                <input required type="text" placeholder="الاسم الكامل" className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pr-11 pl-4 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                            </div>
                        )}
                        
                        <div className="relative">
                            <div className="absolute top-1/2 -translate-y-1/2 right-4 text-slate-400"><Mail size={18} /></div>
                            <input required type="email" placeholder="البريد الإلكتروني" dir="ltr" className="w-full text-right bg-white/5 border border-white/10 rounded-xl py-3 pr-11 pl-4 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                        </div>

                        <div className="relative">
                            <div className="absolute top-1/2 -translate-y-1/2 right-4 text-slate-400"><Lock size={18} /></div>
                            <input required type="password" placeholder="كلمة المرور" dir="ltr" className="w-full text-right bg-white/5 border border-white/10 rounded-xl py-3 pr-11 pl-4 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
                        </div>

                        {!isRegistering && (
                            <div className="text-left">
                                <button type="button" onClick={handleResetPassword} className="text-slate-300 hover:text-white text-xs transition-colors">
                                    نسيت كلمة المرور؟
                                </button>
                            </div>
                        )}

                        <button type="submit" className="w-full py-3.5 mt-2 bg-gradient-to-r from-primary-500 to-indigo-600 hover:from-primary-600 hover:to-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-primary-500/25 transition-all active:scale-[0.98]">
                            {isRegistering ? 'إنشاء الحساب' : 'تسجيل الدخول'}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <button onClick={() => { setIsRegistering(!isRegistering); setError(''); }} className="text-slate-300 hover:text-white text-sm transition-colors">
                            {isRegistering ? 'لديك حساب بالفعل؟ قم بتسجيل الدخول' : 'ليس لديك حساب؟ أنشئ حساباً مجانياً'}
                        </button>
                    </div>
                </div>
                
                <div className="mt-8 text-center text-slate-400 text-xs">
                    بياناتك محمية ومزامنة سحابياً بأمان باستخدام Firebase
                </div>
            </div>
        </div>
    );
};

export default Login;
